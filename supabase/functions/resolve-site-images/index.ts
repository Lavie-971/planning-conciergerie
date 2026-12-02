import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const allowedOrigins = new Set([
  "https://lavie-971.github.io",
  ...(Deno.env.get("PUBLIC_SITE_ALLOWED_ORIGINS") || "")
    .split(",").map((origin) => origin.trim()).filter(Boolean),
]);
function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  return {
    ...(allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}
const reply = (body: unknown, status = 200, req?: Request) =>
  new Response(JSON.stringify(body), { status, headers: { ...(req ? corsHeaders(req) : {}), "Content-Type": "application/json", "Cache-Control": "no-store" } });


function decodeVerifiedJwtClaims(token: string): Record<string, unknown> {
  try {
    const payload = token.split(".")[1];
    if (!payload) throw new Error("JWT payload absent");
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("Session JWT invalide.");
  }
}

// /auth/v1/user retourne les facteurs de l'utilisateur connecté.
// L'appel est fait avec le JWT utilisateur, jamais avec la clé service.
// Le JWT doit déjà avoir été vérifié par getUser() ou par la passerelle verify_jwt.
async function mfaSessionAllowed(supabaseUrl: string, anonKey: string, token: string): Promise<boolean> {
  const claims = decodeVerifiedJwtClaims(token);
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Impossible de vérifier les facteurs MFA.");
  const user = await response.json();
  const factors = Array.isArray(user?.factors) ? user.factors : [];
  const hasVerifiedFactor = factors.some((factor: any) => factor?.status === "verified");
  const aal = typeof claims.aal === "string" ? claims.aal : "aal1";
  return !hasVerifiedFactor || aal === "aal2";
}

Deno.serve(async (req: Request) => {
  const respond = (body: unknown, status = 200) => reply(body, status, req);
  const origin = req.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin)) return respond({ error: "Origine non autorisée." }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return respond({ error: "Méthode non autorisée." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new Error("Configuration serveur incomplète.");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!anonKey) throw new Error("Clé publique Supabase manquante.");
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json();
    const slug = String(body?.site_slug || "").trim();
    const preview = body?.preview === true;
    const optimizeExisting = body?.optimize_existing === true;
    if (!slug || slug.length > 120) return respond({ error: "Site invalide." }, 400);

    let ownerId: string | null = null;
    if (preview) {
      const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      if (!token) return respond({ error: "Connexion requise." }, 401);
      const authClient = createClient(url, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: authData, error: authError } = await authClient.auth.getUser(token);
      if (authError || !authData.user) return respond({ error: "Session invalide." }, 401);

      // Le mode preview modifie le site et ses images : AAL2 si le gérant a un facteur vérifié.
      try {
        if (!await mfaSessionAllowed(url, anonKey, token)) {
          return respond({ error: "Veuillez confirmer votre authentification à deux facteurs." }, 403);
        }
      } catch {
        return respond({ error: "Vérification multifacteur impossible." }, 503);
      }
      ownerId = authData.user.id;
      const { data: profile, error: profileError } = await admin
        .from("user_profiles").select("status").eq("user_id", ownerId).maybeSingle();
      if (profileError) throw profileError;
      if (!profile || profile.status !== "approved") {
        return respond({ error: "Compte non autorisé à modifier ce site." }, 403);
      }
      // Make the legacy image bucket private without deleting its archived files.
      const { error: legacyBucketError } = await admin.storage.updateBucket("site-images", { public: false });
      if (legacyBucketError) throw legacyBucketError;
    }

    let siteQuery = admin.from("public_owner_sites").select("user_id,site_slug,site_enabled,hero_photo_url,site_texts").eq("site_slug", slug).limit(1);
    if (preview) siteQuery = siteQuery.eq("user_id", ownerId!);
    else siteQuery = siteQuery.eq("site_enabled", true);
    const { data: sites, error: siteError } = await siteQuery;
    if (siteError) throw siteError;
    const site = sites?.[0];
    if (!site) return respond({ error: "Site indisponible." }, 404);
    ownerId = site.user_id;
    if (!preview) {
      const { data: publicProfile, error: publicProfileError } = await admin
        .from("user_profiles").select("status").eq("user_id", ownerId).maybeSingle();
      if (publicProfileError) throw publicProfileError;
      if (!publicProfile || publicProfile.status !== "approved") {
        return respond({ error: "Site indisponible." }, 404);
      }
    }

    let listingQuery = admin.from("public_listings").select("id,photo_urls").eq("user_id", ownerId).eq("site_slug", slug);
    if (!preview) listingQuery = listingQuery.eq("is_published", true);
    const { data: listings, error: listingError } = await listingQuery;
    if (listingError) throw listingError;

    const migratedPaths = new Set<string>();
    const legacyPrefix = url + "/storage/v1/object/public/site-images/";
    const migrateRef = async (value: unknown): Promise<string> => {
      if (typeof value !== "string") return "";
      if (value.startsWith("private:")) return value;
      if (!value.startsWith(legacyPrefix)) return value;
      const encoded = value.slice(legacyPrefix.length).split(/[?#]/)[0];
      const path = encoded.split("/").map((part) => decodeURIComponent(part)).join("/");
      if (!path.startsWith(ownerId + "/") || path.includes("..")) return value;
      const { data: file, error: downloadError } = await admin.storage.from("site-images").download(path);
      if (downloadError || !file) { console.warn("Ancienne photo non migrée", path, downloadError?.message); return value; }
      const { error: uploadError } = await admin.storage.from("site-images-private").upload(path, file, {
        upsert: true,
        contentType: file.type || "application/octet-stream",
      });
      if (uploadError) { console.warn("Copie privée impossible", path, uploadError.message); return value; }
      migratedPaths.add(path);
      return "private:" + path;
    };

    if (preview) {
      const newTexts = { ...(site.site_texts || {}) };
      let siteChanged = false;
      const newHero = await migrateRef(site.hero_photo_url);
      if (newHero !== (site.hero_photo_url || "")) {
        const { error } = await admin.from("public_owner_sites").update({ hero_photo_url: newHero }).eq("user_id", ownerId).eq("site_slug", slug);
        if (error) throw error;
        site.hero_photo_url = newHero;
      }
      const newPresentation = await migrateRef(newTexts.presentation_photo_url);
      if (newPresentation !== (newTexts.presentation_photo_url || "")) {
        newTexts.presentation_photo_url = newPresentation;
        siteChanged = true;
      }
      const customBlocks = Array.isArray(newTexts.custom_blocks) ? newTexts.custom_blocks : [];
      const migratedBlocks = [];
      for (const block of customBlocks) {
        const imageUrl = await migrateRef(block?.image_url);
        migratedBlocks.push({ ...block, image_url: imageUrl });
        if (imageUrl !== (block?.image_url || "")) siteChanged = true;
      }
      if (siteChanged) newTexts.custom_blocks = migratedBlocks;
      if (siteChanged) {
        const { error } = await admin.from("public_owner_sites").update({ site_texts: newTexts }).eq("user_id", ownerId).eq("site_slug", slug);
        if (error) throw error;
        site.site_texts = newTexts;
      }
      for (const listing of listings || []) {
        const original = Array.isArray(listing.photo_urls) ? listing.photo_urls : [];
        const normalized = original.flatMap((item: unknown) => typeof item === "string" ? item.split(/\\n|\n/).map((part) => part.trim()).filter(Boolean) : []);
        const migrated = [];
        for (const photo of normalized) migrated.push(await migrateRef(photo));
        if (JSON.stringify(migrated) !== JSON.stringify(original)) {
          const { error } = await admin.from("public_listings").update({ photo_urls: migrated }).eq("id", listing.id).eq("user_id", ownerId);
          if (error) throw error;
          listing.photo_urls = migrated;
        }
      }

      // Also privatize abandoned uploads in this owner's folder. They remain stored privately,
      // but are no longer reachable through the public bucket.
      if (!optimizeExisting) {
      const { data: oldFiles, error: listError } = await admin.storage.from("site-images").list(ownerId, { limit: 1000 });
      if (listError) throw listError;
      for (const item of oldFiles || []) {
        if (!item.id || !item.name) continue;
        const path = ownerId + "/" + item.name;
        if (migratedPaths.has(path)) continue;
        const { data: file, error: downloadError } = await admin.storage.from("site-images").download(path);
        if (downloadError || !file) { console.warn("Ancien fichier conservé publiquement, téléchargement impossible", path); continue; }
        const { error: uploadError } = await admin.storage.from("site-images-private").upload(path, file, { upsert: true, contentType: file.type || "application/octet-stream" });
        if (uploadError) { console.warn("Ancien fichier conservé publiquement, copie privée impossible", path); continue; }
        migratedPaths.add(path);
      }

      }

      if (migratedPaths.size) {
        const [{ data: allSites, error: allSitesError }, { data: allListings, error: allListingsError }] = await Promise.all([
          admin.from("public_owner_sites").select("hero_photo_url,site_texts"),
          admin.from("public_listings").select("photo_urls"),
        ]);
        if (allSitesError) throw allSitesError;
        if (allListingsError) throw allListingsError;
        for (const path of migratedPaths) {
          const oldUrl = legacyPrefix + path.split("/").map(encodeURIComponent).join("/");
          const stillReferenced = (allSites || []).some((row) => row.hero_photo_url === oldUrl || row.site_texts?.presentation_photo_url === oldUrl)
            || (allSites || []).some((row) => (Array.isArray(row.site_texts?.custom_blocks) ? row.site_texts.custom_blocks : []).some((block: any) => block?.image_url === oldUrl))
            || (allListings || []).some((row) => (row.photo_urls || []).some((photo: string) => typeof photo === "string" && photo.includes(oldUrl)));
          if (!stillReferenced) {
            const { error } = await admin.storage.from("site-images").remove([path]);
            if (error) console.warn("Ancienne copie publique conservée faute de suppression", path, error.message);
          }
        }
      }
    }

    if (optimizeExisting) {
      if (!preview || !ownerId) return respond({ error: "Optimisation réservée à l’aperçu propriétaire." }, 403);
      // Charger ImageMagick uniquement pour une demande explicite d’optimisation.
      // Le chargement WASM au démarrage faisait échouer certaines requêtes OPTIONS
      // et empêchait le chargement normal de l’aperçu privé.
      const { ImageMagick, initializeImageMagick, MagickFormat } = await import("npm:@imagemagick/magick-wasm@^0");
      const wasmBytes = await Deno.readFile(
        new URL("magick.wasm", import.meta.resolve("npm:@imagemagick/magick-wasm@^0"))
      );
      await initializeImageMagick(wasmBytes);
      const processedInput = Array.isArray(body?.processed_paths) ? body.processed_paths : [];
      const processedSet = new Set<string>(processedInput.filter((p: unknown): p is string => typeof p === "string" && p.startsWith(ownerId + "/")));
      const referenced = new Set<string>();
      const addPrivate = (value: unknown) => {
        if (typeof value !== "string" || !value.startsWith("private:")) return;
        const path = value.slice(8);
        if (path.startsWith(ownerId + "/") && !path.includes("..")) referenced.add(path);
      };
      addPrivate(site.hero_photo_url);
      addPrivate(site.site_texts?.presentation_photo_url);
      for (const block of Array.isArray(site.site_texts?.custom_blocks) ? site.site_texts.custom_blocks : []) addPrivate(block?.image_url);
      for (const listing of listings || []) for (const photo of (Array.isArray(listing.photo_urls) ? listing.photo_urls : [])) addPrivate(photo);
      const candidates = [...referenced].filter((path) => /\.(jpe?g|png)$/i.test(path) && !processedSet.has(path)).sort();
      const batch = candidates.slice(0, 4);
      const replacements = new Map<string, string>();
      let optimizedCount = 0;
      let skippedCount = 0;
      let savedBytes = 0;
      for (const path of batch) {
        processedSet.add(path);
        try {
          const { data: file, error: downloadError } = await admin.storage.from("site-images-private").download(path);
          if (downloadError || !file || file.size > 20 * 1024 * 1024) { skippedCount++; continue; }
          const inputBytes = new Uint8Array(await file.arrayBuffer());
          let outputBytes: Uint8Array | null = null;
          let originalWidth = 0;
          let originalHeight = 0;
          ImageMagick.read(inputBytes, (image) => {
            originalWidth = image.width;
            originalHeight = image.height;
            if (file.size <= 350 * 1024 && Math.max(image.width, image.height) <= 1920) return;
            const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
            if (scale < 1) image.resize(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
            image.quality = 82;
            image.write(MagickFormat.WebP, (data) => { outputBytes = new Uint8Array(data); });
          });
          if (!outputBytes || outputBytes.byteLength >= file.size) { skippedCount++; continue; }
          const newPath = ownerId + "/" + Date.now() + "-" + crypto.randomUUID() + ".webp";
          const { error: uploadError } = await admin.storage.from("site-images-private").upload(newPath, outputBytes, {
            contentType: "image/webp", cacheControl: "3600", upsert: false
          });
          if (uploadError) { skippedCount++; continue; }
          replacements.set(path, newPath);
          optimizedCount++;
          savedBytes += file.size - outputBytes.byteLength;
        } catch (imageError) {
          console.warn("Photo ignorée pendant l’optimisation", path, imageError);
          skippedCount++;
        }
      }
      const replaceRef = (value: unknown) => {
        if (typeof value !== "string" || !value.startsWith("private:")) return value;
        const nextPath = replacements.get(value.slice(8));
        return nextPath ? "private:" + nextPath : value;
      };
      if (replacements.size) {
        const nextTexts = { ...(site.site_texts || {}) };
        let siteChanged = false;
        const nextHero = replaceRef(site.hero_photo_url) as string;
        if (nextHero !== (site.hero_photo_url || "")) {
          const { error } = await admin.from("public_owner_sites").update({ hero_photo_url: nextHero }).eq("user_id", ownerId).eq("site_slug", slug);
          if (error) throw error;
          site.hero_photo_url = nextHero;
        }
        const nextPresentation = replaceRef(nextTexts.presentation_photo_url) as string;
        if (nextPresentation !== (nextTexts.presentation_photo_url || "")) {
          nextTexts.presentation_photo_url = nextPresentation;
          siteChanged = true;
        }
        const blocks = Array.isArray(nextTexts.custom_blocks) ? nextTexts.custom_blocks : [];
        const nextBlocks = blocks.map((block: any) => {
          const imageUrl = replaceRef(block?.image_url);
          if (imageUrl !== (block?.image_url || "")) siteChanged = true;
          return { ...block, image_url: imageUrl };
        });
        if (siteChanged) {
          nextTexts.custom_blocks = nextBlocks;
          const { error } = await admin.from("public_owner_sites").update({ site_texts: nextTexts }).eq("user_id", ownerId).eq("site_slug", slug);
          if (error) throw error;
          site.site_texts = nextTexts;
        }
        for (const listing of listings || []) {
          const original = Array.isArray(listing.photo_urls) ? listing.photo_urls : [];
          const nextPhotos = original.map((photo: unknown) => replaceRef(photo));
          if (JSON.stringify(nextPhotos) !== JSON.stringify(original)) {
            const { error } = await admin.from("public_listings").update({ photo_urls: nextPhotos }).eq("id", listing.id).eq("user_id", ownerId);
            if (error) throw error;
            listing.photo_urls = nextPhotos;
          }
        }
      }
      return respond({
        optimized_count: optimizedCount,
        skipped_count: skippedCount,
        saved_bytes: savedBytes,
        processed_paths: [...processedSet],
        remaining_count: candidates.length - batch.length,
        done: candidates.length <= batch.length
      });
    }

    const refs: string[] = [];
    const add = (value: unknown) => {
      if (typeof value === "string" && value.startsWith("private:")) {
        const path = value.slice(8);
        if (path.startsWith(ownerId + "/") && !path.includes("..")) refs.push(path);
      }
    };
    add(site.hero_photo_url);
    add(site.site_texts?.presentation_photo_url);
    for (const block of Array.isArray(site.site_texts?.custom_blocks) ? site.site_texts.custom_blocks : []) add(block?.image_url);
    for (const listing of listings || []) for (const photo of listing.photo_urls || []) add(photo);

    // Une seule requête groupée pour toutes les photos (avant : une requête par photo,
    // l'une après l'autre, d'où un temps de réponse proportionnel au nombre d'images).
    const unique = [...new Set(refs)];
    const images: Record<string, string> = {};
    if (unique.length) {
      const { data: signed, error: signError } = await admin.storage.from("site-images-private").createSignedUrls(unique, 3600);
      if (signError) console.warn("Signature groupée impossible", signError.message);
      for (const item of signed || []) {
        if (!item.error && item.signedUrl && item.path) images["private:" + item.path] = item.signedUrl;
      }
    }
    return respond({ images, expires_in: 3600, migrated_count: migratedPaths.size });
  } catch (error) {
    console.error("resolve-site-images:", error);
    return respond({ error: "Impossible de préparer les photos sécurisées." }, 500);
  }
});
