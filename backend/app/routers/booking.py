from fastapi import APIRouter, HTTPException, Depends, Path, Body, Query
from app.models import Booking, User, Event, Ticket_Type
from app.security import Auth_Data, get_user_auth
from app.schemas.booking import *
from typing import Literal
from app.database import get_db
from sqlalchemy.orm import Session
from app.enums import Sort_Booking_Field, ORDER_FUNC_MAP, User_role, Event_state, User_state, Booking_state
from app.schemas.common import Filter_Params
from app.utils import (
    event as utils_event,
    user as utils_user,
    ticket as utils_ticket
)

BOOKING_FIELD_MAP = {
    Sort_Booking_Field.ID: Booking.id,
    Sort_Booking_Field.COUNT: Booking.count,
    Sort_Booking_Field.COST: Booking.total_cost,
    Sort_Booking_Field.STATE: Booking.state,
    Sort_Booking_Field.TIME: Booking.created_time,
    Sort_Booking_Field.EVENT_ID: Event.id
}


router = APIRouter(tags=["Booking"])


@router.get(
    "/events/{event_id}/bookings",
    summary="A list of Booking for a existind Event with some User infos",
    response_model=list[Booking_Response_With_User]
)
def get_event_bookings(
    auth_data: Auth_Data = Depends(get_user_auth),
    db: Session = Depends(get_db),
    event_id: int = Path(gt=0),
    paging: Filter_Params = Depends(),
    field: Sort_Booking_Field = Query(),
    state: Booking_state | None = Query(default=None)
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_user.organizer_has_event(event, auth_data.id)

    if field == Sort_Booking_Field.EVENT_ID:
        raise HTTPException(400, f"You canot select this field for Sort")

    query = (
        db.query(Booking, User.id, User.first_name, User.last_name, User.email)
        .join(Booking.user)
        .join(Booking.ticket_type)
        .where(Ticket_Type.event_id == event.id)
    )

    if state is not None:
        query = query.where(Booking.state == state)

    rows = (
        query.order_by(ORDER_FUNC_MAP[paging.order](BOOKING_FIELD_MAP[field]))
        .offset(paging.offset).limit(paging.limit).all()
    )

    result = []
    booking: Booking
    for booking, user_id, first_name, last_name, email in rows:
        temp = Booking_Response_With_User(
            id=booking.id,
            count=booking.count,
            total_cost=booking.total_cost,
            state=booking.state,
            ticket_type_id=booking.ticket_type_id,
            created_time=booking.created_time,
            user=User_Booking_Response(
                id=user_id,
                first_name=first_name,
                last_name=last_name,
                email=email
            )
        )
        result.append(temp)

    return result


@router.get(
    "/bookings/my",
    summary="A list of Bookings from a Attendant (history)",
    response_model=list[Booking_Response]
)
def get_attendant_bookings(
    auth_data: Auth_Data = Depends(get_user_auth),
    db: Session = Depends(get_db),
    paging: Filter_Params = Depends(),
    field: Sort_Booking_Field = Query(default=Sort_Booking_Field.TIME),
    booking_state: Booking_state | None = Query(default=None),
    event_state: Event_state | None = Query(default=None)
):
    utils_user.require_role(auth_data, [User_role.PARTICIPANT])
    utils_user.require_state(auth_data, User_state.ACCEPTED)

    query = db.query(
        Booking, Event.id, Event.state, Event.title, Ticket_Type.name, Ticket_Type.price
    ).join(Booking.ticket_type).join(Ticket_Type.event)
    query = query.where(Booking.user_id == auth_data.id)

    if booking_state is not None:
        query = query.where(Booking.state == booking_state)

    if event_state is not None and event_state != Event_state.DRAFT:
        query = query.where(Event.state == event_state)

    rows = (
        query.order_by(ORDER_FUNC_MAP[paging.order](BOOKING_FIELD_MAP[field]))
        .offset(paging.offset).limit(paging.limit).all()
    )

    result = []
    booking: Booking
    for booking, event_id, state, event_title, ticket_name, ticket_price in rows:
        temp = Booking_Response(
            id=booking.id,
            event_id=event_id,
            event_state=state,
            ticket_type_id=booking.ticket_type_id,
            created_time=booking.created_time,
            count=booking.count,
            total_cost=booking.total_cost,
            state=booking.state,
            event_title=event_title,
            ticket_name=ticket_name,
            ticket_price=ticket_price,
        )
        result.append(temp)

    return result


@router.post(
    "/events/{event_id}/tickets/{ticket_id}",
    summary="Create a Booking for a existed Event with a specific ticket",
    status_code=201,
    response_model=Booking_Response
)
def create_event_booking(
    auth_data: Auth_Data = Depends(get_user_auth),
    db: Session = Depends(get_db),
    event_id: int = Path(gt=0), ticket_id: int = Path(gt=0),
    count: int = Query(gt=0)
):
    utils_user.require_role(auth_data, [User_role.PARTICIPANT])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.require_state(event, [Event_state.PUBLISHED])
    ticket = utils_ticket.get_ticket(db, ticket_id)
    utils_event.event_has_ticket(event, ticket)

    if count > ticket.available:
        raise HTTPException(409, f"You try to Booking {count} tickets but this Ticket type has only {ticket.available} leftovers")

    total_cost = count * ticket.price
    if total_cost > 9999.99:
        raise HTTPException(409, f"TO hight total cost {total_cost}. Limit is 9999.99")

    ticket.available -= count

    new_booking = Booking(
        user_id=auth_data.id,
        ticket_type_id=ticket_id,
        count=count,
        total_cost=total_cost,
    )

    db.add(new_booking)
    db.commit()

    return Booking_Response(
        id=new_booking.id,
        count=new_booking.count,
        total_cost=new_booking.total_cost,
        state=new_booking.state,
        created_time=new_booking.created_time,

        ticket_type_id=ticket_id,
        event_id=event_id,
        event_state=event.state,
        event_title=event.title,
        ticket_name=ticket.name,
        ticket_price=ticket.price,
    )
