from datetime import datetime

from ..db.models import Spot


def quote_for_spot(spot: Spot, now: datetime | None = None) -> int:
    """Return the current price in cents for calling a robot to this spot.

    v1: returns base_price_cents. Time-of-day / surge multipliers can plug in
    here without changing call sites.
    """
    _ = now
    return spot.base_price_cents
