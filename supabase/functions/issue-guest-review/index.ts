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
const json = (body: unknown, status = 200, req?: Request) =>
  new Response(JSON.stringify(body), { status, headers: { ...(req ? corsHeaders(req) : {}), "Content-Type": "application/json" } });
const hash = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
};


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
  const respond = (body: unknown, status = 200) => json(body, status, req);
  const origin = req.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin)) return respond({ error: "Origine non autorisée." }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return respond({ error: "Méthode non autorisée." }, 405);
  try {
    const authHeader = req.headers.get("Authorization") || "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    if (!jwt) return respond({ error: "Connexion requise." }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
    const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
    if (authError || !authData.user) return respond({ error: "Session invalide." }, 401);

    // L'émission d'un lien d'avis est une action du gérant : AAL2 si MFA vérifié.
    try {
      if (!await mfaSessionAllowed(url, anon, jwt)) {
        return respond({ error: "Veuillez confirmer votre authentification à deux facteurs." }, 403);
      }
    } catch {
      return respond({ error: "Vérification multifacteur impossible." }, 503);
    }

    const body = await req.json();
    const bookingId = String(body.booking_id || "").trim();
    if (!bookingId || bookingId.length > 200) return respond({ error: "Réservation invalide." }, 400);

    const admin = createClient(url, service, { auth: { persistSession: false } });
    const { data: profile, error: profileError } = await admin.from("user_profiles")
      .select("status").eq("user_id", authData.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.status !== "approved") return respond({ error: "Compte non autorisé." }, 403);
    const { data: booking, error: bookingError } = await admin.from("bookings")
      .select("id,data").eq("id", bookingId).eq("user_id", authData.user.id).eq("deleted", false).maybeSingle();
    if (bookingError || !booking?.data) return respond({ error: "Réservation introuvable pour ce compte." }, 404);

    const apartmentId = String(booking.data.apartmentId || "");
    if (!apartmentId) return respond({ error: "Logement introuvable sur cette réservation." }, 400);

    const checkout = String(booking.data.checkout || "");
    const status = String(booking.data.status || "").trim().toLowerCase();
    const source = String(booking.data.source || "").trim().toLowerCase();
    const guadeloupeParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Guadeloupe", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const today = ["year", "month", "day"].map((part) =>
      guadeloupeParts.find((item) => item.type === part)?.value || ""
    ).join("-");
    const excludedStatuses = new Set([
      "annulation", "annule", "annulé", "option", "indisponible",
      "nemeconcerne", "ne me concerne pas"
    ]);
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(checkout) || checkout > today
        || String(booking.data.icalManaged || "").toLowerCase() === "true"
        || source.includes("ical") || excludedStatuses.has(status)) {
      return respond({ error: "Un avis ne peut être demandé qu'après un séjour réellement terminé." }, 409);
    }
    const { data: listing, error: listingError } = await admin.from("public_listings")
      .select("id").eq("user_id", authData.user.id).eq("apartment_id", apartmentId).maybeSingle();
    if (listingError || !listing) return respond({ error: "Aucune fiche publique n'est associée à ce logement." }, 404);

    const { data: existingReview, error: existingReviewError } = await admin.from("guest_reviews")
      .select("id").eq("user_id", authData.user.id).eq("booking_id", bookingId).maybeSingle();
    if (existingReviewError) throw existingReviewError;
    if (existingReview) return respond({ error: "Un avis a déjà été enregistré pour ce séjour." }, 409);

    const random = new Uint8Array(32);
    crypto.getRandomValues(random);
    const token = Array.from(random).map(x => x.toString(16).padStart(2, "0")).join("");
    const tokenHash = await hash(token);
    const guestName = String(booking.data.client || "Voyageur").trim().slice(0, 80) || "Voyageur";
    const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

    // Un seul lien non utilisé reste valide par réservation : un nouveau lien révoque l'ancien.
    const { error: revokeError } = await admin.from("guest_review_tokens")
      .update({ expires_at: new Date().toISOString() })
      .eq("owner_user_id", authData.user.id).eq("booking_id", bookingId).is("used_at", null);
    if (revokeError) throw revokeError;
    const { error: insertError } = await admin.from("guest_review_tokens").insert({
      token_hash: tokenHash, owner_user_id: authData.user.id, listing_id: listing.id,
      booking_id: bookingId, guest_name: guestName, expires_at: expiresAt
    });
    if (insertError) throw insertError;
    const reviewPageUrl = Deno.env.get("GUEST_REVIEW_PAGE_URL")
      || "https://lavie-971.github.io/planning-conciergerie/avis/";
    const reviewUrl = new URL(reviewPageUrl);
    if (reviewUrl.protocol !== "https:" || reviewUrl.search || reviewUrl.hash) {
      throw new Error("GUEST_REVIEW_PAGE_URL doit être une URL HTTPS sans paramètres.");
    }
    reviewUrl.hash = "token=" + encodeURIComponent(token);
    return respond({ url: reviewUrl.toString() });
  } catch (error) {
    console.error("issue-guest-review:", error);
    return respond({ error: "Impossible de préparer le lien d'avis pour le moment." }, 500);
  }
});