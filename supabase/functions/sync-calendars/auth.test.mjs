import assert from "node:assert/strict";
import { constantTimeSecretEqual } from "./auth.ts";

assert.equal(await constantTimeSecretEqual("same-secret", "same-secret"), true);
assert.equal(await constantTimeSecretEqual("different-secret", "same-secret"), false);
assert.equal(await constantTimeSecretEqual("", "same-secret"), false);
assert.equal(await constantTimeSecretEqual("same-secret", ""), false);
console.log("Tests authentification cron iCal : OK");
