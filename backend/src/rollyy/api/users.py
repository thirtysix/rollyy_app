import sqlalchemy as sa
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..auth.dependencies import get_current_user, hash_password, verify_password
from ..database import get_session
from ..db.models import LedgerEntry, LedgerKind, Order, OrderStatus, User
from ..schemas.users import PasswordChangeIn, UserOut, UserStats, UserUpdateIn

router = APIRouter(prefix="/users", tags=["users"])

# Same heuristics the frontend uses, kept here for server-side consistency.
MILES_PER_KWH = 3.5
KG_CO2_PER_KWH_GAS_EQUIVALENT = 0.404  # avg US grid emits ~0.4 kg/kWh; an ICE
                                       # car emits ~8.9 kg CO2/gallon and gets
                                       # ~24 mpg → ~0.37 kg/mi. We avoid most
                                       # of those by going electric — assume
                                       # ~0.404 kg CO2 saved per kWh delivered.


@router.patch("/me", response_model=UserOut)
async def update_me(
    body: UserUpdateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> UserOut:
    if body.vehicle_type is not None:
        user.vehicle_type = body.vehicle_type
    if body.vehicle_notes is not None:
        user.vehicle_notes = body.vehicle_notes or None
    await session.commit()
    await session.refresh(user)
    return UserOut.model_validate(user)


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
async def change_password(
    body: PasswordChangeIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> None:
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Current password is wrong")
    user.password_hash = hash_password(body.new_password)
    await session.commit()


@router.get("/me/stats", response_model=UserStats)
async def get_my_stats(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> UserStats:
    # Pull completed orders with their spot (we need charger_power_kw and the
    # session length). This is a small per-user query, no pagination needed.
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

    total_kwh = 0.0
    for o in orders:
        if not o.spot or not o.completed_at:
            continue
        # Prefer the explicit dispatched_at anchor when present; fall back to
        # created_at + eta for historic orders that pre-date the column.
        if o.dispatched_at is not None:
            charge_start = o.dispatched_at
        else:
            from datetime import timedelta
            charge_start = o.created_at + timedelta(minutes=o.spot.eta_minutes)
        charging_seconds = max(0.0, (o.completed_at - charge_start).total_seconds())
        total_kwh += (o.spot.charger_power_kw * charging_seconds) / 3600.0

    total_spent_cents = await session.scalar(
        sa.select(sa.func.coalesce(sa.func.sum(-LedgerEntry.amount_cents), 0)).where(
            LedgerEntry.user_id == user.id,
            LedgerEntry.kind == LedgerKind.CALL_DEBIT,
        )
    )

    return UserStats(
        total_sessions=len(orders),
        total_kwh=round(total_kwh, 2),
        total_miles_added=round(total_kwh * MILES_PER_KWH, 1),
        co2_kg_saved=round(total_kwh * KG_CO2_PER_KWH_GAS_EQUIVALENT, 2),
        lifetime_spent_cents=int(total_spent_cents or 0),
    )
