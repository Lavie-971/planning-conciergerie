import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://lavie-971.github.io",
  ...(Deno.env.get("PUBLIC_BOOKING_ALLOWED_ORIGINS") || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
]);

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const isAllowed = allowedOrigins.has(origin);
  return {
    ...(isAllowed ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

const json = (body: unknown, status = 200, req: Request) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const rateLimitHmacSecret = Deno.env.get("RATE_LIMIT_HMAC_SECRET") || serviceKey;
if (!Deno.env.get("RATE_LIMIT_HMAC_SECRET")) {
  console.warn("RATE_LIMIT_HMAC_SECRET absent : repli temporaire sur la clé service-role.");
}

async function hashClientIp(ip: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(rateLimitHmacSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

const service = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});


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

async function getManager(req: Request) {
  const header = req.headers.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return { error: "Connexion requise", user: null };

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) return { error: "Session invalide", user: null };

  // Vérifie les facteurs réellement enrôlés côté Auth, puis exige AAL2 si l'un d'eux est vérifié.
  try {
    if (!await mfaSessionAllowed(supabaseUrl, anonKey, token)) {
      return { error: "Vérification multifacteur requise", user: null };
    }
  } catch {
    return { error: "Vérification multifacteur impossible", user: null };
  }

  const { data: profile, error: profileError } = await service
    .from("user_profiles")
    .select("status,role")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (profileError || !profile || profile.status !== "approved") {
    return { error: "Compte non autorisé", user: null };
  }
  return { error: null, user: data.user };
}

function validIsoDate(value: unknown) {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value + "T00:00:00Z"));
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (origin && !allowedOrigins.has(origin)) {
    return new Response(JSON.stringify({ error: "Origine non autorisée" }), {
      status: 403,
      headers: { "Content-Type": "application/json", "Vary": "Origin" },
    });
  }
  const respond = (body: unknown, status = 200) => json(body, status, req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return respond({ error: "Méthode non autorisée" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return respond({ error: "Requête invalide" }, 400);
  }

  const action = String(body.action || "");

  try {
    if (action === "availability") {
      const listingId = String(body.listing_id || ""), from = body.from, to = body.to;
      if (!listingId || !validIsoDate(from) || !validIsoDate(to) || String(to) <= String(from)) return respond({ error: "Période invalide" }, 400);
      const requestedDays = (Date.parse(String(to) + "T00:00:00Z") - Date.parse(String(from) + "T00:00:00Z")) / 86400000;
      if (!Number.isFinite(requestedDays) || requestedDays > 400) return respond({ error: "La période demandée est trop longue." }, 400);
      const authHeader = req.headers.get("Authorization") || "";
      if (authHeader.startsWith("Bearer ")) {
        const auth = await getManager(req);
        if (auth.error || !auth.user) return respond({ error: auth.error || "Non autorisé" }, 401);
        const { data: listing, error: listingError } = await service.from("public_listings").select("user_id,apartment_id").eq("id", listingId).maybeSingle();
        if (listingError || !listing || listing.user_id !== auth.user.id) return respond({ error: "Aperçu non autorisé" }, 403);
        const { data: bookings, error: bookingsError } = await service
          .from("bookings")
          .select("data")
          .eq("user_id", auth.user.id)
          .eq("deleted", false)
          .eq("data->>apartmentId", String(listing.apartment_id))
          .in("data->>status", ["indisponible", "option", "arrhes", "paye"])
          .lt("data->>checkin", String(to))
          .gt("data->>checkout", String(from));
        if (bookingsError) return respond({ error: "Impossible de lire le calendrier Planning" }, 500);
        const ranges = (bookings || []).flatMap(row => {
          const d = row.data || {}, start = String(d.checkin || ""), end = String(d.checkout || "");
          return validIsoDate(start) && validIsoDate(end) && start < String(to) && end > String(from)
            ? [{ start, end, kind: "booking" }]
            : [];
        });
        const { data: requests, error: requestsError } = await service.from("public_booking_requests").select("checkin,checkout").eq("owner_user_id", auth.user.id).eq("apartment_id", listing.apartment_id).eq("status", "pending").gt("expires_at", new Date().toISOString()).lt("checkin", String(to)).gt("checkout", String(from));
        if (requestsError) return respond({ error: "Impossible de lire les demandes en attente" }, 500);
        (requests || []).forEach(r => ranges.push({ start: r.checkin, end: r.checkout, kind: "request" }));
        return respond({ ok: true, ranges });
      }
      // Limitation persistante par IP hachée et logement pour les consultations publiques.
      const clientIp = req.headers.get("cf-connecting-ip")?.trim() || "";
      // Ne jamais utiliser x-real-ip / x-forwarded-for fournis ou modifiables par le client.
      if (!clientIp || clientIp.includes(",") || clientIp.length > 64) {
        return respond({ error: "Protection anti-abus momentanément indisponible." }, 503);
      }
      const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY") || "";
      const turnstileToken = String(body.turnstile_token || "").trim();
      if (turnstileSecret) {
        if (!turnstileToken || turnstileToken.length > 2048) {
          return respond({ error: "Veuillez confirmer que vous n’êtes pas un robot." }, 400);
        }
        const form = new URLSearchParams({ secret: turnstileSecret, response: turnstileToken, remoteip: clientIp });
        let verification: any;
        try {
          const verifyResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: form,
            signal: AbortSignal.timeout(8000),
          });
          verification = await verifyResponse.json();
          if (!verifyResponse.ok || verification?.success !== true) {
            return respond({ error: "La vérification anti-robot a échoué. Réessayez." }, 400);
          }
        } catch {
          return respond({ error: "La vérification anti-robot est momentanément indisponible." }, 503);
        }
      }
      const ipHash = await hashClientIp(clientIp);
      const { data: rateLimit, error: rateLimitError } = await service.rpc(
        "consume_public_listing_availability_rate_limit",
        { p_ip_hash: ipHash, p_listing_id: listingId },
      );
      if (rateLimitError) {
        console.error("Limitation des consultations indisponible.", rateLimitError.message);
        return respond({ error: "La vérification des disponibilités est momentanément indisponible." }, 503);
      }
      if (rateLimit?.allowed !== true) {
        return respond({
          error: "Trop de consultations rapprochées. Réessayez un peu plus tard.",
          retry_after_seconds: Number(rateLimit?.retry_after_seconds) || 900,
        }, 429);
      }

      const { data, error } = await service.rpc("get_public_listing_availability", { p_listing_id: listingId, p_from: from, p_to: to });
      if (error) {
        console.error("Lecture des disponibilités publiques impossible.", error);
        return respond({ error: "Impossible de vérifier les disponibilités pour le moment." }, 400);
      }
      return respond({ ok: true, ...(data || { ranges: [] }) });
    }

    if (action === "create_request") {
      // Honeypot : les robots reçoivent une fausse confirmation sans créer de demande ni consommer de quota.
      if (String(body.website || "").trim()) return respond({ ok: true, status: "pending" });
      const listingId = String(body.listing_id || "");
      const checkin = body.checkin;
      const checkout = body.checkout;
      if (!listingId) return respond({ error: "Logement invalide" }, 400);
      if (!validIsoDate(checkin) || !validIsoDate(checkout) || String(checkout) <= String(checkin)) {
        return respond({ error: "Dates invalides" }, 400);
      }

      // Hachage de l'adresse IP : aucune adresse IP brute n'est conservée.
      const clientIp = req.headers.get("cf-connecting-ip")?.trim() || "";
      // Ne jamais utiliser x-real-ip / x-forwarded-for fournis ou modifiables par le client.
      if (!clientIp || clientIp.includes(",") || clientIp.length > 64) {
        return respond({ error: "Protection anti-abus momentanément indisponible." }, 503);
      }
      const ipHash = await hashClientIp(clientIp);

      // La vérification du quota et la création sont regroupées dans une seule transaction SQL.
      // Les demandes rejetées pour dates, disponibilité ou coordonnées invalides ne consomment pas le quota.
      const { data, error } = await service.rpc("submit_public_booking_request", {
        p_ip_hash: ipHash,
        p_listing_id: listingId,
        p_guest_name: String(body.guest_name || "").slice(0, 160),
        p_guest_email: String(body.guest_email || "").slice(0, 254),
        p_guest_phone: String(body.guest_phone || "").slice(0, 50),
        p_checkin: checkin,
        p_checkout: checkout,
        p_adults: Math.max(1, Math.min(20, Number(body.adults) || 1)),
        p_children: Math.max(0, Math.min(20, Number(body.children) || 0)),
        p_babies: Math.max(0, Math.min(20, Number(body.babies) || 0)),
        p_message: String(body.message || "").slice(0, 2000),
      });
      if (error) {
        console.error("Création de demande impossible.", error.message);
        return respond({ error: "Impossible d'enregistrer la demande pour le moment." }, 503);
      }
      if (data?.rate_limited) {
        return respond({
          error: "Trop de demandes ont été envoyées. Réessayez un peu plus tard.",
          retry_after_seconds: Number(data.retry_after_seconds) || 900,
        }, 429);
      }
      if (data?.error) {
        console.warn("Demande publique refusée par la validation métier.", { code: "PUBLIC_BOOKING_REQUEST_REJECTED" });
        return respond({ error: "Cette demande ne peut pas être enregistrée. Vérifiez les dates et les disponibilités." }, 409);
      }
      return respond(data || { ok: true, status: "pending" });
    }

    if (action === "manager_list" || action === "manager_decide") {
      const auth = await getManager(req);
      if (auth.error || !auth.user) return respond({ error: auth.error || "Non autorisé" }, 401);

      if (action === "manager_list") {
        const { data, error } = await service.rpc("list_manager_public_booking_requests", {
          p_actor_user_id: auth.user.id,
        });
        if (error) return respond({ error: "Impossible de charger les demandes" }, 500);
        return respond({ ok: true, requests: data || [] });
      }

      const requestId = String(body.request_id || "");
      const decision = String(body.decision || "");
      if (!requestId || !["accept", "reject"].includes(decision)) {
        return respond({ error: "Décision invalide" }, 400);
      }
      const { data, error } = await service.rpc("decide_public_booking_request", {
        p_request_id: requestId,
        p_actor_user_id: auth.user.id,
        p_action: decision,
        p_decision_note: String(body.decision_note || "").slice(0, 1000),
      });
      if (error) {
        console.error("Décision sur une demande publique impossible.", error);
        return respond({ error: "Impossible d’enregistrer cette décision pour le moment." }, 409);
      }
      return respond(data || { ok: true });
    }

    return respond({ error: "Action inconnue" }, 400);
  } catch (error) {
    console.error("Erreur inattendue dans public-booking-requests.", error);
    return respond({ error: "Une erreur est survenue. Veuillez réessayer ultérieurement." }, 500);
  }
});
