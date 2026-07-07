# This a MODULE (class) that will take care about Encryption and Hashing

# Encription in valuable DATA (both wayes). AES-256 (32 bytes key, 16 bytes IV size)
# Hashing HMAC-SHA-256 (32 bytes key size)
# Hashing in Passwords ONLY (one way) Bcrypt

import hmac
import hashlib
import bcrypt
import string
import secrets
import os
import base64
from pathlib import Path
from dotenv import load_dotenv
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import jwt
from fastapi import Depends
from datetime import datetime, timezone, timedelta
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from dataclasses import dataclass


security_bearer = HTTPBearer(auto_error=False)
APP_DIR = Path(__file__).resolve().parent
load_dotenv(APP_DIR.parent / ".env")
load_dotenv(APP_DIR / ".env")

# Decoded Authentication Data from JWT
@dataclass
class Auth_Data:
    id: int
    role: str
    state: str
    exp: int

class Security():
    def __init__(self, rounds: int = 12, exp_minutes: int = 30):
        self.rounds: int = rounds # More rounds = More complex algorithm. For Password
        hmac_key = os.getenv("HMAC_SECRET_KEY")
        aes_key = os.getenv("AES_SECRET_KEY")
        self.hmac_sha_key: bytes = (hmac_key.encode("utf-8") if hmac_key else secrets.token_bytes(32))
        self.aes_key: bytes = (aes_key.encode("utf-8") if aes_key else secrets.token_bytes(32))
        self.jwt_key: str = os.getenv("JWT_SECRET_KEY") or secrets.token_urlsafe(32)
        self.exp_minutes: int = exp_minutes

    # Create a JWT base on (User Role and Nick Name)
    def JWT_create(self, id: int, role: str, state: str) -> str:

        expire = datetime.now(timezone.utc) + timedelta(minutes=self.exp_minutes)
        data_to_encode = {
            "id": id,
            "role": role,
            "state": state,
            "exp": int(expire.timestamp())
        }

        jwt_token = jwt.encode(data_to_encode, self.jwt_key, algorithm="HS256")
        return jwt_token

    # Take a JWT and decode it to original fieds
    def JWT_decode(self, jwt_token: str) -> Auth_Data | None:

        try:
            encode_data = jwt.decode(jwt_token, self.jwt_key, algorithms=["HS256"])
            return Auth_Data(encode_data["id"],
                             encode_data["role"],
                             encode_data["state"],
                             encode_data["exp"])

        except jwt.InvalidSignatureError:
            return None

        except jwt.ExpiredSignatureError:
            return None

    # Symmetric Encryption of a text. Return a string in Base64
    def encryption(self, text: str) -> str:

        iv : bytes = os.urandom(12)
        aes = AESGCM(self.aes_key)
        encrypted_text = iv + aes.encrypt(iv, text.encode("utf-8"), None)

        return base64.b64encode(encrypted_text).decode("utf-8")

    # Symmetric Decryption of a text
    def decryption(self, text: str) -> str:

        byted_text = base64.b64decode(text.encode("utf-8"))
        aes = AESGCM(self.aes_key)
        decrypted_text = aes.decrypt(byted_text[:12], byted_text[12:], None)

        return decrypted_text.decode("utf-8")

    # Take a text and Hash it to 64 bytes output (64 in hex)
    def hashed_value(self, text: str) -> str:

        byted_text = text.encode("utf-8")
        hashed_value = hmac.new(self.hmac_sha_key, byted_text, hashlib.sha256).hexdigest()

        return hashed_value

    # Create Hashed Password from original Password
    def hashed_pasword(self, password: str) -> str:

        byted_password = password.encode("utf-8")
        byted_salt = bcrypt.gensalt(rounds=self.rounds)
        byted_hashed_password = bcrypt.hashpw(byted_password, byted_salt)
        hashed_password = byted_hashed_password.decode("utf-8")

        return hashed_password

    # Check if the Password user given much the Stored Hashed one
    def check_passwords(self, hashed_password: str, input_password: str) -> bool:

        byted_input_password = input_password.encode("utf-8")
        byted_hashed_password = hashed_password.encode("utf-8")
        is_same: bool = bcrypt.checkpw(byted_input_password, byted_hashed_password)

        return is_same

    # Generate a random ASCII string
    def generate_ascii_string(self, n_bytes: int) -> str:

        ascii_chars = string.ascii_letters + string.digits + string.punctuation
        random_str = ''.join(secrets.choice(ascii_chars) for _ in range(n_bytes))

        return random_str

security = Security(exp_minutes=30)

# Take token from Header check for Auth. If fail raise Execption else Return Readable Data.
# IMPORTANT use it every time you do something
# RAISE 401 Error
def get_user_auth(credentials: HTTPAuthorizationCredentials | None = Depends(security_bearer)) -> Auth_Data | None:

    if credentials is None:
        return None
        # raise HTTPException(401, "You do not have Authentication. Pleas Login.")

    token = credentials.credentials
    payload = security.JWT_decode(token)

    if payload is None:
        return None
        # raise HTTPException(401, "Authentication has Expired. Please Login Again.")

    return payload
