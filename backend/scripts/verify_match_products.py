#!/usr/bin/env python3
"""Smoke-test DB connectivity and match_products registration. Requires DATABASE_URL."""

import asyncio
import os
import sys

from psycopg.rows import dict_row


async def main() -> None:
    conninfo = os.environ.get("DATABASE_URL")
    if not conninfo:
        print("Set DATABASE_URL", file=sys.stderr)
        sys.exit(1)

    import psycopg

    async with await psycopg.AsyncConnection.connect(conninfo, row_factory=dict_row) as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                "SELECT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'match_products') AS ok"
            )
            row = await cur.fetchone()
            assert row and row["ok"], "match_products function missing — run migrations"

            zero = "[" + ",".join(["0.0"] * 1536) + "]"
            await cur.execute(
                """
                SELECT id FROM match_products(
                  %s::vector(1536),
                  NULL::uuid,
                  NULL::text,
                  NULL::int,
                  NULL::int,
                  0.01::float,
                  1::int
                ) LIMIT 1
                """,
                (zero,),
            )
            await cur.fetchone()
            print("match_products ok (query executed)")


if __name__ == "__main__":
    asyncio.run(main())
