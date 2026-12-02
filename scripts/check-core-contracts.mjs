import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const checks = [
  ["index.html", ["voiceCommandBtn", "agendaBtn", "addBookingBtn", "owner_portal_create_link", "owner_portal_revoke_link", "ownerSiteShareBackdrop", "FinancialCalculations.getCommissionMode"]],
  ["owner.html", ["owner_portal_get", "token", "FinancialCalculations.getCommissionMode"]],
  ["vacances-en-guadeloupe/index.html", ["public_listings_public", "public-booking-requests", "site="]],
];
for (const [file, markers] of checks) {
  const html = readFileSync(file, "utf8");
  // Les contrats applicatifs peuvent se trouver dans des scripts locaux extraits
  // du HTML. Les inclure évite les faux échecs après séparation des assets.
  const localScripts = [...html.matchAll(/<script[^>]*src\s*=\s*"([^"]+)"/gi)]
    .map(([, src]) => src)
    .filter(src => !/^(?:[a-z]+:)?\/\//i.test(src) && !src.startsWith("data:"))
    .map(src => resolve(dirname(file), decodeURIComponent(src.split(/[?#]/, 1)[0])))
    .filter(path => existsSync(path))
    .map(path => readFileSync(path, "utf8"));
  const source = [html, ...localScripts].join("\n");
  for (const marker of markers) {
    if (!source.includes(marker)) throw new Error(file + ": élément d’intégration absent: " + marker);
  }
  console.log("OK " + file + ": " + markers.length + " contrats d’intégration vérifiés (HTML + scripts locaux)");
}

const listSqlFiles = directory => readdirSync(directory).filter(file => {
  const version = file.slice(0, 14);
  return version.length === 14 && [...version].every(char => char >= "0" && char <= "9") && file.endsWith(".sql");
});
const migrationFiles = listSqlFiles("supabase/migrations");
const archiveDirectory = "supabase/migrations-archive/legacy";
const archivedFiles = existsSync(archiveDirectory) ? listSqlFiles(archiveDirectory) : [];
const isBaselineCandidate = archivedFiles.length > 0;
const historicalFiles = isBaselineCandidate ? archivedFiles : migrationFiles;
const ledger = readFileSync("supabase/MIGRATION_HISTORY.md", "utf8");
const ledgerRows = ledger.split("\n").filter(line => line.startsWith("| `"));
const ledgerVersions = ledgerRows.map(line => line.split("`")[1]);
const historicalVersions = historicalFiles.map(file => file.slice(0, 14));
const allVersions = isBaselineCandidate ? [...historicalVersions, ...migrationFiles.map(file => file.slice(0, 14))] : historicalVersions;

if (new Set(ledgerVersions).size !== ledgerVersions.length) {
  throw new Error("Le registre contient des versions de migration en doublon.");
}
if (new Set(allVersions).size !== allVersions.length) {
  throw new Error("Les dossiers actif et archive contiennent des versions de migration en doublon.");
}
if (historicalFiles.length !== ledgerRows.length) {
  throw new Error("Le nombre de migrations historiques ne correspond pas au registre Supabase.");
}
if (isBaselineCandidate) {
  const baseline = migrationFiles.find(file => /^20261130150000_baseline_current_application_schema\.sql$/.test(file));
  if (!baseline) {
    throw new Error("La baseline active 20261130150000 est absente.");
  }
  if (Number(baseline.slice(0, 14)) <= Math.max(...historicalVersions.map(Number))) {
    throw new Error("La version de baseline doit être postérieure à toutes les versions historiques.");
  }
  const followUpMigrations = migrationFiles.filter(file => file !== baseline);
  for (const file of followUpMigrations) {
    if (Number(file.slice(0, 14)) <= Number(baseline.slice(0, 14))) {
      throw new Error("Une migration complémentaire doit être postérieure à la baseline : " + file);
    }
  }
  const commissionMigration = followUpMigrations.find(file => /_owner_portal_commission_mode\.sql$/.test(file));
  if (!commissionMigration) {
    throw new Error("Migration de transmission du mode de commission au portail propriétaire absente.");
  }
  const commissionSql = readFileSync(resolve("supabase/migrations", commissionMigration), "utf8");
  if (!commissionSql.includes("'commissionMode', b.data->>'commissionMode'")) {
    throw new Error("La migration du portail propriétaire ne transmet pas commissionMode.");
  }
} else if (migrationFiles.length !== ledgerRows.length) {
  throw new Error("Le nombre de migrations SQL actives ne correspond pas au registre Supabase.");
}

for (const file of historicalFiles) {
  if (!ledgerVersions.includes(file.slice(0, 14))) throw new Error("Migration historique absente du registre : " + file);
}
for (const line of ledgerRows) {
  const version = line.split("`")[1];
  const source = line.match(/\]\(([^)]*\.sql)\)/)?.[1];
  if (!source) throw new Error("Source SQL absente du registre pour la migration " + version);
  const filename = source.split("/").pop();
  const expectedPrefix = isBaselineCandidate ? "migrations-archive/legacy/" : "migrations/";
  if (!source.startsWith(expectedPrefix) || filename.slice(0, 14) !== version || !historicalFiles.includes(filename)) {
    throw new Error("Source SQL du registre absente ou mal nommée : " + filename);
  }
}
if (isBaselineCandidate) {
  console.log("OK migrations: baseline active + " + (migrationFiles.length - 1) + " migrations complémentaires, " + archivedFiles.length + " fichiers historiques archivés");
} else {
  console.log("OK migrations: " + migrationFiles.length + " fichiers actifs, versions et liens alignés sur le registre");
}

const config = readFileSync("supabase/config.toml", "utf8");
const expectedFunctions = [
  ["voice-assistant", true],
  ["sync-calendars", false],
  ["resolve-site-images", false],
  ["public-booking-requests", false],
  ["issue-guest-review", true],
  ["submit-guest-review", false],
];
for (const [name, verifyJwt] of expectedFunctions) {
  const section = "[functions." + name + "]";
  const position = config.indexOf(section);
  if (position < 0) throw new Error("Section de fonction absente : " + name);
  const block = config.slice(position + section.length).split("\n[", 1)[0];
  if (!block.includes("verify_jwt = " + verifyJwt)) throw new Error("Réglage JWT incorrect : " + name);
}
console.log("OK config.toml: 6 réglages JWT vérifiés");

// Tests unitaires des calculs partagés utilisés par les deux espaces.
execFileSync(process.execPath, ["scripts/test-financial-calculations.mjs"], { stdio: "inherit" });
