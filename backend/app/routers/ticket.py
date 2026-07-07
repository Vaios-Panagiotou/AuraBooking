from fastapi import APIRouter, Depends, Path, Body, Query
from app.models import Ticket_Type
from app.security import Auth_Data, get_user_auth
from app.schemas.ticket import *
from app.database import get_db
from sqlalchemy.orm import Session
from app.enums import User_role, Event_state, User_state
from app.utils import (
    event as utils_event,
    user as utils_user,
    ticket as utils_ticket
)

router = APIRouter(tags=["Ticket"])


@router.post(
    "/events/{event_id}/tickets",
    summary="Create a new Ticket for a existing Event",
    status_code=201,
    response_model=list[Ticket_Response]
)
def create_event_ticket(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
    event_id: int = Path(gt=0),
    input: Ticket_Create = Body()
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.require_state(event, [Event_state.DRAFT])
    utils_user.organizer_has_event(event, auth_data.id)

    new_ticket = Ticket_Type()
    for key, value in input.model_dump().items():
        setattr(new_ticket, key, value)

    db.add(new_ticket)
    event.ticket_types.append(new_ticket)
    db.commit()

    return event.ticket_types


@router.put(
    "/events/{event_id}/tickets/{ticket_id}",
    summary="Update a existed Ticket from a existed Event",
    response_model=Ticket_Response
)
def update_event_ticket(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
    event_id: int = Path(gt=0), ticket_id: int = Path(gt=0),
    input: Ticket_Update = Body()
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    ticket = utils_ticket.get_ticket(db, ticket_id)
    utils_event.require_state(event, [Event_state.DRAFT])
    utils_user.organizer_has_event(event, auth_data.id)
    utils_event.event_has_ticket(event, ticket)

    for key, value in input.model_dump().items():
        setattr(ticket, key, value)

    db.commit()
    return ticket


@router.delete(
    "/events/{event_id}/tickets/{ticket_id}",
    summary="Delete a existed Ticket from a existed Event",
    response_model=list[Ticket_Response]
)
def delete_event_ticket(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
    event_id: int = Path(gt=0), ticket_id: int = Path(gt=0)
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    ticket = utils_ticket.get_ticket(db, ticket_id)
    utils_event.require_state(event, [Event_state.DRAFT])
    utils_user.organizer_has_event(event, auth_data.id)
    utils_event.event_has_ticket(event, ticket)

    event.ticket_types.remove(ticket)
    db.commit()
    return event.ticket_types


@router.get(
    "/events/{event_id}/tickets",
    summary="Get all the Tickets of existing Event",
    response_model=list[Ticket_Response]
)
def get_event_tickets(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
    event_id: int = Path(gt=0)
):
    event = utils_event.get_event(db, event_id)
    utils_event.ensure_draft_access(event, auth_data)

    return event.ticket_types
