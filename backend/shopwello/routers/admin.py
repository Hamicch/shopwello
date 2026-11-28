import logging
from typing import Any

from fastapi import APIRouter, Body, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from shopwello.auth_deps import CurrentUser, get_current_user
from shopwello.catalog_csv import (
    MAX_ROWS,
    ParsedRow,
    ParseResult,
    embedding_text,
    parse_products_csv,
)
from shopwello.config import settings
from shopwello.constants import EMBED_MODEL
from shopwello.db import execute, fetch, fetchrow, get_pool
from shopwello.openai_client import get_openai

log = logging.getLogger(__name__)

router = APIRouter(prefix="/v1/admin", tags=["admin"])

# Hard cap on total upload size so a pathological file can't exhaust memory
# before we get a chance to validate row count. 2MB holds ~20k CSV rows with
# descriptions — well above MAX_ROWS, but a clean upper bound.
MAX_UPLOAD_BYTES = 2 * 1024 * 1024


def _require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise HTTPException(403, "Admins only")


def _vector_literal(embedding: list[float]) -> str:
    """Serialise an embedding for pgvector insertion.

    Mirrors `embeddings._vector_literal` — kept duplicate rather than
    imported to avoid coupling this router to a sibling router's internals.
    If a third call site appears, lift into a shared module.
    """
    return "[" + ",".join(str(float(x)) for x in embedding) + "]"


def _serialize_retailer_row(r: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(r["id"]),
        "businessName": r["business_name"],
        "kycStatus": r["kyc_status"],
        "contactName": r.get("full_name"),
        "phone": r.get("phone"),
        "category": r.get("category"),
        "cacNumber": r.get("cac_number"),
        "createdAt": r["created_at"].isoformat() if r.get("created_at") else None,
        "applicationStatus": r.get("application_status"),
        "applicationStep": r.get("step_completed"),
        "rejectionReason": r.get("rejection_reason"),
    }


@router.get("/retailers/pending")
async def pending_retailers(user: CurrentUser = Depends(get_current_user)) -> dict[str, Any]:
    """List retailers whose KYC is awaiting review.

    Joins the latest `retailer_applications` row so the admin queue can show
    what step the retailer reached and any prior rejection reason without a
    second round-trip per row.
    """
    _require_admin(user)
    rows = await fetch(
        """
        SELECT
          r.id,
          r.business_name,
          r.kyc_status,
          r.category,
          r.cac_number,
          r.created_at,
          p.full_name,
          p.phone,
          ra.status          AS application_status,
          ra.step_completed,
          ra.rejection_reason
        FROM retailers r
        JOIN profiles p ON p.id = r.id
        LEFT JOIN LATERAL (
          SELECT status, step_completed, rejection_reason
          FROM retailer_applications
          WHERE retailer_id = r.id
          ORDER BY created_at DESC
          LIMIT 1
        ) ra ON TRUE
        WHERE r.kyc_status = 'pending_review'
        ORDER BY r.created_at ASC
        LIMIT 100
        """,
        (),
    )
    return {"retailers": [_serialize_retailer_row(r) for r in rows]}


@router.get("/retailers/verified")
async def verified_retailers(
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    """List retailers whose KYC has been approved.

    Powers the admin dashboard's "Manage catalogs" section so an admin can
    pick a retailer and upload products on their behalf (concierge MVP).
    Excludes suspended storefronts because we don't want admins seeding
    catalogs for retailers we've paused. Results are capped; once we have
    real volume this should grow a cursor + search.
    """
    _require_admin(user)
    rows = await fetch(
        """
        SELECT
          r.id,
          r.business_name,
          r.kyc_status,
          r.category,
          r.cac_number,
          r.created_at,
          p.full_name,
          p.phone,
          NULL::text AS application_status,
          NULL::int  AS step_completed,
          NULL::text AS rejection_reason
        FROM retailers r
        JOIN profiles p ON p.id = r.id
        WHERE r.kyc_status = 'verified' AND r.suspended = FALSE
        ORDER BY r.business_name ASC
        LIMIT 200
        """,
        (),
    )
    return {"retailers": [_serialize_retailer_row(r) for r in rows]}


@router.get("/retailers/{retailer_id}")
async def get_retailer(
    retailer_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    _require_admin(user)
    row = await fetchrow(
        """
        SELECT
          r.id,
          r.business_name,
          r.kyc_status,
          r.category,
          r.cac_number,
          r.created_at,
          p.full_name,
          p.phone,
          ra.status          AS application_status,
          ra.step_completed,
          ra.rejection_reason
        FROM retailers r
        JOIN profiles p ON p.id = r.id
        LEFT JOIN LATERAL (
          SELECT status, step_completed, rejection_reason
          FROM retailer_applications
          WHERE retailer_id = r.id
          ORDER BY created_at DESC
          LIMIT 1
        ) ra ON TRUE
        WHERE r.id = %s::uuid
        """,
        (retailer_id,),
    )
    if not row:
        raise HTTPException(404, "Retailer not found")
    return _serialize_retailer_row(row)


@router.post("/retailers/{retailer_id}/verify")
async def verify_retailer(
    retailer_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    """Approve a retailer's KYC.

    Transitions both `retailers.kyc_status` and the latest
    `retailer_applications` row in a single statement (CTE), so we can never
    leave the two tables disagreeing about the application outcome. Only
    retailers currently in `pending_review` are eligible — everything else
    returns 404 to keep the admin UI idempotent without surfacing state drift
    as a generic 500.
    """
    _require_admin(user)
    row = await fetchrow(
        """
        WITH updated_retailer AS (
          UPDATE retailers
             SET kyc_status = 'verified',
                 verified_at = now()
           WHERE id = %s::uuid
             AND kyc_status = 'pending_review'
         RETURNING id
        ),
        latest_app AS (
          SELECT id FROM retailer_applications
           WHERE retailer_id = (SELECT id FROM updated_retailer)
           ORDER BY created_at DESC
           LIMIT 1
        ),
        updated_app AS (
          UPDATE retailer_applications
             SET status = 'approved',
                 rejection_reason = NULL,
                 updated_at = now()
           WHERE id = (SELECT id FROM latest_app)
         RETURNING retailer_id
        )
        SELECT id FROM updated_retailer
        """,
        (retailer_id,),
    )
    if not row:
        raise HTTPException(404, "Retailer not found or not pending review")
    return {"status": "verified", "retailerId": str(row["id"])}


class RejectBody(BaseModel):
    reason: str = Field(min_length=1, max_length=1000)


@router.post("/retailers/{retailer_id}/reject")
async def reject_retailer(
    retailer_id: str,
    body: RejectBody = Body(...),
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    """Reject a retailer's KYC with a reason surfaced on `/retailer/status`."""
    _require_admin(user)
    row = await fetchrow(
        """
        WITH updated_retailer AS (
          UPDATE retailers
             SET kyc_status = 'rejected'
           WHERE id = %s::uuid
             AND kyc_status = 'pending_review'
         RETURNING id
        ),
        latest_app AS (
          SELECT id FROM retailer_applications
           WHERE retailer_id = (SELECT id FROM updated_retailer)
           ORDER BY created_at DESC
           LIMIT 1
        ),
        updated_app AS (
          UPDATE retailer_applications
             SET status = 'rejected',
                 rejection_reason = %s,
                 updated_at = now()
           WHERE id = (SELECT id FROM latest_app)
         RETURNING retailer_id
        )
        SELECT id FROM updated_retailer
        """,
        (retailer_id, body.reason.strip()),
    )
    if not row:
        raise HTTPException(404, "Retailer not found or not pending review")
    return {"status": "rejected", "retailerId": str(row["id"])}


# ---------------------------------------------------------------------------
# Admin-operated product catalog for a retailer.
#
# Scope decision (Lite MVP, 2026-04): retailers do not self-serve product
# uploads. They email a CSV to admin; admin uploads it here on their behalf.
# `retailer_id` is always taken from the URL path (bound to the target
# retailer), never from the CSV — so a mis-labelled column can't cross-
# pollinate catalogs.
# ---------------------------------------------------------------------------


def _serialize_product_row(r: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(r["id"]),
        "title": r["title"],
        "description": r["description"],
        "category": r["category"],
        "priceKobo": r["price"],
        "stockCount": r["stock_count"],
        "lowStockThreshold": r["low_stock_threshold"],
        "imageUrl": r["image_url"],
        "sku": r.get("sku"),
        "isActive": r["is_active"],
        "source": r.get("source"),
        "uploadedAt": r["uploaded_at"].isoformat() if r.get("uploaded_at") else None,
        "updatedAt": r["updated_at"].isoformat() if r.get("updated_at") else None,
        "createdAt": r["created_at"].isoformat() if r.get("created_at") else None,
    }


@router.get("/retailers/{retailer_id}/products")
async def list_retailer_products(
    retailer_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    """Admin view of a retailer's full product catalog (active + inactive)."""
    _require_admin(user)

    # Confirm the retailer exists up-front so a typo in the URL returns a
    # proper 404 instead of an empty list, which would look like success.
    retailer = await fetchrow(
        "SELECT id, business_name FROM retailers WHERE id = %s::uuid",
        (retailer_id,),
    )
    if not retailer:
        raise HTTPException(404, "Retailer not found")

    rows = await fetch(
        """
        SELECT id, title, description, category, price, stock_count,
               low_stock_threshold, image_url, sku, is_active, source,
               uploaded_at, updated_at, created_at
        FROM products
        WHERE retailer_id = %s::uuid
        ORDER BY updated_at DESC
        LIMIT 500
        """,
        (retailer_id,),
    )
    return {
        "retailer": {
            "id": str(retailer["id"]),
            "businessName": retailer["business_name"],
        },
        "products": [_serialize_product_row(r) for r in rows],
    }


async def _maybe_embed_rows(
    product_rows: list[dict[str, Any]], parsed_by_sku: dict[str, ParsedRow]
) -> int:
    """Best-effort embedding for newly inserted / updated products.

    Returns the number of rows successfully embedded. Embedding failure is
    logged but never fails the upload — the CSV has already been committed
    to the DB. A separate reindex endpoint exists to retry.

    `parsed_by_sku` lets us look up the embedding text for an upsert without
    another DB round-trip. Rows without SKUs (insert-only path) fall back
    to the row's own returned title/description/category.
    """
    if not settings.openai_api_key or not product_rows:
        return 0

    texts: list[str] = []
    ids: list[str] = []
    for row in product_rows:
        sku = row.get("sku")
        if sku and sku in parsed_by_sku:
            texts.append(embedding_text(parsed_by_sku[sku]))
        else:
            texts.append(
                f"{row['title']} {row['description']} {row['category']}"[:8000]
            )
        ids.append(str(row["id"]))

    try:
        client = get_openai()
        # Single batched call — text-embedding-3-small accepts list input
        # and is O(rows) on our end (~1 second per ~50 rows in practice).
        result = await client.embeddings.create(model=EMBED_MODEL, input=texts)
    except Exception as e:  # noqa: BLE001 — best-effort, never fatal
        log.warning("catalog_csv: embedding batch failed: %s", e)
        return 0

    # Per-row UPDATE is fine for MVP batch sizes (<= MAX_ROWS). Upgrade to
    # `UPDATE ... FROM unnest(...)` if we ever bulk-import thousands.
    embedded = 0
    for pid, item in zip(ids, result.data, strict=False):
        vec = _vector_literal(list(item.embedding))
        try:
            await execute(
                "UPDATE products SET embedding = %s::vector(1536), updated_at = now() WHERE id = %s::uuid",
                (vec, pid),
            )
            embedded += 1
        except Exception as e:  # noqa: BLE001
            log.warning("catalog_csv: failed to persist embedding for %s: %s", pid, e)
    return embedded


@router.post("/retailers/{retailer_id}/products/upload")
async def upload_retailer_products(
    retailer_id: str,
    file: UploadFile = File(...),
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    """Admin-on-behalf-of-retailer product CSV upload.

    Flow:
      1. Confirm caller is admin and retailer exists.
      2. Read the upload with a hard byte cap.
      3. Parse + validate the CSV in one pass (`parse_products_csv`).
         Atomic: any row-level error rejects the whole batch.
      4. Upsert all validated rows in a single DB transaction. SKU-bearing
         rows upsert on `(retailer_id, sku)`; SKU-less rows insert-only.
      5. Best-effort batch embedding so the new catalog is searchable
         immediately. Embedding failure is non-fatal — the rows are
         already persisted and will surface via metadata filters until
         re-embedded.

    Returns a summary the admin UI uses to show counts + any non-fatal
    warnings (e.g. category coercions).
    """
    _require_admin(user)

    retailer = await fetchrow(
        "SELECT id, business_name, kyc_status FROM retailers WHERE id = %s::uuid",
        (retailer_id,),
    )
    if not retailer:
        raise HTTPException(404, "Retailer not found")

    # Size guard BEFORE decoding. `UploadFile` streams from disk so
    # `.read()` without a limit would happily pull a gigabyte into RAM.
    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            413,
            f"CSV exceeds {MAX_UPLOAD_BYTES // (1024 * 1024)}MB cap "
            f"({MAX_ROWS} rows max per upload).",
        )

    result: ParseResult = parse_products_csv(raw)
    if not result.ok:
        # 422 so the admin UI can render per-line errors without treating
        # this as a generic server failure.
        raise HTTPException(
            422,
            {
                "message": "CSV validation failed",
                "errors": [
                    {"line": e.line, "message": e.message} for e in result.errors
                ],
                "warnings": [
                    {"line": w.line, "message": w.message} for w in result.warnings
                ],
            },
        )

    parsed_by_sku: dict[str, ParsedRow] = {r.sku: r for r in result.rows if r.sku}

    inserted = 0
    updated = 0
    returned_rows: list[dict[str, Any]] = []

    # Single transaction: if any row fails to persist (e.g. FK violation
    # because the retailer was deleted mid-upload), the whole batch rolls
    # back and the admin retries.
    pool = await get_pool()
    async with pool.connection() as conn:
        async with conn.transaction():
            async with conn.cursor() as cur:
                for row in result.rows:
                    if row.sku:
                        await cur.execute(
                            """
                            INSERT INTO products (
                                retailer_id, title, description, category,
                                price, stock_count, image_url, sku, is_active,
                                source, uploaded_by, uploaded_at, updated_at
                            )
                            VALUES (%s::uuid, %s, %s, %s, %s, %s, %s, %s, %s,
                                    'admin_csv', %s::uuid, now(), now())
                            ON CONFLICT (retailer_id, sku) WHERE sku IS NOT NULL
                            DO UPDATE SET
                              title = EXCLUDED.title,
                              description = EXCLUDED.description,
                              category = EXCLUDED.category,
                              price = EXCLUDED.price,
                              stock_count = EXCLUDED.stock_count,
                              image_url = EXCLUDED.image_url,
                              is_active = EXCLUDED.is_active,
                              source = EXCLUDED.source,
                              uploaded_by = EXCLUDED.uploaded_by,
                              uploaded_at = EXCLUDED.uploaded_at,
                              updated_at = now()
                            RETURNING id, title, description, category, sku,
                                      (xmax = 0) AS inserted
                            """,
                            (
                                retailer_id,
                                row.title,
                                row.description,
                                row.category,
                                row.price_kobo,
                                row.stock,
                                row.image_url,
                                row.sku,
                                row.is_active,
                                user.sub,
                            ),
                        )
                    else:
                        await cur.execute(
                            """
                            INSERT INTO products (
                                retailer_id, title, description, category,
                                price, stock_count, image_url, is_active,
                                source, uploaded_by, uploaded_at, updated_at
                            )
                            VALUES (%s::uuid, %s, %s, %s, %s, %s, %s, %s,
                                    'admin_csv', %s::uuid, now(), now())
                            RETURNING id, title, description, category, sku,
                                      TRUE AS inserted
                            """,
                            (
                                retailer_id,
                                row.title,
                                row.description,
                                row.category,
                                row.price_kobo,
                                row.stock,
                                row.image_url,
                                row.is_active,
                                user.sub,
                            ),
                        )
                    res = await cur.fetchone()
                    if res is None:
                        # Shouldn't happen — the INSERT either succeeds or
                        # the ON CONFLICT path runs. Belt-and-braces.
                        continue
                    # psycopg returns tuples by default for cursors without
                    # dict_row configured at this level.
                    pid, title, description, category, sku, is_inserted = res
                    if is_inserted:
                        inserted += 1
                    else:
                        updated += 1
                    returned_rows.append(
                        {
                            "id": pid,
                            "title": title,
                            "description": description,
                            "category": category,
                            "sku": sku,
                        }
                    )

    embedded = await _maybe_embed_rows(returned_rows, parsed_by_sku)

    return {
        "retailerId": str(retailer["id"]),
        "retailerBusinessName": retailer["business_name"],
        "inserted": inserted,
        "updated": updated,
        "embedded": embedded,
        "warnings": [
            {"line": w.line, "message": w.message} for w in result.warnings
        ],
    }
