from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from shopwello.config import settings
from shopwello.db import close_pool
from shopwello.routers import admin, catalog, chat, checkout, embeddings, health, orders, payments, retailers


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Pool is created lazily on first DB use; close on shutdown."""
    yield
    await close_pool()


app = FastAPI(title="ShopWello API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(chat.router)
app.include_router(embeddings.router)
app.include_router(catalog.router)
app.include_router(checkout.router)
app.include_router(payments.router)
app.include_router(retailers.router)
app.include_router(admin.router)
app.include_router(orders.router)
