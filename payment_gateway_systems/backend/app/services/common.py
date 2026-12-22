import hashlib
import json
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.redis import delete_cached, set_cached
from app.models.entities import (
    IdempotencyKey,
    Payment,
    Refund,
    TransactionAuditLog,
    WebhookDelivery,
    WebhookEvent,
)
from app.models.enums import DeliveryStatus, PaymentStatus, RefundStatus

ALLOWED_TRANSITIONS = {
    PaymentStatus.CREATED: {PaymentStatus.PROCESSING},
    PaymentStatus.PROCESSING: {PaymentStatus.SUCCESS, PaymentStatus.FAILED},
    PaymentStatus.SUCCESS: set(),
    PaymentStatus.FAILED: set(),
}


def canonical_hash(value: Any) -> str:
    encoded = json.dumps(value, sort_keys=True, separators=(",", ":"), default=str).encode()
    return hashlib.sha256(encoded).hexdigest()


def transition_payment(
    db: Session,
    payment: Payment,
    target: PaymentStatus,
    actor_id: uuid.UUID | None,
    details: str,
) -> None:
    if target not in ALLOWED_TRANSITIONS[payment.status]:
        raise HTTPException(status_code=409, detail=f"Invalid payment state transition: {payment.status} to {target}")
    previous = payment.status
    payment.status = target
    db.add(
        TransactionAuditLog(
            payment_id=payment.id,
            actor_id=actor_id,
            previous_status=previous.value,
            new_status=target.value,
            details=details,
        )
    )
    if target in (PaymentStatus.SUCCESS, PaymentStatus.FAILED):
        create_payment_webhook(db, payment, target)


def create_payment_webhook(db: Session, payment: Payment, status: PaymentStatus) -> None:
    event_id = f"evt_{uuid.uuid4().hex}"
    timestamp = int(datetime.now(UTC).timestamp())
    payload = {
        "event_id": event_id,
        "event_type": f"payment.{status.value.lower()}",
        "timestamp": timestamp,
        "data": {
            "payment_id": str(payment.id),
            "amount": str(payment.amount),
            "currency": payment.currency,
            "status": status.value,
        },
    }
    import hmac

    signed_content = f"{timestamp}.{event_id}.{canonical_hash(payload)}".encode()
    signature = hmac.new(settings.webhook_secret.encode(), signed_content, hashlib.sha256).hexdigest()
    event = WebhookEvent(
        event_id=event_id,
        event_type=payload["event_type"],
        payment_id=payment.id,
        payload=payload,
        signature=signature,
    )
    db.add(event)
    db.flush()
    db.add(
        WebhookDelivery(
            event_id=event.id,
            user_id=payment.user_id,
            status=DeliveryStatus.PENDING,
            next_attempt_at=datetime.now(UTC),
        )
    )


def process_payment(
    db: Session, payment: Payment, actor_id: uuid.UUID, simulate_failure: bool
) -> None:
    transition_payment(db, payment, PaymentStatus.PROCESSING, actor_id, "Simulation processing started")
    if settings.payment_processing_delay_seconds > 0:
        import time

        time.sleep(settings.payment_processing_delay_seconds)
    final = PaymentStatus.FAILED if simulate_failure else PaymentStatus.SUCCESS
    details = "Simulated provider decline" if simulate_failure else "Simulated provider approval"
    transition_payment(db, payment, final, actor_id, details)


def payment_response_dict(payment: Payment) -> dict[str, Any]:
    return {
        "id": str(payment.id),
        "user_id": str(payment.user_id),
        "parent_payment_id": str(payment.parent_payment_id) if payment.parent_payment_id else None,
        "amount": str(payment.amount),
        "currency": payment.currency,
        "status": payment.status.value,
        "attempt_number": payment.attempt_number,
        "description": payment.description,
        "created_at": payment.created_at.isoformat(),
        "updated_at": payment.updated_at.isoformat(),
    }


def get_refunded_total(db: Session, payment_id: uuid.UUID) -> Decimal:
    total = db.scalar(
        select(func.coalesce(func.sum(Refund.amount), 0)).where(
            Refund.payment_id == payment_id, Refund.status == RefundStatus.SUCCEEDED
        )
    )
    return Decimal(total)


def volume_by_currency(db: Session, user_id: uuid.UUID | None = None) -> dict[str, str]:
    query = (
        select(Payment.currency, func.sum(Payment.amount))
        .where(Payment.status == PaymentStatus.SUCCESS)
        .group_by(Payment.currency)
    )
    if user_id:
        query = query.where(Payment.user_id == user_id)
    return {currency: str(amount) for currency, amount in db.execute(query).all()}


def refunds_by_currency(db: Session, user_id: uuid.UUID | None = None) -> dict[str, str]:
    query = (
        select(Payment.currency, func.sum(Refund.amount))
        .join(Payment, Payment.id == Refund.payment_id)
        .where(Refund.status == RefundStatus.SUCCEEDED)
        .group_by(Payment.currency)
    )
    if user_id:
        query = query.where(Refund.user_id == user_id)
    return {currency: str(amount) for currency, amount in db.execute(query).all()}


def record_delivery_attempt(
    db: Session, delivery: WebhookDelivery, simulate_failure: bool
) -> WebhookDelivery:
    if delivery.status == DeliveryStatus.DELIVERED:
        raise HTTPException(status_code=409, detail="Webhook event has already been delivered")
    if delivery.attempts >= 5:
        raise HTTPException(status_code=409, detail="Webhook retry limit reached")
    now = datetime.now(UTC)
    next_attempt_at = delivery.next_attempt_at
    if next_attempt_at and next_attempt_at.tzinfo is None:
        next_attempt_at = next_attempt_at.replace(tzinfo=UTC)
    if next_attempt_at and next_attempt_at > now:
        raise HTTPException(status_code=429, detail="Webhook retry is not yet due")
    delivery.attempts += 1
    if simulate_failure:
        delivery.status = DeliveryStatus.FAILED
        delivery.last_http_status = 500
        delivery.last_error = "Simulated endpoint failure"
        delivery.next_attempt_at = now + timedelta(seconds=min(2**delivery.attempts, 300))
    else:
        delivery.status = DeliveryStatus.DELIVERED
        delivery.last_http_status = 200
        delivery.last_error = None
        delivery.next_attempt_at = None
    return delivery
