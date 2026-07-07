from pydantic import BaseModel, Field, ConfigDict, EmailStr, field_validator
from decimal import Decimal
from typing import Literal
from app.enums import User_role, User_state

class User_Base(BaseModel):
    first_name: str = Field(min_length=3, max_length=32)
    last_name: str = Field(min_length=3, max_length=32)
    email: EmailStr = Field(max_length=64)
    phone: str = Field(
        pattern=r"^\+69-\d{3}-\d{3}-\d{2}$",
        description="A Greek phone number",
        examples=["+69-123-456-78"]
    )
    city: str = Field(min_length=3, max_length=32)
    country: Literal["Greece"]
    postal_code: str = Field(
        pattern=r"^\d{3} \d{2}$",
        examples=["123 45"]
    )
    address: str = Field(min_length=3, max_length=60)
    cord_longitude: Decimal = Field(ge=Decimal(-180.00), le=Decimal(180.00))
    cord_latitude: Decimal = Field(ge=Decimal(-90.00), le=Decimal(90.00))


class User_Create(User_Base):
    nick_name: str = Field(min_length=3, max_length=32)
    password: str = Field(
        min_length=6,
        description="Password must be at least 6 characters long and contain an uppercase letter and a special character.",
        examples=["Password1!"]
    )
    afm: str = Field(pattern=r"^\d{10}$")
    role: Literal[User_role.ORGANIZER, User_role.PARTICIPANT]

    @field_validator('password')
    @classmethod
    def validate_password_strength(cls, value: str) -> str:
        if not any(character.isupper() for character in value):
            raise ValueError('Ο κωδικός χρειάζεται τουλάχιστον ένα κεφαλαίο γράμμα.')
        if not any(not character.isalnum() for character in value):
            raise ValueError('Ο κωδικός χρειάζεται τουλάχιστον έναν ειδικό χαρακτήρα.')
        return value


class User_Update(User_Base):
    pass


class User_Response(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: EmailStr
    phone: str
    city: str
    country: Literal["Greece"]
    postal_code: str
    address: str
    cord_longitude: Decimal
    cord_latitude: Decimal
    nick_name: str
    role: User_role
    state: User_state
    afm: str

    model_config = ConfigDict(from_attributes = True)


# A more minimalist response for all Users
class User_Response_Short(BaseModel):
    id: int
    first_name: str
    last_name: str
    nick_name: str
    email: EmailStr
    role: User_role
    state: User_state
    city: str
    country: str

    model_config = ConfigDict(from_attributes = True)
