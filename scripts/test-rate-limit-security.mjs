import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const booking = readFileSync("supabase/functions/public-booking-requests/index.ts", "utf8");
const review = readFileSync("supabase/functions/submit-guest-review/index.ts", "utf8");
const reviewIssuer = readFileSync("supabase/functions/issue-guest-review/index.ts", "utf8");
const reviewPage = readFileSync("avis/avis.js", "utf8");

for (const [name, source] of [["réservation publique", booking], ["avis public", review]]) {
  assert.match(source, /name:\s*"HMAC",\s*hash:\s*"SHA-256"/, name + " doit utiliser HMAC-SHA-256");
  assert.match(source, /RATE_LIMIT_HMAC_SECRET/, name + " doit accepter un secret dédié");
  assert.doesNotMatch(source, /serviceKey\s*\+\s*["']:\s*["']\s*\+\s*clientIp/, name + " ne doit plus concaténer la clé service-role et l'IP");
}

assert.match(review, /const respond = \(body: unknown, status = 200\) => json\(body, status, req\)/);
assert.match(review, /const body = await req\.json\(\)/);
assert.doesNotMatch(review, /req\.respond\(\)/);
assert.doesNotMatch(review, /const respond = \(body: unknown, status = 200\) => respond\(/);
assert.match(reviewIssuer, /eligibleStatuses = new Set\(\["arrhes", "paye"\]\)/);
assert.match(reviewIssuer, /checkout > today/);
assert.match(reviewIssuer, /source\.includes\("ical"\)/);
assert.match(reviewIssuer, /reviewUrl\.hash = "token="/);
assert.doesNotMatch(reviewIssuer, /reviewUrl\.searchParams\.set\("token"/);
assert.match(reviewPage, /location\.hash/);

console.log("Sécurité HMAC et traitement des avis publics : OK");
