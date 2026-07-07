from sqlalchemy.orm import Session
from app.models import Event, Category, Media, Ticket_Type
from fastapi import HTTPException
from app.security import Auth_Data
from app.enums import Event_state, User_role
from app.utils import user as utils_user

def require_state(event: Event, allowed_states: list[Event_state]) -> None:
    """ 409-Conflict: Event State does not match the require States """

    if event.state not in allowed_states:
        allowed = ', '.join(state.name for state in allowed_states)
        raise HTTPException(409, f"Η εκδήλωση δεν βρίσκεται σε επιτρεπτή κατάσταση. Απαιτείται: {allowed}.")


def get_event(db: Session, event_id: int) -> Event:
    """ 404-Not Found: Event does not Exist with this ID """

    event = db.query(Event).where(Event.id == event_id).first()
    if event is None:
        raise HTTPException(404, f"Η εκδήλωση με κωδικό {event_id} δεν βρέθηκε.")

    return event


def ensure_draft_access(event: Event, auth_data: Auth_Data):
    """
    Denei access if Event is DRAFT and Request is not from SuperUser or Organizer, or organizer do not own the Event.

    404-Not Found: Not accessable from Public\n
    409-Conflict: Event does not belong to you
    """

    if event.state != Event_state.DRAFT:
        return

    if auth_data is None or auth_data.role == User_role.PARTICIPANT:
        raise HTTPException(404, "Η εκδήλωση είναι πρόχειρη και είναι διαθέσιμη μόνο στον διοργανωτή της.")

    if auth_data.role != User_role.SUPERUSER:
        utils_user.organizer_has_event(event=event, organizer_id=auth_data.id)


def event_has_media(event: Event, media: Media) -> None:
    """ 404-Not Found: Event does not have this Media """

    if media.id not in [media.id for media in event.medias]:
        raise HTTPException(404, f"Η εκδήλωση δεν περιέχει το media με κωδικό {media.id}.")


def event_has_ticket(event: Event, ticket: Ticket_Type) -> None:
    """ 404-Not Found: Event does not have this Ticket """

    if ticket.id not in [ticket.id for ticket in event.ticket_types]:
        raise HTTPException(404, f"Η εκδήλωση δεν περιέχει το εισιτήριο με κωδικό {ticket.id}.")


def validate_event_category_relation(event: Event, category: Category, should_exist: bool) -> None:
    """
    409-Conflict: if Event has this Category already\n
    404-Not Found: if Event does not even have this Category
    """

    exist = category in event.categories

    if exist and not should_exist: # Conflict
        raise HTTPException(409, "Η εκδήλωση περιέχει ήδη αυτή την κατηγορία.")

    if not exist and should_exist: # Does not belong to you
        raise HTTPException(404, "Η εκδήλωση δεν περιέχει αυτή την κατηγορία.")
