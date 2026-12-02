import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import * as esbuild from "esbuild";

const root = process.cwd();
const jsDir = path.join(root, "assets/js");
const sourceNames = (await readdir(jsDir)).filter(name => /^app\.accessibility-[^/]+\.js$/.test(name));
assert.equal(sourceNames.length, 1, "Un seul fichier source app.accessibility-*.js est attendu.");
const sourcePath = path.join(jsDir, sourceNames[0]);
const source = await readFile(sourcePath, "utf8");

// Le code applicatif est déjà encapsulé dans une IIFE et dépend de globals
// explicitement chargés avant lui (bootstrap et calculs financiers).
const result = await esbuild.transform(source, {
  loader: "js",
  target: "es2020",
  minify: true,
  legalComments: "none",
});
const output = result.code.trim() + "\n";
const hash = createHash("sha256").update(output).digest("hex").slice(0, 12);
const outputName = `app.bundle.${hash}.js`;
const outputPath = path.join(jsDir, outputName);
await writeFile(outputPath, output);

const indexPath = path.join(root, "index.html");
let index = await readFile(indexPath, "utf8");
const sourceTag = new RegExp(
  `(<script\\s+src=["']\\./assets/js/)${sourceNames[0].replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}(["']\\s*>\\s*</script>)`,
  "g",
);
assert.ok(sourceTag.test(index), "index.html doit référencer le fichier source principal avant build.");
index = index.replace(sourceTag, `$1${outputName}$2`);
await writeFile(indexPath, index);

const ownerHtml = await readFile(path.join(root, "owner.html"), "utf8");
const resources = new Set(["./", "./index.html", "./owner.html", "./manifest.json", "./icon-192.png", "./icon-512.png"]);
for (const html of [index, ownerHtml]) {
  for (const match of html.matchAll(/<script\\b[^>]*\\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    if (match[1].startsWith("./")) resources.add(match[1]);
  }
  for (const match of html.matchAll(/<link\\b[^>]*\\brel=["']stylesheet["'][^>]*\\bhref=["']([^"']+)["'][^>]*>/gi)) {
    if (match[1].startsWith("./")) resources.add(match[1]);
  }
}
const swPath = path.join(root, "sw.js");
let sw = await readFile(swPath, "utf8");
const shell = [...resources];
sw = sw.replace(/const SHELL = \\[.*?\\];/, `const SHELL = ${JSON.stringify(shell)};`);
assert.ok(sw.includes("const SHELL = "), "Le shell du service worker doit être régénéré.");
await writeFile(swPath, sw);

// Nettoyer uniquement les anciens bundles produits par CE build.
for (const name of await readdir(jsDir)) {
  if (/^app\\.bundle\\.[a-f0-9]{12}\\.js$/.test(name) && name !== outputName) {
    await unlink(path.join(jsDir, name));
  }
}
console.log(`Build app OK : ${sourceNames[0]} → ${outputName} (${Buffer.byteLength(output)} octets); shell SW généré depuis index.html et owner.html.`);
