import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("avis/index.html", "utf8");
const policy = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1] || "";
assert.ok(policy, "La page avis doit déclarer une CSP.");
for (const directive of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'"]) {
  assert.ok(policy.includes(directive), "Directive CSP manquante : " + directive);
}
assert.ok(!policy.includes("unsafe-inline"), "La CSP ne doit pas autoriser le code inline.");
assert.ok(!/<script>[\s\S]*?<\/script>/i.test(html), "Aucun script inline ne doit subsister.");
assert.ok(!/<style>[\s\S]*?<\/style>/i.test(html) && !/\sstyle="/i.test(html), "Aucun style inline ne doit subsister.");
assert.ok(html.includes('src="./avis.js"') && html.includes('href="./avis.css"'), "Les ressources externes de la page avis doivent être liées.");
assert.ok(html.includes('<meta name="referrer" content="no-referrer">'), "Le jeton de l'URL ne doit pas être transmis comme référent.");
console.log("OK CSP avis : politique restrictive, script/style externalisés et référent protégé.");
