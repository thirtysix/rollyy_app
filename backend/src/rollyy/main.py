from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api import auth, badges, health, orders, payments, push, spots, users, vehicles
from .config import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    settings.require_jwt_secret()
    app = FastAPI(title="Rollyy API", version="0.1.0")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router, prefix="/api")
    app.include_router(auth.router, prefix="/api")
    app.include_router(users.router, prefix="/api")
    app.include_router(vehicles.router, prefix="/api")
    app.include_router(badges.router, prefix="/api")
    app.include_router(push.router, prefix="/api")
    app.include_router(spots.router, prefix="/api")
    app.include_router(orders.router, prefix="/api")
    app.include_router(payments.router, prefix="/api")

    return app


app = create_app()
