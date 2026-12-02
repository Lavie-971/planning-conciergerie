/**
 * One-shot migration: legacy public site-images -> private site-images-private.
 *
 * Run from the repository root:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node --experimental-strip-types scripts/migrate-legacy-site-images.ts
 * Add --apply to write changes. Without --apply this is a dry run.
 *
 * The script never deletes source files. It changes the legacy bucket to private
 * only after every database reference has been copied and updated successfully.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.");
}
const apply = process.argv.includes("--apply");
const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const legacyPrefix = supabaseUrl.replace(/\/$/, "") + "/storage/v1/object/public/site-images/";
const copied = new Set<string>();
let references = 0;
let changedRows = 0;

function legacyPath(value: unknown, ownerId: string): string | null {
  if (typeof value !== "string" || !value.startsWith(legacyPrefix)) return null;
  try {
    const encoded = value.slice(legacyPrefix.length).split(/[?#]/)[0];
    const path = encoded.split("/").map((part) => decodeURIComponent(part)).join("/");
    if (!path.startsWith(ownerId + "/") || path.includes("..")) return null;
    return path;
  } catch {
    return null;
  }
}

async function ensurePrivateCopy(path: string) {
  if (copied.has(path)) return;
  references++;
  if (!apply) {
    copied.add(path);
    console.log("[dry-run] would copy", path);
    return;
  }
  const { data: file, error: downloadError } = await supabase.storage.from("site-images").download(path);
  if (downloadError || !file) throw new Error("Cannot download " + path + ": " + (downloadError?.message || "empty file"));
  const { error: uploadError } = await supabase.storage.from("site-images-private").upload(path, file, {
    upsert: true,
    contentType: file.type || "application/octet-stream",
    cacheControl: "3600",
  });
  if (uploadError) throw new Error("Cannot copy " + path + ": " + uploadError.message);
  copied.add(path);
  console.log("[copied]", path);
}

async function page<T>(table: string, select: string, consume: (rows: T[]) => Promise<void>) {
  const size = 500;
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase.from(table).select(select).range(from, from + size - 1);
    if (error) throw new Error("Cannot scan " + table + ": " + error.message);
    const rows = (data || []) as T[];
    if (rows.length) await consume(rows);
    if (rows.length < size) break;
  }
}

await page<any>("public_owner_sites", "user_id,site_slug,hero_photo_url,site_texts", async (rows) => {
  for (const row of rows) {
    const ownerId = String(row.user_id || "");
    if (!ownerId) continue;
    const texts = { ...(row.site_texts || {}) };
    let changed = false;
    const migrate = async (value: unknown) => {
      const path = legacyPath(value, ownerId);
      if (!path) return value;
      await ensurePrivateCopy(path);
      changed = true;
      return "private:" + path;
    };
    const hero = await migrate(row.hero_photo_url);
    const presentation = await migrate(texts.presentation_photo_url);
    if (presentation !== texts.presentation_photo_url) texts.presentation_photo_url = presentation;
    if (Array.isArray(texts.custom_blocks)) {
      const blocks = [];
      for (const block of texts.custom_blocks) {
        const image_url = await migrate(block?.image_url);
        blocks.push({ ...block, image_url });
      }
      texts.custom_blocks = blocks;
    }
    if (hero !== row.hero_photo_url || changed) {
      if (apply) {
        const { error } = await supabase.from("public_owner_sites")
          .update({ hero_photo_url: hero, site_texts: texts })
          .eq("user_id", ownerId).eq("site_slug", row.site_slug);
        if (error) throw new Error("Cannot update site " + row.site_slug + ": " + error.message);
      }
      changedRows++;
    }
  }
});

await page<any>("public_listings", "id,user_id,photo_urls", async (rows) => {
  for (const row of rows) {
    const ownerId = String(row.user_id || "");
    if (!ownerId) continue;
    const original = Array.isArray(row.photo_urls) ? row.photo_urls : [];
    const normalized = original.flatMap((item: unknown) =>
      typeof item === "string" ? item.split(/\\n|\n/).map((part) => part.trim()).filter(Boolean) : []
    );
    const next = [];
    let changed = false;
    for (const photo of normalized) {
      const path = legacyPath(photo, ownerId);
      if (!path) { next.push(photo); continue; }
      await ensurePrivateCopy(path);
      next.push("private:" + path);
      changed = true;
    }
    if (changed) {
      if (apply) {
        const { error } = await supabase.from("public_listings").update({ photo_urls: next })
          .eq("id", row.id).eq("user_id", ownerId);
        if (error) throw new Error("Cannot update listing " + row.id + ": " + error.message);
      }
      changedRows++;
    }
  }
});

if (apply) {
  // Verify that no database reference still points to the old public bucket.
  let leftovers = 0;
  const check = (value: unknown) => typeof value === "string" && value.startsWith(legacyPrefix);
  const { data: sites, error: sitesError } = await supabase.from("public_owner_sites")
    .select("hero_photo_url,site_texts");
  if (sitesError) throw sitesError;
  for (const row of sites || []) {
    if (check(row.hero_photo_url) || check(row.site_texts?.presentation_photo_url) ||
      (row.site_texts?.custom_blocks || []).some((block: any) => check(block?.image_url))) leftovers++;
  }
  const { data: listings, error: listingsError } = await supabase.from("public_listings").select("photo_urls");
  if (listingsError) throw listingsError;
  for (const row of listings || []) if ((row.photo_urls || []).some(check)) leftovers++;
  if (leftovers) throw new Error("Migration incomplete: " + leftovers + " rows still reference the legacy public bucket. The bucket remains unchanged.");
  const { error: bucketError } = await supabase.storage.updateBucket("site-images", { public: false });
  if (bucketError) throw new Error("References migrated, but could not privatize legacy bucket: " + bucketError.message);
  console.log("Legacy bucket is now private. Source files were retained; no files were deleted.");
}

console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", unique_files: copied.size, references: references, changed_rows: changedRows }, null, 2));
