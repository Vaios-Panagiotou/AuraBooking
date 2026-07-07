from urllib.parse import urlparse

from pydantic import BaseModel, Field, ConfigDict, field_validator
from datetime import datetime


# Models for Message TABLE

class Message_Main_Base(BaseModel):
    theme: str | None = Field(max_length=64, default=None)
    context: str = Field(max_length=3000)

class Message_Main_Create(Message_Main_Base):
    pass

class Message_Main_Response(BaseModel):
    message_id: int
    event_id: int
    theme: str | None
    context: str
    created_time: datetime

    event_title: str | None
    model_config = ConfigDict(from_attributes = True)


# Models for MessageInfo TABLE

class Message_Infos_Base(BaseModel):
    is_readed_recver: bool
    is_deleted_sender: bool
    is_deleted_recver: bool

class Message_Infos_Update(Message_Infos_Base):
    pass

class Message_Infos_Response(Message_Infos_Base):
    message_info_id: int
    user_id_send: int
    user_id_recv: int

    email: str | None
    model_config = ConfigDict(from_attributes = True)


# Combine above Models into one Final

class Message_Create(Message_Main_Create):
    pass

class Message_Update(Message_Infos_Update):
    pass

class Message_Response(BaseModel):
    main: Message_Main_Response
    infos: Message_Infos_Response

    model_config = ConfigDict(from_attributes = True)

