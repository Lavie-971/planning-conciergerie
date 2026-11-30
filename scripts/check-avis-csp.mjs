import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const html = readFileSync("avis/index.html", "utf8");
const policy = html.match(/<meta\\s+http-equiv=["']Content-Security-Policy["']\\s+content=["']([^"']+)["']/i)?.[1];
assert.ok(policy, "La page avis doit déclarer une CSP.");
const inlineScript = html.match(/<script>([\\s\\S]*?)<\\/script>/i)?.[1];
assert.ok(inlineScript, "Le script de validation doit être présent.");
const hash = createHash("sha256").update(inlineScript, "utf8").digest("base64");
assert.ok(policy.includes("'sha256-" + hash + "'"), "Le hash CSP doit correspondre exactement au script inline.");
for (const directive of ["default-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'self'"]) {
  assert.ok(policy.includes(directive), "Directive CSP manquante : " + directive);
}
assert.ok(policy.includes("https://pezxvjollptmwmadykfk.supabase.co"), "La CSP doit autoriser uniquement l'API Supabase attendue.");
console.log("OK CSP avis : hash du script et directives restrictives vérifiés.");
