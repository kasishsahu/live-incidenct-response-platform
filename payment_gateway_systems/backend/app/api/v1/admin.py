from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.dependencies import enforce_rate_limit, require_admin
from app.db.session import get_db
from app.models.entities import Payment, Refund, User, WebhookDelivery, WebhookEvent
from app.models.enums import DeliveryStatus, PaymentStatus, RefundStatus
from app.schemas.payments import PaymentResponse, RefundResponse
from app.services.common import refunds_by_currency, volume_by_currency

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(enforce_rate_limit)])


@router.get("/analytics")
def analytics(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    payment_counts = dict(
        db.execute(select(Payment.status, func.count()).group_by(Payment.status)).all()
    )
    return {
        "total_transactions": sum(payment_counts.values()),
        "successful_payments": payment_counts.get(PaymentStatus.SUCCESS, 0),
        "failed_payments": payment_counts.get(PaymentStatus.FAILED, 0),
        "transaction_volume_by_currency": volume_by_currency(db),
        "successful_refunds": db.scalar(
            select(func.count()).select_from(Refund).where(Refund.status == RefundStatus.SUCCEEDED)
        ),
        "refund_volume_by_currency": refunds_by_currency(db),
        "pending_webhook_deliveries": db.scalar(
            select(func.count()).select_from(WebhookDelivery).where(
                WebhookDelivery.status == DeliveryStatus.PENDING
            )
        ),
        "webhook_events": db.scalar(select(func.count()).select_from(WebhookEvent)),
        "status_distribution": {status.value: payment_counts.get(status, 0) for status in PaymentStatus},
    }


@router.get("/transactions", response_model=list[PaymentResponse])
def transactions(
    status_filter: PaymentStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[Payment]:
    query = select(Payment).order_by(Payment.created_at.desc())
    if status_filter:
        query = query.where(Payment.status == status_filter)
    return list(db.scalars(query.offset(offset).limit(limit)).all())


@router.get("/refunds", response_model=list[RefundResponse])
def refunds(
    limit: int = Query(default=50, ge=1, le=100),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[Refund]:
    return list(
        db.scalars(select(Refund).order_by(Refund.created_at.desc()).limit(limit)).all()
    )


@router.get("/webhook-deliveries")
def webhook_deliveries(
    limit: int = Query(default=100, ge=1, le=200),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[dict]:
    rows = db.execute(
        select(WebhookDelivery, WebhookEvent.event_id, WebhookEvent.event_type)
        .join(WebhookEvent, WebhookDelivery.event_id == WebhookEvent.id)
        .order_by(WebhookDelivery.created_at.desc())
        .limit(limit)
    )
    return [
        {
            "id": str(delivery.id),
            "event_id": event_id,
            "event_type": event_type,
            "status": delivery.status.value,
            "attempts": delivery.attempts,
            "next_attempt_at": delivery.next_attempt_at,
            "last_http_status": delivery.last_http_status,
            "last_error": delivery.last_error,
            "created_at": delivery.created_at,
        }
        for delivery, event_id, event_type in rows
    ]
