import uuid
from datetime import datetime

from pydantic import BaseModel

from ..db.models import OrderStatus


class OrderCreateIn(BaseModel):
    spot_id: str
    vehicle_id: uuid.UUID | None = None  # falls back to the user's default vehicle
    starting_battery_percent: int | None = None


class OrderOut(BaseModel):
    id: uuid.UUID
    spot_id: str
    spot_label: str | None = None
    spot_location_name: str | None = None
    vehicle_id: uuid.UUID | None = None
    vehicle_name: str | None = None
    vehicle_type: str
    vehicle_notes: str | None
    charger_port_type: str | None = None
    battery_kwh: int | None = None
    starting_battery_percent: int | None = None
    target_charge_percent: int | None = None
    robot_name: str | None = None
    price_cents: int
    status: OrderStatus
    created_at: datetime
    dispatched_at: datetime | None = None
    completed_at: datetime | None
    eta_minutes: int | None = None
    charger_power_kw: int | None = None

    model_config = {"from_attributes": True}
