from typing import Any

from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from shopwello.config import settings

_pool: AsyncConnectionPool | None = None


async def get_pool() -> AsyncConnectionPool:
    global _pool
    if _pool is None:
        if not settings.database_url:
            raise RuntimeError("DATABASE_URL is not set")
        _pool = AsyncConnectionPool(
            conninfo=settings.database_url,
            min_size=1,
            max_size=10,
            open=False,
        )
        await _pool.open()
    return _pool


async def close_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


async def fetchrow(sql: str, params: tuple[Any, ...] | list[Any] = ()) -> dict[str, Any] | None:
    pool = await get_pool()
    async with pool.connection() as conn:
        async with conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(sql, params)
            return await cur.fetchone()


async def fetch(sql: str, params: tuple[Any, ...] | list[Any] = ()) -> list[dict[str, Any]]:
    pool = await get_pool()
    async with pool.connection() as conn:
        async with conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(sql, params)
            rows = await cur.fetchall()
            return list(rows)


async def fetchval(sql: str, params: tuple[Any, ...] | list[Any] = ()) -> Any:
    row = await fetchrow(sql, params)
    if not row:
        return None
    return next(iter(row.values()))


async def execute(sql: str, params: tuple[Any, ...] | list[Any] = ()) -> None:
    pool = await get_pool()
    async with pool.connection() as conn:
        async with conn.cursor() as cur:
            await cur.execute(sql, params)
