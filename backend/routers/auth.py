import os
from datetime import datetime, timedelta, timezone
import jwt
from dotenv import load_dotenv

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, field_validator
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError, HashVerificationError

from sqlalchemy import select
from sqlalchemy.orm import Session

from database import get_db
from models import Person, UserAccount, Staff, Admin, Promoter, DoorStaff
from schemas import AccountCreate, AccountUpdate, AccountResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])
load_dotenv()

password_hash = PasswordHash.recommended()

SECRET_KEY = os.getenv("JWT_SECRET_KEY")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

if not SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is missing from .env")


bearer = HTTPBearer()

class LoginRequest(BaseModel):
    email: str = Field(min_length=1)
    password: str = Field(min_length=1)

    @field_validator("email", mode="before")
    @classmethod
    def trim_email(cls, value):
        return value.strip() if isinstance(value, str) else value

def hash_password(password: str):
    return password_hash.hash(password)

def verify_password(password: str, hashed_password: str):
    try:
        return password_hash.verify(password, hashed_password)
    except (UnknownHashError, HashVerificationError):
        # An unusable stored hash must never authenticate or crash the login route.
        return False



def get_user_roles(person_id: int, db: Session):
    roles = []

    manager = db.scalar(
        select(Admin.staff_id)
        .join(Staff, Admin.staff_id == Staff.staff_id)
        .where(Staff.person_id == person_id)
    )

    if manager is not None:
        roles.append("manager")

    promoter = db.scalar(
        select(Promoter.promoter_id)
        .where(Promoter.person_id == person_id)
    )

    if promoter is not None:
        roles.append("promoter")

    door_staff = db.scalar(
        select(DoorStaff.staff_id)
        .join(Staff, DoorStaff.staff_id == Staff.staff_id)
        .where(Staff.person_id == person_id)
    )

    if door_staff is not None:
        roles.append("door_staff")

    return roles


def get_user_details(person_id: int, db: Session):

    person = db.get(Person, person_id)

    if person is None:
        raise HTTPException(
            status_code=404,
            detail="Person not found"
        )

    manager_staff_id = db.scalar(
        select(Admin.staff_id)
        .join(Staff, Admin.staff_id == Staff.staff_id)
        .where(Staff.person_id == person_id)
    )

    promoter_id = db.scalar(
        select(Promoter.promoter_id)
        .where(Promoter.person_id == person_id)
    )

    door_staff_id = db.scalar(
        select(DoorStaff.staff_id)
        .join(Staff, DoorStaff.staff_id == Staff.staff_id)
        .where(Staff.person_id == person_id)
    )

    staff_id = manager_staff_id if manager_staff_id is not None else door_staff_id

    return {
        "person_id": person_id,
        "name": " ".join(part for part in (person.fname, person.lname) if part) or f"Person #{person_id}",
        "email": person.email,
        "roles": get_user_roles(person_id, db),
        "promoter_id": promoter_id,
        "staff_id": staff_id
    }

def create_access_token(person_id: int):

    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(person_id),
        "exp": expire
    }

    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )


@router.post("/login")
def login(data: LoginRequest, db: Session = Depends(get_db)):

    statement = (
        select(UserAccount)
        .join(Person, UserAccount.person_id == Person.person_id)
        .where(Person.email == data.email)
    )

    account = db.scalars(statement).first()

    if account is None or not verify_password(
        data.password,
        account.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )

    if not account.is_active:
        raise HTTPException(
            status_code=403,
            detail="Account is disabled"
        )

    user = get_user_details(account.person_id, db)

    if not user["roles"]:
        raise HTTPException(
            status_code=403,
            detail="User does not have an application role"
        )
    
    token = create_access_token(account.person_id)

    return {
        "access_token": token,
        "token_type": "bearer",
        **user
    }

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db)
):

    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub"]}
        )

        person_id = int(payload["sub"])

    except (jwt.InvalidTokenError, ValueError, KeyError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"}
        )

    account = db.get(UserAccount, person_id)

    if account is None or not account.is_active:
        raise HTTPException(
            status_code=401,
            detail="Invalid or inactive account"
        )

    return get_user_details(person_id, db)


# Require manager role
def require_manager(current_user: dict = Depends(get_current_user)):

    if "manager" not in current_user["roles"]:
        raise HTTPException(
            status_code=403,
            detail="ADMIN access required"
        )

    return current_user


def require_manager_or_promoter(current_user: dict = Depends(get_current_user)):
    if not any(role in current_user["roles"] for role in ("manager", "promoter")):
        raise HTTPException(status_code=403, detail="Access denied")
    return current_user


# Require promoter role
def require_promoter(current_user: dict = Depends(get_current_user)):
    if "promoter" not in current_user["roles"]:
        raise HTTPException(
            status_code=403,
            detail="Promoter access required"
        )

    return current_user



def require_door_staff( current_user: dict = Depends(get_current_user)):
    if "door_staff" not in current_user["roles"]:
        raise HTTPException(
            status_code=403,
            detail="Door staff access required"
        )

    return current_user


def require_manager_or_door_staff(current_user: dict = Depends(get_current_user)):
    if not any(
        role in current_user["roles"]
        for role in ["manager", "door_staff"]
    ):
        raise HTTPException(
            status_code=403,
            detail="Insufficient permissions"
        )

    return current_user


@router.get("/me")
def get_me(
    current_user: dict = Depends(get_current_user)
):
    return current_user


@router.post("/accounts", response_model=AccountResponse)
def create_account(
    data: AccountCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_manager)
):

    person = db.get(Person, data.person_id)

    if person is None:
        raise HTTPException(
            status_code=404,
            detail="Person not found"
        )

    existing_account = db.get(UserAccount, data.person_id)

    if existing_account is not None:
        raise HTTPException(
            status_code=409,
            detail="Account already exists"
        )

    roles = get_user_roles(data.person_id, db)

    if not roles:
        raise HTTPException(
            status_code=400,
            detail="Person does not have an application role"
        )

    account = UserAccount(
        person_id=data.person_id,
        password_hash=hash_password(data.password),
        is_active=True
    )

    db.add(account)
    db.commit()
    db.refresh(account)

    return account

@router.get("/accounts", response_model=list[AccountResponse])
def get_accounts(db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    statement = select(UserAccount)

    return db.scalars(statement).all()

@router.get("/accounts/{person_id}", response_model=AccountResponse)
def get_account(person_id: int, db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):

    account = db.get(UserAccount, person_id)

    if account is None:
        raise HTTPException(
            status_code=404,
            detail="Account not found"
        )

    return account

@router.put("/accounts/{person_id}", response_model=AccountResponse)
def update_account(person_id: int, data: AccountUpdate, db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    account = db.get(UserAccount, person_id)

    if account is None:
        raise HTTPException(
            status_code=404,
            detail="Account not found"
        )

    if (
        person_id == current_user["person_id"]
        and not data.is_active
    ):
        raise HTTPException(
            status_code=400,
            detail="You cannot disable your own account"
        )

    account.is_active = data.is_active

    db.commit()
    db.refresh(account)

    return account

@router.delete("/accounts/{person_id}")
def delete_account(
    person_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_manager)
):

    account = db.get(UserAccount, person_id)

    if account is None:
        raise HTTPException(
            status_code=404,
            detail="Account not found"
        )

    if person_id == current_user["person_id"]:
        raise HTTPException(
            status_code=400,
            detail="You cannot delete your own account"
        )

    db.delete(account)
    db.commit()

    return {
        "message": "Account deleted successfully"
    }

@router.post("/logout")
def logout(current_user: dict = Depends(get_current_user)):
    return {
        "message": "Logged out successfully"
    }
