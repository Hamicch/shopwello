from dataclasses import dataclass
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from shopwello.config import settings

security = HTTPBearer(auto_error=False)

_jwks_client: PyJWKClient | None = None


@dataclass
class CurrentUser:
    sub: str
    email: str | None
    role: str  # from JWT app_metadata / user_metadata / claim


def _decode_token(token: str) -> dict:
    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg") or "HS256"

        decode_kwargs: dict = {
            "options": {"verify_aud": settings.jwt_verify_aud},
        }
        if settings.jwt_verify_aud:
            decode_kwargs["audience"] = "authenticated"

        if alg == "HS256":
            secret = (settings.supabase_jwt_secret or "").strip()
            if not secret:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="SUPABASE_JWT_SECRET required for HS256 tokens",
                )
            return jwt.decode(token, secret, algorithms=["HS256"], **decode_kwargs)

        if alg in ("ES256", "RS256"):
            jwks = settings.jwks_url
            if not jwks:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail=(
                        "SUPABASE_URL or DATABASE_URL (db.<ref>.supabase.co) required "
                        "for ES256/RS256 JWKS verification"
                    ),
                )
            global _jwks_client
            if _jwks_client is None:
                _jwks_client = PyJWKClient(jwks)
            signing_key = _jwks_client.get_signing_key_from_jwt(token)
            return jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                **decode_kwargs,
            )

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Unsupported JWT algorithm: {alg}",
        )
    except jwt.PyJWTError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid token: {e!s}",
        ) from e


def get_current_user(
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
) -> CurrentUser:
    if creds is None or creds.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
        )
    payload = _decode_token(creds.credentials)
    sub = payload.get("sub")
    if not sub:
        raise HTTPException(status_code=401, detail="Invalid token payload")
    email = payload.get("email")
    app_meta = payload.get("app_metadata") or {}
    user_meta = payload.get("user_metadata") or {}
    role = (
        app_meta.get("user_role")
        or app_meta.get("role")
        or user_meta.get("role")
        or "buyer"
    )
    return CurrentUser(sub=sub, email=email, role=str(role))


def optional_user(
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
) -> CurrentUser | None:
    if creds is None:
        return None
    try:
        payload = _decode_token(creds.credentials)
        sub = payload.get("sub")
        if not sub:
            return None
        app_meta = payload.get("app_metadata") or {}
        user_meta = payload.get("user_metadata") or {}
        role = (
            app_meta.get("user_role")
            or app_meta.get("role")
            or user_meta.get("role")
            or "buyer"
        )
        return CurrentUser(sub=sub, email=payload.get("email"), role=str(role))
    except HTTPException:
        return None
