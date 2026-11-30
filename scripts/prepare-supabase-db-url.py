#!/usr/bin/env python3
"""Safely normalize a Supabase PostgreSQL URI for GitHub Actions backups.

Shared Supavisor pooler URIs require postgres.<project-ref> as the username
and session mode (5432) for pg_dump. Never print the URI or its password.
"""
import os
import sys
from urllib.parse import parse_qsl, quote, unquote, urlencode, urlsplit, urlunsplit

PROJECT_REF = "pezxvjollptmwmadykfk"


def normalize_database_url(raw: str) -> str:
    parsed = urlsplit(raw)
    if parsed.scheme not in ("postgres", "postgresql") or not parsed.hostname:
        raise ValueError("SUPABASE_DB_URL must be a PostgreSQL URI with a hostname")
    if parsed.password is None:
        raise ValueError("SUPABASE_DB_URL must include a database password")

    netloc = parsed.netloc
    host = parsed.hostname.lower()

    if host.endswith(".pooler.supabase.com"):
        raw_userinfo, separator, _ = netloc.rpartition("@")
        if not separator:
            raise ValueError("SUPABASE_DB_URL is missing its database username")
        raw_user, colon, raw_password = raw_userinfo.partition(":")
        if unquote(raw_user) == "postgres":
            raw_user = quote(f"postgres.{PROJECT_REF}", safe=".")
        port = parsed.port
        if port == 6543:
            # pg_dump needs a session connection, not transaction pooling.
            port = 5432
        hostpart = host + (f":{port}" if port else "")
        netloc = raw_user + (colon + raw_password if colon else "") + "@" + hostpart

    query = parse_qsl(parsed.query, keep_blank_values=True)
    query = [(key, value) for key, value in query
             if key.lower() not in ("sslmode", "connect_timeout")]
    query.extend((("sslmode", "require"), ("connect_timeout", "15")))
    return urlunsplit((parsed.scheme, netloc, parsed.path, urlencode(query), parsed.fragment))


def self_test() -> None:
    cases = [
        (
            "postgresql://postgres:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
            "postgresql://postgres.pezxvjollptmwmadykfk:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require&connect_timeout=15",
        ),
        (
            "postgresql://postgres:p%40ss@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?sslmode=disable",
            "postgresql://postgres.pezxvjollptmwmadykfk:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require&connect_timeout=15",
        ),
        (
            "postgresql://postgres.pezxvjollptmwmadykfk:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
            "postgresql://postgres.pezxvjollptmwmadykfk:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require&connect_timeout=15",
        ),
        (
            "postgresql://postgres:p%40ss@db.pezxvjollptmwmadykfk.supabase.co:5432/postgres",
            "postgresql://postgres:p%40ss@db.pezxvjollptmwmadykfk.supabase.co:5432/postgres?sslmode=require&connect_timeout=15",
        ),
    ]
    for source, expected in cases:
        assert normalize_database_url(source) == expected
    print("OK: 4 sanitized Supabase database URI normalization cases")


def main() -> None:
    if len(sys.argv) == 2 and sys.argv[1] == "--self-test":
        self_test()
        return
    raw = os.environ.get("SUPABASE_DB_URL", "")
    if not raw:
        raise ValueError("Missing SUPABASE_DB_URL")
    normalized = normalize_database_url(raw)
    github_env = os.environ.get("GITHUB_ENV")
    if not github_env:
        raise RuntimeError("GITHUB_ENV is required; refusing to print the database URI")
    with open(github_env, "a", encoding="utf-8") as output:
        output.write("SUPABASE_DB_URL=" + normalized + "\n")
    # Mask the normalized variant too; never echo it to the job log.
    print("::add-mask::" + normalized)
    parsed = urlsplit(normalized)
    print(
        "Database endpoint prepared (credentials hidden): "
        f"host={parsed.hostname}, port={parsed.port or 5432}, "
        f"user={parsed.username}, sslmode=require"
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Database URI preparation failed: {type(error).__name__}: {error}", file=sys.stderr)
        sys.exit(1)
