import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import enforce_rate_limit, get_current_user
from app.core.redis import get_cached, set_cached
from app.db.session import get_db
from app.models.entities import IdempotencyKey, Payment, TransactionAuditLog, User
from app.models.enums import PaymentStatus
from app.schemas.payments import PaymentCreate, PaymentResponse, PaymentStatusSchema
from app.services.common import (
    canonical_hash,
    payment_response_dict,
    process_payment,
    transition_payment,
)

router = APIRouter(prefix="/payments", tags=["payments"], dependencies=[Depends(enforce_rate_limit)])


def _idempotent_payment(
    db: Session, user: User, key: str, request_hash: str
) -> Payment | None:
    record = db.scalar(
        select(IdempotencyKey).where(IdempotencyKey.user_id == user.id, IdempotencyKey.key == key)
    )
    if record is None:
        return None
    if record.request_hash != request_hash:
        raise HTTPException(status_code=409, detail="Idempotency-Key was already used with a different request")
    payment = db.get(Payment, record.payment_id)
    if payment is None:
        raise HTTPException(status_code=409, detail="Idempotency record has no associated payment")
    return payment


@router.post("", response_model=PaymentResponse, status_code=201)
def create_payment(
    payload: PaymentCreate,
    response: Response,
    idempotency_key: str = Header(alias="Idempotency-Key", min_length=8, max_length=255),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Payment:
    request_data = payload.model_dump(mode="json")
    request_hash = canonical_hash(request_data)
    existing = _idempotent_payment(db, user, idempotency_key, request_hash)
    if existing:
        response.status_code = 200
        return existing

    payment = Payment(
        user_id=user.id,
        amount=payload.amount,
        currency=payload.currency,
        description=payload.description,
        status=PaymentStatus.CREATED,
    )
    db.add(payment)
    try:
        db.flush()
        db.add(
            IdempotencyKey(
                user_id=user.id,
                key=idempotency_key,
                request_hash=request_hash,
                payment_id=payment.id,
            )
        )
        process_payment(db, payment, user.id, payload.simulation_outcome.value == "failure")
        db.commit()
        db.refresh(payment)
        set_cached(f"payment:{payment.id}", payment_response_dict(payment))
        return payment
    except IntegrityError as exc:
        db.rollback()
        existing = _idempotent_payment(db, user, idempotency_key, request_hash)
        if existing:
            response.status_code = 200
            return existing
        raise HTTPException(status_code=409, detail="Payment request conflicts with an existing transaction") from exc


@router.get("", response_model=list[PaymentResponse])
def list_payments(
    status_filter: PaymentStatusSchema | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Payment]:
    query = select(Payment).where(Payment.user_id == user.id).order_by(Payment.created_at.desc())
    if status_filter:
        query = query.where(Payment.status == status_filter.value)
    return list(db.scalars(query.offset(offset).limit(limit)).all())


@router.get("/{payment_id}", response_model=PaymentResponse)
def get_payment(
    payment_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Payment:
    payment = db.scalar(select(Payment).where(Payment.id == payment_id, Payment.user_id == user.id))
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    cached = get_cached(f"payment:{payment.id}")
    if cached and cached.get("status") == payment.status.value:
        return PaymentResponse.model_validate(cached)  # cache is validated against PostgreSQL state
    set_cached(f"payment:{payment.id}", payment_response_dict(payment))
    return payment


@router.get("/{payment_id}/audit")
def payment_audit(
    payment_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    payment = db.scalar(select(Payment).where(Payment.id == payment_id, Payment.user_id == user.id))
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    logs = db.scalars(
        select(TransactionAuditLog)
        .where(TransactionAuditLog.payment_id == payment_id)
        .order_by(TransactionAuditLog.created_at.asc())
    ).all()
    return [
        {
            "id": str(log.id),
            "previous_status": log.previous_status,
            "new_status": log.new_status,
            "details": log.details,
            "created_at": log.created_at,
        }
        for log in logs
    ]


@router.post("/{payment_id}/retry", response_model=PaymentResponse, status_code=201)
def retry_payment(
    payment_id: uuid.UUID,
    response: Response,
    idempotency_key: str = Header(alias="Idempotency-Key", min_length=8, max_length=255),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Payment:
    original = db.scalar(select(Payment).where(Payment.id == payment_id, Payment.user_id == user.id))
    if not original:
        raise HTTPException(status_code=404, detail="Payment not found")
    if original.status != PaymentStatus.FAILED:
        raise HTTPException(status_code=409, detail="Only failed payments can be retried")
    request_hash = canonical_hash({"retry_payment_id": str(original.id)})
    existing = _idempotent_payment(db, user, idempotency_key, request_hash)
    if existing:
        response.status_code = 200
        return existing

    retry = Payment(
        user_id=user.id,
        parent_payment_id=original.id,
        amount=original.amount,
        currency=original.currency,
        description=original.description,
        attempt_number=original.attempt_number + 1,
        status=PaymentStatus.CREATED,
    )
    db.add(retry)
    try:
        db.flush()
        db.add(
            IdempotencyKey(
                user_id=user.id,
                key=idempotency_key,
                request_hash=request_hash,
                payment_id=retry.id,
            )
        )
        transition_payment(db, retry, PaymentStatus.PROCESSING, user.id, "Retry processing started")
        transition_payment(db, retry, PaymentStatus.SUCCESS, user.id, "Simulated retry approval")
        db.commit()
        db.refresh(retry)
        return retry
    except IntegrityError as exc:
        db.rollback()
        existing = _idempotent_payment(db, user, idempotency_key, request_hash)
        if existing:
            response.status_code = 200
            return existing
        raise HTTPException(status_code=409, detail="Payment retry conflicts with an existing transaction") from exc
