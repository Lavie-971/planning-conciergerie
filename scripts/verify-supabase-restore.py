#!/usr/bin/env python3
"""Verify every Storage object in an extracted encrypted backup archive."""
import json
import sys
from pathlib import Path


def main() -> int:
    if len(sys.argv) != 3:
        raise SystemExit("Usage: verify-supabase-restore.py <manifest.json> <storage-root>")
    manifest_path = Path(sys.argv[1]).resolve()
    storage_root = Path(sys.argv[2]).resolve()
    payload = json.loads(manifest_path.read_text(encoding="utf-8"))
    objects = payload.get("objects")
    if not isinstance(objects, list):
        raise SystemExit("Invalid Storage manifest: objects must be a list")

    total = 0
    seen = set()
    for item in objects:
        if not isinstance(item, dict):
            raise SystemExit("Invalid Storage manifest entry")
        bucket = item.get("bucket")
        name = item.get("path")
        expected = item.get("bytes")
        if not isinstance(bucket, str) or not bucket or not isinstance(name, str) or not name:
            raise SystemExit("Invalid bucket or object path in manifest")
        if not isinstance(expected, int) or expected < 0:
            raise SystemExit(f"Invalid byte count for {bucket}/{name}")
        parts = name.split("/")
        if any(part in ("", ".", "..") for part in parts):
            raise SystemExit(f"Unsafe object path: {bucket}/{name}")
        key = (bucket, name)
        if key in seen:
            raise SystemExit(f"Duplicate object in manifest: {bucket}/{name}")
        seen.add(key)
        path = (storage_root / bucket).joinpath(*parts).resolve()
        if path != storage_root and storage_root not in path.parents:
            raise SystemExit(f"Object escaped Storage root: {bucket}/{name}")
        if not path.is_file():
            raise SystemExit(f"Missing restored Storage object: {bucket}/{name}")
        actual = path.stat().st_size
        if actual != expected:
            raise SystemExit(
                f"Size mismatch for {bucket}/{name}: expected {expected}, got {actual}"
            )
        total += actual

    if payload.get("object_count") != len(objects):
        raise SystemExit("Manifest object_count does not match the objects list")
    if payload.get("total_bytes") != total:
        raise SystemExit("Manifest total_bytes does not match restored files")
    print(len(objects))
    print(
        f"OK Storage restore archive: {len(objects)} objects, "
        f"{total} bytes, all paths and sizes verified.",
        file=sys.stderr,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
