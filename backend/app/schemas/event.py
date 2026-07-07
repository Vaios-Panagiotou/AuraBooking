from pydantic import BaseModel, Field, ConfigDict, PositiveInt
from app.schemas.common import *
from app.schemas.category import Category_Response
from app.schemas.media import Media_Response
from app.schemas.ticket import Ticket_Response
from app.enums import Event_state, Sort_Event_Field
from datetime import datetime
from decimal import Decimal

class Event_Base(BaseModel):
    title: str = Field(max_length=256)
    type: str = Field(max_length=32)
    venue: str = Field(max_length=32)
    address: str = Field(max_length=32)
    city: str = Field(max_length=32)
    country: str = Field(max_length=32)
    cord_longitude: Decimal = Field(
        max_digits=8, decimal_places=5,
        ge=-180.00, le=180.00
    )
    cord_latitude: Decimal = Field(
        max_digits=7, decimal_places=5,
        ge=-90.00, le=90.00
    )
    start_time: datetime
    end_time: datetime
    capacity: int = Field(gt=0)
    description: str | None = Field(max_length=3000, default=None)

class Event_Create(Event_Base):
    pass

# A detail response
class Event_Response(BaseModel):
    id: int = Field(gt=0)
    user_id: int
    title: str
    type: str
    venue: str 
    address: str
    city: str
    country: str 
    cord_longitude: Decimal
    cord_latitude: Decimal
    start_time: datetime
    end_time: datetime
    capacity: int
    description: str | None
    updated_time: datetime
    state: Event_state
    categories: list[Category_Response] = []
    ticket_types: list[Ticket_Response] = []
    medias: list[Media_Response] = []

    model_config = ConfigDict(from_attributes = True)

# A short response
class Event_Response_Short(BaseModel):
    id: int
    title: str
    city: str
    start_time: datetime
    end_time: datetime

    state: Event_state
    categories: list[str]
    tickets_cost: list[Decimal]
    media: Media_Response | None

    model_config = ConfigDict(from_attributes = True)

class Event_Catalog_Response(BaseModel):
    total: int
    items: list[Event_Response_Short]

class Event_Response_Short_Super(BaseModel):
    id: int
    title: str
    city: str
    state: Event_state
    start_time: datetime
    end_time: datetime

    model_config = ConfigDict(from_attributes = True)

class Event_Update(Event_Base):
    pass

# More searching Options
class Event_search_options(BaseModel):
    q: str | None = Field(max_length=200, default=None)
    title: str | None = Field(max_length=50, default=None) # We check for Match
    description: str | None = Field(max_length=200, default=None) # We check for Match
    city: str | None = Field(max_length=32, default=None)
    categories: list[PositiveInt] | None = None # Categories ID
    start_time: datetime | None = None
    end_time: datetime | None = None
    min_cost: Decimal = Field(Decimal("0.00"), ge=Decimal("0.00"))
    max_cost: Decimal = Field(Decimal("9999.99"), ge=Decimal("0.00"), le=Decimal("9999.99"))
    state: Event_state | None = None

class All_param(Event_search_options, Filter_Params):
    field: Sort_Event_Field = Sort_Event_Field.ID
