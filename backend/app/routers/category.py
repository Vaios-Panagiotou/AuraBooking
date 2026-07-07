from fastapi import APIRouter, HTTPException, Depends, Path, Body, Query
from app.models import Category
from app.security import Auth_Data, get_user_auth
from app.schemas.category import *
from app.database import get_db
from sqlalchemy.orm import Session
from app.enums import Sort_Category_Field, ORDER_FUNC_MAP, User_role, Event_state, User_state
from app.schemas.common import Filter_Params
from app.utils import (
    category as utils_category,
    event as utils_event,
    user as utils_user
)


# Mapping for Sort fields with SQL code
CATEGORY_FIELD_MAP = {
    Sort_Category_Field.ID: Category.id,
    Sort_Category_Field.NAME: Category.name
}

router = APIRouter(tags=["Category"])

@router.post(
    "/categories",
    summary = "Create a new Category",
    responses = {
        201: {"description": "Category successfully created"},
        401: {"description": "Unauthorized: Invalid or expired Token"},
        403: {"description": "Forbidden: SuperUser role need to create a Category"},
        409: {"description": "Conflict: A Category with this 'name' already exist"}
    },
    status_code = 201,
    response_model = Category_Response
)
def create_category(
    input: Category_Create = Body(),
    auth_data: Auth_Data = Depends(get_user_auth), db: Session = Depends(get_db)
):
    """
    **SuperUsers**: have permition to this EndPoint\n
    **Others**: don't have permition to this EndPoint
    """

    utils_user.require_role(auth_data=auth_data, allowed_roles=[User_role.SUPERUSER])
    utils_category.ensure_category_unique(db=db, name=input.name, is_put=False)

    # Create new Category
    new_category = Category()
    for key, value in input.model_dump().items():
        setattr(new_category, key, value)

    db.add(new_category)
    db.commit()

    return new_category


@router.put(
    "/categories/{category_id}",
    summary = "Update a already existed Category",
    responses = {
        200: {"description": "Category successfully updated"},
        401: {"description": "Unauthorized: Invalid or expired Token"},
        403: {"description": "Forbidden: **SuperUser** role need to update a Category"},
        404: {"description": "Not Found: Category with this ID"},
        409: {"description": "Conflict: A Category with this 'name' already exist"}
    },
    status_code = 200,
    response_model = Category_Response
)
def update_category(
    category_id: int = Path(gt=0), input: Category_Update = Body(),
    auth_data: Auth_Data = Depends(get_user_auth) ,db: Session = Depends(get_db)
):
    """
    **SuperUser**: can update Categories
    **Others**: canot update Categories
    """

    utils_user.require_role(auth_data=auth_data, allowed_roles=[User_role.SUPERUSER])
    category = utils_category.get_category(db=db, category_id=category_id)
    utils_category.ensure_category_unique(db=db, name=input.name, is_put=True, category_id=category_id)

    # All good. Update the category
    for key, value in input.model_dump().items():
        setattr(category, key, value)

    db.commit()
    return category


@router.post(
    "/events/{event_id}/categories/{category_id}",
    summary="Add a already existed Category to a specific Event",
    responses = {
        201: {"description": "Category successfully added in Event"},
        401: {"description": "Unauthorized: Invalid or expired Token"},
        403: {"description": "Forbidden:\n"
                                "Organizer role need to add a Category in the Event\n"
                                "User is not Accepted yet."},
        404: {"description": "Not Found:\n"
                                "- Event with this ID not found\n"
                                "- Category with this ID not found"},
        409: {"description": "Conflict:\n"
                                "- The Event is not in DRAFT/processable Mode\n"
                                "- The Event already has this Category\n"
                                "- Organizer do not own the Event with this ID"}
    },
    status_code=201,
    response_model=list[Category_Response]
)
def add_event_category(
    auth_data: Auth_Data = Depends(get_user_auth), db: Session = Depends(get_db),
    event_id: int = Path(gt=0), category_id: int = Path(gt=0)
):
    """
    **Organizer** of a Event can add more Categories\n
    - Used only if Event is DRAFT
    **Others** canot use this
    """

    utils_user.require_role(auth_data=auth_data, allowed_roles=[User_role.ORGANIZER])
    utils_user.require_state(auth_data=auth_data, allowed_state=User_state.ACCEPTED)
    event = utils_event.get_event(db=db, event_id=event_id)
    category = utils_category.get_category(db=db, category_id=category_id)
    utils_user.organizer_has_event(event=event, organizer_id=auth_data.id)
    utils_event.require_state(event=event, allowed_states=[Event_state.DRAFT])
    utils_event.validate_event_category_relation(event=event, category=category, should_exist=False)

    event.categories.append(category)
    db.commit()
    return event.categories


@router.delete(
    "/events/{event_id}/categories/{category_id}",
    summary="Remove a Category from the Event",
    responses= {
        200: {"description": "A list of Category details"},
        401: {"description": "Unauthorized: Invalid or expired Token"},
        403: {"description": "Forbidden:\n"
                                "Organizer role need to remove a Category in the Event"
                                "User is not Accepted yet."},
        404: {"description": "Not Found:\n"
                                "- Event with this ID not found\n"
                                "- Category with this ID not found\n"
                                "- Event does not have this Category"},
        409: {"description": "Conflict:\n"
                                "- Organizer does not own the Event\n"
                                "- The Event is not in DRAFT/processable Mode"}
    },
    status_code=200,
    response_model=list[Category_Response]
)
def remove_event_category(
    auth_data: Auth_Data = Depends(get_user_auth), db: Session = Depends(get_db),
    event_id: int = Path(gt=0), category_id: int = Path(gt=0)
):
    """
    **Organizer** of a Event can remove Categories\n
    - Used only if Event is DRAFT
    **Others** canot use this
    """

    utils_user.require_role(auth_data=auth_data, allowed_roles=[User_role.ORGANIZER])
    utils_user.require_state(auth_data=auth_data, allowed_state=User_state.ACCEPTED)
    event = utils_event.get_event(db=db, event_id=event_id)
    category = utils_category.get_category(db=db, category_id=category_id)
    utils_user.organizer_has_event(event=event, organizer_id=auth_data.id)
    utils_event.require_state(event=event, allowed_states=[Event_state.DRAFT])
    utils_event.validate_event_category_relation(event=event, category=category, should_exist=True)

    event.categories.remove(category)
    db.commit()

    return event.categories


@router.get(
    "/categories",
    summary = "Get Categories with Query parameters",
    responses = {200: {"description": "Get all Categories successfully"}},
    status_code = 200,
    response_model = list[Category_Response]
)
def get_categories(
    filter_query: Filter_Params = Depends(),
    field: Sort_Category_Field = Query(default=Sort_Category_Field.NAME),
    name: str | None = Query(default=None, max_length=32),
    db: Session = Depends(get_db)
):
    """
    **All**: can search for Categories

    If user give bigest **offset** than records in **DataBase** return **EMPTY** list []
    """

    query = db.query(Category)

    if name is not None:
        query = query.where(Category.name.ilike(f"%{name}%"))

    all_categories = (
        query
        .order_by(ORDER_FUNC_MAP[filter_query.order](CATEGORY_FIELD_MAP[field]))
        .offset(filter_query.offset).limit(filter_query.limit).all()
    )

    return all_categories


@router.get(
    "/categories/{category_id}",
    summary = "Get a specific Category",
    responses = {
        200: {"description": "Category details"},
        404: {"description": "Not Found: Category with this ID"}
    },
    status_code = 200,
    response_model = Category_Response
)
def get_category(
    category_id: int = Path(gt=0), db: Session = Depends(get_db)
):
    """ **All**: can search a specific Category """

    category = utils_category.get_category(db=db, category_id=category_id)
    return category


@router.get(
    "/events/{event_id}/categories",
    summary="Bring all Categories that belongs to a Specific Event (base on ID)",
    responses= {
        200: {"description": "A list of Category details"},
        404: {"description": "Not Found:\n"
                                "- Event with this ID\n"
                                "- Not accesable from Public, Event is DRAFT"},
        409: {"description": "Conflict: Event does not belong to you, Event is DRAFT"}
    },
    status_code=200,
    response_model=list[Category_Response]
)
def get_event_categories(
    event_id: int = Path(gt=0), 
    auth_data: Auth_Data = Depends(get_user_auth), db: Session = Depends(get_db)
):
    """
    **All** can search the Categories of a Event\n
    If Event is DRAFT return it only if Organizer owns it or if SuperUser
    """

    event = utils_event.get_event(db=db, event_id=event_id)
    utils_event.ensure_draft_access(event=event, auth_data=auth_data)
    return event.categories


