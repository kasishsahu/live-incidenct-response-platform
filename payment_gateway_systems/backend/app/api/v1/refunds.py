import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import enforce_rate_limit, get_current_user
from app.db.session import get_db
from app.models.entities import Payment, Refund, User
from app.models.enums import PaymentStatus, RefundStatus
from app.schemas.payments import RefundCreate, RefundResponse
from app.services.common import canonical_hash, get_refunded_total

router = APIRouter(tags=["refunds"], dependencies=[Depends(enforce_rate_limit)])


@router.post("/payments/{payment_id}/refund", response_model=RefundResponse, status_code=201)
def create_refund(
    payment_id: uuid.UUID,
    payload: RefundCreate,
    idempotency_key: str = Header(alias="Idempotency-Key", min_length=8, max_length=255),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Refund:
    request_hash = canonical_hash({"payment_id": str(payment_id), "amount": str(payload.amount)})
    existing = db.scalar(
        select(Refund).where(Refund.user_id == user.id, Refund.idempotency_key == idempotency_key)
    )
    if existing:
        if existing.request_hash != request_hash:
            raise HTTPException(status_code=409, detail="Idempotency-Key was reused with a different refund")
        return existing

    payment = db.scalar(
        select(Payment).where(Payment.id == payment_id, Payment.user_id == user.id).with_for_update()
    )
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.status != PaymentStatus.SUCCESS:
        raise HTTPException(status_code=409, detail="Only successful payments can be refunded")
    refunded = get_refunded_total(db, payment.id)
    if payload.amount > Decimal(payment.amount) - refunded:
        raise HTTPException(status_code=422, detail="Refund amount exceeds the remaining refundable balance")
    refund = Refund(
        payment_id=payment.id,
        user_id=user.id,
        idempotency_key=idempotency_key,
        request_hash=request_hash,
        amount=payload.amount,
        status=RefundStatus.SUCCEEDED,
    )
    db.add(refund)
    try:
        db.commit()
        db.refresh(refund)
        return refund
    except IntegrityError as exc:
        db.rollback()
        existing = db.scalar(
            select(Refund).where(Refund.user_id == user.id, Refund.idempotency_key == idempotency_key)
        )
        if existing and existing.request_hash == request_hash:
            return existing
        raise HTTPException(status_code=409, detail="Refund request conflicts with an existing refund") from exc


@router.get("/refunds", response_model=list[RefundResponse])
def list_refunds(
    payment_id: uuid.UUID | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Refund]:
    query = select(Refund).where(Refund.user_id == user.id).order_by(Refund.created_at.desc())
    if payment_id:
        query = query.where(Refund.payment_id == payment_id)
    return list(db.scalars(query.offset(offset).limit(limit)).all())
