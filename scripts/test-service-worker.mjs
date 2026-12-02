import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync("sw.js", "utf8");
const handlers = {};
const deleted = [];
const cached = [];
const fetchCalls = [];
let skipWaitingCalls = 0;
const cache = {
  addAll: async () => {},
  put: async (request) => { cached.push(request.url); },
};
const caches = {
  keys: async () => ["unrelated-app-cache", "conciergerie-v51", "conciergerie-old"],
  delete: async (key) => { deleted.push(key); return true; },
  open: async () => cache,
  match: async () => undefined,
};
const self = {
  location: { origin: "https://app.example.test" },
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

const fontRequest = new Request("https://fonts.googleapis.com/css2?family=Inter");
await dispatch(fontRequest);
assert.equal(fetchCalls.at(-1).url, fontRequest.url, "les polices Google doivent être reconnues et récupérées");
await new Promise((resolve) => setTimeout(resolve, 0));
assert.ok(cached.includes(fontRequest.url), "les polices récupérées peuvent être mises en cache");

console.log("Tests service worker : caches isolés, pages à jeton exclues, polices reconnues.");
