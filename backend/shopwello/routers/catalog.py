from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from shopwello.auth_deps import CurrentUser, get_current_user
from shopwello.db import fetch, fetchrow

router = APIRouter(prefix="/v1/catalog", tags=["catalog"])


@router.get("/zones")
async def list_zones(user: CurrentUser = Depends(get_current_user)) -> dict[str, Any]:
    rows = await fetch(
        "SELECT id, name, areas, base_fee, adjacent_fee, cross_fee FROM delivery_zones ORDER BY name",
        (),
    )
    return {
        "zones": [
            {
                "id": str(r["id"]),
                "name": r["name"],
                "areas": list(r["areas"] or []),
                "baseFee": r["base_fee"],
                "adjacentFee": r["adjacent_fee"],
                "crossFee": r["cross_fee"],
            }
            for r in rows
        ]
    }


@router.get("/products/{product_id}")
async def get_product(
    product_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    row = await fetchrow(
        """
        SELECT p.id, p.title, p.description, p.category, p.price, p.stock_count,
               p.image_url, p.order_count, p.is_active
        FROM products p
        WHERE p.id = %s::uuid AND p.is_active = true
        """,
        (product_id,),
    )
    if not row:
        raise HTTPException(404, "Product not found")
    return {
        "id": str(row["id"]),
        "title": row["title"],
        "description": row["description"],
        "category": row["category"],
        "price": row["price"],
        "stockCount": row["stock_count"],
        "imageUrl": row["image_url"] or "",
        "orderCount": row["order_count"],
        "isActive": row["is_active"],
    }
