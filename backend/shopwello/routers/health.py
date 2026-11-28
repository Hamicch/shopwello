from fastapi import APIRouter, Depends

from shopwello.auth_deps import CurrentUser, get_current_user

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict:
    return {"status": "ok"}


@router.get("/v1/me")
async def me(user: CurrentUser = Depends(get_current_user)) -> dict:
    return {"sub": user.sub, "email": user.email, "role": user.role}
