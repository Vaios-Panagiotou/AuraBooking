from pydantic import BaseModel, Field, ConfigDict
from decimal import Decimal

class Ticket_Base(BaseModel):
    name: str = Field(max_length=32)
    price: Decimal = Field(ge=Decimal("0.00"), le=Decimal("9999.99"))
    quantity: int = Field(gt=0)
    available: int = Field(gt=0)
    description: str | None = Field(max_length=256, default=None)

class Ticket_Create(Ticket_Base):
    pass

class Ticket_Response(BaseModel):
    id: int
    name: str
    price: Decimal
    quantity: int
    available: int
    description: str | None
    model_config = ConfigDict(from_attributes = True)

class Ticket_Update(Ticket_Base):
    pass