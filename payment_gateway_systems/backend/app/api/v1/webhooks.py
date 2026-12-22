import hashlib
import hmac
import time
import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import IntegrityError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import enforce_rate_limit, get_current_user
from app.core.config import settings
from app.db.session import get_db
from app.models.entities import WebhookDelivery, WebhookEvent, User
from app.models.enums import DeliveryStatus
from app.schemas.webhooks import WebhookEventResponse, WebhookTestRequest
from app.services.common import canonical_hash, record_delivery_attempt

router = APIRouter(prefix="/webhooks", tags=["webhooks"], dependencies=[Depends(enforce_rate_limit)])


def make_webhook_signature(timestamp: int, event_id: str, payload: dict) -> str:
    signed_content = f"{timestamp}.{event_id}.{canonical_hash(payload)}".encode()
    return hmac.new(settings.webhook_secret.encode(), signed_content, hashlib.sha256).hexdigest()


@router.post("/test", response_model=WebhookEventResponse, status_code=201)
def accept_test_webhook(
    payload: WebhookTestRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WebhookEvent:
    if abs(int(time.time()) - payload.timestamp) > 300:
        raise HTTPException(status_code=401, detail="Webhook timestamp is outside the allowed replay window")
    expected = make_webhook_signature(payload.timestamp, payload.event_id, payload.payload)
    supplied_signature = payload.signature or expected
    if not hmac.compare_digest(expected, supplied_signature):
        raise HTTPException(status_code=401, detail="Invalid webhook signature")
    if db.scalar(select(WebhookEvent.id).where(WebhookEvent.event_id == payload.event_id)):
        raise HTTPException(status_code=409, detail="Webhook event has already been processed")
    event = WebhookEvent(
        event_id=payload.event_id,
        event_type=str(payload.payload.get("event_type", "test.received"))[:100],
        payment_id=None,
        payload=payload.payload,
        signature=supplied_signature,
        occurred_at=datetime.fromtimestamp(payload.timestamp, UTC),
    )
    db.add(event)
    try:
        db.flush()
        db.add(
            WebhookDelivery(
                event_id=event.id,
                user_id=user.id,
                status=DeliveryStatus.DELIVERED,
                attempts=1,
                last_http_status=200,
            )
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Webhook event has already been processed") from exc
    db.refresh(event)
    return event


@router.get("/events", response_model=list[WebhookEventResponse])
def list_webhook_events(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WebhookEvent]:
    query = (
        select(WebhookEvent)
        .join(WebhookDelivery, WebhookDelivery.event_id == WebhookEvent.id)
        .where(WebhookDelivery.user_id == user.id)
        .order_by(WebhookEvent.occurred_at.desc())
    )
    return list(db.scalars(query.offset(offset).limit(limit)).all())


@router.get("/deliveries")
def list_webhook_deliveries(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    rows = db.execute(
        select(WebhookDelivery, WebhookEvent.event_id, WebhookEvent.event_type)
        .join(WebhookEvent, WebhookDelivery.event_id == WebhookEvent.id)
        .where(WebhookDelivery.user_id == user.id)
        .order_by(WebhookDelivery.created_at.desc())
        .limit(100)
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


@router.post("/deliveries/{delivery_id}/retry")
def retry_webhook_delivery(
    delivery_id: uuid.UUID,
    simulate_failure: bool = False,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    delivery = db.scalar(
        select(WebhookDelivery).where(
            WebhookDelivery.id == delivery_id, WebhookDelivery.user_id == user.id
        ).with_for_update()
    )
    if not delivery:
        raise HTTPException(status_code=404, detail="Webhook delivery not found")
    record_delivery_attempt(db, delivery, simulate_failure)
    db.commit()
    db.refresh(delivery)
    return {
        "id": str(delivery.id),
        "status": delivery.status.value,
        "attempts": delivery.attempts,
        "next_attempt_at": delivery.next_attempt_at,
    }
