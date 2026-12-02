import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync("sw.js", "utf8");
const indexHtml = readFileSync("index.html", "utf8");
const ownerHtml = readFileSync("owner.html", "utf8");
const shellMatch = source.match(/const SHELL = (\[[^\n]*\]);/);
assert.ok(shellMatch, "le service worker doit déclarer son shell");
const shell = runInNewContext(shellMatch[1]);
const localAssets = (html) => {
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((match) => match[1]);
  const styles = [...html.matchAll(/<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["']/gi)].map((match) => match[1]);
  return [...scripts, ...styles].filter((asset) => asset.startsWith("./assets/"));
};
for (const asset of localAssets(indexHtml)) {
  assert.ok(shell.includes(asset), `le shell doit précacher la ressource réellement chargée par index.html : ${asset}`);
}
for (const asset of localAssets(ownerHtml)) {
  assert.ok(shell.includes(asset), `le shell doit précacher la ressource de l'espace propriétaire : ${asset}`);
}
assert.ok(!shell.some((asset) => /app\.(?:245105cfd675|e854cd6aff72)\./.test(asset)), "aucun ancien bundle principal ne doit rester dans le shell");
assert.ok(source.includes("const ASSET_BASE_PATH = new URL('./assets/', self.registration.scope).pathname;"), "le chemin des ressources doit respecter le sous-chemin GitHub Pages");
assert.ok(source.includes("url.pathname.startsWith(ASSET_BASE_PATH)"), "le cache-first doit reconnaître les ressources sous le sous-chemin du site");
assert.ok(!source.includes("app\\.[A-Za-z0-9._-]+"), "un nom daté ne doit pas être considéré comme immuable");
const handlers = {};
const deleted = [];
const cached = [];
const cacheMatches = [];
const fetchCalls = [];
let skipWaitingCalls = 0;
const cache = {
  addAll: async () => {},
  put: async (request) => { cached.push(request.url); },
  match: async (request) => { cacheMatches.push(request.url); return undefined; },
};
const caches = {
  keys: async () => ["unrelated-app-cache", "conciergerie-v51", "conciergerie-old"],
  delete: async (key) => { deleted.push(key); return true; },
  open: async () => cache,
  match: async () => undefined,
};
const self = {
  location: { origin: "https://app.example.test" },
  registration: { scope: "https://app.example.test/planning-conciergerie/" },
  clients: { claim: async () => {} },
  addEventListener: (name, callback) => { handlers[name] = callback; },
  skipWaiting: async () => { skipWaitingCalls++; },
};
const fetchMock = async (request) => {
  fetchCalls.push(request);
  return new Response("ok", { status: 200 });
};

runInNewContext(source, {
  self, caches, fetch: fetchMock, Request, Response, URL, Promise, console,
});

let installation;
handlers.install({ waitUntil: (promise) => { installation = promise; } });
await installation;
assert.equal(skipWaitingCalls, 0, "une mise à jour ne doit pas remplacer l'application sans action de l'utilisateur");
handlers.message({ data: { type: "SKIP_WAITING" } });
await Promise.resolve();
assert.equal(skipWaitingCalls, 1, "le bouton de mise à jour doit pouvoir activer le nouveau service worker");

let activation;
handlers.activate({ waitUntil: (promise) => { activation = promise; } });
await activation;
assert.deepEqual(deleted.sort(), ["conciergerie-old", "conciergerie-v51"]);
assert.ok(!deleted.includes("unrelated-app-cache"), "les caches d'autres applications doivent être conservés");

async function dispatch(request) {
  let responsePromise;
  handlers.fetch({ request, respondWith: (promise) => { responsePromise = promise; } });
  assert.ok(responsePromise, "la requête doit être interceptée");
  return responsePromise;
}

const reviewRequest = new Request("https://app.example.test/avis/?token=" + "a".repeat(64));
const reviewResponse = await dispatch(reviewRequest);
assert.equal(reviewResponse.status, 200);
assert.equal(fetchCalls.at(-1).cache, "no-store");
await new Promise((resolve) => setTimeout(resolve, 0));
assert.equal(cached.length, 0, "une page de validation d'avis ne doit jamais être mise en cache");

const authRequest = new Request("https://app.example.test/?access_token=secret");
await dispatch(authRequest);
assert.equal(fetchCalls.at(-1).cache, "no-store");
await new Promise((resolve) => setTimeout(resolve, 0));
assert.equal(cached.length, 0, "une URL avec jeton ne doit jamais être mise en cache");

const immutableAsset = new Request("https://app.example.test/planning-conciergerie/assets/js/app.bundle.123456789abc.js");
await dispatch(immutableAsset);
assert.ok(cacheMatches.includes(immutableAsset.url), "le cache-first doit être testé sous le chemin réel GitHub Pages");

const fontRequest = new Request("https://fonts.googleapis.com/css2?family=Inter");
await dispatch(fontRequest);
assert.equal(fetchCalls.at(-1).url, fontRequest.url, "les polices Google doivent être reconnues et récupérées");
await new Promise((resolve) => setTimeout(resolve, 0));
assert.ok(cached.includes(fontRequest.url), "les polices récupérées peuvent être mises en cache");

console.log("Tests service worker : caches isolés, pages à jeton exclues, polices reconnues.");
