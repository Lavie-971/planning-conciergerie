import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { dirname, resolve } from "node:path";

const files = process.argv.slice(2);
if (!files.length) throw new Error("Indique au moins un fichier HTML.");

const scriptTagPattern = new RegExp(String.raw`<script\\b([^>]*)>([\\s\\S]*?)</script\\s*>`, "gi");
const srcPattern = /\\bsrc\\s*=\\s*(?:"([^"]+)"|'([^']+)')/i;
const typePattern = /\\btype\\s*=\\s*([^\\s>]+)/i;

let total = 0;
let inlineTotal = 0;
for (const file of files) {
  const html = readFileSync(file, "utf8");
  const tags = [...html.matchAll(scriptTagPattern)];
  let index = 0;
  for (const [, attributes, source] of tags) {
    index++;
    const type = (attributes.match(typePattern)?.[1] || "").replace(/["']/g, "").toLowerCase();
    const src = attributes.match(srcPattern);
    if (src) {
      const url = src[1] || src[2];
      if (/^(?:https?:)?\\/\\//i.test(url) || /^(?:data|blob):/i.test(url)) continue;
      const localPath = resolve(dirname(file), url.split(/[?#]/, 1)[0]);
      if (!existsSync(localPath)) throw new Error(file + ": ressource script introuvable : " + url);
      if (!/\\.m?js$/i.test(localPath)) continue;
      if (type !== "module") new vm.Script(readFileSync(localPath, "utf8"), { filename: localPath });
      total++;
      continue;
    }
    if (/json|importmap/i.test(type)) continue;
    new vm.Script(source, { filename: file + "#inline-script-" + index });
    total++;
    inlineTotal++;
  }
  console.log("OK " + file + ": " + index + " bloc(s) script vérifié(s)");
}
console.log("OK: " + total + " script(s) local(aux) ou intégré(s) vérifié(s), dont " + inlineTotal + " intégré(s), sans exécution.");
