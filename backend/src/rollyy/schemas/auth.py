from pydantic import BaseModel, EmailStr, Field

from ..db.models import ChargerPortType, VehicleType


class InitialVehicleIn(BaseModel):
    name: str = Field(min_length=1, max_length=64)
    vehicle_type: VehicleType
    charger_port_type: ChargerPortType
    notes: str | None = Field(default=None, max_length=500)


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    vehicle: InitialVehicleIn


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshIn(BaseModel):
    refresh_token: str
