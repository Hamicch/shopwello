import re

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = ""
    # Project URL, e.g. https://xxxx.supabase.co — used for JWKS when tokens are ES256 (ECC P-256).
    # If unset, derived from DATABASE_URL when host is db.<ref>.supabase.co
    supabase_url: str = ""
    # Legacy HS256 shared secret — only used when access tokens use algorithm HS256.
    supabase_jwt_secret: str = ""
    openai_api_key: str = ""
    paystack_secret_key: str = ""
    paystack_public_key: str = ""
    cors_origins: str = "http://localhost:3000"
    app_env: str = "development"
    jwt_verify_aud: bool = True

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def supabase_url_resolved(self) -> str:
        u = (self.supabase_url or "").strip().rstrip("/")
        if u:
            return u
        m = re.search(r"@db\.([^.]+)\.supabase\.co", self.database_url or "")
        if m:
            return f"https://{m.group(1)}.supabase.co"
        return ""

    @property
    def jwks_url(self) -> str:
        base = self.supabase_url_resolved
        if not base:
            return ""
        return f"{base}/auth/v1/.well-known/jwks.json"


settings = Settings()
