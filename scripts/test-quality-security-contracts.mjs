import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const booking = readFileSync("supabase/functions/public-booking-requests/index.ts", "utf8");
const cron = readFileSync("supabase/functions/sync-calendars/index.ts", "utf8");
const cronAuth = readFileSync("supabase/functions/sync-calendars/auth.ts", "utf8");
const anonSql = readFileSync("scripts/check-anon-privileges.sql", "utf8");
const coreWorkflow = readFileSync(".github/workflows/core-contract-checks.yml", "utf8");
const ownerTest = readFileSync("scripts/check-owner-script.mjs", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const readme = readFileSync("README.md", "utf8");

// L'aperçu gestionnaire doit limiter les réservations dans Postgres,
// avant transfert vers l'Edge Function.
const managerPreview = booking.slice(
  booking.indexOf('if (authHeader.startsWith("Bearer "))'),
  booking.indexOf("// Limitation persistante par IP hachée"),
);
assert.match(managerPreview, /\.eq\("user_id",\s*auth\.user\.id\)/);
assert.match(managerPreview, /\.eq\("data->>apartmentId",\s*String\(listing\.apartment_id\)\)/);
assert.match(managerPreview, /\.in\("data->>status",\s*\[/);
assert.match(managerPreview, /\.lt\("data->>checkin",\s*String\(to\)\)/);
assert.match(managerPreview, /\.gt\("data->>checkout",\s*String\(from\)\)/);
assert.doesNotMatch(managerPreview, /\.select\("\*"/, "l'aperçu ne doit pas télécharger toutes les réservations");

// Les limites IP utilisent un HMAC avec un secret dédié (repli transitoire documenté).
assert.match(booking, /RATE_LIMIT_HMAC_SECRET/);
assert.match(booking, /name:\s*"HMAC",\s*hash:\s*"SHA-256"/);
assert.match(cron, /verify_calendar_sync_cron_secret/);
assert.match(cron, /claim_manual_calendar_sync/);
assert.match(cron, /x-cron-secret/);
assert.doesNotMatch(cron, /SUPABASE_SECRET_KEYS|CRON_SECRET_KEY/, "la synchronisation ne doit pas réutiliser le secret projet");
assert.match(cronAuth, /crypto\.subtle\.digest\("SHA-256"/);
assert.match(cronAuth, /difference\s*\|=\s*left\[index\]\s*\^\s*right\[index\]/);

// Le CI contrôle les privilèges réellement appliqués après les migrations.
assert.match(coreWorkflow, /scripts\/check-anon-privileges\.sql/);
assert.match(anonSql, /Unexpected functions executable by anon/);
assert.match(anonSql, /Unexpected direct write privileges for anon/);
assert.match(anonSql, /public\.owner_portal_get\(text,integer\)/);

// Les tests doivent suivre le script propriétaire référencé, sans nom codé en dur.
assert.match(ownerTest, /matchAll\(\/<script\\b/);
assert.doesNotMatch(ownerTest, /owner\.20261202-\d+\.js/);
assert.match(pkg.scripts.test, /test:voice/);
assert.match(pkg.scripts.test, /test:owner-script/);
assert.match(readme, /test:voice/);
assert.match(readme, /test:owner-script/);

console.log("Contrats qualité/sécurité : aperçu SQL filtré, HMAC, secret cron constant-time, droits anon et tests dynamiques OK.");
