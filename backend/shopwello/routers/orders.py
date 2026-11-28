from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from shopwello.auth_deps import CurrentUser, get_current_user
from shopwello.db import fetch, fetchrow

router = APIRouter(prefix="/v1/orders", tags=["orders"])


@router.get("/{order_id}")
async def get_order(
    order_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    row = await fetchrow(
        """
        SELECT o.id, o.order_number, o.status, o.payment_status, o.total, o.subtotal,
               o.delivery_fee, o.delivery_address, o.delivery_phone, o.delivery_name,
               o.created_at, o.shipped_at, o.delivered_at
        FROM orders o
        WHERE o.id = %s::uuid
          AND (
            %s = 'admin'
            OR o.buyer_id = %s::uuid
            OR o.retailer_id = %s::uuid
          )
        """,
        (order_id, user.role, user.sub, user.sub),
    )
    if not row:
        raise HTTPException(404, "Order not found")

    items = await fetch(
        """
        SELECT title, price_at_purchase, quantity, subtotal
        FROM order_items WHERE order_id = %s::uuid
        """,
        (order_id,),
    )
    return {
        "id": str(row["id"]),
        "orderNumber": row["order_number"],
        "status": row["status"],
        "paymentStatus": row["payment_status"],
        "total": row["total"],
        "subtotal": row["subtotal"],
        "deliveryFee": row["delivery_fee"],
        "deliveryAddress": row["delivery_address"],
        "deliveryPhone": row["delivery_phone"],
        "deliveryName": row["delivery_name"],
        "createdAt": row["created_at"].isoformat() if row["created_at"] else None,
        "shippedAt": row["shipped_at"].isoformat() if row["shipped_at"] else None,
        "deliveredAt": row["delivered_at"].isoformat() if row["delivered_at"] else None,
        "items": [
            {
                "title": i["title"],
                "priceAtPurchase": i["price_at_purchase"],
                "quantity": i["quantity"],
                "subtotal": i["subtotal"],
            }
            for i in items
        ],
    }
