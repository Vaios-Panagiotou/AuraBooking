from sqlalchemy.orm import Session
from app.models import Message, MessageInfo
from app.schemas.message import Message_Response, Message_Main_Response, Message_Infos_Response
from fastapi import HTTPException


def get_message(db: Session, message_id: int) -> Message:

    message = db.query(Message).where(Message.id == message_id).first()
    if message is None:
        raise HTTPException(404, f"Does not exist Message with ID {message_id}")

    return message

def get_message_info(db: Session, message_info_id: int) -> MessageInfo:

    info = db.query(MessageInfo).where(MessageInfo.id == message_info_id).first()
    if info is None:
        raise HTTPException(404, f"Does not exist MessageInfo with ID {message_info_id}")

    return info


def send_message(db: Session, message_id: int, sender_id: int, recvers_id: list[int]) -> None:

    unique_ids = set(recvers_id)

    infos = []
    for id in unique_ids:
        infos.append(MessageInfo(
            message_id=message_id,
            user_id_send=sender_id,
            user_id_recv=id
        ))

    db.add_all(infos)


def create_message_response(message: Message, info: MessageInfo, title: str, email: str, limit: int) -> Message_Response:

    return Message_Response(
        main = Message_Main_Response(
            message_id=message.id,
            event_id=message.event_id,
            theme=message.theme,
            context=message.context[0:limit],
            created_time=message.created_time,
            event_title=title
        ),
        infos = Message_Infos_Response(
            message_info_id=info.id,
            user_id_send=info.user_id_send,
            user_id_recv=info.user_id_recv,
            is_readed_recver=info.is_readed_recver,
            is_deleted_sender=info.is_deleted_sender,
            is_deleted_recver=info.is_deleted_recver,
            email=email
        )
    )

