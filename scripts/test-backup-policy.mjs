import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(".github/workflows/supabase-encrypted-backup.yml", "utf8");

assert.match(workflow, /cron:\s*"17 4 \* \* \*"/, "backup must run daily at 04:17 UTC");
assert.match(workflow, /retention-days:\s*30/, "GitHub copy must be retained for 30 days");
assert.match(workflow, /--symmetric --cipher-algo AES256/, "archive must be encrypted with AES-256");
assert.match(workflow, /name: Store encrypted backup on GitHub for 30 days/);
assert.match(workflow, /name: Upload encrypted backup to Cloudflare R2 and verify it/);
assert.match(workflow, /R2_ENDPOINT:\s*\$\{\{ secrets\.R2_ENDPOINT \}\}/);
assert.match(workflow, /R2_ACCESS_KEY_ID:\s*\$\{\{ secrets\.R2_ACCESS_KEY_ID \}\}/);
assert.match(workflow, /R2_SECRET_ACCESS_KEY:\s*\$\{\{ secrets\.R2_SECRET_ACCESS_KEY \}\}/);
assert.match(workflow, /R2_BUCKET:\s*\$\{\{ secrets\.R2_BUCKET \}\}/);
assert.match(workflow, /endpoint="\$R2_ENDPOINT"/);
assert.match(workflow, /https:\/\/\*\.r2\.cloudflarestorage\.com/);
assert.match(workflow, /aws s3 cp supabase-backup\.tar\.gz\.gpg/);
assert.match(workflow, /aws s3api head-object/, "uploaded archive size must be checked remotely");
assert.ok(workflow.includes("remote_sha=") && workflow.includes("| sha256sum | cut -d"), "downloaded R2 archive must pass a SHA-256 comparison");
assert.match(workflow, /timedelta\(days=30\)/, "off-site objects older than 30 days must be pruned");
assert.match(workflow, /planning-conciergerie\//, "R2 objects must use a dedicated prefix");
assert.ok(
  workflow.indexOf("name: Store encrypted backup on GitHub for 30 days") <
  workflow.indexOf("name: Upload encrypted backup to Cloudflare R2 and verify it"),
  "GitHub artifact must be secured before the external upload",
);
assert.ok(
  !/aws s3 cp\s+backup\/|aws s3 cp\s+supabase-backup\.tar\.gz(?:\s|$)/.test(workflow),
  "plaintext archive must never be uploaded",
);

console.log("Backup policy tests passed: daily schedule, 30-day retention, AES-256 encryption, GitHub + R2 copy, remote verification, and expiry cleanup.");

assert.ok(!/^  push:/m.test(workflow), "editing the workflow must not launch an unnecessary production backup");
assert.ok(workflow.includes("id: check-r2"), "R2 credentials must be checked by a step that can safely read the secrets");
assert.ok(workflow.includes('echo "enabled=false" >> "$GITHUB_OUTPUT"'), "R2 absence must allow GitHub-only encrypted backups");
assert.ok(workflow.includes("if: steps.check-r2.outputs.enabled == 'true'"), "R2 upload must run only after all R2 secrets are present");
