from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_JWT_SECRET_LEN = 32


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

    def require_jwt_secret(self) -> None:
        """Refuse a missing, placeholder or short JWT secret.

        The default above and the value in .env.example are both public, so a
        token signed with either can be forged by anyone who has read this repo.
        """
        secret = self.JWT_SECRET.strip()
        if secret.upper().startswith("CHANGE-ME") or len(secret) < MIN_JWT_SECRET_LEN:
            raise RuntimeError(
                "ROLLYY_JWT_SECRET is unset, a placeholder, or shorter than "
                f"{MIN_JWT_SECRET_LEN} characters. Set it in backend/.env "
                "(openssl rand -hex 32) before starting the API."
            )

    @property
    def stripe_webhook_configured(self) -> bool:
        """False while the webhook secret is empty or still the placeholder."""
        secret = self.STRIPE_WEBHOOK_SECRET.strip()
        return bool(secret) and "replace_me" not in secret.lower()


@lru_cache
def get_settings() -> Settings:
    return Settings()
