from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models.entities import Payment, User
from app.models.enums import PaymentStatus
from app.services.common import refunds_by_currency, volume_by_currency

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
def summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    counts = dict(
        db.execute(
            select(Payment.status, func.count())
            .where(Payment.user_id == user.id)
            .group_by(Payment.status)
        ).all()
    )
    recent = db.scalars(
        select(Payment).where(Payment.user_id == user.id).order_by(Payment.created_at.desc()).limit(5)
    ).all()
    return {
        "total_transactions": sum(counts.values()),
        "successful_payments": counts.get(PaymentStatus.SUCCESS, 0),
        "failed_payments": counts.get(PaymentStatus.FAILED, 0),
        "transaction_volume_by_currency": volume_by_currency(db, user.id),
        "refund_volume_by_currency": refunds_by_currency(db, user.id),
        "status_distribution": {status.value: counts.get(status, 0) for status in PaymentStatus},
        "recent_transactions": [
            {
                "id": str(payment.id),
                "amount": str(payment.amount),
                "currency": payment.currency,
                "status": payment.status.value,
                "description": payment.description,
                "created_at": payment.created_at,
            }
            for payment in recent
        ],
    }
