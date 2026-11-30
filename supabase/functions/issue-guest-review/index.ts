import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const hash = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  try {
    const authHeader = req.headers.get("Authorization") || "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    if (!jwt) return json({ error: "Connexion requise." }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
    const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
    if (authError || !authData.user) return json({ error: "Session invalide." }, 401);
    const body = await req.json();
    const bookingId = String(body.booking_id || "").trim();
    if (!bookingId || bookingId.length > 200) return json({ error: "Réservation invalide." }, 400);

    const admin = createClient(url, service, { auth: { persistSession: false } });
    const { data: profile, error: profileError } = await admin.from("user_profiles")
      .select("status").eq("user_id", authData.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.status !== "approved") return json({ error: "Compte non autorisé." }, 403);
    const { data: booking, error: bookingError } = await admin.from("bookings")
      .select("id,data").eq("id", bookingId).eq("user_id", authData.user.id).eq("deleted", false).maybeSingle();
    if (bookingError || !booking?.data) return json({ error: "Réservation introuvable pour ce compte." }, 404);

    const apartmentId = String(booking.data.apartmentId || "");
    if (!apartmentId) return json({ error: "Logement introuvable sur cette réservation." }, 400);
    const { data: listing, error: listingError } = await admin.from("public_listings")
      .select("id").eq("user_id", authData.user.id).eq("apartment_id", apartmentId).maybeSingle();
    if (listingError || !listing) return json({ error: "Aucune fiche publique n'est associée à ce logement." }, 404);

    const { data: existingReview, error: existingReviewError } = await admin.from("guest_reviews")
      .select("id").eq("user_id", authData.user.id).eq("booking_id", bookingId).maybeSingle();
    if (existingReviewError) throw existingReviewError;
    if (existingReview) return json({ error: "Un avis a déjà été enregistré pour ce séjour." }, 409);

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
    return json({ url: "https://lavie-971.github.io/planning-conciergerie/avis/?token=" + token });
  } catch (error) {
    console.error("issue-guest-review:", error);
    return json({ error: "Impossible de préparer le lien d'avis pour le moment." }, 500);
  }
});