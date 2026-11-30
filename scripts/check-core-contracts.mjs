import { readFileSync, readdirSync } from "node:fs";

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

const migrationFiles = readdirSync("supabase/migrations").filter(file => {
  const version = file.slice(0, 14);
  return version.length === 14 && [...version].every(char => char >= "0" && char <= "9") && file.endsWith(".sql");
});
const ledger = readFileSync("supabase/MIGRATION_HISTORY.md", "utf8");
const ledgerVersions = ledger.split("\n").filter(line => line.startsWith("| `")).map(line => line.split("`")[1]);
if (migrationFiles.length !== ledgerVersions.length) {
  throw new Error("Le nombre de migrations SQL ne correspond pas au registre Supabase.");
}
for (const file of migrationFiles) {
  if (!ledgerVersions.includes(file.slice(0, 14))) throw new Error("Migration absente du registre : " + file);
}
console.log("OK migrations: " + migrationFiles.length + " fichiers alignés sur le registre");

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
