import re
from pathlib import Path
from urllib.parse import unquote, urlparse
from uuid import uuid4

from sqlalchemy.orm import Session
from app.models import Media
from app.enums import Media_type
from fastapi import HTTPException, UploadFile
from unidecode import unidecode


MEDIA_ROOT = Path(__file__).resolve().parents[2] / "uploads"
MAX_IMAGE_SIZE = 10 * 1024 * 1024
IMAGE_TYPES = {
    "image/jpeg": (Media_type.JPEG, ".jpg"),
    "image/jpg": (Media_type.JPG, ".jpg"),
    "image/png": (Media_type.PNG, ".png"),
    "image/webp": (Media_type.WEBP, ".webp"),
}


def _media_file_stem(name: str | None, original_filename: str | None) -> str:
    requested_name = Path(str(name or "").strip()).name
    source_name = requested_name or Path(str(original_filename or "")).stem or "media"
    stem = Path(source_name).stem
    safe_stem = re.sub(r"[^a-zA-Z0-9_-]+", "-", unidecode(stem)).strip("-_")
    return (safe_stem or "media")[:96]


def _is_valid_image(data: bytes, media_type: Media_type) -> bool:
    if media_type in (Media_type.JPG, Media_type.JPEG):
        return data.startswith(b"\xff\xd8\xff")
    if media_type == Media_type.PNG:
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if media_type == Media_type.WEBP:
        return len(data) >= 12 and data.startswith(b"RIFF") and data[8:12] == b"WEBP"
    return False


def store_event_image(event_id: int, file: UploadFile, name: str | None = None) -> tuple[Media_type, str]:
    media_type_and_suffix = IMAGE_TYPES.get(str(file.content_type or "").casefold())
    if media_type_and_suffix is None:
        raise HTTPException(400, "Υποστηρίζονται μόνο εικόνες JPG, PNG και WEBP.")
    media_type, suffix = media_type_and_suffix
    data = file.file.read(MAX_IMAGE_SIZE + 1)
    if len(data) > MAX_IMAGE_SIZE:
        raise HTTPException(413, "Η φωτογραφία δεν μπορεί να ξεπερνά τα 10 MB.")
    if not data or not _is_valid_image(data, media_type):
        raise HTTPException(400, "Το αρχείο δεν είναι έγκυρη φωτογραφία.")

    picture_directory = MEDIA_ROOT / f"event-{event_id}"
    picture_directory.mkdir(parents=True, exist_ok=True)
    file_stem = _media_file_stem(name, file.filename)
    stored_path = picture_directory / f"{file_stem}{suffix}"
    duplicate_index = 2
    while stored_path.exists():
        stored_path = picture_directory / f"{file_stem}-{duplicate_index}{suffix}"
        duplicate_index += 1
    if duplicate_index > 1000:
        stored_path = picture_directory / f"{file_stem}-{uuid4().hex}{suffix}"
    temporary_path = stored_path.with_suffix(f"{stored_path.suffix}.part")
    temporary_path.write_bytes(data)
    temporary_path.replace(stored_path)
    relative_path = stored_path.relative_to(MEDIA_ROOT).as_posix()
    return media_type, f"/uploads/{relative_path}"


def stored_media_path(url: str) -> Path | None:
    path = unquote(urlparse(str(url)).path)
    prefix = "/uploads/"
    if not path.startswith(prefix):
        return None
    candidate = (MEDIA_ROOT / path.removeprefix(prefix)).resolve()
    root = MEDIA_ROOT.resolve()
    if candidate == root or root not in candidate.parents:
        return None
    return candidate


def delete_stored_media(url: str) -> None:
    path = stored_media_path(url)
    if path is None:
        return
    path.unlink(missing_ok=True)
    current = path.parent
    while current != MEDIA_ROOT and MEDIA_ROOT in current.parents:
        try:
            current.rmdir()
        except OSError:
            break
        current = current.parent

def get_media(db: Session, media_id: int) -> Media:
    """ 404-Not Found: Media does not Exist with this ID """

    media = db.query(Media).where(Media.id == media_id).first()
    if media is None:
        raise HTTPException(404, f"Το media με κωδικό {media_id} δεν βρέθηκε.")

    return media


def ensure_media_unique(db: Session, url: str, is_put: bool, media_id: int = None) -> None:
    """ 409-Conflict: Media is Unique in relevant Columns in DataBase """

    query = db.query(Media).where(Media.url == url)

    if is_put:
        query = query.where(Media.id != media_id)

    media = query.first()
    if media is not None:
        raise HTTPException(409, "Η συγκεκριμένη φωτογραφία υπάρχει ήδη στην πλατφόρμα.")
