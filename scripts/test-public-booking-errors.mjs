import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("supabase/functions/public-booking-requests/index.ts", "utf8");

assert.match(source, /console\.error\("Lecture des disponibilités publiques impossible\.", error\)/);
assert.match(source, /Impossible de vérifier les disponibilités pour le moment\./);
assert.match(source, /console\.error\("Décision sur une demande publique impossible\.", error\)/);
assert.match(source, /Impossible d’enregistrer cette décision pour le moment\./);
assert.match(source, /console\.error\("Erreur inattendue dans public-booking-requests\.", error\)/);
assert.match(source, /Une erreur est survenue\. Veuillez réessayer ultérieurement\./);
assert.match(source, /Trop de demandes ont été envoyées\. Réessayez un peu plus tard\./);
assert.match(source, /Cette demande ne peut pas être enregistrée\. Vérifiez les dates et les disponibilités\./);
assert.doesNotMatch(source, /respond\(\{\s*error:\s*error\.message/);
assert.doesNotMatch(source, /respond\(\{\s*error:\s*data\.error/);
assert.doesNotMatch(source, /error:\s*error instanceof Error\s*\?\s*error\.message/);

console.log("Sécurité des erreurs publiques : OK");
