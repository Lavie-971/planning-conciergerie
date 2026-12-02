import { GROQ_SYSTEM_PROMPT, SYSTEM_PROMPT } from "./prompts.ts";

function isAllowedOrigin(origin: string) {
  const configured = typeof Deno !== "undefined"
    ? (Deno.env.get("PUBLIC_SITE_ALLOWED_ORIGINS") || "")
    : "";
  return origin === "https://lavie-971.github.io"
    || configured.split(",").map((value) => value.trim()).filter(Boolean).includes(origin);
}
function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  return {
    ...(isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

// ---------------------------------------------------------------------------
// Réglages de latence
// ---------------------------------------------------------------------------
// Avant : 4 modèles x 2 essais x 3 s de délai, enchaînés l'un après l'autre
// (jusqu'à ~25 s avant le secours), puis un secours Groq qui échouait toujours
// (prompt de ~9 000 jetons pour un quota de 8 000 -> HTTP 413).
// Maintenant : le meilleur modèle part seul ; s'il n'a pas répondu au bout de
// HEDGE_DELAY_MS, le suivant part EN PARALLÈLE (sans annuler le premier) ; la
// première réponse valide gagne. Un échec franc déclenche aussitôt le suivant.
const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
];
const HEDGE_DELAY_MS = 2500;
const GEMINI_ATTEMPT_TIMEOUT_MS = 9000;
const GEMINI_TOTAL_BUDGET_MS = 10000;
const GROQ_TIMEOUT_MS = 8000;
const GROQ_MAX_CONTEXT_CHARS = 14000; // Conserve davantage de données sans dépasser le budget Groq.
const PERMANENT_STATUSES = new Set([401, 403]);

type Json = Record<string, unknown>;

export type ServiceRoleCredentials = { key: string; legacyJwt: boolean };

export function serviceRoleCredentials(
  env: Record<string, string | undefined>,
): ServiceRoleCredentials | null {
  const secretKeys = env.SUPABASE_SECRET_KEYS;
  if (secretKeys) {
    try {
      const parsed = JSON.parse(secretKeys) as Record<string, unknown>;
      if (typeof parsed.default === "string" && parsed.default.trim()) {
        return { key: parsed.default, legacyJwt: false };
      }
    } catch {
      // Continue with the single-key and legacy fallbacks.
    }
  }

  if (env.SUPABASE_SECRET_KEY) {
    return { key: env.SUPABASE_SECRET_KEY, legacyJwt: false };
  }
  if (env.SUPABASE_SERVICE_ROLE_KEY) {
    return { key: env.SUPABASE_SERVICE_ROLE_KEY, legacyJwt: true };
  }
  return null;
}

export function serviceRoleHeaders(credentials: ServiceRoleCredentials): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: credentials.key,
    "Content-Type": "application/json",
  };
  if (credentials.legacyJwt) {
    headers.Authorization = `Bearer ${credentials.key}`;
  }
  return headers;
}

type Attempt = { ok: true; value: Json } | { ok: false; status: number; reason: string };

// ---------------------------------------------------------------------------
// Schéma de réponse (identique à la version précédente)
// ---------------------------------------------------------------------------
const STR = { type: "STRING" };
const INT = { type: "INTEGER", nullable: true };
const NUM = { type: "NUMBER", nullable: true };
const BOOL = { type: "BOOLEAN", nullable: true };

const RESPONSE_PROPERTIES: Record<string, unknown> = {
  action: { type: "STRING", enum: ["create", "update", "delete", "unknown"] },
  objectType: { type: "STRING", enum: ["reservation", "agenda", "apartment", "unknown"] },
  apartmentName: STR,
  name: STR,
  owner: STR,
  propertyType: STR,
  commune: STR,
  bedroomCount: INT,
  maxGuests: INT,
  propertyAddress: STR,
  ownerPhone: STR,
  ownerEmail: STR,
  ownerAddress: STR,
  cleaningDurationMinutes: INT,
  client: STR,
  phone: STR,
  target: STR,
  startDate: STR,
  endDate: STR,
  startTime: STR,
  endTime: STR,
  adults: INT,
  children: INT,
  babies: INT,
  pricePerNight: NUM,
  total: NUM,
  commissionPercent: NUM,
  commissionAmount: NUM,
  depositAmount: NUM,
  checkinTime: STR,
  checkoutTime: STR,
  flightNumber: STR,
  flightTime: STR,
  invoice: BOOL,
  tenantAddress: STR,
  title: STR,
  notes: STR,
  services: {
    type: "ARRAY",
    items: {
      type: "OBJECT",
      properties: { label: STR, price: NUM },
      required: ["label", "price"],
    },
  },
  status: STR,
  source: STR,
  answer: STR,
  summary: STR,
  clarification: STR,
};
// status et source ne figuraient pas dans la liste "required" d'origine.
const RESPONSE_REQUIRED = Object.keys(RESPONSE_PROPERTIES).filter((k) => k !== "status" && k !== "source");

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------
/** Identifiant utilisateur lu dans le JWT. La signature est déjà vérifiée par
 *  la passerelle (verify_jwt = true) : on évite ainsi un aller-retour réseau
 *  vers /auth/v1/user avant chaque commande vocale. */

async function mfaSessionAllowed(supabaseUrl: string, anonKey: string, token: string): Promise<boolean> {
  let claims: Record<string, unknown>;
  try {
    const payload = token.split(".")[1];
    if (!payload) throw new Error("JWT payload absent");
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    claims = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("Session JWT invalide.");
  }
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: "GET",
    headers: { apikey: anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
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

export function jwtSubject(authorization: string): string | null {
  try {
    const token = authorization.replace(/^Bearer\s+/i, "");
    const payload = token.split(".")[1];
    if (!payload) return null;
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    const sub = claims?.sub;
    return typeof sub === "string" && /^[0-9a-f-]{36}$/i.test(sub) ? sub : null;
  } catch {
    return null;
  }
}

export function sanitizeAgendaDescription(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim()
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[contact masqué]")
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:0\d|[1-9]\d)(?:[\s.-]?\d{2}){4}/g, "[numéro masqué]")
    .replace(/https?:\/\/\S+/gi, "[lien masqué]")
    .slice(0, 400);
}
export function keepFields(items: unknown, allowed: string[], maxItems = 60): Json[] {
  return (Array.isArray(items) ? items : []).slice(0, maxItems).flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const source = item as Json;
    const clean: Json = {};
    for (const key of allowed) {
      const value = source[key];
      if (value !== undefined && value !== null && value !== "") clean[key] = value;
    }
    return Object.keys(clean).length ? [clean] : [];
  });
}

/** Détection de mots entiers compatible avec les accents (\b ne l'est pas :
 *  « arrivée » ou « payé » n'étaient jamais reconnus). Un « * » final = préfixe. */
export function matcher(text: string) {
  return (words: string[]) => {
    const alternatives = words.map((w) => w.endsWith("*") ? w.slice(0, -1) + "\\p{L}*" : w).join("|");
    return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{N}])`, "u").test(text);
  };
}

/** Sélectionne les sections de données nécessaires à la question.
 * Une demande de ménage doit voir l'Agenda ET les départs de réservation.
 */
export function selectContextForVoiceRequest(phrase: string, contexte: Json): Json {
  const has = matcher(phrase.toLocaleLowerCase("fr"));
  const demandeGlobale = has(["ensemble", "bilan", "récapitulatif", "récap", "statistique", "statistiques", "activité", "global", "globalement"]);
  const demandeReservation = has(["réservation", "réservations", "réserve", "réserver", "client", "voyageur", "voyageurs", "arrivée", "arrivées", "départ", "départs", "séjour", "séjours", "nuitée", "nuitées", "paiement", "payé", "acompte", "commission", "facture", "annul*", "plateforme", "revenu", "revenus", "chiffre d'affaires", "recette", "recettes", "encaissé", "encaissée", "gagné", "gagnés"]);
  const demandeAgenda = has(["agenda", "calendrier", "tâche", "tâches", "ménage", "ménages", "nettoyage", "intervention", "rendez-vous", "événement", "événements", "maintenance", "travaux", "visite", "passage", "planning", "départ", "départs"]);
  const demandeLogement = has(["logement", "logements", "appartement", "appartements", "villa", "maison", "studio", "propriétaire", "propriétaires", "adresse", "capacité", "chambre", "chambres", "couchages", "commission"]);
  const demandePlanningMixte = has(["planning", "calendrier"]);
  const demandeCiblee = demandeReservation || demandeAgenda || demandeLogement;
  return {
    dateDuJour: contexte.dateDuJour,
    logements: demandeGlobale || demandeLogement || demandeReservation || demandeAgenda || !demandeCiblee ? contexte.logements : [],
    reservations: demandeGlobale || demandeReservation || demandePlanningMixte || demandeAgenda || !demandeCiblee ? contexte.reservations : [],
    agenda: demandeGlobale || demandeAgenda || !demandeCiblee ? contexte.agenda : [],
    statuts: demandeGlobale || demandeReservation || demandeAgenda || !demandeCiblee ? contexte.statuts : [],
    origines: demandeGlobale || demandeReservation || !demandeCiblee ? contexte.origines : [],
  };
}

function parseJsonObject(text: string): Json | null {
  const clean = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    const parsed = JSON.parse(clean);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Json : null;
  } catch {
    return null;
  }
}

/** Contrôle déterministe avant d'autoriser une action issue de l'IA. */
export function validateVoiceResult(result: Json, context: Json): string | null {
  const fail = (message: string) => message;
  const action = String(result.action || "unknown");
  const type = String(result.objectType || "unknown");
  if (!["create", "update", "delete", "unknown"].includes(action)) return fail("Je n'ai pas compris l'action demandée. Peux-tu la reformuler ?");
  if (!["reservation", "agenda", "apartment", "unknown"].includes(type)) return fail("Je n'ai pas identifié l'élément concerné. Peux-tu préciser ?");
  if (action === "unknown" || type === "unknown") return null;

  const validDate = (value: unknown) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  };
  for (const key of ["startDate", "endDate"]) {
    if (result[key] && !validDate(result[key])) return fail("La date reconnue n'est pas certaine. Peux-tu la redire avec le jour, le mois et l'année ?");
  }
  if (result.startDate && result.endDate && String(result.endDate) < String(result.startDate)) {
    return fail("La date de départ semble antérieure à la date d'arrivée. Peux-tu confirmer les deux dates ?");
  }
  for (const key of ["startTime", "endTime", "checkinTime", "checkoutTime", "flightTime"]) {
    if (result[key] && (typeof result[key] !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(result[key])))) {
      return fail("Une heure n'a pas été reconnue avec assez de précision. Peux-tu la confirmer ?");
    }
  }
  const ranges: Record<string, [number, number]> = {
    adults: [0, 50], children: [0, 50], babies: [0, 50],
    pricePerNight: [0, 10000000], total: [0, 10000000],
    commissionPercent: [0, 100], commissionAmount: [0, 10000000],
    depositAmount: [0, 10000000], bedroomCount: [0, 100],
    maxGuests: [0, 500], cleaningDurationMinutes: [0, 1440],
  };
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = result[key];
    if (value === null || value === undefined || value === "") continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      return fail("Une valeur reconnue paraît incohérente. Peux-tu la confirmer avant de continuer ?");
    }
  }
  const rows = (key: string) => Array.isArray(context[key]) ? context[key] as Json[] : [];
  const norm = (value: unknown) => String(value ?? "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
  const apartments = rows("logements");
  if (result.apartmentName && !apartments.some((a) => norm(a.name || a.apartmentName) === norm(result.apartmentName))) {
    return fail("Je ne retrouve pas exactement ce logement dans tes logements. Peux-tu confirmer son nom ?");
  }
  if (type === "reservation" && (action === "update" || action === "delete")) {
    const target = rows("reservations").find((b) => String(b.id) === String(result.target || ""));
    if (!target) return fail("Je ne peux pas identifier avec certitude la réservation. Précise le nom du client et le logement.");
    if (result.client && norm(result.client) !== norm(target.client)) {
      return fail("Le nom reconnu ne correspond pas au client de la réservation ciblée. Confirme le bon client.");
    }
  }
  if (type === "agenda" && (action === "update" || action === "delete")) {
    if (!rows("agenda").some((e) => String(e.id) === String(result.target || ""))) {
      return fail("Je ne retrouve pas avec certitude l'événement Agenda. Précise son titre et sa date.");
    }
  }
  if (type === "apartment" && (action === "update" || action === "delete")) {
    if (!apartments.some((a) => String(a.id) === String(result.target || ""))) {
      return fail("Je ne retrouve pas avec certitude le logement à modifier. Précise son nom exact.");
    }
  }
  const allowed = (values: unknown, value: unknown) => {
    if (!value) return true;
    const keys = (Array.isArray(values) ? values : []).map((v) =>
      typeof v === "string" ? v : v && typeof v === "object" ? String((v as Json).key || "") : ""
    ).filter(Boolean);
    return keys.includes(String(value));
  };
  if (!allowed(context.statuts, result.status)) return fail("Ce statut ne correspond à aucun statut disponible. Peux-tu préciser lequel ?");
  if (!allowed(context.origines, result.source)) return fail("Cette origine ne correspond à aucune plateforme disponible. Peux-tu préciser ?");
  if (result.services !== undefined && result.services !== null) {
    if (!Array.isArray(result.services)) return fail("Je n'ai pas compris les prestations demandées. Peux-tu les redire ?");
    for (const service of result.services) {
      if (!service || typeof service !== "object" || !String((service as Json).label || "").trim()) return fail("Le nom d'une prestation n'est pas clair. Peux-tu le préciser ?");
      const price = (service as Json).price;
      if (price !== null && price !== undefined && (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 10000000)) return fail("Le prix d'une prestation semble incorrect. Peux-tu le confirmer ?");
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Gemini : course entre modèles
// ---------------------------------------------------------------------------
async function callGemini(model: string, apiKey: string, body: string, signal: AbortSignal): Promise<Attempt> {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body,
        signal,
      },
    );
    if (!response.ok) {
      try { await response.body?.cancel(); } catch { /* ignoré */ }
      return { ok: false, status: response.status, reason: `HTTP ${response.status}` };
    }
    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("");
    if (!text) return { ok: false, status: 0, reason: "réponse vide" };
    const parsed = parseJsonObject(text);
    if (!parsed) return { ok: false, status: 0, reason: "JSON illisible" };
    return { ok: true, value: parsed };
  } catch (error) {
    const name = (error as { name?: string })?.name;
    const aborted = name === "AbortError" || name === "TimeoutError";
    return { ok: false, status: 0, reason: aborted ? "délai dépassé" : String((error as Error)?.message || error) };
  }
}

export function raceGemini(
  models: string[],
  apiKey: string,
  body: string,
  opts = { hedgeMs: HEDGE_DELAY_MS, attemptMs: GEMINI_ATTEMPT_TIMEOUT_MS, totalMs: GEMINI_TOTAL_BUDGET_MS },
): Promise<{ value: Json; model: string } | null> {
  return new Promise((resolve) => {
    const controllers: AbortController[] = [];
    const failures: string[] = [];
    let index = 0;
    let pending = 0;
    let finished = false;
    let stopLaunching = false;
    let hedgeTimer: ReturnType<typeof setTimeout> | undefined;

    const finish = (value: { value: Json; model: string } | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(hedgeTimer);
      clearTimeout(budgetTimer);
      for (const controller of controllers) controller.abort();
      if (!value) console.error("Gemini indisponible :", failures.join(" | ") || "aucune tentative");
      resolve(value);
    };
    const budgetTimer = setTimeout(() => finish(null), opts.totalMs);

    const launch = () => {
      if (finished || stopLaunching || index >= models.length) return;
      const model = models[index++];
      pending++;
      const controller = new AbortController();
      controllers.push(controller);
      const timer = setTimeout(() => controller.abort(), opts.attemptMs);
      const startedAt = Date.now();
      callGemini(model, apiKey, body, controller.signal)
        .then((attempt) => {
          if (finished) return;
          if (attempt.ok) {
            console.log(`Gemini ${model} : ${Date.now() - startedAt} ms`);
            finish({ value: attempt.value, model });
            return;
          }
          failures.push(`${model} ${attempt.reason} (${Date.now() - startedAt} ms)`);
          if (PERMANENT_STATUSES.has(attempt.status)) stopLaunching = true;
        })
        .finally(() => {
          clearTimeout(timer);
          pending--;
          if (finished) return;
          if (!stopLaunching && index < models.length) launch(); // échec -> modèle suivant tout de suite
          else if (pending === 0) finish(null);
        });
      clearTimeout(hedgeTimer);
      if (index < models.length) hedgeTimer = setTimeout(launch, opts.hedgeMs); // lent -> le suivant part en parallèle
    };
    launch();
  });
}

// ---------------------------------------------------------------------------
// Groq : secours indépendant de Google (prompt compact)
// ---------------------------------------------------------------------------
export function buildGroqContext(contexte: Json): string {
  const fields: Record<string, string[]> = {
    logements: ["id", "name", "apartmentName", "owner", "propertyType", "commune", "bedroomCount", "maxGuests", "cleaningDurationMinutes", "commissionPercent"],
    reservations: ["id", "apartment_id", "apartmentId", "apartmentName", "client", "checkin", "checkout", "startDate", "endDate", "adults", "children", "babies", "status", "source", "total", "pricePerNight", "commissionPercent", "services"],
    agenda: ["id", "title", "description", "startDate", "endDate", "startTime", "endTime", "start_at", "end_at", "apartmentName", "apartment_id"],
  };
  const compact = (items: unknown, allowed: string[]) =>
    (Array.isArray(items) ? items : []).flatMap((value) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return [];
      const obj = value as Json;
      const result: Json = {};
      for (const key of allowed) {
        if (obj[key] !== undefined && obj[key] !== null && obj[key] !== "") result[key] = obj[key];
      }
      return Object.keys(result).length ? [result] : [];
    });
  const ctx: Record<string, unknown> = {
    dateDuJour: contexte.dateDuJour,
    logements: compact(contexte.logements, fields.logements),
    reservations: compact(contexte.reservations, fields.reservations),
    agenda: compact(contexte.agenda, fields.agenda),
    statuts: contexte.statuts,
    origines: contexte.origines,
  };
  const totals = {
    logements: (ctx.logements as unknown[]).length,
    reservations: (ctx.reservations as unknown[]).length,
    agenda: (ctx.agenda as unknown[]).length,
  };
  // Si une réduction est indispensable, échantillonne toute la liste :
  // ne conserve pas seulement le début (souvent les séjours proches d'aujourd'hui).
  const sampleEvenly = (items: unknown[], count: number): unknown[] => {
    if (count >= items.length) return items;
    if (count <= 1) return items.length ? [items[0]] : [];
    const selected = new Set<number>();
    for (let i = 0; i < count; i++) {
      selected.add(Math.round(i * (items.length - 1) / (count - 1)));
    }
    return [...selected].sort((a, b) => a - b).map((index) => items[index]);
  };
  let json = JSON.stringify(ctx);
  while (json.length > GROQ_MAX_CONTEXT_CHARS) {
    const key = (["agenda", "logements", "reservations"] as const)
      .filter((k) => (ctx[k] as unknown[]).length > 1)
      .sort((a, b) => (ctx[b] as unknown[]).length - (ctx[a] as unknown[]).length)[0];
    if (!key) break;
    const items = ctx[key] as unknown[];
    const nextCount = Math.max(1, Math.floor(items.length * 0.8));
    if (nextCount === items.length) break;
    ctx[key] = sampleEvenly(items, nextCount);
    json = JSON.stringify(ctx);
  }
  const included = {
    logements: (ctx.logements as unknown[]).length,
    reservations: (ctx.reservations as unknown[]).length,
    agenda: (ctx.agenda as unknown[]).length,
  };
  ctx.couverture = Object.fromEntries(
    Object.keys(totals).map((key) => [key, {
      total: totals[key as keyof typeof totals],
      inclus: included[key as keyof typeof included],
      tronque: totals[key as keyof typeof totals] > included[key as keyof typeof included],
    }]),
  );
  return JSON.stringify(ctx);
}

async function callGroq(groqApiKey: string, contexte: Json, phrase: string, readOnly = false): Promise<Json | null> {
  const userContent =
    `${readOnly ? "MODE CONSULTATION STRICTEMENT EN LECTURE SEULE : réponds dans answer, action=unknown et objectType=unknown. N'effectue aucune création, modification ou suppression. Si les données ne suffisent pas, dis-le sans inventer.\\n\\n" : ""}Date du jour : ${String(contexte.dateDuJour || "non précisée")}.\n\nDonnées existantes :\n${buildGroqContext(contexte)}\n\nDemande dictée :\n${JSON.stringify(phrase)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);
  const startedAt = Date.now();
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${groqApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [
          { role: "system", content: GROQ_SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
        reasoning_effort: "low",
        max_completion_tokens: 1500,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const errorText = await response.text();
      console.error("Erreur Groq HTTP", response.status, errorText.slice(0, 300));
      return null;
    }
    const data = await response.json();
    const text = data.choices?.[0]?.message?.content;
    const parsed = typeof text === "string" ? parseJsonObject(text) : null;
    if (!parsed) {
      console.error("Groq n'a pas retourné de JSON exploitable.");
      return null;
    }
    console.log(`Groq : ${Date.now() - startedAt} ms`);
    return parsed;
  } catch (error) {
    console.error("Échec du secours Groq :", error instanceof Error ? error.message : String(error));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Fonction HTTP
// ---------------------------------------------------------------------------
export async function handler(req: Request): Promise<Response> {
  const responseCorsHeaders = corsHeaders(req);
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...responseCorsHeaders, "Content-Type": "application/json" },
    });

  const origin = req.headers.get("Origin") || "";
  if (origin && !isAllowedOrigin(origin)) return json({ error: "Origine non autorisée." }, 403);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: responseCorsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Méthode non autorisée." }, 405);
  }

  // verify_jwt valide le JWT ; seul un compte explicitement approuvé peut utiliser l'assistant.
  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) {
    return json({ error: "Authentification requise." }, 401);
  }
  const userId = jwtSubject(authorization);
  const token = authorization.replace(/^Bearer\\s+/i, "");
  if (!userId) {
    return json({ error: "Session invalide. Reconnecte-toi." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceCredentials = serviceRoleCredentials({
    SUPABASE_SECRET_KEYS: Deno.env.get("SUPABASE_SECRET_KEYS"),
    SUPABASE_SECRET_KEY: Deno.env.get("SUPABASE_SECRET_KEY"),
    SUPABASE_SERVICE_ROLE_KEY: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  });
  if (!supabaseUrl || !supabaseKey || !serviceCredentials) {
    console.error("Configuration Supabase absente pour voice-assistant.");
    return json({ error: "Service momentanément indisponible." }, 503);
  }
  // Les commandes vocales peuvent lire et modifier les données privées : MFA si facteur vérifié.
  try {
    if (!await mfaSessionAllowed(supabaseUrl, supabaseKey, token)) {
      return json({ error: "Veuillez confirmer votre authentification à deux facteurs." }, 403);
    }
  } catch (mfaError) {
    console.error("Vérification MFA voice-assistant impossible.", mfaError);
    return json({ error: "Vérification multifacteur impossible." }, 503);
  }


  try {
    const profileResponse = await fetch(
      `${supabaseUrl}/rest/v1/user_profiles?select=status&user_id=eq.${encodeURIComponent(userId)}`,
      {
        headers: { apikey: supabaseKey, Authorization: authorization },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (profileResponse.status === 401) {
      return json({ error: "Session invalide. Reconnecte-toi." }, 401);
    }
    if (!profileResponse.ok) {
      console.error("Vérification du statut du compte impossible.", profileResponse.status);
      return json({ error: "Impossible de vérifier les autorisations du compte." }, 503);
    }
    const profiles = await profileResponse.json();
    if (!Array.isArray(profiles) || profiles[0]?.status !== "approved") {
      return json({ error: "Ton compte n'est pas autorisé à utiliser l'assistant vocal." }, 403);
    }
  } catch (authError) {
    console.error("Échec de la vérification du compte voice-assistant.", authError);
    return json({ error: "Vérification du compte momentanément indisponible." }, 503);
  }

  try {
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const groqKey = Deno.env.get("GROQ_API_KEY");
    if (!geminiKey && !groqKey) {
      return json({ error: "Aucune clé d'interprétation n'est configurée." }, 500);
    }

    let body: Json;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Requête invalide." }, 400);
    }
    const phrase = String(body.phrase || "").trim();
    const readOnly = body.readOnly === true;
    if (!phrase || phrase.length > 2000) {
      return json({ error: "La phrase est vide ou trop longue." }, 400);
    }

    // Limitation persistante par compte approuvé avant tout appel à un fournisseur IA.
    const rateLimitResponse = await fetch(
      `${supabaseUrl}/rest/v1/rpc/consume_voice_assistant_rate_limit_for_user`,
      {
        method: "POST",
        headers: serviceRoleHeaders(serviceCredentials),
        body: JSON.stringify({ p_user_id: userId }),
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!rateLimitResponse.ok) {
      console.error("Limitation voice-assistant indisponible.", rateLimitResponse.status);
      return json({ error: "Le service vocal est momentanément indisponible. Réessaie dans quelques instants." }, 503);
    }
    const rateLimit = await rateLimitResponse.json();
    if (typeof rateLimit?.allowed !== "boolean") {
      console.error("Réponse de limitation voice-assistant invalide.");
      return json({ error: "Le service vocal est momentanément indisponible." }, 503);
    }
    if (!rateLimit.allowed) {
      return json({
        error: "Tu as atteint la limite temporaire de demandes vocales. Réessaie un peu plus tard.",
        code: "VOICE_RATE_LIMITED",
        retry_after_seconds: Number(rateLimit.retry_after_seconds) || 900,
      }, 429);
    }

    // Réduction stricte des données envoyées aux fournisseurs IA.
    // Les coordonnées structurées, adresses des propriétaires et numéros de vol
    // sont exclus. Les descriptions Agenda sont limitées et nettoyées avant envoi.
    const contexte = {
      dateDuJour: String(body.today || "").slice(0, 10),
      logements: keepFields(body.apartments, [
        "id", "name", "apartmentName", "propertyType", "commune", "location",
        "bedroomCount", "maxGuests", "cleaningDurationMinutes", "commissionPercent",
      ]),
      reservations: keepFields(body.bookings, [
        "id", "apartmentId", "apartment_id", "apartmentName", "client",
        "checkin", "checkout", "startDate", "endDate", "adults", "children",
        "babies", "status", "source", "total", "pricePerNight",
        "commissionPercent", "commissionAmount", "depositAmount",
        "checkinTime", "checkoutTime", "invoice", "title", "services",
      ], 100).map((booking) => {
        const rawServices = Array.isArray(booking.services) ? booking.services.slice(0, 20) : [];
        const services = rawServices.flatMap((service) => {
          if (!service || typeof service !== "object" || Array.isArray(service)) return [];
          const item = service as Json;
          const label = typeof item.label === "string" ? item.label.trim().slice(0, 120) : "";
          if (!label) return [];
          const price = typeof item.price === "number" && Number.isFinite(item.price) ? item.price : null;
          return [{ label, price }];
        });
        const apartmentId = String(booking.apartmentId || booking.apartment_id || "");
        const apartment = (Array.isArray(body.apartments) ? body.apartments : []).find((item) =>
          item && typeof item === "object" && String((item as Json).id || "") === apartmentId
        ) as Json | undefined;
        const apartmentName = typeof booking.apartmentName === "string" && booking.apartmentName.trim()
          ? booking.apartmentName.trim().slice(0, 120)
          : typeof apartment?.name === "string" ? apartment.name.trim().slice(0, 120) : "";
        return { ...booking, apartmentName, services };
      }),
      // start_at / end_at / category : champs réellement envoyés par l'application
      // (ils étaient supprimés, l'IA ne voyait donc aucune date d'agenda).
      agenda: keepFields(body.agenda, [
        "id", "title", "description", "startDate", "endDate", "startTime", "endTime",
        "start_at", "end_at", "category", "apartmentName", "apartment_id",
      ]).map((event) => {
        const apartmentId = String(event.apartment_id || "");
        const apartment = (Array.isArray(body.apartments) ? body.apartments : []).find((item) =>
          item && typeof item === "object" && String((item as Json).id || "") === apartmentId
        ) as Json | undefined;
        const apartmentName = typeof event.apartmentName === "string" && event.apartmentName.trim()
          ? event.apartmentName.trim().slice(0, 120)
          : typeof apartment?.name === "string" ? apartment.name.trim().slice(0, 120) : "";
        const description = sanitizeAgendaDescription(event.description);
        return { ...event, apartmentName, ...(description ? { description } : {}) };
      }),
      statuts: (Array.isArray(body.statuses) ? body.statuses : []).slice(0, 40),
      origines: (Array.isArray(body.sources) ? body.sources : []).slice(0, 40),
    };

    // Une demande de ménage doit croiser les événements Agenda et les départs.
    const contextePourDemande = selectContextForVoiceRequest(phrase, contexte);

    const userPrompt =
      `${readOnly ? "MODE CONSULTATION STRICTEMENT EN LECTURE SEULE : réponds à la question en français dans answer, action=unknown et objectType=unknown. N'interprète jamais cette demande comme une création, modification ou suppression. Si les données fournies ne suffisent pas, indique-le clairement sans inventer.\\n\\n" : ""}Date du jour : ${contexte.dateDuJour || "non précisée"}.\n\nDonnées existantes :\n${JSON.stringify(contextePourDemande)}\n\nDemande dictée :\n${JSON.stringify(phrase)}`;

    let interpretedResult: Json | null = null;
    let providerUsed = "";
    const startedAt = Date.now();

    if (geminiKey) {
      const geminiBody = JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: { type: "OBJECT", properties: RESPONSE_PROPERTIES, required: RESPONSE_REQUIRED },
        },
      });
      const winner = await raceGemini(GEMINI_MODELS, geminiKey, geminiBody);
      if (winner) {
        interpretedResult = winner.value;
        providerUsed = `Gemini (${winner.model})`;
      }
    }

    // Secours indépendant de Google : Groq n'est appelé que si Gemini échoue.
    if (interpretedResult === null && groqKey) {
      interpretedResult = await callGroq(groqKey, contextePourDemande, phrase, readOnly);
      if (interpretedResult) providerUsed = "Groq";
    }

    if (interpretedResult === null) {
      console.error("Aucun fournisseur IA n'a pu interpréter la demande.");
      return json({
        error: "Les services d'interprétation sont momentanément indisponibles. Réessaie dans quelques instants.",
        code: "AI_SERVICE_UNAVAILABLE",
      }, 503);
    }

    const validationIssue = validateVoiceResult(interpretedResult, contexte);
    if (validationIssue) {
      console.warn("Interprétation vocale mise en attente par validation :", validationIssue);
      interpretedResult = { action: "unknown", objectType: "unknown", answer: "", clarification: validationIssue };
    }

    if (readOnly) {
      // Défense en profondeur : une réponse IA mal classée ne devient jamais une écriture.
      interpretedResult.action = "unknown";
      interpretedResult.objectType = "unknown";
    }
    console.log(`Demande interprétée par ${providerUsed} en ${Date.now() - startedAt} ms (lecture seule: ${readOnly})`);
    return json({ result: interpretedResult });
  } catch (error) {
    console.error("Erreur voice-assistant :", error);
    return json({ error: "Impossible d'interpréter la commande vocale." }, 500);
  }
}

// Le point d'entrée n'est enregistré que dans l'environnement Deno (les tests importent ce module).
if (typeof Deno !== "undefined" && typeof Deno.serve === "function" && !Deno.env.get("VOICE_ASSISTANT_TEST")) {
  Deno.serve(handler);
}
