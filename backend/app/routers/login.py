from fastapi import APIRouter, HTTPException, Body
from app.models import *
from app.security import security, Depends
from app.schemas.login import *
from app.database import get_db
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.enums import User_role, User_state

router = APIRouter(tags = ["Login"])

@router.post(
    "/login",
    summary = "User Login - Authentication",
    responses = {401: {"description":"False Nick_Name or Password"}},
    status_code = 200,
    response_description = "Successful Login",
    response_model = Login_Response
)
def login(login_d: Login = Body(), db: Session = Depends(get_db)):

    user = db.query(User).where(User.nick_name == login_d.nick_name).first()
    if user is None: # User do not found
        print(f"User '{login_d.nick_name}' not in DataBase")
        raise HTTPException(401, "Το username ή ο κωδικός πρόσβασης δεν είναι σωστός.")

    if security.check_passwords(user.password, login_d.password) == False: # User exist. Bad password
        print(f"Wrong password for user '{login_d.nick_name}'")
        raise HTTPException(401, "Το username ή ο κωδικός πρόσβασης δεν είναι σωστός.")

    # Right Nick_Name & Password, give him a JWT
    token = security.JWT_create(id=user.id, role=user.role, state=user.state)
    return Login_Response(
        token=Token(token=token),
        nick_name=user.nick_name,
        first_name=user.first_name,
        role=user.role,
        state=user.state
    )
