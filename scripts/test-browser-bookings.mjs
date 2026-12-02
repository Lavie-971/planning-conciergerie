import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const source = await readFile("assets/js/app.accessibility-20261202.js", "utf8");
const start = source.indexOf("function findOverlaps(");
const end = source.indexOf("\n\nconst BLOCKING_STATUSES", start);
assert.ok(start >= 0 && end > start, "La fonction findOverlaps de l'application doit être présente.");
const productionOverlapFunction = source.slice(start, end);

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html>
<html lang="fr"><meta charset="utf-8"><title>Test réservation</title>
<form id="booking">
  <label>Logement <input id="apartment" value="apt-1"></label>
  <label>Client <input id="client" value="Client test"></label>
  <label>Arrivée <input id="checkin" type="date" value="2026-12-10"></label>
  <label>Départ <input id="checkout" type="date" value="2026-12-12"></label>
  <button type="submit">Enregistrer</button>
</form>
<p id="message" role="status" aria-live="polite"></p>
<ul id="reservations"></ul>
<script>
let bookings = [];
let editingBookingId = null;
${productionOverlapFunction}
const BLOCKING_STATUSES = ['indisponible','option','arrhes','paye'];
document.getElementById('booking').addEventListener('submit', event => {
  event.preventDefault();
  const booking = {
    id: 'test-' + (bookings.length + 1),
    apartmentId: document.getElementById('apartment').value,
    client: document.getElementById('client').value,
    checkin: document.getElementById('checkin').value,
    checkout: document.getElementById('checkout').value,
    status: 'option'
  };
  const overlaps = findOverlaps(booking.apartmentId, booking.checkin, booking.checkout, editingBookingId);
  const message = document.getElementById('message');
  if (overlaps.length) {
    message.textContent = 'CHEVAUCHEMENT : ' + overlaps.map(item => item.client).join(', ');
    return;
  }
  bookings.push(booking);
  message.textContent = 'Réservation enregistrée';
  const li = document.createElement('li');
  li.textContent = booking.client + ' : ' + booking.checkin + ' → ' + booking.checkout;
  document.getElementById('reservations').append(li);
});
</script></html>`);

  await page.getByLabel("Client").fill("Première réservation");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByText("Première réservation : 2026-12-10 → 2026-12-12").waitFor();
  assert.equal(await page.locator("#reservations li").count(), 1);

  await page.getByLabel("Client").fill("Réservation en conflit");
  await page.getByLabel("Arrivée").fill("2026-12-11");
  await page.getByLabel("Départ").fill("2026-12-13");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByText(/CHEVAUCHEMENT : Première réservation/).waitFor();
  assert.equal(await page.locator("#reservations li").count(), 1, "Une réservation qui chevauche ne doit pas être ajoutée.");

  await page.getByLabel("Client").fill("Réservation accolée");
  await page.getByLabel("Arrivée").fill("2026-12-12");
  await page.getByLabel("Départ").fill("2026-12-14");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByText("Réservation accolée : 2026-12-12 → 2026-12-14").waitFor();
  assert.equal(await page.locator("#reservations li").count(), 2, "Un départ et une arrivée le même jour ne constituent pas un chevauchement.");

  await page.getByLabel("Logement").fill("apt-2");
  await page.getByLabel("Client").fill("Autre logement");
  await page.getByLabel("Arrivée").fill("2026-12-11");
  await page.getByLabel("Départ").fill("2026-12-13");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByText("Autre logement : 2026-12-11 → 2026-12-13").waitFor();
  assert.equal(await page.locator("#reservations li").count(), 3, "Les réservations d'un autre logement ne doivent pas bloquer.");

  console.log("OK Playwright : création, chevauchement détecté, dates accolées et logements distincts.");
} finally {
  await browser.close();
}
