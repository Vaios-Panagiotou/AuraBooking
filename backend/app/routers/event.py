from fastapi import APIRouter, Depends, Path, Query, Body, HTTPException, Request, Response
from datetime import datetime
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import func
from app.models import Event, User, Category, Ticket_Type, Message
from app.schemas.event import *
from app.schemas.message import Message_Main_Base
from app.enums import Sort_Event_Field, ORDER_FUNC_MAP, User_role, User_state, Booking_state
from app.database import get_db
from app.security import Auth_Data
from app.security import get_user_auth
from app.utils import (
    event as utils_event,
    media as utils_media,
    user as utils_user,
    message as utils_message
)

router = APIRouter(tags=["Events"])

# Mapping for Sort fields with SQL code
EVENT_FIELD_MAP = {
    Sort_Event_Field.ID: Event.id,
    Sort_Event_Field.TITLE: Event.title,
    Sort_Event_Field.CITY: Event.city,
    Sort_Event_Field.START: Event.start_time,
    Sort_Event_Field.END: Event.end_time,
    Sort_Event_Field.STATE: Event.state,
}


@router.get(
    "/events/owner/{organizer_id}",
    summary="Get the event IDs owned by an organizer",
    status_code=200,
    response_model=list[int]
)
def get_event_ids_by_owner(
    request: Request,
    organizer_id: int = Path(gt=0),
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
):
    """Only superusers can retrieve an organizer's event IDs."""
    utils_user.require_role(auth_data, [User_role.SUPERUSER])

    organizer = utils_user.get_user(db, organizer_id)
    if organizer.role != User_role.ORGANIZER:
        raise HTTPException(409, f"Ο χρήστης με κωδικό {organizer_id} δεν είναι διοργανωτής.")

    event_ids = [
        event_id
        for (event_id,) in db.query(Event.id)
        .where(Event.user_id == organizer_id, Event.state != Event_state.DRAFT)
        .order_by(Event.id)
        .all()
    ]

    return event_ids


def event_short_response(event: Event) -> Event_Response_Short:

    result_event = Event_Response_Short(
        id=event.id,
        title=event.title,
        city=event.city,
        state=event.state,
        start_time=event.start_time,
        end_time=event.end_time,
        categories=[category.name for category in event.categories],
        tickets_cost=[ticket.price for ticket in event.ticket_types],
        media=None
    )

    for media in event.medias:
        if media.is_teaser == True:
            result_event.media = media
            break

    return result_event


@router.post(
    "/events",
    summary="Create a Event for a organizer",
    status_code=201,
    response_model=Event_Response
)
def create_event(
    input: Event_Create = Body(),
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth)
):
    """ **Only Organizers** can use this End-Point """
    utils_user.require_role(auth_data=auth_data, allowed_roles=[User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)

    # Event does not have unique FIELDS exepct ID
    new_event = Event()
    for key, value in input.model_dump().items():
        setattr(new_event, key, value)
    new_event.state = Event_state.DRAFT

    organizer = db.query(User).where(User.id == auth_data.id).first()
    new_event.owner = organizer
    db.add(new_event)
    db.commit()
    return new_event


@router.put(
    "/events/complete",
    summary="For every finished event (with time) change its state into Completed",
    response_model=list[Event_Response_Short_Super]
)
def complete_event(
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth)
):
    utils_user.require_role(auth_data, [User_role.SUPERUSER])
    events = db.query(Event).where(Event.end_time < datetime.now(), Event.state == Event_state.PUBLISHED).all()

    for event in events:
        event.state = Event_state.COMPLETED

    db.commit()
    return events


@router.put(
    "/events/{event_id}/co_owners",
    summary="Add co owners on a already existed Event",
    response_model=list[PositiveInt], # A list of Owners ID
    deprecated=True
)
def add_event_owners(
    auth_data: Auth_Data = Depends(get_user_auth),
    db: Session = Depends(get_db),
    event_id: int = Path(gt=0),
    more_organizers: list[PositiveInt] = Query() # A list of Organizers ID
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.ensure_draft_access(event, auth_data)

    co_organizers = db.query(User).where(User.role == User_role.ORGANIZER, User.id.in_(set(more_organizers))).all()

    for organizer in co_organizers:
        if organizer not in event.owners:
            event.owners.append(organizer)

    db.commit()
    return [owner.id for owner in event.owners]


@router.put(
    "/events/published/{event_id}",
    summary="Change state to Published",
    status_code=200,
    response_model=Event_Response
)
def published_event(
    event_id: int = Path(gt=0),
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth)
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.require_state(event, [Event_state.DRAFT])
    utils_user.organizer_has_event(event, auth_data.id)

    total_tickets = 0
    for ticket in event.ticket_types:
        total_tickets += ticket.quantity

    if total_tickets != event.capacity:
        raise HTTPException(409, f"Το σύνολο των εισιτηρίων ({total_tickets}) πρέπει να είναι ίσο με τη χωρητικότητα ({event.capacity}).")

    if event.categories == None or len(event.categories) == 0:
        raise HTTPException(409, "Πρόσθεσε τουλάχιστον μία κατηγορία πριν δημοσιεύσεις την εκδήλωση.")

    if event.start_time >= event.end_time:
        raise HTTPException(409, "Event end time is before start time")

    event.state = Event_state.PUBLISHED
    db.commit()
    return event


@router.put(
    "/events/cancelled/{event_id}",
    summary="Change state to Cancelled",
    status_code=200,
    response_model=Event_Response
)
def cancelled_event(
    event_id: int = Path(gt=0),
    input: Message_Main_Base = Body(),
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth)
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.require_state(event, [Event_state.PUBLISHED])
    utils_user.organizer_has_event(event, auth_data.id)

    new_msg = Message(
        event_id=event_id,
        theme=input.theme,
        context=input.context
    )
    db.add(new_msg)
    db.flush()
    utils_message.send_message(db, new_msg.id, auth_data.id, [booking.user_id for booking in event.bookings])

    for booking in event.bookings:
        booking.state = Booking_state.CANCELLED

    event.state = Event_state.CANCELLED
    db.commit()
    return event



@router.put(
    "/events/{event_id}",
    summary="Update an already existing Event",
    status_code=200,
    response_model=Event_Response
)
def update_event(
    input: Event_Update = Body(),
    event_id: int = Path(gt=0),
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth)
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.require_state(event, [Event_state.DRAFT])
    utils_user.organizer_has_event(event, auth_data.id)

    for key, value in input.model_dump().items():
        setattr(event, key, value)

    db.commit()
    return event


@router.delete(
    "/events/{event_id}",
    summary="Delete a Event if only in DRAFT or if not Booking Yet",
    status_code=200,
    response_model=None
)
def delete_event(
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth),
    event_id: int = Path(gt=0)
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_user.organizer_has_event(event, auth_data.id)

    if event.state in [Event_state.COMPLETED, Event_state.CANCELLED]:
        raise HTTPException(403, "Δεν μπορείς να διαγράψεις ολοκληρωμένη ή ακυρωμένη εκδήλωση.")

    if event.state == Event_state.PUBLISHED:
        for ticket in event.ticket_types:
            if ticket.available != ticket.quantity:
                raise HTTPException(403, f"Η εκδήλωση {event_id} έχει κρατήσεις και δεν μπορεί να διαγραφεί.")

    stored_media_urls = [media.url for media in event.medias]
    event.ticket_types.clear()
    event.medias.clear()
    db.delete(event)
    db.commit()
    for media_url in stored_media_urls:
        utils_media.delete_stored_media(media_url)


@router.get(
    "/events/my",
    summary="Get my Events [Organizer]",
    status_code=200,
    response_model=list[Event_Response_Short_Super]
)
def get_my_events(
    auth_data: Auth_Data = Depends(get_user_auth), db: Session = Depends(get_db),
    state : Event_state | None = Query(default=None),
    title: str | None = Query(default=None, max_length=256),
    city: str | None = Query(default=None, max_length=32),
    field: Sort_Event_Field = Query(default=Sort_Event_Field.TITLE),
    filter_query: Filter_Params = Depends()
):
    utils_user.require_role(auth_data=auth_data, allowed_roles=[User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)

    query = db.query(Event).where(Event.user_id == auth_data.id)

    if state is not None:
        query = query.where(Event.state == state)

    if title is not None:
        query = query.where(Event.title.ilike(f"%{title}%"))

    if city is not None:
        query = query.where(Event.city.ilike(f"%{city}%"))

    sort_field = EVENT_FIELD_MAP.get(field, Event.title)
    events = (query.order_by(ORDER_FUNC_MAP[filter_query.order](sort_field))
        .offset(filter_query.offset)
        .limit(filter_query.limit)
        .all()
    )
    return events


@router.get(
    "/events/superuser",
    summary="Get all Events, with Query Filters, short anwsers",
    status_code=200,
    response_model=list[Event_Response_Short_Super]
)
def get_events_superuser(
    filter_query: Filter_Params = Depends(),
    state: Event_state | None = Query(default=None),
    field: Sort_Event_Field = Query(default=Sort_Event_Field.ID),
    title: str | None = Query(default=None, max_length=256),
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth)
):
    utils_user.require_role(auth_data, [User_role.SUPERUSER])
    query = db.query(Event)

    if state is not None:
        query = query.where(Event.state == state)

    if title is not None:
        query = query.where(Event.title.ilike(f"%{title}%"))

    if field == Sort_Event_Field.COST:
        raise HTTPException(409, "Υπάρχουν εκδηλώσεις χωρίς εισιτήρια.")

    events = (query.order_by(ORDER_FUNC_MAP[filter_query.order](EVENT_FIELD_MAP[field]))
        .offset(filter_query.offset)
        .limit(filter_query.limit)
        .all()
    )

    return events


@router.get(
    "/events/published",
    summary="Get all Events, with Query Filters, short anwsers",
    status_code=200,
    response_model=Event_Catalog_Response
)
def get_events_published(
    db: Session = Depends(get_db),
    params: All_param = Query()
):
    """
    Public catalogue endpoint. Returns only published events.
    """
    query = db.query(Event).options(
        selectinload(Event.categories),
        selectinload(Event.ticket_types),
        selectinload(Event.medias),
    )
    query = query.where(Event.state == Event_state.PUBLISHED)

    # The public search field intentionally covers the three visitor-facing
    # discovery fields: title, description, and city.
   
    if params.title is not None:
        query = query.where(Event.title.ilike(f"%{params.title}%"))

    if params.city is not None:
        query = query.where(Event.city.ilike(f"%{params.city}%"))

    if params.start_time is not None:
        query = query.where(Event.start_time >= params.start_time)

    if params.end_time is not None:
        query = query.where(Event.end_time <= params.end_time)

    if params.description is not None:
        query = query.where(Event.description.like(f"%{params.description}%"))

    # Apply Search options in More than one Table of Events

    if params.categories is not None: # and Event.state is not DRAFT
        query = query.where(Event.categories.any(Category.id.in_(set(params.categories))))

    min_ticket_cost = (
        db.query(
            Ticket_Type.event_id.label("event_id"),
            func.min(Ticket_Type.price).label("min_cost")
        )
        .group_by(Ticket_Type.event_id)
        .subquery()
    )

    query = query.outerjoin(min_ticket_cost, Event.id == min_ticket_cost.c.event_id)

    query = query.where(min_ticket_cost.c.min_cost.between(params.min_cost, params.max_cost))

    total = query.order_by(None).count()

    # Apply paging only after the total has been calculated.
    if params.field == Sort_Event_Field.COST:
        sort_field = min_ticket_cost.c.min_cost
        sort_clause = [sort_field.is_(None), ORDER_FUNC_MAP[params.order](sort_field), Event.id]
    else:
        sort_field = EVENT_FIELD_MAP[params.field]
        sort_clause = [ORDER_FUNC_MAP[params.order](sort_field), Event.id]

    query = query.order_by(*sort_clause).offset(params.offset).limit(params.limit)

    events_model = query.all()
    return {
        "total": total,
        "items": [event_short_response(event) for event in events_model],
    }


@router.get(
    "/events/{event_id}",
    summary="Get a specific Event",
    status_code=200,
    response_model=Event_Response
)
def get_event(
    event_id: int = Path(gt=0),
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth)
):
    """ **All can** use this End-Point """
    event = utils_event.get_event(db, event_id)
    utils_event.ensure_draft_access(event, auth_data)

    return event
