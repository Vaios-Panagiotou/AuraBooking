from sqlalchemy.orm import Session
from app.models import Category
from fastapi import HTTPException

def get_category(db: Session, category_id: int) -> Category:
    """ 404-Not Found: Category does not Exist with this ID """

    category = db.query(Category).where(Category.id == category_id).first()
    if category is None:
        raise HTTPException(404, f"Η κατηγορία με κωδικό {category_id} δεν βρέθηκε.")

    return category


def ensure_category_unique(db: Session, name: str, is_put: bool, category_id: int = None) -> None:
    """ 409-Conflict: Category is Unique in relevant Columns in DataBase """

    query = db.query(Category).where(Category.name == name)

    if is_put: # Want to PUT, remove myself from Searching, else a Conflict will acure
        query = query.where(Category.id != category_id)

    category = query.first()
    if category is not None:
        raise HTTPException(409, f"Η κατηγορία «{name}» υπάρχει ήδη.")
