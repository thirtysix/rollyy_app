from pydantic import BaseModel, Field


class CreateIntentIn(BaseModel):
    amount_cents: int = Field(ge=500, le=50000)  # $5.00 min, $500.00 max per top-up
    save_card: bool = False  # save the payment method for auto top-ups


class CreateIntentOut(BaseModel):
    client_secret: str
    publishable_key: str
    amount_cents: int
    currency: str
