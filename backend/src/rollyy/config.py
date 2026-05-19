from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="ROLLYY_",
        env_file=".env",
        extra="ignore",
    )

    DATABASE_URL: str = "postgresql+asyncpg://localhost:5432/rollyy"
    JWT_SECRET: str = "CHANGE-ME-insecure-default"
    JWT_ACCESS_TTL_MINUTES: int = 60
    JWT_REFRESH_TTL_DAYS: int = 30
    CORS_ORIGINS: str = "http://localhost:5173"

    STRIPE_SECRET_KEY: str = "sk_test_replace_me"
    STRIPE_PUBLISHABLE_KEY: str = "pk_test_replace_me"
    STRIPE_WEBHOOK_SECRET: str = "whsec_replace_me"
    CURRENCY: str = "usd"

    # Web Push (VAPID). If unset, push.py generates ephemeral per-process keys
    # which means subscriptions die on restart — fine for dev, not for prod.
    VAPID_PUBLIC_KEY: str = ""
    VAPID_PRIVATE_KEY: str = ""
    VAPID_SUBJECT: str = "mailto:dev@example.com"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    if s.JWT_SECRET == "CHANGE-ME-insecure-default":
        import warnings

        warnings.warn("ROLLYY_JWT_SECRET is the insecure default!", stacklevel=2)
    return s
