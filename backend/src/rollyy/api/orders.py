import uuid
from datetime import datetime, timezone

import sqlalchemy as sa
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..auth.dependencies import get_current_user
from ..database import get_session
from ..db.models import LedgerKind, Order, OrderStatus, Spot, User, Vehicle
from ..schemas.orders import OrderCreateIn, OrderOut
from ..services.auto_topup import maybe_charge as maybe_auto_topup
from ..services.ledger import InsufficientFundsError, credit, debit
from ..services.pricing import quote_for_spot
from ..services.push import send_push_to_user
from ..services.robots import pick_robot_name

router = APIRouter(prefix="/orders", tags=["orders"])


def _serialize(order: Order, spot: Spot | None = None) -> OrderOut:
    s = spot if spot is not None else order.spot
    return OrderOut(
        id=order.id,
        spot_id=order.spot_id,
        spot_label=s.label if s else None,
        spot_location_name=s.location_name if s else None,
        vehicle_id=order.vehicle_id,
        vehicle_name=order.vehicle_name,
        vehicle_type=order.vehicle_type,
        vehicle_notes=order.vehicle_notes,
        charger_port_type=order.charger_port_type,
        battery_kwh=order.battery_kwh,
        starting_battery_percent=order.starting_battery_percent,
        target_charge_percent=order.target_charge_percent,
        robot_name=order.robot_name,
        price_cents=order.price_cents,
        status=order.status,
        created_at=order.created_at,
        dispatched_at=order.dispatched_at,
        completed_at=order.completed_at,
        eta_minutes=s.eta_minutes if s else None,
        charger_power_kw=s.charger_power_kw if s else None,
    )


async def _load_user_order(
    session: AsyncSession, user_id: uuid.UUID, order_id: uuid.UUID
) -> Order:
    stmt = (
        sa.select(Order)
        .where(Order.id == order_id, Order.user_id == user_id)
        .options(selectinload(Order.spot))
    )
    order = (await session.execute(stmt)).scalar_one_or_none()
    if order is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    return order


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
async def create_order(
    body: OrderCreateIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> OrderOut:
    spot = await session.get(Spot, body.spot_id)
    if spot is None or not spot.active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Spot not found")
    price = quote_for_spot(spot)

    # Resolve which vehicle is being charged: explicit > default > first available.
    vehicle: Vehicle | None = None
    if body.vehicle_id is not None:
        vehicle = await session.get(Vehicle, body.vehicle_id)
        if vehicle is None or vehicle.user_id != user.id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Vehicle not found")
    else:
        result = await session.execute(
            sa.select(Vehicle)
            .where(Vehicle.user_id == user.id)
            .order_by(Vehicle.is_default.desc(), Vehicle.created_at.asc())
            .limit(1)
        )
        vehicle = result.scalar_one_or_none()
        if vehicle is None:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Add a vehicle to your profile before calling the robot.",
            )

    # Sanity-clamp the SOC and only record it if the vehicle has a known battery.
    starting_soc: int | None = None
    if vehicle.battery_kwh is not None and body.starting_battery_percent is not None:
        starting_soc = max(0, min(100, body.starting_battery_percent))

    order = Order(
        user_id=user.id,
        spot_id=spot.id,
        vehicle_id=vehicle.id,
        price_cents=price,
        vehicle_name=vehicle.name,
        vehicle_type=vehicle.vehicle_type.value,
        vehicle_notes=vehicle.notes,
        charger_port_type=vehicle.charger_port_type.value,
        battery_kwh=vehicle.battery_kwh,
        starting_battery_percent=starting_soc,
        target_charge_percent=vehicle.target_charge_percent,
        robot_name=pick_robot_name(),
    )
    session.add(order)
    await session.flush()

    try:
        await debit(session, user.id, price, LedgerKind.CALL_DEBIT, order_id=order.id)
    except InsufficientFundsError as exc:
        await session.rollback()
        raise HTTPException(
            status.HTTP_402_PAYMENT_REQUIRED,
            detail={
                "message": "Insufficient balance",
                "required_cents": exc.required_cents,
                "balance_cents": exc.balance_cents,
                "top_up_url": "/topup",
            },
        ) from exc

    await session.commit()
    await session.refresh(order)

    # After the debit, see if we should fire an auto top-up. Failures are logged
    # inside maybe_auto_topup and don't affect the response.
    await maybe_auto_topup(session, user.id)

    return _serialize(order, spot=spot)


@router.get("", response_model=list[OrderOut])
async def list_orders(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    limit: int = 20,
) -> list[OrderOut]:
    stmt = (
        sa.select(Order)
        .where(Order.user_id == user.id)
        .options(selectinload(Order.spot))
        .order_by(Order.created_at.desc())
        .limit(min(limit, 100))
    )
    orders = (await session.execute(stmt)).scalars().all()
    return [_serialize(o) for o in orders]


@router.get("/{order_id}", response_model=OrderOut)
async def get_order(
    order_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> OrderOut:
    return _serialize(await _load_user_order(session, user.id, order_id))


# Status transitions for the demo. In production the robot fleet reports state;
# here we expose a manual "advance" endpoint that moves REQUESTED → DISPATCHED →
# COMPLETED. DISPATCHED is the "robot connected and charging" state.
_NEXT_STATUS: dict[OrderStatus, OrderStatus] = {
    OrderStatus.REQUESTED: OrderStatus.DISPATCHED,
    OrderStatus.DISPATCHED: OrderStatus.COMPLETED,
}


@router.post("/{order_id}/advance", response_model=OrderOut)
async def advance_order(
    order_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> OrderOut:
    order = await _load_user_order(session, user.id, order_id)
    next_status = _NEXT_STATUS.get(order.status)
    if next_status is None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Order is {order.status.value}; cannot advance",
        )
    order.status = next_status
    if next_status == OrderStatus.DISPATCHED:
        order.dispatched_at = datetime.now(timezone.utc)
    elif next_status == OrderStatus.COMPLETED:
        order.completed_at = datetime.now(timezone.utc)
        if order.dispatched_at is None:
            order.dispatched_at = order.completed_at
    await session.commit()
    await session.refresh(order)

    # Best-effort push. Failures don't bubble up — the order transition already
    # committed, and the user can still see the new status by polling.
    bot = order.robot_name or "Your robot"
    vehicle = order.vehicle_name or "your car"
    if next_status == OrderStatus.DISPATCHED:
        await send_push_to_user(
            session, user.id,
            title=f"{bot} has arrived",
            body=f"Connecting to {vehicle} now.",
            url=f"/order/{order.id}",
            tag=f"order-{order.id}",
        )
    elif next_status == OrderStatus.COMPLETED:
        # Build a SOC delta string if we have the data
        soc_line = ""
        if (
            order.battery_kwh
            and order.starting_battery_percent is not None
            and order.dispatched_at is not None
        ):
            charging_seconds = max(
                0.0, (order.completed_at - order.dispatched_at).total_seconds()
            )
            kwh = (order.spot.charger_power_kw * charging_seconds) / 3600.0 if order.spot else 0
            end_pct = min(100, round(order.starting_battery_percent + (kwh / order.battery_kwh) * 100))
            soc_line = f"{order.starting_battery_percent}% → {end_pct}%"
        body_text = f"All charged up — {soc_line}" if soc_line else "All charged up."
        await send_push_to_user(
            session, user.id,
            title=f"{vehicle} is ready",
            body=body_text,
            url=f"/order/{order.id}",
            tag=f"order-{order.id}",
        )

    return _serialize(order)


@router.post("/{order_id}/cancel", response_model=OrderOut)
async def cancel_order(
    order_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> OrderOut:
    order = await _load_user_order(session, user.id, order_id)
    if order.status not in (OrderStatus.REQUESTED, OrderStatus.DISPATCHED):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Cannot cancel a {order.status.value} order",
        )
    # Full refund while we don't track partial usage.
    await credit(
        session,
        user.id,
        order.price_cents,
        LedgerKind.REFUND,
        order_id=order.id,
    )
    order.status = OrderStatus.CANCELLED
    order.completed_at = datetime.now(timezone.utc)
    await session.commit()
    await session.refresh(order)
    return _serialize(order)
