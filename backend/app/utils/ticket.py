from sqlalchemy.orm import Session
from app.models import Ticket_Type
from fastapi import HTTPException

def get_ticket(db: Session, ticket_id: int) -> Ticket_Type:
    """ 404-Not Found: Ticket does not Exist with this ID """

    ticket = db.query(Ticket_Type).where(Ticket_Type.id == ticket_id).first()
    if ticket is None:
        raise HTTPException(404, f"Το εισιτήριο με κωδικό {ticket_id} δεν βρέθηκε.")

    return ticket

