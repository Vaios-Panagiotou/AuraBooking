# All usefull enumerates goes here

from enum import StrEnum
from sqlalchemy import desc, asc

class Media_type(StrEnum):
    WEBP = "webp"
    JPG  = "jpg"
    JPEG = "jpeg"
    PNG  = "png"
    MP4  = "mp4"
    WEBM = "webm"

class Event_state(StrEnum):
    DRAFT     = "draft"
    PUBLISHED = "published"
    COMPLETED = "completed"
    CANCELLED = "cancelled"

class User_role(StrEnum):
    SUPERUSER   = "superuser"
    ORGANIZER   = "organizer"
    PARTICIPANT = "participant"

class User_state(StrEnum):
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    PENDING  = "pending"

class Booking_state(StrEnum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"



# For Better End-Point code
class Sort_Order(StrEnum):
    ASC = "asc"
    DESC = "desc"

ORDER_FUNC_MAP = {
    Sort_Order.ASC: asc,
    Sort_Order.DESC: desc
}

class Sort_Category_Field(StrEnum):
    ID = "id"
    NAME = "name"

class Sort_Event_Field(StrEnum):
    ID = "id"
    TITLE = "title"
    START = "start"
    END = "end"
    CITY = "city"
    STATE = "state"
    COST = "cost"

class Sort_User_Field(StrEnum):
    ID = "id"
    FIRST_NAME = "first_name"
    LAST_NAME = "last_name"
    STATE = "state"
    ROLE = "role"
    CITY = "city"

class Sort_Booking_Field(StrEnum):
    ID = "id"
    COUNT = "count"
    COST = "total_cost"
    STATE = "state"
    TIME = "created_time"
    EVENT_ID = "event_id"

class Sort_Message_Field(StrEnum):
    ID = "id"
    TIME = "time"
    EVENT = "event"