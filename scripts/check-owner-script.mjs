import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const html = readFileSync("owner.html", "utf8");
const scripts = [...html.matchAll(/<script\\b[^>]*\\bsrc=["']([^"']+)["']/gi)]
  .map(match => match[1])
  .filter(src => /(?:^|\\/)owner\\.[^/]+\\.js(?:[?#]|$)/.test(src));

assert.equal(scripts.length, 1, "owner.html doit référencer exactement un script propriétaire");
const scriptPath = scripts[0].split(/[?#]/, 1)[0].replace(/^\\.\\//, "");
assert.ok(existsSync(scriptPath), "Script propriétaire introuvable : " + scriptPath);

const syntax = spawnSync(process.execPath, ["--check", scriptPath], { encoding: "utf8" });
assert.equal(syntax.status, 0, "Syntaxe du script propriétaire invalide : " + syntax.stderr);
console.log("OK script propriétaire : " + scriptPath);
