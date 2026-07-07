from fastapi import APIRouter, HTTPException, Depends, Path, Body, Query
from app.models import User, Event_Visit, Message
from app.security import Auth_Data, get_user_auth
from app.schemas.user import *
from app.database import get_db
from typing import Literal
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.security import security
from datetime import datetime, timedelta, timezone
from app.enums import Sort_User_Field, ORDER_FUNC_MAP, User_role, Event_state, User_state
from app.schemas.common import Filter_Params
from app.utils import (
    category as utils_category,
    event as utils_event,
    user as utils_user
)

router = APIRouter(tags=["User"])

USER_FIELD_MAP = {
    Sort_User_Field.ID: User.id,
    Sort_User_Field.FIRST_NAME: User.first_name,
    Sort_User_Field.LAST_NAME: User.last_name,
    Sort_User_Field.STATE: User.state,
    Sort_User_Field.ROLE: User.role,
    Sort_User_Field.CITY: User.city,
}


@router.post(
    "/users",
    summary="Create a new User",
    response_model=User_Response
)
def create_user(
    input: User_Create = Body(),
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth)
):
    if auth_data is not None:
        raise HTTPException(400, "Αυτή η ενέργεια είναι διαθέσιμη μόνο σε επισκέπτες.")

    utils_user.ensure_user_unique(db, input.nick_name, input.email, input.phone, input.afm)

    new_user = User()
    for key, value in input.model_dump().items():

        if key == "password":
            setattr(new_user, key, security.hashed_pasword(value))

        elif key == "afm":
            new_user.hashed_afm = security.hashed_value(input.afm)
            new_user.afm = security.encryption(input.afm)

        elif key == "postal_code" or key == "address":
            setattr(new_user, key, security.encryption(value))

        else:
            setattr(new_user, key, value)

    new_user.state = User_state.PENDING
    db.add(new_user)
    db.commit()

    new_user.disp()

    # Return given values and not Secured ones
    new_user.address = input.address
    new_user.afm = input.afm
    new_user.postal_code = input.postal_code

    return new_user


@router.put(
    "/users/{user_id}/state",
    summary="Change a User state from PENDING to REJECTED/ACCEPTED",
    response_model=User_Response_Short
)
def change_user_state(
    new_state: Literal[User_state.ACCEPTED, User_state.REJECTED],
    user_id: int = Path(gt=0),
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth)
):
    """ **Only** SuperUser use it """
    utils_user.require_role(auth_data, [User_role.SUPERUSER])

    if user_id == auth_data.id:
        raise HTTPException(409, "Η κατάσταση λογαριασμού υπερχρήστη δεν μπορεί να αλλάξει.")

    user = utils_user.get_user(db, user_id)

    if user.state != User_state.PENDING:
        raise HTTPException(409, "Η κατάσταση του χρήστη δεν μπορεί να αλλάξει, επειδή δεν είναι σε αναμονή.")

    user.state = new_state

    db.commit()
    return user


@router.put(
    "/users/{user_id}",
    summary="Update a User only changable fields",
    response_model=User_Response
)
def update_user(
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth),
    input: User_Update = Body(), user_id: int = Path(gt=0)
):
    utils_user.require_role(auth_data, [User_role.PARTICIPANT, User_role.ORGANIZER, User_role.SUPERUSER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)

    if auth_data.id != user_id:
        raise HTTPException(409, "Δεν μπορείς να αλλάξεις τα στοιχεία άλλου χρήστη.")

    user = db.query(User).where(
        User.id != user_id,
        or_(
            User.email == input.email,
            User.phone == input.phone
        )
    ).first()

    if user is not None:
        raise HTTPException(409, "Υπάρχει ήδη χρήστης με αυτά τα στοιχεία.")

    user = utils_user.get_user(db, user_id)
    for key, value in input.model_dump().items():

        if key == "postal_code" or key == "address":
            value = security.encryption(value)

        setattr(user, key, value)

    db.commit()

    # Take decrypted values
    user.postal_code = input.postal_code
    user.address = input.address
    user.afm = security.decryption(user.afm)
    return user


@router.delete(
    "/users/{user_id}",
    summary="Delete a User if is REJECTED and has pas (x time?)"
)
def delete_user(
    db: Session = Depends(get_db), auth_data: Auth_Data = Depends(get_user_auth),
    user_id: int = Path(gt=0)
):
    utils_user.require_role(auth_data, [User_role.SUPERUSER])
    minutes = 10

    if user_id == auth_data.id:
        raise HTTPException(409, "Δεν μπορείς να διαγράψεις τον δικό σου λογαριασμό.")

    user = utils_user.get_user(db, user_id)

    if user.state != User_state.REJECTED:
        raise HTTPException(409, "Μπορείς να διαγράψεις μόνο χρήστη που έχει απορριφθεί.")

    if user.updated_time + timedelta(minutes=minutes) > datetime.now():
        raise HTTPException(409, "Δεν έχει περάσει αρκετός χρόνος από την απόρριψη του χρήστη.")

    ## user.

    ######### Manage Messages Right



@router.get(
    "/users",
    summary="Get all Users, with Query Filters, short anwsers",
    response_model=list[User_Response_Short]
)
def get_users(
    filter_query: Filter_Params = Depends(),
    field: Sort_User_Field = Query(default=Sort_User_Field.ID),
    state: User_state | None = Query(default=None),
    role: User_role | None = Query(default=None),
    name: str | None = Query(max_length=50, default=None),
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth)
):
    """ **Only** SuperUser can list users. """
    utils_user.require_role(auth_data, [User_role.SUPERUSER])

    query = db.query(User)
    if state is not None:
        query = query.where(User.state == state)
    if role is not None:
        query = query.where(User.role == role)
    if name is not None:
        query = query.where(or_(
            User.first_name.ilike(f"%{name}%"),
            User.last_name.ilike(f"%{name}%")
        ))

    return (
        query.order_by(ORDER_FUNC_MAP[filter_query.order](USER_FIELD_MAP[field]))
        .offset(filter_query.offset)
        .limit(filter_query.limit)
        .all()
    )



@router.get(
    "/users/{user_id}",
    summary="A detail information from a User",
    response_model=User_Response
)
def get_user(
    user_id: int = Path(gt=0),
    db: Session = Depends(get_db),
    auth_data: Auth_Data = Depends(get_user_auth)
):
    """
    **Only** SuperUser can view a user detail for every one
    **Only** I can see my informations (as User)
    """
    utils_user.require_role(auth_data, [User_role.PARTICIPANT, User_role.ORGANIZER, User_role.SUPERUSER])
    utils_user.require_state(auth_data, User_state.ACCEPTED)

    if auth_data.role != User_role.SUPERUSER and auth_data.id != user_id:
        raise HTTPException(409, "Δεν μπορείς να ζητήσεις όλα τα στοιχεία άλλου χρήστη.")

    # Decrypt data so it can be readable
    user = utils_user.get_user(db, user_id)
    user.afm = security.decryption(user.afm)
    user.postal_code = security.decryption(user.postal_code)
    user.address = security.decryption(user.address)

    return user
