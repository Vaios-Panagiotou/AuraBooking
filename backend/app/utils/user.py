from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from app.models import User, Event, MessageInfo, Message
from fastapi import HTTPException
from app.security import Auth_Data, security
from app.enums import User_role, User_state


def get_user(db: Session, user_id: int) -> User:
    """ 404-Not Found: User does not Exist with this ID """
    user = db.query(User).where(User.id == user_id).first()
    if user is None:
        raise HTTPException(404, f"Ο χρήστης με κωδικό {user_id} δεν βρέθηκε.")

    return user


# See if organizer ID among Event's organizers
def organizer_has_event(event: Event, organizer_id: int):
    """ 409-Conflict: Organizer not in Event's Organizers """

    if organizer_id != event.user_id:
        raise HTTPException(409, "Η εκδήλωση δεν ανήκει στον λογαριασμό σου.")


def user_has_message(db: Session, user_id: int, message_id: int) -> None:

    count = (
        db.query(MessageInfo)
        .join(MessageInfo.message)
        .where(Message.id == message_id)
        .where(or_(
            and_(MessageInfo.user_id_send == user_id, MessageInfo.is_deleted_sender == False),
            and_(MessageInfo.user_id_recv == user_id, MessageInfo.is_deleted_recver == False)
        ))
        .count()
    )

    if count == 0:
        raise HTTPException(400, "Message does not exist for you")





# Denie continue if User do not has Token or do Not belong in Allowed Roles
def require_role(auth_data: Auth_Data, allowed_roles: list[User_role]) -> None:
    """
    401: Unauthorized. Must Login\n
    403: Forbidden. Not in allowed roles
    """

    if auth_data is None:
        raise HTTPException(401, "Απαιτείται σύνδεση για να συνεχίσεις.")

    if allowed_roles and auth_data.role not in allowed_roles:
        raise HTTPException(403, "Δεν έχεις τα απαραίτητα δικαιώματα για αυτή την ενέργεια.")


def ensure_user_unique(db: Session, nick_name: str, email: str, phone: str, afm: str) -> None:
    """ 409-Conflict: Category is Unique in relevant Columns in DataBase """

    user = db.query(User).where(or_(
        User.nick_name == nick_name,
        User.email == email,
        User.phone == phone,
        User.hashed_afm == security.hashed_value(afm)
    )).first()

    if user is not None:
        raise HTTPException(409, "Υπάρχει ήδη χρήστης με αυτά τα στοιχεία.")


def require_state(auth_data: Auth_Data, allowed_state: User_state) -> None:
    """ 403: Forbidden. Not in allowed states """

    if auth_data.state != allowed_state:
        raise HTTPException(403, "Ο λογαριασμός σου δεν έχει την απαιτούμενη κατάσταση για αυτή την ενέργεια.")

