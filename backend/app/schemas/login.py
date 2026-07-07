from pydantic import BaseModel, Field, ConfigDict, EmailStr
from decimal import Decimal
from typing import Literal
from app.enums import User_role, User_state

# Return it after succesfull Login
class Token(BaseModel):
    token: str = Field(description="Token for Authentication in future Requests", examples=["e12ekldqd12&*&%$fg3"])
    type: str = "bearer"

class Login(BaseModel):
    nick_name: str = Field(max_length=30, examples=["NikolakisXD", "jkoukouliantas"])
    password: str = Field(min_length=8, max_length=128, examples=["Admin123!", "%@47G(cmoPBuPGs"])

class Login_Response(BaseModel):
    token: Token
    nick_name: str
    first_name: str
    role: User_role
    state: User_state

    model_config = ConfigDict(from_attributes = True)