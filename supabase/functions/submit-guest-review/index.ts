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
const hashClientIp = async (ip: string, secret: string) => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async (req: Request) => {
  const respond = (body: unknown, status = 200) => json(body, status, req);
  const origin = req.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin)) return respond({ error: "Origine non autorisée." }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return respond({ error: "Méthode non autorisée." }, 405);
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) return respond({ error: "Service momentanément indisponible." }, 503);
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    // Même plafond que les demandes publiques : 10 tentatives / 15 min et 30 / 24 h.
    const clientIp = req.headers.get("cf-connecting-ip")
      || req.headers.get("x-real-ip")
      || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim()
      || "unknown";
    const rateLimitSecret = Deno.env.get("RATE_LIMIT_HMAC_SECRET") || serviceKey;
    if (!Deno.env.get("RATE_LIMIT_HMAC_SECRET")) {
      console.warn("RATE_LIMIT_HMAC_SECRET absent : repli temporaire sur la clé service-role.");
    }
    const ipHash = await hashClientIp(clientIp, rateLimitSecret);
    const { data: rateLimit, error: rateLimitError } = await admin.rpc(
      "consume_guest_review_rate_limit",
      { p_ip_hash: ipHash },
    );
    if (rateLimitError) {
      console.error("Limitation des avis indisponible.", rateLimitError.message);
      return respond({ error: "L'enregistrement des avis est momentanément indisponible." }, 503);
    }
    if (rateLimit?.allowed !== true) {
      const retryAfter = Number(rateLimit?.retry_after_seconds) || 900;
      return new Response(JSON.stringify({ error: "Trop de tentatives. Réessayez plus tard.", retry_after_seconds: retryAfter }), {
        status: 429,
        headers: { ...corsHeaders(req), "Content-Type": "application/json", "Retry-After": String(retryAfter) },
      });
    }

    const body = await req.json();
    const token = String(body.token || "").trim();
    const rating = Number(body.rating);
    const comment = String(body.comment || "").trim();
    if (!/^[a-f0-9]{64}$/.test(token)) return respond({ error: "Ce lien d'avis est invalide." }, 400);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return respond({ error: "Choisis une note de 1 à 5 étoiles." }, 400);
    if (comment.length > 1500) return respond({ error: "Le commentaire est trop long (1 500 caractères maximum)." }, 400);

    const tokenHash = await hash(token);
    const { data, error } = await admin.rpc("submit_guest_review_atomic", {
      p_token_hash: tokenHash, p_rating: rating, p_comment: comment
    });
    if (error) throw error;
    if (data === "success") return respond({ success: true, message: "Avis enregistré. Il sera visible après validation par votre hôte." });
    if (data === "already_reviewed") return respond({ error: "Un avis a déjà été enregistré pour ce séjour." }, 409);
    if (data === "invalid_rating") return respond({ error: "Choisis une note de 1 à 5 étoiles." }, 400);
    return respond({ error: "Ce lien a déjà été utilisé ou a expiré. Contacte ton hôte pour obtenir un nouveau lien." }, 410);
  } catch (error) {
    console.error("submit-guest-review:", error);
    return respond({ error: "Impossible d'enregistrer ton avis pour le moment." }, 500);
  }
});