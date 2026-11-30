#!/usr/bin/env python3
"""Create an encrypted-workflow-ready copy of every Supabase Storage bucket."""
import hashlib
import json
import os
import re
import sys
import time
from pathlib import Path
from urllib.parse import quote

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

BASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SERVICE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
DEST = Path(os.environ.get("BACKUP_STORAGE_DIR", "backup/storage"))
PAGE_SIZE = 1000

session = requests.Session()
session.headers.update({
    "apikey": SERVICE_KEY,
    "Authorization": f"Bearer {SERVICE_KEY}",
})
retry = Retry(total=5, connect=5, read=5, backoff_factor=1,
              status_forcelist=(429, 500, 502, 503, 504),
              allowed_methods=frozenset(["GET", "POST"]))
session.mount("https://", HTTPAdapter(max_retries=retry))


def safe_path(bucket: str, object_name: str) -> Path:
    if not re.fullmatch(r"[A-Za-z0-9._-]+", bucket):
        raise ValueError(f"Unexpected bucket name: {bucket!r}")
    parts = object_name.split("/")
    if not parts or any(part in ("", ".", "..") for part in parts):
        raise ValueError(f"Unsafe storage object path: {object_name!r}")
    target = (DEST / bucket).joinpath(*parts).resolve()
    root = (DEST / bucket).resolve()
    if target != root and root not in target.parents:
        raise ValueError("Storage object escaped backup directory")
    return target


def list_page(bucket: str, prefix: str, offset: int):
    url = f"{BASE_URL}/storage/v1/object/list/{quote(bucket, safe='')}"
    response = session.post(url, json={
        "prefix": prefix,
        "limit": PAGE_SIZE,
        "offset": offset,
        "sortBy": {"column": "name", "order": "asc"},
    }, timeout=60)
    response.raise_for_status()
    payload = response.json()
    if not isinstance(payload, list):
        raise RuntimeError(f"Unexpected list response for bucket {bucket}")
    return payload


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download_file(bucket: str, object_name: str):
    target = safe_path(bucket, object_name)
    target.parent.mkdir(parents=True, exist_ok=True)
    url = (f"{BASE_URL}/storage/v1/object/"
           f"{quote(bucket, safe='')}/{quote(object_name, safe='/')}")
    with session.get(url, stream=True, timeout=(30, 180)) as response:
        response.raise_for_status()
        with target.open("wb") as output:
            for chunk in response.iter_content(chunk_size=1024 * 1024):
                if chunk:
                    output.write(chunk)
    return target.stat().st_size


def walk_prefix(bucket: str, prefix: str, manifest: list):
    offset = 0
    while True:
        entries = list_page(bucket, prefix, offset)
        for entry in entries:
            name = entry.get("name")
            if not isinstance(name, str) or name in ("", ".", "..") or "/" in name:
                raise RuntimeError(f"Unexpected object entry in {bucket}/{prefix}: {entry!r}")
            full_name = f"{prefix}/{name}" if prefix else name
            # Storage represents a folder as an entry without an object id/metadata.
            is_folder = entry.get("id") is None and entry.get("metadata") is None
            if is_folder:
                walk_prefix(bucket, full_name, manifest)
            else:
                size = download_file(bucket, full_name)
                manifest.append({
                    "bucket": bucket,
                    "path": full_name,
                    "bytes": size,
                    "sha256": sha256_file(safe_path(bucket, full_name)),
                })
                print(f"Backed up storage object: {bucket}/{full_name} ({size} bytes)")
        if len(entries) < PAGE_SIZE:
            break
        offset += len(entries)


def main():
    if not BASE_URL.startswith("https://"):
        raise RuntimeError("SUPABASE_URL must use HTTPS")
    DEST.mkdir(parents=True, exist_ok=True)
    response = session.get(f"{BASE_URL}/storage/v1/bucket", timeout=60)
    response.raise_for_status()
    buckets = response.json()
    if not isinstance(buckets, list):
        raise RuntimeError("Unexpected bucket listing response")

    manifest = []
    bucket_metadata = []
    for bucket_info in buckets:
        bucket = bucket_info.get("name")
        if not isinstance(bucket, str):
            raise RuntimeError("A Storage bucket has no valid name")
        bucket_metadata.append(bucket_info)
        print(f"Backing up bucket: {bucket}")
        walk_prefix(bucket, "", manifest)

    (DEST / "manifest.json").write_text(
        json.dumps({
            "bucket_settings": bucket_metadata,
            "objects": manifest,
            "object_count": len(manifest),
            "total_bytes": sum(item["bytes"] for item in manifest),
        }, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"Storage backup complete: {len(manifest)} objects")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Storage backup failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        sys.exit(1)
