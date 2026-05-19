from pydantic import BaseModel


class SpotOut(BaseModel):
    id: str
    label: str
    location_name: str | None
    active: bool
    quote_cents: int
    eta_minutes: int
    charger_power_kw: int
