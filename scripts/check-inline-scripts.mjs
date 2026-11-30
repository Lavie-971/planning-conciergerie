import { readFileSync } from "node:fs";
import vm from "node:vm";

const files = process.argv.slice(2);
if (!files.length) throw new Error("Indique au moins un fichier HTML.");

let total = 0;
for (const file of files) {
  const html = readFileSync(file, "utf8");
  const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  let index = 0;
  for (const [, attributes, source] of tags) {
    index++;
    if (/\bsrc\s*=/.test(attributes)) continue;
    const type = (attributes.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || "";
    if (/json|importmap/i.test(type)) continue;
    new vm.Script(source, { filename: file + "#inline-script-" + index });
    total++;
  }
  console.log("OK " + file + ": " + index + " bloc(s) script vérifié(s)");
}
if (!total) throw new Error("Aucun script JavaScript intégré n'a été vérifié.");
console.log("OK: " + total + " bloc(s) JavaScript analysé(s), sans exécution.");
