import assert from "node:assert/strict";
import { jwtSubject, matcher, buildGroqContext, keepFields, selectContextForVoiceRequest, sanitizeAgendaDescription, serviceRoleCredentials, serviceRoleHeaders } from "./index.ts";
import { GROQ_SYSTEM_PROMPT, SYSTEM_PROMPT } from "./prompts.ts";

const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const uid = "11111111-2222-3333-4444-555555555555";
const token = encode({ alg: "ES256" }) + "." + encode({ sub: uid, role: "authenticated" }) + ".sig";

assert.equal(jwtSubject("Bearer " + token), uid);
assert.equal(jwtSubject("Bearer invalid"), null);

const secretCredentials = serviceRoleCredentials({
  SUPABASE_SECRET_KEYS: JSON.stringify({ default: "sb_secret_test" }),
  SUPABASE_SERVICE_ROLE_KEY: "legacy-jwt",
});
assert.deepEqual(secretCredentials, { key: "sb_secret_test", legacyJwt: false });
assert.deepEqual(serviceRoleHeaders(secretCredentials), {
  apikey: "sb_secret_test",
  "Content-Type": "application/json",
});
const legacyCredentials = serviceRoleCredentials({ SUPABASE_SERVICE_ROLE_KEY: "legacy-jwt" });
assert.deepEqual(legacyCredentials, { key: "legacy-jwt", legacyJwt: true });
assert.deepEqual(serviceRoleHeaders(legacyCredentials), {
  apikey: "legacy-jwt",
  "Content-Type": "application/json",
  Authorization: "Bearer legacy-jwt",
});
assert.equal(serviceRoleCredentials({}), null);

assert.ok(matcher("le client est arrivée hier et a payé")(["arrivée"]));
assert.ok(matcher("annule la résa de martin")(["annul*"]));
assert.ok(!matcher("ménagement")(["ménage"]));

assert.deepEqual(
  keepFields([{ id: 1, title: "Ménage", description: "Préparer les chambres", start_at: "2026-12-01T09:00", phone: "secret" }], ["id", "title", "description", "start_at"]),
  [{ id: 1, title: "Ménage", description: "Préparer les chambres", start_at: "2026-12-01T09:00" }]
);
assert.equal(
  sanitizeAgendaDescription("Préparer les chambres ; contact test@example.com ; 0690 12 34 56"),
  "Préparer les chambres ; contact [contact masqué] ; [numéro masqué]"
);
assert.ok(SYSTEM_PROMPT.includes("si le contexte et la formulation rendent la date future ou passée certaine"));
assert.ok(GROQ_SYSTEM_PROMPT.includes("si l'année manque et que le contexte ne permet pas de déterminer avec certitude si la date est passée ou future"));

const cleaningContext = selectContextForVoiceRequest("Quels ménages sont à faire cette semaine ?", {
  dateDuJour: "2026-11-30",
  logements: [{ id: "a1", name: "Villa Soleil" }],
  reservations: [{ id: "b1", apartmentId: "a1", checkout: "2026-12-02", status: "payé" }],
  agenda: [{ id: "e1", title: "Ménage", start_at: "2026-12-02T09:00:00", description: "Préparer les chambres" }],
  statuts: [{ key: "payé", label: "Payé" }],
  origines: [],
});
assert.equal(cleaningContext.reservations.length, 1, "une question ménage doit inclure les départs");
assert.equal(cleaningContext.agenda.length, 1, "une question ménage doit inclure l'Agenda");
assert.equal(cleaningContext.logements.length, 1, "une question ménage doit conserver les logements");

const reservations = Array.from({ length: 100 }, (_, i) => ({
  id: "b" + i, client: "Client " + i, checkin: "2026-12-01",
  checkout: "2026-12-05", status: "confirmee", total: 900
}));
const context = JSON.parse(buildGroqContext({
  dateDuJour: "2026-11-26",
  logements: [{ id: "a1", name: "Villa" }],
  reservations, agenda: [], statuts: [], origines: []
}));
assert.ok(JSON.stringify(context).length <= 14000);
assert.ok(context.reservations.length > 0);
assert.equal(context.reservations[0].id, "b0", "le début de la liste reste représenté");
assert.equal(context.reservations.at(-1).id, "b99", "les réservations lointaines en fin de liste restent représentées");
assert.equal(context.couverture.reservations.total, 100);
assert.equal(context.couverture.reservations.inclus, context.reservations.length);
assert.equal(context.couverture.reservations.tronque, context.reservations.length < 100);
assert.ok(GROQ_SYSTEM_PROMPT.length < 9000, "le prompt Groq doit rester compact");

console.log("Tests assistant vocal : 4 groupes de vérifications réussis.");
