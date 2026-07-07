# Import Everithing that Exist in the SAME dir as .example (for exaple.py)
# Then from ather plases i just do 
# from app.routers import "something"

from .login import router as login_router
from .event import router as event_router
from .category import router as category_router
from .media import router as media_router
from .recommendation import router as recommendation_router
from .ticket import router as ticket_router
from .user import router as user_router
from .booking import router as booking_router
from .location import router as location_router
from .message import router as message_router

__all__ = [
    "login_router", "event_router", "category_router", "media_router",
    "recommendation_router", "ticket_router", "user_router", "booking_router",
    "location_router", "message_router"
]
