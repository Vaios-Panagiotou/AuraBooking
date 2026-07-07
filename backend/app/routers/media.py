from fastapi import APIRouter, HTTPException, Depends, Path, Body, Query, File, Form, UploadFile
from app.models import Media, Event, User
from app.security import Auth_Data, get_user_auth
from app.enums import User_role, Event_state, User_state
from app.schemas.media import *
from app.database import get_db
from sqlalchemy.orm import Session
from app.utils import (
    media as utils_media,
    event as utils_event,
    user as utils_user
)

router = APIRouter(tags=["Media"])

@router.post(
    "/events/{event_id}/medias",
    summary="Create a new Media for a Specific Event",
    responses= {
        201: {"description": "Media Succesfully Added to Event"},
        401: {"description": "Unauthorized: Invalid or expired Token"},
        403: {"description": "Forbidden: Organizer role need to add a Media in Event"},
        404: {"description": "Not Found: Event with this ID"},
        409: {"description": "Conflict:\n"
                                "- Event must be DRAFT to modefied\n"
                                "- Organizer must own the Event\n"
                                "- A Media with this 'url' already exist"}
    },
    status_code=201,
    response_model=Media_Response
)
def add_event_media(
    event_id: int = Path(gt=0), input: Media_Create = Body(),
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth)
):
    """
    **Organizers**: can add Media to Event\n
    **Other**: canot add Media to Event\n
    Event **must be** on **DRAFT** mode
    """

    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data=auth_data, allowed_state=User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.require_state(event, [Event_state.DRAFT])
    utils_user.organizer_has_event(event=event, organizer_id=auth_data.id)
    if input.url.startswith("/uploads/"):
        raise HTTPException(400, "Για τοπική φωτογραφία χρησιμοποίησε τη μεταφόρτωση αρχείου.")
    utils_media.ensure_media_unique(db, input.url, False)

    for media in event.medias:
        if input.is_teaser and media.is_teaser:
            raise HTTPException(409, f"Υπάρχει ήδη κύρια φωτογραφία για την εκδήλωση (media {media.id}).")

    new_media = Media()
    for key, value in input.model_dump().items():
        setattr(new_media, key, value)

    event.medias.append(new_media)
    db.add(new_media)
    db.commit()

    return new_media


@router.post(
    "/events/{event_id}/medias/upload",
    summary="Upload an image and add it to a specific Event",
    status_code=201,
    response_model=Media_Response,
)
def upload_event_media(
    event_id: int = Path(gt=0),
    file: UploadFile = File(...),
    name: str | None = Form(default=None, max_length=32),
    is_teaser: bool = Form(default=False),
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth),
):
    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.require_state(event, [Event_state.DRAFT])
    utils_user.organizer_has_event(event, auth_data.id)
    if is_teaser and any(media.is_teaser for media in event.medias):
        raise HTTPException(409, "Υπάρχει ήδη κύρια φωτογραφία για την εκδήλωση.")

    stored_url = None
    try:
        media_type, stored_url = utils_media.store_event_image(event.id, file, name)
        new_media = Media(
            type=media_type,
            name=(name.strip() if name and name.strip() else None),
            url=stored_url,
            is_teaser=is_teaser,
        )
        event.medias.append(new_media)
        db.add(new_media)
        db.commit()
        db.refresh(new_media)
        return new_media
    except Exception:
        db.rollback()
        if stored_url:
            utils_media.delete_stored_media(stored_url)
        raise


@router.put(
    "/events/{event_id}/medias/{media_id}",
    summary="Update a specific Media of a specific Event",
    responses= {
        200: {"description": "Succesfull update of the Media"},
        401: {"description": "Unauthorized: Invalid or expired Token"},
        403: {"description": "Forbidden: Organizer role need to update a Media in Event"},
        404: {"description": "Not Found:\n"
                                "- Event with this ID\n"
                                "- Media with this ID\n"
                                "- This media does not exist in Event"},
        409: {"description": "Conflict:\n"
                                "- Event not in DRAFT mode\n"
                                "- Organizer does not own the Event\n"
                                "- Media with this 'url' already exist"}
    },
    status_code=200,
    response_model=Media_Response
)
def update_event_media(
    event_id: int = Path(gt=0), media_id: int = Path(gt=0),
    input: Media_Update = Body(),
    auth_data: Auth_Data = Depends(get_user_auth), db: Session = Depends(get_db)
):
    """
    **Only Organizers** has Permition to this End-Point
    Event **must be** on **DRAFT**
    """

    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    utils_event.require_state(event, [Event_state.DRAFT])
    media = utils_media.get_media(db, media_id)
    utils_user.organizer_has_event(event=event, organizer_id=auth_data.id)
    utils_event.event_has_media(event=event, media=media)
    if input.url.startswith("/uploads/") and input.url != media.url:
        raise HTTPException(400, "Η αποθηκευμένη διαδρομή φωτογραφίας δεν μπορεί να αντικατασταθεί χειροκίνητα.")
    utils_media.ensure_media_unique(db, input.url, True, media_id)

    if input.is_teaser == True:
        for media in event.medias:
            if media.is_teaser == True and media.id != media_id:
                raise HTTPException(409, f"Υπάρχει ήδη κύρια φωτογραφία για την εκδήλωση (media {media.id}).")

    previous_url = media.url
    for key, value in input.model_dump().items():
        setattr(media, key, value)

    db.commit()
    if previous_url != media.url:
        utils_media.delete_stored_media(previous_url)
    return media


@router.get(
    "/events/{event_id}/medias",
    summary="Get all Medias from a specific Event",
    responses={
        200: {"description": "A list of Media details"},
        404: {"description": "Not Found:\n"
                                "- Event with this ID\n"
                                "- Not accesable from Public, Event is DRAFT"},
        409: {"description": "Conflict: Event does not belong to you, Event is DRAFT"}
    },
    status_code=200,
    response_model=list[Media_Response]
)
def get_event_medias(
    event_id: int = Path(gt=0), 
    auth_data: Auth_Data = Depends(get_user_auth), db: Session = Depends(get_db)
):
    """
    **All** can search the Media of a Event\n
    If Event is DRAFT return it only if Organizer owns it or if SuperUser
    """

    event = utils_event.get_event(db, event_id)
    utils_event.ensure_draft_access(event=event, auth_data=auth_data)
    return event.medias


@router.delete(
    "/events/{event_id}/medias/{media_id}",
    summary="Delete a specific Event of a specific Media",
    responses= {400: {"description": "Canot delete Media if Event not DRAFT"}},
    status_code=200,
    response_model=list[Media_Response]
)
def delete_event_media(
    auth_data: Auth_Data = Depends(get_user_auth),
    db: Session = Depends(get_db),
    event_id: int = Path(gt=0), media_id: int = Path(gt=0)
):
    """
    **Organizer**: Must own the the Event
    Event must be DRAFT
    """

    utils_user.require_role(auth_data, [User_role.ORGANIZER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)
    event = utils_event.get_event(db, event_id)
    media = utils_media.get_media(db, media_id)
    utils_event.require_state(event=event, allowed_states=[Event_state.DRAFT])
    utils_user.organizer_has_event(event=event, organizer_id=auth_data.id)
    utils_event.event_has_media(event=event, media=media)

    stored_url = media.url
    event.medias.remove(media)
    db.commit()
    utils_media.delete_stored_media(stored_url)
    return event.medias
