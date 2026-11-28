from functools import lru_cache

from openai import AsyncOpenAI

from shopwello.config import settings


@lru_cache(maxsize=1)
def get_openai() -> AsyncOpenAI:
    key = settings.openai_api_key
    if not key:
        raise RuntimeError("OPENAI_API_KEY is not set")
    return AsyncOpenAI(api_key=key)
