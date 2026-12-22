import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class WebhookTestRequest(BaseModel):
    event_id: str = Field(min_length=1, max_length=100)
    timestamp: int
    payload: dict[str, Any]
    signature: str | None = Field(default=None, max_length=128)


class WebhookEventResponse(BaseModel):
    id: uuid.UUID
    event_id: str
    event_type: str
    payment_id: uuid.UUID | None
    payload: dict[str, Any]
    occurred_at: datetime

    model_config = ConfigDict(from_attributes=True)
