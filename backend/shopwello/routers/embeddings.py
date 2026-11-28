from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from shopwello.auth_deps import CurrentUser, get_current_user
from shopwello.config import settings
from shopwello.constants import EMBED_MODEL
from shopwello.db import execute, fetchrow
from shopwello.openai_client import get_openai

router = APIRouter(prefix="/v1/embeddings", tags=["embeddings"])


def _vector_literal(embedding: list[float]) -> str:
    return "[" + ",".join(str(float(x)) for x in embedding) + "]"


class EmbedResponse(BaseModel):
    product_id: str
    updated: bool


@router.post("/products/{product_id}", response_model=EmbedResponse)
async def embed_product(
    product_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> EmbedResponse:
    if user.role not in ("retailer", "admin"):
        raise HTTPException(403, "Retailers or admins only")
    if not settings.openai_api_key:
        raise HTTPException(503, "OpenAI is not configured")

    if user.role == "retailer":
        row = await fetchrow(
            "SELECT id, title, description, category, retailer_id FROM products WHERE id = %s::uuid",
            (product_id,),
        )
        if not row or str(row["retailer_id"]) != user.sub:
            raise HTTPException(404, "Product not found")
    else:
        row = await fetchrow(
            "SELECT id, title, description, category FROM products WHERE id = %s::uuid",
            (product_id,),
        )
        if not row:
            raise HTTPException(404, "Product not found")

    text = f"{row['title']} {row['description']} {row['category']}"
    client = get_openai()
    emb = await client.embeddings.create(model=EMBED_MODEL, input=text[:8000])
    vec = _vector_literal(list(emb.data[0].embedding))

    await execute(
        """
        UPDATE products
        SET embedding = %s::vector(1536), updated_at = now()
        WHERE id = %s::uuid
        """,
        (vec, product_id),
    )
    return EmbedResponse(product_id=product_id, updated=True)
