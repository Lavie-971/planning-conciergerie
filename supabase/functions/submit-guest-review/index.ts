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
    const body = await req.json();
    const token = String(body.token || "").trim();
    const rating = Number(body.rating);
    const comment = String(body.comment || "").trim();
    if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: "Ce lien d'avis est invalide." }, 400);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return json({ error: "Choisis une note de 1 à 5 étoiles." }, 400);
    if (comment.length > 1500) return json({ error: "Le commentaire est trop long (1 500 caractères maximum)." }, 400);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const tokenHash = await hash(token);
    const { data, error } = await admin.rpc("submit_guest_review_atomic", {
      p_token_hash: tokenHash, p_rating: rating, p_comment: comment
    });
    if (error) throw error;
    if (data === "success") return json({ success: true, message: "Avis enregistré. Il sera visible après validation par votre hôte." });
    if (data === "already_reviewed") return json({ error: "Un avis a déjà été enregistré pour ce séjour." }, 409);
    if (data === "invalid_rating") return json({ error: "Choisis une note de 1 à 5 étoiles." }, 400);
    return json({ error: "Ce lien a déjà été utilisé ou a expiré. Contacte ton hôte pour obtenir un nouveau lien." }, 410);
  } catch (error) {
    console.error("submit-guest-review:", error);
    return json({ error: "Impossible d'enregistrer ton avis pour le moment." }, 500);
  }
});