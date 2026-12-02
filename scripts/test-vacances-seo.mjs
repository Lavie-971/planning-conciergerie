import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const html = readFileSync("vacances-en-guadeloupe/index.html", "utf8");
const app = readFileSync("vacances-en-guadeloupe/site.20261202.js", "utf8");
const editor = readFileSync("vacances-en-guadeloupe/editeur-blocs-fix.js", "utf8");
const source = html + "\n" + app;
const sitemap = readFileSync("sitemap.xml", "utf8");
const robots = readFileSync("robots.txt", "utf8");
const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
const mainIndex = readFileSync("index.html", "utf8");
const appPath = mainIndex.match(/(app\.(?:accessibility-[^"]+|bundle\.[a-f0-9]{12})\.js)/)?.[1];
assert.ok(appPath, "Script principal versionné absent");
const mainApp = readFileSync("assets/js/" + appPath, "utf8");
const mainCssPath = mainIndex.match(/(app\.accessibility-[^"]+\.css)/)?.[1];
assert.ok(mainCssPath, "Feuille de style accessible absente");
const mainCss = readFileSync("assets/css/" + mainCssPath, "utf8");
const modalCount = (mainIndex.match(/<div class="modal-backdrop"/g) || []).length;
const dialogCount = (mainIndex.match(/<div class="modal"[^>]*role="dialog"[^>]*aria-modal="true"/g) || []).length;
assert.equal(dialogCount, modalCount, "Toutes les modales doivent être identifiables par les lecteurs d’écran");
assert.match(mainCss, /focus-visible/, "Focus clavier global absent de l’application");

assert.match(html, /<link rel="canonical"/i, "Lien canonical absent");
assert.match(html, /property="og:image"/i, "og:image absent");
assert.match(html, /application\/ld\+json/i, "JSON-LD absent");
assert.match(html, /focus-visible/i, "Indicateur de focus clavier absent sur le site vacances");
assert.match(source, /'@type':'VacationRental'/, "Données structurées VacationRental absentes");
assert.match(source, /function updateSiteSeo\(/, "SEO dynamique par site/logement absent");
assert.equal((source.match(/function sanitizeCustomTextHtml\(/g) || []).length, 1, "Le nettoyeur doit être défini une seule fois");
assert.doesNotMatch(editor, /window\.sanitizeCustomTextHtml\s*=|window\.renderCustomSiteBlocks\s*=/, "L'éditeur ne doit plus écraser les fonctions centrales");
assert.doesNotMatch(source + editor, /execCommand\s*\(/, "execCommand obsolète encore utilisé");
assert.doesNotMatch(html, /script-src[^;]*unsafe-inline/i, "unsafe-inline ne doit pas être autorisé pour les scripts");
assert.match(html, /src="\\.\\/site\\.20261202\\.js(?:\\?[^"]*)?"/, "Le script public externalisé est absent");

const images = [...source.matchAll(/<img\b[^>]*>/gi)].map(match => match[0]);
assert.ok(images.length >= 5, "Les balises image attendues sont absentes");
for (const image of images) {
  assert.match(image, /\bloading=["'](?:lazy|eager)["']/i, "Attribut loading manquant sur une image : " + image.slice(0, 120));
  assert.match(image, /\balt=/i, "Texte alternatif manquant sur une image : " + image.slice(0, 120));
}
assert.match(sitemap, /<urlset[\s>]/i, "sitemap.xml invalide ou vide");
assert.equal(manifest.lang, "fr", "Langue du manifest absente");
assert.equal(manifest.id, "./", "Identifiant stable du manifest absent");
assert.ok(Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 2, "Raccourcis PWA absents");
const maskableIcons = (manifest.icons || []).filter(icon => String(icon.purpose || "").includes("maskable"));
for (const icon of maskableIcons) {
  assert.ok(!(manifest.icons || []).some(other => other !== icon && other.src === icon.src && String(other.purpose || "").includes("any")), "Une icône maskable doit être un fichier dédié, pas le logo any recadré");
}
assert.doesNotMatch(mainApp, /execCommand\s*\(/, "execCommand obsolète encore utilisé dans l’application");
assert.equal((app.match(/function applySiteTextCommand\(/g) || []).length, 1, "La fonction de mise en forme doit être définie une seule fois");
assert.doesNotMatch(editor, /const TAGS = new Set|function walk\(/, "Nettoyeur HTML redondant encore présent dans le correctif éditeur");
assert.match(sitemap, /vacances-en-guadeloupe/i, "URL du site absente du sitemap");
assert.match(robots, /Sitemap:\s*https:\/\/lavie-971\.github\.io\/planning-conciergerie\/sitemap\.xml/i, "Référence sitemap absente de robots.txt");

const syntax = spawnSync(process.execPath, ["--check", "vacances-en-guadeloupe/editeur-blocs-fix.js"], { encoding: "utf8" });
assert.equal(syntax.status, 0, "Syntaxe JS de l'éditeur invalide : " + syntax.stderr);
console.log("OK site vacances : SEO, JSON-LD, nettoyeur unique, API Range, images, sitemap, robots et syntaxe JS.");
