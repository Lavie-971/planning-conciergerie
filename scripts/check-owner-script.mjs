import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const html = readFileSync("owner.html", "utf8");
const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
  .map(match => match[1])
  .filter(src => /(?:^|\/)owner\.[^/]+\.js(?:[?#]|$)/.test(src));

assert.equal(scripts.length, 1, "owner.html doit référencer exactement un script propriétaire");
const scriptPath = scripts[0].split(/[?#]/, 1)[0].replace(/^\.\//, "");
assert.ok(existsSync(scriptPath), "Script propriétaire introuvable : " + scriptPath);
const ownerSource = readFileSync(scriptPath, "utf8");
assert.match(ownerSource, /contractStartDate/, "Le calcul d'occupation doit respecter le début du contrat");
assert.match(ownerSource, /contractEndDate/, "Le calcul d'occupation doit respecter la fin du contrat");
assert.match(ownerSource, /\['indisponible','unavailable'\]/, "Un blocage indisponible ne doit pas être affiché comme une option");
assert.match(ownerSource, /cell\.title=.*indisponible/, "Le calendrier doit nommer explicitement les jours indisponibles");
assert.match(ownerSource, /rounded=Math\.round\(\(Number\(value\|\|0\)\+Number\.EPSILON\)\*100\)\/100/, "Les montants affichés doivent être arrondis au centime");
assert.match(ownerSource, /ownerHashParams\.get\('token'\)/, "Le jeton propriétaire doit être lu depuis le fragment URL");
assert.match(ownerSource, /days\.filter\(value=>value>=0\)\.length/, "Le taux d'occupation doit exclure les jours hors contrat");

assert.match(ownerSource, /ownerHashParams\\.get\\('token'\\)/, "Owner portal token must come from the URL fragment");
assert.match(ownerSource, /days\\.filter\\(value=>value>=0\\)\\.length/, "Occupancy denominator must exclude days outside contract");
assert.match(ownerSource, /monthAvailable=arr\\.filter\\(v=>v>=0\\)\\.length/, "Heatmap denominator must exclude days outside contract");
assert.match(ownerSource, /arr\\[d\\]===-1\\?'hors contrat'/, "Days outside contract must not be labelled free");

const syntax = spawnSync(process.execPath, ["--check", scriptPath], { encoding: "utf8" });
assert.equal(syntax.status, 0, "Syntaxe du script propriétaire invalide : " + syntax.stderr);
console.log("OK script propriétaire : " + scriptPath);
