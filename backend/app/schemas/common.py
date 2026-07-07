# A Filter Schema

from pydantic import BaseModel, Field
from app.enums import Sort_Order

class Filter_Params(BaseModel):
    limit: int = Field(default=10, ge=1, le=100)
    offset: int = Field(default=0, ge=0)
    order: Sort_Order = Field(default=Sort_Order.ASC)