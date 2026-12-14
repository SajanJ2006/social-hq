from contextlib import contextmanager

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select, func, or_
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from models import Promoter, Guestlist, Reservation, Person, UserAccount
from schemas import PromoterCreate, PromoterUpdate, PromoterResponse, PromoterPerformanceResponse, GuestlistResponse, ReservationResponse
from database import get_db
from routers.auth import get_current_user, hash_password, require_manager, require_promoter, require_door_staff

from analytics_service import promoter_performance, one_promoter

router = APIRouter(
    prefix='/promoters',
    tags=["Promoters"]
)

@router.get("/", response_model=list[PromoterPerformanceResponse])
def get_promoters(db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    return promoter_performance(db)


@router.get("/{promoter_id}", response_model=PromoterPerformanceResponse)
def get_promoter(promoter_id: int, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    return one_promoter(db, promoter_id)


@contextmanager
def promoter_transaction(db):
    try:
        yield
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Promoter contact details conflict with an existing person. Reload and try again.")
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(500, "Failed to save promoter profile")


def check_contact(db, data, person_id=None):
    conditions = []
    if data.email is not None:
        conditions.append(func.lower(Person.email) == str(data.email).lower())
    if data.phone is not None:
        conditions.append(Person.phone == data.phone)
    if not conditions:
        return
    query = select(Person.person_id).where(or_(*conditions))
    if person_id is not None:
        query = query.where(Person.person_id != person_id)
    if db.scalar(query.limit(1)) is not None:
        raise HTTPException(409, "A person with this email or phone number already exists.")


def apply_promoter_contact(person, data):
    current_name = " ".join(value.strip() for value in (person.fname, person.lname) if value and value.strip())
    # Preserve historical name boundaries when the visible Full Name was not changed.
    if " ".join(current_name.split()) != data.name:
        first, _, remainder = data.name.partition(" ")
        person.fname, person.lname = first, remainder or None
    person.email = str(data.email) if data.email is not None else None
    person.phone = data.phone


@router.post("/", response_model=PromoterPerformanceResponse, status_code=201)
def add_promoter(data: PromoterCreate, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    with promoter_transaction(db):
        check_contact(db, data)
        person = Person()
        apply_promoter_contact(person, data)
        db.add(person)
        db.flush()
        promoter = Promoter(person_id=person.person_id, alias=data.alias)
        db.add(promoter)
        db.flush()
        db.add(UserAccount(person_id=person.person_id,
            password_hash=hash_password(data.password.get_secret_value()), is_active=True))
        db.flush()
        response = one_promoter(db, promoter.promoter_id)
    return response


@router.put("/{promoter_id}", response_model=PromoterPerformanceResponse)
def update_promoter(promoter_id: int, data: PromoterUpdate, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    with promoter_transaction(db):
        promoter = db.scalar(select(Promoter).where(Promoter.promoter_id == promoter_id).with_for_update().execution_options(populate_existing=True))
        if promoter is None:
            raise HTTPException(404, "Promoter not found")
        person = db.scalar(select(Person).where(Person.person_id == promoter.person_id).with_for_update().execution_options(populate_existing=True))
        if person is None:
            raise HTTPException(409, "This promoter has no contact record. Correct the existing data before editing.")
        check_contact(db, data, person.person_id)
        apply_promoter_contact(person, data)
        promoter.alias = data.alias
        account = db.scalar(select(UserAccount).where(UserAccount.person_id == person.person_id).with_for_update())
        if data.password is not None:
            encoded = hash_password(data.password.get_secret_value())
            if account is None:
                db.add(UserAccount(person_id=person.person_id, password_hash=encoded, is_active=True))
            else:
                # Password reset preserves disabled state, roles and shared profiles.
                account.password_hash = encoded
        db.flush()
        response = one_promoter(db, promoter_id)
    return response

@router.get("/{promoter_id}/guestlist", response_model=list[GuestlistResponse])
def get_guestlist(promoter_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    from guestlist_service import require_registration_user, list_entries
    require_registration_user(current_user)
    if "manager" not in current_user["roles"] and promoter_id != current_user.get("promoter_id"):
        raise HTTPException(status_code=403, detail="You cannot view another promoter's registrations")
    if db.get(Promoter, promoter_id) is None:
        raise HTTPException(status_code=404, detail="Promoter not found")
    return list_entries(db, current_user, promoter_id=promoter_id)

@router.get("/{promoter_id}/reservations", response_model=list[ReservationResponse])
def get_responses(promoter_id:int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    promoter = db.get(Promoter, promoter_id)

    if promoter is None:
        raise HTTPException(
            status_code=404,
            detail="Promoter not found"
        )

    if "manager" not in current_user["roles"]:
        if (
            "promoter" not in current_user["roles"]
            or promoter_id != current_user["promoter_id"]
        ):
            raise HTTPException(
                status_code=403,
                detail="You cannot view another promoter's reservations"
            )

    statement = select(Reservation).where(Reservation.promoter_bid == promoter.promoter_id)

    reservations = db.scalars(statement).all()

    return reservations


@router.delete("/{promoter_id}")
def remove_promoter(promoter_id: int, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    from deletion_service import delete_promoter
    return delete_promoter(db, promoter_id)
