import { readFileSync } from "node:fs";

const checks = [
  ["index.html", ["voiceCommandBtn", "agendaBtn", "addBookingBtn", "owner_portal_create_link", "owner_portal_revoke_link", "ownerSiteShareBackdrop"]],
  ["owner.html", ["owner_portal_get", "token"]],
  ["vacances-en-guadeloupe/index.html", ["public_listings_public", "public_booking_requests", "site="]],
];
for (const [file, markers] of checks) {
  const source = readFileSync(file, "utf8");
  for (const marker of markers) {
    if (!source.includes(marker)) throw new Error(`${file}: élément d'intégration absent: ${marker}`);
  }
  console.log(`OK ${file}: ${markers.length} contrats d'intégration vérifiés`);
}
