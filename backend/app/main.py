from fastapi import FastAPI
from .database import DATABASE_NAME
from fastapi.security import OAuth2PasswordBearer
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.utils.media import MEDIA_ROOT
from app.routers import *



app = FastAPI(title="AuraBooking API")
MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=MEDIA_ROOT), name="uploads")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://localhost:3000",
        "https://127.0.0.1:3000",
        "https://localhost:5173",
        "https://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add in the FastAPI the Routers
app.include_router(login_router)
app.include_router(user_router)
app.include_router(event_router)
app.include_router(ticket_router)
app.include_router(category_router)
app.include_router(media_router)
app.include_router(location_router)
app.include_router(booking_router)
app.include_router(message_router)
app.include_router(recommendation_router)

@app.get("/health")
def health_check():
    return {"status": "ok", "database": DATABASE_NAME}
