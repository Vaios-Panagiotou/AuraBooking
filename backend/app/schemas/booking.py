from pydantic import BaseModel, Field, ConfigDict
from decimal import Decimal
from app.enums import Booking_state, Event_state
from datetime import datetime

# So we know which person Booking (usefull for Organizer)
class User_Booking_Response(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: str

class Booking_Base(BaseModel):
    count: int
    total_cost: Decimal
    state: Booking_state

class Booking_Response_With_User(Booking_Base):
	user: User_Booking_Response
	id: int
	ticket_type_id: int
	created_time: datetime

class Booking_Response(Booking_Base):
    id: int
    event_id: int
    event_state: Event_state
    ticket_type_id: int
    created_time: datetime
    event_title: str | None = None
    ticket_name: str | None = None
    ticket_price: Decimal | None = None
