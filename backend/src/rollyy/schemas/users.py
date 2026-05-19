import uuid

from pydantic import BaseModel, EmailStr, Field

from ..db.models import VehicleType


class UserOut(BaseModel):
    id: uuid.UUID
    email: EmailStr
    vehicle_type: VehicleType
    vehicle_notes: str | None
    balance_cents: int

    model_config = {"from_attributes": True}


class UserUpdateIn(BaseModel):
    vehicle_type: VehicleType | None = None
    vehicle_notes: str | None = Field(default=None, max_length=500)


class PasswordChangeIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class UserStats(BaseModel):
    total_sessions: int
    total_kwh: float
    total_miles_added: float
    co2_kg_saved: float
    lifetime_spent_cents: int
