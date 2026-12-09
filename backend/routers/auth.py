import os
from datetime import datetime, timedelta, timezone

import jwt

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from pwdlib import PasswordHash

from sqlalchemy import select
from sqlalchemy.orm import Session

from database import get_db
from models import Person, UserAccount, Staff, Admin, Promoter
from schemas import AccountCreate, AccountUpdate, AccountResponse


router = APIRouter(prefix="/auth", tags=["Authentication"])

password_hash = PasswordHash.recommended()

SECRET_KEY = os.getenv("JWT_SECRET_KEY")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

if not SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is missing from .env")

bearer = HTTPBearer()

class LoginRequest(BaseModel):
    email : str
    password : str

def hash_password(password:str):
    return password_hash.hash(password)

def verify_password(password:str, hashed_password:str):
    return password_hash.verify(password,password_hash)


def get_user_roles(person_id: int, db : Session):
    roles = []

    manager = db.scalar(select(Admin.staff_id).join(Staff, Admin.staff_id == Staff.staff_id).where(Staff.person_id == person_id))

    if manager is not None:
        roles.append("manager")

    promoter = db.scalar(select(Promoter.promoter_id).where(Promoter.person_id == person_id))

    if promoter is not None:
        roles.append("promoter")

    return roles

def create_access_token(person_id:int):
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    payload = {
        "sub": str(person_id),
        "exp": expire
    }

    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

@router.post("/login")
def login(data : LoginRequest, db: Session = Depends(get_db)):
    statement = select(UserAccount).join(Person, UserAccount.person_id == Person.person_id).where(Person.email == data.email)

    account = db.scalars(statement).first()

    if account is None or not verify_password(data.password, account.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )

    if not account.is_active:
        raise HTTPException(
            status_code=403,
            detail="Account is disabled"
        )

    roles = get_user_roles(account.person_id, db)

    if not roles:
        raise HTTPException(
            status_code=403,
            detail="User does not have an application role"
        )

    token = create_access_token(account.person_id)

    return {
        "access_token": token, 
        "token_type": "bearer",
        "person_id": account.person_id,
        "roles": roles
    }

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer), db : Session = Depends(get_db)):
    token = credentials.credentials

    try:
        payload = jwt.decode(
            token, SECRET_KEY, algorithms=[ALGORITHM]
        )

        person_id = int(payload["sub"])

    except (jwt.InvalidTokenError, ValueError, KeyError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    account = db.get(UserAccount, person_id)

    if account is None or not account.is_active:
        raise HTTPException(
            status_code=401,
            detail="Invalid or inactive account"
        )

    person = db.get(Person, person_id)

    if person is None:
        raise HTTPException(
            status_code=401, 
            detail="User not found"
        )

    return {
        "person_id": person_id,
        "email": person.email,
        "roles" : get_user_roles(person_id, db)
    }

def require_manager(current_user:dict = Depends(get_current_user)):
    if "manager" not in current_user["roles"]:
        raise HTTPException(
            status_code=403, 
            detail="Manager access required"
        )

    return current_user

def require_promoter(current_user:dict = Depends(get_current_user)):
    if "promoter" not in current_user["roles"]:
        raise HTTPException(
            status_code=401,
            detail="Promoter access required"
        )

    return current_user

@router.get("/me")
def get_me(current_user : dict = Depends(get_current_user)):
    return current_user

@router.post("/accounts", response_model=AccountResponse)
def create_account(data:AccountCreate, db:Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    person = db.get(Person, data.person_id)

    if person is None:
        raise HTTPException(
            status_code=404,
            detail="Person not found"
        )

    existing = db.get(UserAccount, data.person_id)

    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="Account already exists"
        )

    roles = get_user_roles(data.person_id, db)

    if not roles:
        raise HTTPException(
            status_code=400, 
            detail="Person must be a manager or promoter"
        )

    account = UserAccount(
        person_id = data.person_id,
        password_hash = hash_password(data.password),
        is_active = True
    )

    db.add(account)
    db.commit()
    db.refresh(account)

    return account


@router.get("/accounts", response_model=list[AccountResponse])
def get_accounts(db : Session = Depends(get_db), current_user : dict = Depends(require_manager)):
    statement = select(UserAccount)

    accounts = db.scalars(statement).all()

    return accounts


@router.get("/accounts/{person_id}")
def get_account(person_id:int, db:Session=Depends(get_db), current_user : dict = Depends(require_manager)):
    account = db.get(UserAccount, person_id)

    if account is None:
        raise HTTPException(
            status_code=404,
            detail="Account not found"
        )

    return account


@router.delete("/accounts/{person_id}")
def delete_account(person_id:int, db:Session = Depends(get_db), current_user : dict = Depends(require_manager)):
    account = db.get(UserAccount, person_id)

    if account is None:
        raise HTTPException(
            status_code=404,
            detail="Account not found"
        )

    db.delete(account)
    db.commit()

    return {"message":"Account deleted."}

@router.put("/accounts/{person_id}", response_model=AccountResponse)
def update_account( person_id: int, data: AccountUpdate, db: Session = Depends(get_db), current_user: dict = Depends(require_manager)
):
    account = db.get(UserAccount, person_id)

    if account is None:
        raise HTTPException(404, detail="Account not found")

    account.is_active = data.is_active

    db.commit()
    db.refresh(account)

    return account