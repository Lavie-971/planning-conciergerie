import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

const checks = [
  ["index.html", ["voiceCommandBtn", "agendaBtn", "addBookingBtn", "owner_portal_create_link", "owner_portal_revoke_link", "ownerSiteShareBackdrop"]],
  ["owner.html", ["owner_portal_get", "token"]],
  ["vacances-en-guadeloupe/index.html", ["public_listings_public", "public-booking-requests", "site="]],
];
for (const [file, markers] of checks) {
  const source = readFileSync(file, "utf8");
  for (const marker of markers) {
    if (!source.includes(marker)) throw new Error(file + ": élément d’intégration absent: " + marker);
  }
  console.log("OK " + file + ": " + markers.length + " contrats d’intégration vérifiés");
}

const avisHtml = readFileSync("avis/index.html", "utf8");
const avisCsp = avisHtml.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1] || "";
for (const directive of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "object-src 'none'"]) {
  if (!avisCsp.includes(directive)) throw new Error("Politique CSP absente ou incomplète dans avis/index.html : " + directive);
}
if (avisCsp.includes("unsafe-inline")) throw new Error("La CSP de la page d'avis autorise encore le code inline.");
if (/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(avisHtml)) throw new Error("Script inline détecté dans avis/index.html.");
if (/<style[^>]*>[\\s\\S]*?<\\/style>/i.test(avisHtml) || /\\sstyle\\s*=/i.test(avisHtml)) {
if (/<style[^>]*>[\s\S]*?<\/style>/i.test(avisHtml) || /\sstyle\s*=/i.test(avisHtml)) {
}
if (!avisHtml.includes('src="./avis.js"') || !avisHtml.includes('href="./avis.css"')) {
  throw new Error("Les ressources externes de la page d'avis sont absentes.");
}
if (!avisHtml.includes('<meta name="referrer" content="no-referrer">')) {
  throw new Error("La page d'avis ne protège pas le référent contenant le jeton.");
}
execFileSync(process.execPath, ["--check", "avis/avis.js"], { stdio: "inherit" });
console.log("OK avis: CSP stricte, scripts et styles externalisés, syntaxe JavaScript valide");

const migrationFiles = readdirSync("supabase/migrations").filter(file => {
  const version = file.slice(0, 14);
  return version.length === 14 && [...version].every(char => char >= "0" && char <= "9") && file.endsWith(".sql");
});
const ledger = readFileSync("supabase/MIGRATION_HISTORY.md", "utf8");
const ledgerRows = ledger.split("\n").filter(line => line.startsWith("| `"));
const ledgerVersions = ledgerRows.map(line => line.split("`")[1]);
const migrationVersions = migrationFiles.map(file => file.slice(0, 14));
if (new Set(ledgerVersions).size !== ledgerVersions.length) {
  throw new Error("Le registre contient des versions de migration en doublon.");
}
if (new Set(migrationVersions).size !== migrationVersions.length) {
  throw new Error("Le dossier des migrations contient des versions en doublon.");
}
if (migrationFiles.length !== ledgerRows.length) {
  throw new Error("Le nombre de migrations SQL ne correspond pas au registre Supabase.");
}
for (const file of migrationFiles) {
  if (!ledgerVersions.includes(file.slice(0, 14))) throw new Error("Migration absente du registre : " + file);
}
for (const line of ledgerRows) {
  const version = line.split("`")[1];
  const source = line.match(/\]\((?:migrations\/)?([^)]*\.sql)\)/)?.[1];
  if (!source) throw new Error("Source SQL absente du registre pour la migration " + version);
  const filename = source.split("/").pop();
  if (filename.slice(0, 14) !== version || !migrationFiles.includes(filename)) {
    throw new Error("Source SQL du registre absente ou mal nommée : " + filename);
  }
}
console.log("OK migrations: " + migrationFiles.length + " fichiers, versions et liens alignés sur le registre");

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
