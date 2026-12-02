import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const html = readFileSync("vacances-en-guadeloupe/index.html", "utf8");
const app = readFileSync("vacances-en-guadeloupe/site.20261202.js", "utf8");
const editor = readFileSync("vacances-en-guadeloupe/editeur-blocs-fix.js", "utf8");
const source = html + "\n" + app;
const sitemap = readFileSync("sitemap.xml", "utf8");
const robots = readFileSync("robots.txt", "utf8");

assert.match(html, /<link rel="canonical"/i, "Lien canonical absent");
assert.match(html, /property="og:image"/i, "og:image absent");
assert.match(html, /application\/ld\+json/i, "JSON-LD absent");
assert.match(source, /'@type':'VacationRental'/, "Données structurées VacationRental absentes");
assert.match(source, /function updateSiteSeo\(/, "SEO dynamique par site/logement absent");
assert.equal((source.match(/function sanitizeCustomTextHtml\(/g) || []).length, 1, "Le nettoyeur doit être défini une seule fois");
assert.doesNotMatch(editor, /window\.sanitizeCustomTextHtml\s*=|window\.renderCustomSiteBlocks\s*=/, "L'éditeur ne doit plus écraser les fonctions centrales");
assert.doesNotMatch(source + editor, /execCommand\s*\(/, "execCommand obsolète encore utilisé");
assert.doesNotMatch(html, /script-src[^;]*unsafe-inline/i, "unsafe-inline ne doit pas être autorisé pour les scripts");
assert.match(html, /src="\.\/site\.20261202\.js"/, "Le script public externalisé est absent");

const images = [...source.matchAll(/<img\b[^>]*>/gi)].map(match => match[0]);
assert.ok(images.length >= 5, "Les balises image attendues sont absentes");
for (const image of images) {
  assert.match(image, /\bloading=["'](?:lazy|eager)["']/i, "Attribut loading manquant sur une image : " + image.slice(0, 120));
  assert.match(image, /\balt=/i, "Texte alternatif manquant sur une image : " + image.slice(0, 120));
}
assert.match(sitemap, /<urlset[\s>]/i, "sitemap.xml invalide ou vide");
assert.match(sitemap, /vacances-en-guadeloupe/i, "URL du site absente du sitemap");
assert.match(robots, /Sitemap:\s*https:\/\/lavie-971\.github\.io\/planning-conciergerie\/sitemap\.xml/i, "Référence sitemap absente de robots.txt");

const syntax = spawnSync(process.execPath, ["--check", "vacances-en-guadeloupe/editeur-blocs-fix.js"], { encoding: "utf8" });
assert.equal(syntax.status, 0, "Syntaxe JS de l'éditeur invalide : " + syntax.stderr);
console.log("OK site vacances : SEO, JSON-LD, nettoyeur unique, API Range, images, sitemap, robots et syntaxe JS.");
