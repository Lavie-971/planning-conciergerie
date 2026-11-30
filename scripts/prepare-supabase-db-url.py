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
    scheme_marker = raw.find("://")
    if scheme_marker <= 0:
        raise ValueError("SUPABASE_DB_URL must be a PostgreSQL URI")
    scheme = raw[:scheme_marker].lower()
    if scheme not in ("postgres", "postgresql"):
        raise ValueError("SUPABASE_DB_URL must use postgres:// or postgresql://")

    # Split credentials before parsing the host. This also handles raw reserved
    # characters in passwords (notably [ ] # ? @), then percent-encodes them.
    remainder = raw[scheme_marker + 3:]
    raw_userinfo, separator, endpoint_text = remainder.rpartition("@")
    if not separator:
        raise ValueError("SUPABASE_DB_URL is missing its database credentials")
    raw_user, colon, raw_password = raw_userinfo.partition(":")
    if not colon or not raw_password:
        raise ValueError("SUPABASE_DB_URL must include a database password")

    endpoint = urlsplit("postgresql://" + endpoint_text)
    if not endpoint.hostname:
        raise ValueError("SUPABASE_DB_URL is missing its database hostname")
    host = endpoint.hostname.lower()
    port = endpoint.port

    username = unquote(raw_user)
    # GitHub-hosted runners may not have IPv6 connectivity. The project's
    # direct db.<ref>.supabase.co endpoint resolves to IPv6, so route it
    # through the known EU West 1 Supavisor session pooler instead.
    if host == f"db.{PROJECT_REF}.supabase.co":
        host = "aws-0-eu-west-1.pooler.supabase.com"
        if username == "postgres":
            username = f"postgres.{PROJECT_REF}"
        port = 5432
    elif host.endswith(".pooler.supabase.com"):
        if username == "postgres":
            username = f"postgres.{PROJECT_REF}"
        if port == 6543:
            # pg_dump needs a session connection, not transaction pooling.
            port = 5432

    # URI user/password components must be percent-encoded, especially if a
    # password contains reserved characters copied from the dashboard.
    encoded_user = quote(username, safe=".")
    encoded_password = quote(unquote(raw_password), safe="")
    if ":" in host:
        host = f"[{host}]"
    hostport = host + (f":{port}" if port else "")
    netloc = f"{encoded_user}:{encoded_password}@{hostport}"

    query = parse_qsl(endpoint.query, keep_blank_values=True)
    query = [(key, value) for key, value in query
             if key.lower() not in ("sslmode", "connect_timeout")]
    query.extend((("sslmode", "require"), ("connect_timeout", "15")))
    return urlunsplit((scheme, netloc, endpoint.path or "/postgres",
                       urlencode(query), endpoint.fragment))


def self_test() -> None:
    cases = [
        (
            "postgresql://postgres:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
            "postgresql://postgres.pezxvjollptmwmadykfk:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require&connect_timeout=15",
        ),
        (
            "postgresql://postgres:p@ss:[#]@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?sslmode=disable",
            "postgresql://postgres.pezxvjollptmwmadykfk:p%40ss%3A%5B%23%5D@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require&connect_timeout=15",
        ),
        (
            "postgresql://postgres.pezxvjollptmwmadykfk:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
            "postgresql://postgres.pezxvjollptmwmadykfk:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require&connect_timeout=15",
        ),
        (
            "postgresql://postgres:p%40ss@db.pezxvjollptmwmadykfk.supabase.co:5432/postgres",
            "postgresql://postgres.pezxvjollptmwmadykfk:p%40ss@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require&connect_timeout=15",
        ),
    ]
    for source, expected in cases:
        actual = normalize_database_url(source)
        assert actual == expected, f"Normalization mismatch for safe test case: {actual!r}"
    print("OK: 4 Supabase database URI normalization cases, including reserved password characters")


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
    print("::add-mask::" + normalized)
    endpoint = urlsplit(normalized)
    print(
        "Database endpoint prepared (credentials hidden): "
        f"host={endpoint.hostname}, port={endpoint.port or 5432}, "
        f"user={endpoint.username}, sslmode=require"
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Database URI preparation failed: {type(error).__name__}: {error}", file=sys.stderr)
        sys.exit(1)
