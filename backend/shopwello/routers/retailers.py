from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from shopwello.auth_deps import CurrentUser, get_current_user
from shopwello.db import fetch, fetchrow

router = APIRouter(prefix="/v1/retailers", tags=["retailers"])


def _require_retailer(user: CurrentUser) -> None:
    if user.role != "retailer":
        raise HTTPException(403, "Retailers only")


@router.get("/me")
async def retailer_me(user: CurrentUser = Depends(get_current_user)) -> dict[str, Any]:
    _require_retailer(user)
    row = await fetchrow(
        """
        SELECT id, business_name, kyc_status, zone_id, category, suspended
        FROM retailers WHERE id = %s::uuid
        """,
        (user.sub,),
    )
    if not row:
        raise HTTPException(404, "Retailer not found")
    return {
        "id": str(row["id"]),
        "businessName": row["business_name"],
        "kycStatus": row["kyc_status"],
        "zoneId": str(row["zone_id"]) if row["zone_id"] else None,
        "category": row["category"],
        "suspended": row["suspended"],
    }


@router.get("/me/products")
async def list_my_products(
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    """Retailer's read-only view of their own catalog.

    In Lite MVP retailers don't upload products themselves — admin does it
    on their behalf from a CSV. This endpoint powers the retailer dashboard
    `/retailer/products` so retailers can see exactly what's listed under
    their name and request changes through the admin.

    Returns both active and inactive products; inactive ones are rendered
    with a muted badge so retailers understand admin has hidden them but
    the row still exists (useful for seasonality / out-of-stock cases).
    """
    _require_retailer(user)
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
        (user.sub,),
    )
    return {
        "products": [
            {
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
            for r in rows
        ]
    }


@router.get("/orders")
async def list_retailer_orders(
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    _require_retailer(user)
    rows = await fetch(
        """
        SELECT id, order_number, status, payment_status, total, created_at
        FROM orders
        WHERE retailer_id = %s::uuid
        ORDER BY created_at DESC
        LIMIT 50
        """,
        (user.sub,),
    )
    return {
        "orders": [
            {
                "id": str(r["id"]),
                "orderNumber": r["order_number"],
                "status": r["status"],
                "paymentStatus": r["payment_status"],
                "total": r["total"],
                "createdAt": r["created_at"].isoformat() if r["created_at"] else None,
            }
            for r in rows
        ]
    }
