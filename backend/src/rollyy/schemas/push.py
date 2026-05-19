from pydantic import BaseModel


class SubscriptionKeys(BaseModel):
    p256dh: str
    auth: str


class SubscriptionIn(BaseModel):
    endpoint: str
    keys: SubscriptionKeys
    user_agent: str | None = None


class VapidPublicKey(BaseModel):
    public_key: str
