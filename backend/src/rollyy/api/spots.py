from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_session
from ..db.models import Spot
from ..schemas.spots import SpotOut
from ..services.pricing import quote_for_spot

router = APIRouter(prefix="/spots", tags=["spots"])


@router.get("/{spot_id}", response_model=SpotOut)
async def get_spot(spot_id: str, session: AsyncSession = Depends(get_session)) -> SpotOut:
    spot = await session.get(Spot, spot_id)
    if spot is None or not spot.active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Spot not found")
    return SpotOut(
        id=spot.id,
        label=spot.label,
        location_name=spot.location_name,
        active=spot.active,
        quote_cents=quote_for_spot(spot),
        eta_minutes=spot.eta_minutes,
        charger_power_kw=spot.charger_power_kw,
    )
