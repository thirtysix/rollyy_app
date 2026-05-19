import uuid
from datetime import datetime

from pydantic import BaseModel

from ..db.models import OrderStatus


class OrderCreateIn(BaseModel):
    spot_id: str


class OrderOut(BaseModel):
    id: uuid.UUID
    spot_id: str
    spot_label: str | None = None
    spot_location_name: str | None = None
    price_cents: int
    status: OrderStatus
    vehicle_type: str
    vehicle_notes: str | None
    created_at: datetime
    dispatched_at: datetime | None = None
    completed_at: datetime | None
    eta_minutes: int | None = None
    charger_power_kw: int | None = None

    model_config = {"from_attributes": True}
