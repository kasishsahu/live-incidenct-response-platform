from fastapi import APIRouter

from app.api.v1 import admin, auth, dashboard, payments, refunds, webhooks

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(payments.router)
api_router.include_router(refunds.router)
api_router.include_router(webhooks.router)
api_router.include_router(admin.router)
api_router.include_router(dashboard.router)
