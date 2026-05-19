from dataclasses import dataclass
from datetime import datetime

import sqlalchemy as sa
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..auth.dependencies import get_current_user
from ..database import get_session
from ..db.models import Order, OrderStatus, User, Vehicle

router = APIRouter(prefix="/users/me/badges", tags=["badges"])

MILES_PER_KWH = 3.5
KG_CO2_PER_KWH = 0.404


@dataclass
class _Criterion:
    key: str
    name: str
    description: str
    target: float
    units: str  # for the progress label


# Catalog. `value_fn` is supplied at evaluation time with the user's totals.
_CATALOG: list[_Criterion] = [
    _Criterion("first_spark", "First Spark", "Complete your first charging session", 1, "session"),
    _Criterion("regular", "Regular", "10 charging sessions complete", 10, "sessions"),
    _Criterion("power_user", "Power User", "50 kWh delivered", 50, "kWh"),
    _Criterion("road_tripper", "Road Tripper", "50 miles of range added", 50, "miles"),
    _Criterion("green", "Going Green", "5 kg of CO₂ saved vs gas", 5, "kg CO₂"),
    _Criterion("multi_ev", "Two-Car Garage", "Own 2 or more vehicles", 2, "vehicles"),
    _Criterion("explorer", "Explorer", "Charged at 2 different spots", 2, "spots"),
    _Criterion("centurion", "Centurion", "100 charging sessions", 100, "sessions"),
]


class BadgeOut(BaseModel):
    key: str
    name: str
    description: str
    earned: bool
    progress: float
    target: float
    units: str
    progress_pct: int  # 0..100, clamped


@router.get("", response_model=list[BadgeOut])
async def list_badges(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[BadgeOut]:
    # Pull completed orders for kwh/miles/CO2/spots.
    stmt = (
        sa.select(Order)
        .where(
            Order.user_id == user.id,
            Order.status == OrderStatus.COMPLETED,
            Order.completed_at.is_not(None),
        )
        .options(selectinload(Order.spot))
    )
    orders = (await session.execute(stmt)).scalars().all()

    total_sessions = len(orders)
    total_kwh = 0.0
    distinct_spots: set[str] = set()
    for o in orders:
        distinct_spots.add(o.spot_id)
        if not o.spot or not o.completed_at:
            continue
        if o.dispatched_at is not None:
            charge_start = o.dispatched_at
        else:
            from datetime import timedelta
            charge_start = o.created_at + timedelta(minutes=o.spot.eta_minutes)
        charging_seconds = max(0.0, (o.completed_at - charge_start).total_seconds())
        total_kwh += (o.spot.charger_power_kw * charging_seconds) / 3600.0
    total_miles = total_kwh * MILES_PER_KWH
    co2_saved = total_kwh * KG_CO2_PER_KWH

    vehicle_count = await session.scalar(
        sa.select(sa.func.count(Vehicle.id)).where(Vehicle.user_id == user.id)
    ) or 0

    progress: dict[str, float] = {
        "first_spark": total_sessions,
        "regular": total_sessions,
        "centurion": total_sessions,
        "power_user": total_kwh,
        "road_tripper": total_miles,
        "green": co2_saved,
        "multi_ev": vehicle_count,
        "explorer": len(distinct_spots),
    }

    out: list[BadgeOut] = []
    for c in _CATALOG:
        p = progress.get(c.key, 0)
        earned = p >= c.target
        pct = min(100, int(round(100 * p / c.target))) if c.target > 0 else 0
        out.append(
            BadgeOut(
                key=c.key,
                name=c.name,
                description=c.description,
                earned=earned,
                progress=round(p, 1),
                target=c.target,
                units=c.units,
                progress_pct=pct,
            )
        )
    return out
