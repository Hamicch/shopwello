import secrets
from collections import defaultdict
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from psycopg.rows import dict_row

from shopwello.auth_deps import CurrentUser, get_current_user
from shopwello.db import fetch, fetchrow, get_pool

router = APIRouter(prefix="/v1/checkout", tags=["checkout"])


class LineItem(BaseModel):
    product_id: str
    quantity: int = Field(ge=1, le=99)


class CheckoutOrdersRequest(BaseModel):
    items: list[LineItem]
    zone_id: str
    delivery_address: str = Field(..., min_length=3)
    delivery_phone: str = Field(..., min_length=8)
    delivery_name: str = Field(..., min_length=2)


def _delivery_fee_for_zone(base: int) -> int:
    return int(base)


@router.post("/orders")
async def create_orders(
    body: CheckoutOrdersRequest,
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    if user.role != "buyer":
        raise HTTPException(403, "Buyers only")

    if not body.items:
        raise HTTPException(400, "Cart is empty")

    buyer = await fetchrow(
        "SELECT id, zone_id FROM buyers WHERE id = %s::uuid",
        (user.sub,),
    )
    if not buyer:
        raise HTTPException(400, "Buyer profile not found")

    qty_map: defaultdict[str, int] = defaultdict(int)
    for i in body.items:
        qty_map[i.product_id] += i.quantity
    product_ids = list(qty_map.keys())

    rows = await fetch(
        """
        SELECT p.id, p.retailer_id, p.title, p.price, p.stock_count, p.is_active,
               r.commission_rate, r.zone_id AS retailer_zone_id
        FROM products p
        JOIN retailers r ON r.id = p.retailer_id
        WHERE p.id = ANY(%s::uuid[])
        """,
        (product_ids,),
    )
    if len(rows) != len(set(product_ids)):
        raise HTTPException(400, "One or more products are invalid")

    by_retailer: dict[str, list[Any]] = {}
    for r in rows:
        rid = str(r["retailer_id"])
        by_retailer.setdefault(rid, []).append(r)

    zone = await fetchrow(
        "SELECT id, base_fee FROM delivery_zones WHERE id = %s::uuid",
        (body.zone_id,),
    )
    if not zone:
        raise HTTPException(400, "Invalid delivery zone")

    orders_out: list[dict[str, Any]] = []
    paystack_reference = f"SW-{secrets.token_hex(12)}"

    pool = await get_pool()
    async with pool.connection() as conn:
        async with conn.transaction():
            async with conn.cursor(row_factory=dict_row) as cur:
                for rid, prows in by_retailer.items():
                    subtotal = 0
                    line_payload: list[tuple] = []
                    for pr in prows:
                        pid = str(pr["id"])
                        q = int(qty_map[pid])
                        if not pr["is_active"] or pr["stock_count"] < q:
                            raise HTTPException(400, f"Insufficient stock for {pr['title']}")
                        await cur.execute(
                            "SELECT reserve_stock(%s::uuid, %s::int) AS ok",
                            (pid, q),
                        )
                        row = await cur.fetchone()
                        ok = row and row.get("ok")
                        if not ok:
                            raise HTTPException(400, f"Could not reserve stock for {pr['title']}")
                        line_sub = int(pr["price"]) * q
                        subtotal += line_sub
                        line_payload.append((pid, pr["title"], int(pr["price"]), q, line_sub))

                    commission_rate = float(prows[0]["commission_rate"] or 0.1)
                    commission_amount = int(subtotal * commission_rate)
                    delivery_fee = _delivery_fee_for_zone(int(zone["base_fee"]))
                    total = subtotal + delivery_fee

                    await cur.execute("SELECT generate_order_number() AS n")
                    rnum = await cur.fetchone()
                    order_number = rnum["n"] if rnum else None

                    confirmation_token = secrets.token_urlsafe(18)

                    await cur.execute(
                        """
                        INSERT INTO orders (
                          order_number, buyer_id, retailer_id, zone_id, status,
                          payment_method, payment_status, paystack_reference,
                          delivery_address, delivery_phone, delivery_name,
                          delivery_fee, subtotal, commission_amount, total,
                          confirmation_token
                        )
                        VALUES (
                          %s, %s::uuid, %s::uuid, %s::uuid, 'awaiting_payment',
                          'paystack', 'pending', %s,
                          %s, %s, %s,
                          %s, %s, %s, %s,
                          %s
                        )
                        RETURNING id
                        """,
                        (
                            order_number,
                            user.sub,
                            rid,
                            body.zone_id,
                            paystack_reference,
                            body.delivery_address,
                            body.delivery_phone,
                            body.delivery_name,
                            delivery_fee,
                            subtotal,
                            commission_amount,
                            total,
                            confirmation_token,
                        ),
                    )
                    ins = await cur.fetchone()
                    order_id = ins["id"] if ins else None

                    for pid, title, price, q, line_sub in line_payload:
                        await cur.execute(
                            """
                            INSERT INTO order_items (order_id, product_id, title, price_at_purchase, quantity, subtotal)
                            VALUES (%s::uuid, %s::uuid, %s, %s, %s, %s)
                            """,
                            (order_id, pid, title, price, q, line_sub),
                        )

                    orders_out.append(
                        {
                            "id": str(order_id),
                            "orderNumber": order_number,
                            "retailerId": rid,
                            "subtotal": subtotal,
                            "deliveryFee": delivery_fee,
                            "total": total,
                            "status": "awaiting_payment",
                        }
                    )

    grand_total = sum(o["total"] for o in orders_out)

    return {
        "paystackReference": paystack_reference,
        "amountKobo": grand_total,
        "orders": orders_out,
        "metadata": {"order_ids": [o["id"] for o in orders_out]},
    }
