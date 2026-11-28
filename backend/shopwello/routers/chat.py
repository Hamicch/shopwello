import json
import re
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from shopwello.auth_deps import CurrentUser, get_current_user
from shopwello.config import settings
from shopwello.constants import CHAT_MODEL, EMBED_MODEL, PRODUCT_CATEGORIES
from shopwello.db import fetch, fetchval
from shopwello.openai_client import get_openai

router = APIRouter(prefix="/v1/chat", tags=["chat"])


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    session_id: str | None = None


def _extract_json_object(text: str) -> dict[str, Any]:
    text = text.strip()
    m = re.search(r"\{[\s\S]*\}", text)
    if not m:
        raise ValueError("No JSON in model output")
    return json.loads(m.group())


async def _classify_and_filters(user_message: str) -> dict[str, Any]:
    cat_list = ", ".join(PRODUCT_CATEGORIES)
    system = f"""Analyze the user message. Return JSON only:
{{
  "intent": "product_search" | "clarification" | "checkout" | "general_chat",
  "filters": {{
    "category": one of [{cat_list}] or null,
    "price_min": number in kobo or null,
    "price_max": number in kobo or null,
    "keywords": string or null
  }}
}}
Rules: Map budget to kobo (₦30,000 -> 3000000). keywords = core product term for embedding."""
    client = get_openai()
    resp = await client.chat.completions.create(
        model=CHAT_MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user_message},
        ],
        temperature=0.2,
        max_tokens=300,
    )
    raw = resp.choices[0].message.content or "{}"
    return _extract_json_object(raw)


def _vector_literal(embedding: list[float]) -> str:
    return "[" + ",".join(str(float(x)) for x in embedding) + "]"


async def _embed(text: str) -> list[float]:
    client = get_openai()
    emb = await client.embeddings.create(model=EMBED_MODEL, input=text[:8000])
    return list(emb.data[0].embedding)


async def _match_products(
    embedding: list[float],
    buyer_zone_id: str | None,
    filter_category: str | None,
    filter_price_min: int | None,
    filter_price_max: int | None,
    match_threshold: float,
    match_count: int,
) -> list[dict[str, Any]]:
    vec = _vector_literal(embedding)
    return await fetch(
        """
        SELECT * FROM match_products(
          %s::vector(1536),
          %s::uuid,
          %s::text,
          %s::int,
          %s::int,
          %s::float,
          %s::int
        )
        """,
        (
            vec,
            buyer_zone_id,
            filter_category,
            filter_price_min,
            filter_price_max,
            match_threshold,
            match_count,
        ),
    )


async def _assistant_reply(
    user_message: str,
    products: list[dict[str, Any]],
    filter_note: str | None,
) -> str:
    prod_lines = []
    for p in products:
        prod_lines.append(
            f"- {p['title']} | ₦{p['price']/100:.2f} | stock {p['stock_count']} | category {p['category']}"
        )
    sys = f"""You are ShopWello's shopping assistant in Abuja. Be warm and concise.
Never mention retailers or stores. Only reference products from the list below.
If filter_note is set, briefly explain that exact filters had no match and these are close alternatives.
Products:
{chr(10).join(prod_lines) if prod_lines else '(none)'}
filter_note: {filter_note or 'none'}"""
    client = get_openai()
    resp = await client.chat.completions.create(
        model=CHAT_MODEL,
        messages=[
            {"role": "system", "content": sys},
            {"role": "user", "content": user_message},
        ],
        temperature=0.7,
        max_tokens=500,
    )
    return (resp.choices[0].message.content or "").strip()


@router.post("")
async def chat(
    body: ChatRequest,
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, Any]:
    if not settings.openai_api_key:
        raise HTTPException(503, "OpenAI is not configured")

    analysis = await _classify_and_filters(body.message)
    intent = analysis.get("intent", "general_chat")
    filters = analysis.get("filters") or {}

    if intent in ("general_chat", "checkout", "clarification"):
        client = get_openai()
        resp = await client.chat.completions.create(
            model=CHAT_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": "You are ShopWello assistant in Abuja. Help with shopping or small talk. "
                    "For checkout say user can open the cart. Keep replies short.",
                },
                {"role": "user", "content": body.message},
            ],
            temperature=0.6,
            max_tokens=400,
        )
        text = (resp.choices[0].message.content or "").strip()
        return {"reply": text, "products": [], "intent": intent}

    text_to_embed = filters.get("keywords") or body.message
    embedding = await _embed(text_to_embed)

    buyer_zone_id = await fetchval(
        "SELECT zone_id FROM buyers WHERE id = %s::uuid",
        (user.sub,),
    )

    fc = filters.get("category")
    pmin = filters.get("price_min")
    pmax = filters.get("price_max")
    filter_category = fc if fc in PRODUCT_CATEGORIES else None
    filter_price_min = int(pmin) if isinstance(pmin, (int, float)) else None
    filter_price_max = int(pmax) if isinstance(pmax, (int, float)) else None

    products = await _match_products(
        embedding,
        str(buyer_zone_id) if buyer_zone_id else None,
        filter_category,
        filter_price_min,
        filter_price_max,
        0.3,
        5,
    )
    filter_note: str | None = None
    if not products and (
        filter_category or filter_price_min is not None or filter_price_max is not None
    ):
        products = await _match_products(
            embedding,
            str(buyer_zone_id) if buyer_zone_id else None,
            None,
            None,
            None,
            0.25,
            5,
        )
        filter_note = "Strict filters had no matches; showing closest semantic matches."

    reply = await _assistant_reply(body.message, products, filter_note)

    cards = [
        {
            "id": str(p["id"]),
            "title": p["title"],
            "description": (p.get("description") or "")[:500],
            "price": p["price"],
            "stockCount": p["stock_count"],
            "imageUrl": p.get("image_url") or "",
            "category": p["category"],
            "orderCount": p["order_count"],
            "isActive": True,
        }
        for p in products
    ]

    return {
        "reply": reply,
        "products": cards,
        "intent": "product_search",
        "filter_note": filter_note,
    }
