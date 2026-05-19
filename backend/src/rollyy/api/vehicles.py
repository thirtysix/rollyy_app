import uuid

import sqlalchemy as sa
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth.dependencies import get_current_user
from ..database import get_session
from ..db.models import User, Vehicle
from ..schemas.vehicles import VehicleIn, VehicleOut, VehicleUpdateIn

router = APIRouter(prefix="/users/me/vehicles", tags=["vehicles"])


async def _load_vehicle(session: AsyncSession, user_id: uuid.UUID, vid: uuid.UUID) -> Vehicle:
    v = await session.get(Vehicle, vid)
    if v is None or v.user_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vehicle not found")
    return v


@router.get("", response_model=list[VehicleOut])
async def list_vehicles(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[VehicleOut]:
    stmt = sa.select(Vehicle).where(Vehicle.user_id == user.id).order_by(
        Vehicle.is_default.desc(), Vehicle.created_at.asc()
    )
    rows = (await session.execute(stmt)).scalars().all()
    return [VehicleOut.model_validate(v) for v in rows]


@router.post("", response_model=VehicleOut, status_code=status.HTTP_201_CREATED)
async def create_vehicle(
    body: VehicleIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> VehicleOut:
    # Decide default: first vehicle becomes default automatically.
    count = await session.scalar(
        sa.select(sa.func.count(Vehicle.id)).where(Vehicle.user_id == user.id)
    )
    v = Vehicle(
        user_id=user.id,
        name=body.name,
        vehicle_type=body.vehicle_type,
        charger_port_type=body.charger_port_type,
        color=body.color,
        notes=body.notes,
        battery_kwh=body.battery_kwh,
        target_charge_percent=body.target_charge_percent,
        is_default=(count == 0),
    )
    session.add(v)
    await session.commit()
    await session.refresh(v)
    return VehicleOut.model_validate(v)


@router.patch("/{vehicle_id}", response_model=VehicleOut)
async def update_vehicle(
    vehicle_id: uuid.UUID,
    body: VehicleUpdateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> VehicleOut:
    v = await _load_vehicle(session, user.id, vehicle_id)
    if body.name is not None:
        v.name = body.name
    if body.vehicle_type is not None:
        v.vehicle_type = body.vehicle_type
    if body.charger_port_type is not None:
        v.charger_port_type = body.charger_port_type
    if body.color is not None:
        v.color = body.color or None
    if body.notes is not None:
        v.notes = body.notes or None
    if body.battery_kwh is not None:
        v.battery_kwh = body.battery_kwh
    if body.target_charge_percent is not None:
        v.target_charge_percent = body.target_charge_percent
    await session.commit()
    await session.refresh(v)
    return VehicleOut.model_validate(v)


@router.delete("/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_vehicle(
    vehicle_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> None:
    v = await _load_vehicle(session, user.id, vehicle_id)

    # Forbid removing the last vehicle — the user needs at least one to call a robot.
    total = await session.scalar(
        sa.select(sa.func.count(Vehicle.id)).where(Vehicle.user_id == user.id)
    )
    if total <= 1:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Can't delete your last vehicle. Add another one first.",
        )

    was_default = v.is_default
    await session.delete(v)
    await session.flush()

    if was_default:
        # Promote the oldest remaining vehicle to default.
        successor = (
            await session.execute(
                sa.select(Vehicle).where(Vehicle.user_id == user.id).order_by(Vehicle.created_at.asc()).limit(1)
            )
        ).scalar_one_or_none()
        if successor is not None:
            successor.is_default = True

    await session.commit()


@router.post("/{vehicle_id}/set-default", response_model=VehicleOut)
async def set_default(
    vehicle_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> VehicleOut:
    target = await _load_vehicle(session, user.id, vehicle_id)
    # Clear any existing default, set this one.
    await session.execute(
        sa.update(Vehicle)
        .where(Vehicle.user_id == user.id, Vehicle.id != vehicle_id)
        .values(is_default=False)
    )
    target.is_default = True
    await session.commit()
    await session.refresh(target)
    return VehicleOut.model_validate(target)
