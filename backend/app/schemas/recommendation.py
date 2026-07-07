from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.enums import Event_state


class Recommendation_Event_Response(BaseModel):
    id: int = Field(ge=1)
    title: str
    type: str
    venue: str
    city: str
    country: str
    start_time: datetime
    end_time: datetime
    capacity: int
    state: Event_state
    description: str | None = None
    min_ticket_price: Decimal | None = None
    score: float
    reason: str
    reason_code: str
    model_score: float | None = None
    category_bonus: float = 0.0
    matched_categories: list[str] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True, protected_namespaces=())


class Event_Visit_Response(BaseModel):
    user_id: int = Field(ge=1)
    event_id: int = Field(ge=1)
    visit_count: int = Field(ge=1)
    updated_time: datetime

    model_config = ConfigDict(from_attributes=True)
