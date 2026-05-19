import uuid

from pydantic import BaseModel, EmailStr, Field


class UserOut(BaseModel):
    id: uuid.UUID
    email: EmailStr
    balance_cents: int

    model_config = {"from_attributes": True}


class UserUpdateIn(BaseModel):
    # Reserved for future user-level fields. Currently nothing to update directly
    # since vehicle data lives on the Vehicle model.
    pass


class PasswordChangeIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class UserStats(BaseModel):
    total_sessions: int
    total_kwh: float
    total_miles_added: float
    co2_kg_saved: float
    lifetime_spent_cents: int


class AutoTopupOut(BaseModel):
    enabled: bool
    threshold_cents: int
    amount_cents: int
    card_saved: bool


class AutoTopupUpdateIn(BaseModel):
    enabled: bool | None = None
    threshold_cents: int | None = Field(default=None, ge=200, le=10000)
    amount_cents: int | None = Field(default=None, ge=500, le=50000)
