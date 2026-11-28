import hashlib
import hmac
import json
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from psycopg.rows import dict_row

from shopwello.auth_deps import CurrentUser, get_current_user
from shopwello.config import settings
from shopwello.db import fetch, get_pool

router = APIRouter(tags=["payments"])


def _verify_signature(raw_body: bytes, signature: str | None) -> bool:
    if not signature or not settings.paystack_secret_key:
        return False
    digest = hmac.new(
        settings.paystack_secret_key.encode("utf-8"),
        raw_body,
        hashlib.sha512,
    ).hexdigest()
    return hmac.compare_digest(digest, signature)


@router.post("/v1/payments/initialize")
async def initialize_payment(
    body: dict[str, Any],
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    """Start a Paystack transaction for a checkout batch."""
    if not settings.paystack_secret_key:
        raise HTTPException(503, "Paystack is not configured")

    reference = body.get("reference")
    amount_kobo = body.get("amount_kobo")
    email = body.get("email") or user.email
    if not reference or not isinstance(amount_kobo, int) or not email:
        raise HTTPException(400, "reference, amount_kobo, and email are required")

    payload = {
        "email": email,
        "amount": amount_kobo,
        "reference": reference,
        "currency": "NGN",
        "metadata": body.get("metadata") or {},
    }

    async with httpx.AsyncClient(timeout=30.0) as http:
        res = await http.post(
            "https://api.paystack.co/transaction/initialize",
            headers={
                "Authorization": f"Bearer {settings.paystack_secret_key}",
                "Content-Type": "application/json",
            },
            json=payload,
        )
    data = res.json()
    if res.status_code >= 400 or not data.get("status"):
        raise HTTPException(502, data.get("message") or "Paystack error")

    inner = data.get("data") or {}
    return {
        "authorizationUrl": inner.get("authorization_url"),
        "accessCode": inner.get("access_code"),
        "reference": inner.get("reference") or reference,
        "publicKey": settings.paystack_public_key,
    }


@router.post("/v1/webhooks/paystack")
async def paystack_webhook(request: Request) -> dict[str, str]:
    raw = await request.body()
    sig = request.headers.get("x-paystack-signature")
    if not _verify_signature(raw, sig):
        raise HTTPException(401, "Invalid signature")

    if not settings.paystack_secret_key:
        raise HTTPException(503, "Paystack is not configured")

    try:
        payload = json.loads(raw.decode("utf-8"))
    except json.JSONDecodeError as e:
        raise HTTPException(400, "Invalid JSON") from e

    event = payload.get("event")
    data = payload.get("data") or {}
    if event != "charge.success":
        return {"status": "ignored"}

    reference = data.get("reference")
    if not reference:
        raise HTTPException(400, "Missing reference")

    rows = await fetch(
        "SELECT id, payment_status, status FROM orders WHERE paystack_reference = %s",
        (reference,),
    )
    if not rows:
        return {"status": "no_orders"}

    pool = await get_pool()
    async with pool.connection() as conn:
        async with conn.transaction():
            async with conn.cursor(row_factory=dict_row) as cur:
                for ord_row in rows:
                    if ord_row["payment_status"] == "paid":
                        continue
                    await cur.execute(
                        """
                        UPDATE orders
                        SET payment_status = 'paid', status = 'pending_acceptance'
                        WHERE id = %s::uuid
                        """,
                        (ord_row["id"],),
                    )
                    await cur.execute(
                        "SELECT product_id, quantity FROM order_items WHERE order_id = %s::uuid",
                        (ord_row["id"],),
                    )
                    items = await cur.fetchall()
                    for it in items:
                        await cur.execute(
                            """
                            UPDATE products
                            SET order_count = order_count + %s, updated_at = now()
                            WHERE id = %s::uuid
                            """,
                            (it["quantity"], it["product_id"]),
                        )

    return {"status": "ok"}
