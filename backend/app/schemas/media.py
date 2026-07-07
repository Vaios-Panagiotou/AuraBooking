from urllib.parse import urlparse

from pydantic import BaseModel, Field, ConfigDict, field_validator
from app.enums import Media_type
from datetime import datetime

# Base values only
class Media_Base(BaseModel):
    type: Media_type
    name: str | None = Field(default=None, max_length=32)
    url: str = Field(min_length=1, max_length=128)
    is_teaser: bool

    @field_validator("url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        if value.startswith("/uploads/"):
            return value
        parsed = urlparse(value)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("Χρησιμοποίησε έγκυρο σύνδεσμο φωτογραφίας.")
        return value

# Only values needed for Create
class Media_Create(Media_Base):
    pass

# Propably the Return value in every Media Router
class Media_Response(BaseModel):
    id: int
    type: Media_type
    name: str | None
    url: str
    is_teaser: bool
    event_id: int
    is_teaser: bool
    created_time: datetime
    updated_time: datetime

    model_config = ConfigDict(from_attributes = True)

# Body for when we want to Update something in a Media
class Media_Update(Media_Base):
    pass
