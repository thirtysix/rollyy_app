import uuid

from pydantic import BaseModel, Field

from ..db.models import ChargerPortType, VehicleType


class VehicleIn(BaseModel):
    name: str = Field(min_length=1, max_length=64)
    vehicle_type: VehicleType
    charger_port_type: ChargerPortType
    color: str | None = Field(default=None, max_length=32)
    notes: str | None = Field(default=None, max_length=500)
    battery_kwh: int | None = Field(default=None, ge=10, le=300)
    target_charge_percent: int = Field(default=80, ge=50, le=100)


class VehicleUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=64)
    vehicle_type: VehicleType | None = None
    charger_port_type: ChargerPortType | None = None
    color: str | None = Field(default=None, max_length=32)
    notes: str | None = Field(default=None, max_length=500)
    battery_kwh: int | None = Field(default=None, ge=10, le=300)
    target_charge_percent: int | None = Field(default=None, ge=50, le=100)


class VehicleOut(BaseModel):
    id: uuid.UUID
    name: str
    vehicle_type: VehicleType
    charger_port_type: ChargerPortType
    color: str | None
    notes: str | None
    battery_kwh: int | None
    target_charge_percent: int
    is_default: bool

    model_config = {"from_attributes": True}
