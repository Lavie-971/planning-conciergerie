#!/usr/bin/env python3
"""Verify every Storage object in an extracted encrypted backup archive."""
# Used by the isolated Supabase PostgreSQL restore workflow after a backup run.
import hashlib
import json
import re
import sys
import tempfile
from pathlib import Path


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify(manifest_path: Path, storage_root: Path) -> int:
    manifest_path = manifest_path.resolve()
    storage_root = storage_root.resolve()
    payload = json.loads(manifest_path.read_text(encoding="utf-8"))
    objects = payload.get("objects")
    if not isinstance(objects, list):
        raise SystemExit("Invalid Storage manifest: objects must be a list")

    total = 0
    checksum_verified = 0
    legacy_without_checksum = 0
    seen = set()
    for item in objects:
        if not isinstance(item, dict):
            raise SystemExit("Invalid Storage manifest entry")
        bucket = item.get("bucket")
        name = item.get("path")
        expected = item.get("bytes")
        expected_hash = item.get("sha256")
        if not isinstance(bucket, str) or not bucket or not isinstance(name, str) or not name:
            raise SystemExit("Invalid bucket or object path in manifest")
        if not isinstance(expected, int) or expected < 0:
            raise SystemExit(f"Invalid byte count for {bucket}/{name}")
        if expected_hash is None:
            legacy_without_checksum += 1
        elif not isinstance(expected_hash, str) or not re.fullmatch(r"[0-9a-f]{64}", expected_hash):
            raise SystemExit(f"Invalid SHA-256 checksum for {bucket}/{name}")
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
        if expected_hash is not None:
            if sha256_file(path) != expected_hash:
                raise SystemExit(f"SHA-256 mismatch for {bucket}/{name}")
            checksum_verified += 1
        total += actual

    if payload.get("object_count") != len(objects):
        raise SystemExit("Manifest object_count does not match the objects list")
    if payload.get("total_bytes") != total:
        raise SystemExit("Manifest total_bytes does not match restored files")
    print(len(objects))
    print(
        f"OK Storage restore archive: {len(objects)} objects, {total} bytes, "
        f"{checksum_verified} SHA-256 checksums verified, "
        f"{legacy_without_checksum} legacy objects without checksums.",
        file=sys.stderr,
    )
    return 0


def self_test() -> None:
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        storage = root / "storage"
        (storage / "private-bucket" / "owner-1").mkdir(parents=True)
        sample = storage / "private-bucket" / "owner-1" / "photo.webp"
        sample.write_bytes(b"sample-image")
        sample_hash = hashlib.sha256(b"sample-image").hexdigest()
        manifest = root / "manifest.json"
        manifest.write_text(json.dumps({
            "objects": [{"bucket": "private-bucket", "path": "owner-1/photo.webp", "bytes": 12, "sha256": sample_hash}],
            "object_count": 1,
            "total_bytes": 12,
        }), encoding="utf-8")
        assert verify(manifest, storage) == 0
        bad = json.loads(manifest.read_text(encoding="utf-8"))
        bad["objects"][0]["path"] = "../outside"
        manifest.write_text(json.dumps(bad), encoding="utf-8")
        try:
            verify(manifest, storage)
        except SystemExit:
            pass
        else:
            raise AssertionError("Unsafe path was not rejected")
        bad["objects"][0]["path"] = "owner-1/photo.webp"
        bad["objects"][0]["sha256"] = "0" * 64
        manifest.write_text(json.dumps(bad), encoding="utf-8")
        try:
            verify(manifest, storage)
        except SystemExit:
            pass
        else:
            raise AssertionError("Incorrect checksum was not rejected")
    print("OK restore verifier self-test")


if __name__ == "__main__":
    if len(sys.argv) == 2 and sys.argv[1] == "--self-test":
        self_test()
    elif len(sys.argv) == 3:
        raise SystemExit(verify(Path(sys.argv[1]), Path(sys.argv[2])))
    else:
        raise SystemExit("Usage: verify-supabase-restore.py <manifest.json> <storage-root> | --self-test")
