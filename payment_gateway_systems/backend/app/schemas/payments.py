import uuid
from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, field_validator


class PaymentStatusSchema(StrEnum):
    CREATED = "CREATED"
    PROCESSING = "PROCESSING"
    SUCCESS = "SUCCESS"
    FAILED = "FAILED"


class SimulationOutcome(StrEnum):
    SUCCESS = "success"
    FAILURE = "failure"


class PaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    currency: str = Field(pattern=r"^[A-Z]{3}$")
    description: str | None = Field(default=None, max_length=255)
    simulation_outcome: SimulationOutcome = SimulationOutcome.SUCCESS

    @field_validator("currency")
    @classmethod
    def supported_currency(cls, value: str) -> str:
        if value not in {"USD", "EUR", "GBP", "CAD", "AUD", "JPY"}:
            raise ValueError("Currency is not supported by this simulator")
        return value


class PaymentResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    parent_payment_id: uuid.UUID | None
    amount: Decimal
    currency: str
    status: PaymentStatusSchema
    attempt_number: int
    description: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RefundCreate(BaseModel):
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


class RefundResponse(BaseModel):
    id: uuid.UUID
    payment_id: uuid.UUID
    currency: str
    amount: Decimal
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
