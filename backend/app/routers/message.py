from fastapi import APIRouter, HTTPException, Depends, Path, Body, Query
from app.models import Booking, User, Event, Ticket_Type, Message, MessageInfo
from app.security import Auth_Data, get_user_auth
from app.schemas.message import *
from typing import Literal
from app.database import get_db
from sqlalchemy import or_, and_
from sqlalchemy.orm import Session
from app.enums import Sort_Message_Field, ORDER_FUNC_MAP, User_role, User_state, Event_state
from app.schemas.common import Filter_Params
from app.utils import (
    event as utils_event,
    user as utils_user,
    ticket as utils_ticket,
    message as utils_message
)

MESSAGE_FIELD_MAP = {
    Sort_Message_Field.ID: Message.id,
    Sort_Message_Field.TIME: Message.created_time,
    Sort_Message_Field.EVENT: Message.event_id
}


router = APIRouter(tags=["Message"])



@router.get(
    "/messages/my/msg_help",
    summary="Get a list of infos for better Create email",
    status_code=200
)
def get_msg_help(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth)
):
    """
    If Organizer return for Every PUBLISHED Event, Event_Id, Event_Title and for every spair a list of Attedant_Id and Attedant_email thas has do a booking
    If Attedant return for Every PUBLISHED Event you have booking the Event_Id, Event_Title, Organizer_Id, Organizer_Email
    """
    utils_user.require_role(auth_data, [User_role.PARTICIPANT, User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    user = utils_user.get_user(db, auth_data.id)

    if auth_data.role == User_role.ORGANIZER:

        event_ids = [event.id for event in user.own_events]

        rows = (
            db.query(User.id, User.email, Event.id, Event.title)
            .join(User.bookings).join(Booking.ticket_type).join(Ticket_Type.event)
            .where(Event.id.in_(event_ids), Event.state == Event_state.PUBLISHED)
            .distinct()
            .all()
        )

        events_dict = {}
        for attendant_id, attendant_email, event_id, event_title in rows:
            if event_id not in events_dict:
                events_dict[event_id] = {
                    "event_id": event_id,
                    "event_title": event_title,
                    "attendants": []
                }

            events_dict[event_id]["attendants"].append({
                "attendant_id": attendant_id,
                "attendant_email": attendant_email
            })

        return list(events_dict.values())

    events = (
        db.query(Event)
        .join(User.bookings).join(Booking.ticket_type).join(Ticket_Type.event)
        .where(Event.state == Event_state.PUBLISHED, User.id == auth_data.id)
        .distinct()
        .all()
    )

    return [
        {
            "event_id": event.id,
            "event_title": event.title,
            "organizer_id": event.owner.id,
            "organizer_email": event.owner.email
        }
        for event in events
    ]



@router.get(
    "/messages/my",
    summary="Get MY messages base on Paging and filtering parameters Sumary",
    status_code=200,
    response_model=list[Message_Response]
)
def get_my_messages(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
    paging_param: Filter_Params = Depends(),
    readed: bool | None = Query(default=None),
    state: Literal["send", "recv"] = Query(),
    event_id: int | None = Query(gt=0, default=None),
    field: Sort_Message_Field = Query()
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER, User_role.PARTICIPANT])
    utils_user.require_state(auth_data, User_state.ACCEPTED)

    if readed is not None and readed == True and state != "recv":
        raise HTTPException(400, "Only Message you Reacive can be 'readed'")

    query = (
        db.query(Message, MessageInfo, Event.title, User.email)
        .join(MessageInfo.message).join(Message.event)
    )

    if event_id is not None:
        query = query.where(Message.event_id == event_id)

    if readed is not None:
        query = query.where(MessageInfo.is_readed_recver == readed)

    if state == "send":
        query = (
            query.join(User, User.id == MessageInfo.user_id_recv)
            .where(MessageInfo.user_id_send == auth_data.id, MessageInfo.is_deleted_sender == False)
        )
    elif state == "recv":
        query = (
            query.join(User, User.id == MessageInfo.user_id_send)
            .where(MessageInfo.user_id_recv == auth_data.id, MessageInfo.is_deleted_recver == False)
        )

    rows = (
        query.order_by(ORDER_FUNC_MAP[paging_param.order](MESSAGE_FIELD_MAP[field]))
        .offset(paging_param.offset).limit(paging_param.limit).all()
    )

    return [utils_message.create_message_response(message, info, title, email, 30) for message, info, title, email in rows]


@router.get(
    "/messages/my/{message_id}",
    summary="Get a message analitic info. Message belong to me as SENDER/RECVER",
    status_code=200,
    response_model=Message_Main_Response
)
def get_my_message(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
    message_id: int = Path(gt=0)
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER, User_role.PARTICIPANT])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    message = utils_message.get_message(db, message_id)
    utils_user.user_has_message(db, auth_data.id, message.id)

    return Message_Main_Response(
        message_id=message.id,
        event_id=message.event_id,
        theme=message.theme,
        context=message.context,
        created_time=message.created_time,
        event_title=message.event.title
    )




@router.get(
    "/messages/unreaded/count",
    summary="Get the number of the Not readed Messages",
    status_code=200,
    response_model=int
)
def get_unreaded_count(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth)
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER, User_role.PARTICIPANT])
    utils_user.require_state(auth_data, User_state.ACCEPTED)

    return (
        db.query(MessageInfo)
        .join(User.recv_message_infos)
        .where(User.id == auth_data.id, MessageInfo.is_readed_recver == False)
        .count()
    )


# MUST BE TESTED
@router.post(
    "/messages/events/{event_id}/recvs/{user_id}",
    summary="Create a Message, Sender is the User that call the End-Point",
    status_code=201,
    response_model=Message_Response
)
def create_message(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
    event_id: int = Path(gt=0),
    user_id: int = Path(gt=0),
    input: Message_Create = Body()
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER, User_role.PARTICIPANT])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.require_state(event, [Event_state.PUBLISHED])
    user = utils_user.get_user(db, user_id)

    if auth_data.role == User_role.ORGANIZER:
        utils_user.organizer_has_event(event, auth_data.id)

        count = (
            db.query(Booking)
            .join(User.bookings).join(Booking.ticket_type).join(Ticket_Type.event)
            .where(User.id == user_id, Event.id == event_id).count()
        )

        if count == 0:
            raise HTTPException(400, f"This user dont have Bookings in your Event ID {event_id}")

    elif auth_data.role == User_role.PARTICIPANT:
        utils_user.organizer_has_event(event, user_id)

        count = (
            db.query(Booking)
            .join(User.bookings).join(Booking.ticket_type).join(Ticket_Type.event)
            .where(User.id == auth_data.id, Event.id == event_id).count()
        )

        if count == 0:
            raise HTTPException(400, f"You have no bookings in the Event ID {event_id}")

    new_message = Message(
        event_id=event_id,
        theme=input.theme,
        context=input.context
    )
    db.add(new_message)
    db.flush()

    new_infos = MessageInfo(
        message_id=new_message.id,
        user_id_send=auth_data.id,
        user_id_recv=user_id,
    )
    db.add(new_infos)
    db.commit()

    return utils_message.create_message_response(new_message, new_infos, event.title, user.email, 50)


# MUST BE TESTED
@router.put(
    "/messages/readed/{info_id}",
    summary="Change the Message Info to Readed for a User",
    status_code=200,
    response_model=Message_Infos_Response
)
def update_message_infos(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
    info_id: int = Path(gt=0)
):
    utils_user.require_role(auth_data, [User_role.PARTICIPANT, User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    info = utils_message.get_message_info(db, info_id)

    if info.is_readed_recver == True:
        raise HTTPException(409, "Alraedy Readed")

    if auth_data.id != info.user_id_send and auth_data.id != info.user_id_recv:
        raise HTTPException(400, f"Info with ID {info_id} does not belong to You")

    if auth_data.id == info.user_id_send:
        raise HTTPException(400, f"You canot change into Readed a email that you Send")

    info.is_readed_recver = True
    db.commit()

    return Message_Infos_Response(
        is_readed_recver=info.is_readed_recver,
        is_deleted_sender=info.is_deleted_sender,
        is_deleted_recver=info.is_deleted_recver,
        message_info_id=info.id,
        user_id_send=info.user_id_send,
        user_id_recv=info.user_id_recv,
        email=None
    )


# MUST BE TESTED
@router.delete(
    "/message/{info_id}",
    summary="Delete a Message Info if both User delete it. If no info exist for a Message Delete Message too",
    status_code=200
)
def delete_message(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
    info_id: int = Path(gt=0)
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER, User_role.PARTICIPANT])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    info = utils_message.get_message_info(db, info_id)
    message = info.message

    if auth_data.id == info.user_id_recv:
        if info.is_deleted_recver == True:
            raise HTTPException(409, "You have already delete this Message")
        info.is_deleted_recver = True

    elif auth_data.id == info.user_id_send:
        if info.is_deleted_sender == True:
            raise HTTPException(409, "You have already delete this Message")
        info.is_deleted_sender = True

    else:
        raise HTTPException(400, "Message Does not belong to You")

    db.flush()
    if info.is_deleted_sender == True and info.is_deleted_recver == True:
        if info in message.infos:
            message.infos.remove(info)
        db.delete(info)

    db.flush()
    if len(message.infos) == 0:
        db.delete(message)

    db.commit()
