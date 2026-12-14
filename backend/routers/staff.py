"""ADMIN-only staff profiles/accounts using the existing PERSON/role/account tables."""
from contextlib import contextmanager

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func, or_, delete
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from database import get_db
from models import Staff, Admin, DoorStaff, Person, Venue, UserAccount, Event
from schemas import StaffResponse, StaffUpdate, StaffCreate
from routers.auth import require_manager, hash_password
from deletion_service import delete_staff

router = APIRouter(prefix="/staff", tags=["Staff"])


@router.get("/", response_model=list[StaffResponse])
def list_staff(db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    managers = set(db.scalars(select(Admin.staff_id)).all())
    door = set(db.scalars(select(DoorStaff.staff_id)).all())
    accounts = set(db.scalars(select(UserAccount.person_id)).all())
    members = db.scalars(select(Staff).options(selectinload(Staff.person)).order_by(Staff.staff_id)).all()
    return [dict(staff_id=member.staff_id, person_id=member.person_id,
                 fname=member.person.fname if member.person else None,
                 lname=member.person.lname if member.person else None,
                 email=member.person.email if member.person else None,
                 phone=member.person.phone if member.person else None,
                 hire_date=member.hire_date, venue_id=member.venue_id,
                 has_account=member.person_id in accounts,
                 roles=(["manager"] if member.staff_id in managers else []) +
                       (["door_staff"] if member.staff_id in door else []))
            for member in members]


@router.delete("/{staff_id}")
def remove_staff(staff_id: int, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    return delete_staff(db, staff_id, user)


@contextmanager
def staff_transaction(db):
    try:
        yield
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Staff contact details or related records conflict. Reload and try again.")
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(500, "Failed to save staff profile")


def staff_roles(db, staff_id):
    roles = []
    if db.scalar(select(Admin.staff_id).where(Admin.staff_id == staff_id).with_for_update()) is not None:
        roles.append("manager")
    if db.scalar(select(DoorStaff.staff_id).where(DoorStaff.staff_id == staff_id).with_for_update()) is not None:
        roles.append("door_staff")
    return roles


def staff_response(member, person, roles, has_account=False):
    return StaffResponse(staff_id=member.staff_id, person_id=member.person_id,
        fname=person.fname, lname=person.lname, email=person.email, phone=person.phone,
        hire_date=member.hire_date, venue_id=member.venue_id, roles=roles, has_account=has_account)


@router.put("/{staff_id}", response_model=StaffResponse)
def update_staff(staff_id: int, data: StaffUpdate, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    with staff_transaction(db):
        member = db.scalar(select(Staff).where(Staff.staff_id == staff_id).with_for_update().execution_options(populate_existing=True))
        if member is None:
            raise HTTPException(404, "Staff member not found")
        person = db.scalar(select(Person).where(Person.person_id == member.person_id).with_for_update().execution_options(populate_existing=True))
        if person is None:
            raise HTTPException(409, "This staff profile has no contact record. Correct the existing data before editing.")
        roles = staff_roles(db, staff_id)
        current_role = "manager" if "manager" in roles else "door_staff" if "door_staff" in roles else None
        if data.role != current_role:
            if "manager" in roles and member.person_id == user["person_id"]:
                raise HTTPException(409, "You cannot remove your own ADMIN role.")
            if "manager" in roles and db.scalar(select(Event.Event_id).where(Event.Staff_id == staff_id).limit(1).with_for_update()) is not None:
                raise HTTPException(409, "Reassign this ADMIN's events before changing the staff role.")
            db.execute(delete(Admin).where(Admin.staff_id == staff_id))
            db.execute(delete(DoorStaff).where(DoorStaff.staff_id == staff_id))
            db.add(Admin(staff_id=staff_id) if data.role == "manager" else DoorStaff(staff_id=staff_id))
            roles = [data.role]
        if db.scalar(select(Venue.venue_id).where(Venue.venue_id == data.venue_id).with_for_update()) is None:
            raise HTTPException(404, "Venue not found")
        conflict = select(Person.person_id).where(Person.person_id != person.person_id,
            or_(Person.phone == data.phone, func.lower(Person.email) == str(data.email).lower()))
        if db.scalar(conflict.limit(1)) is not None:
            raise HTTPException(409, "A person with this email or phone number already exists.")
        for field in ("fname", "lname", "email", "phone"):
            setattr(person, field, str(getattr(data, field)))
        member.hire_date = data.hire_date
        member.venue_id = data.venue_id
        account = db.scalar(select(UserAccount).where(UserAccount.person_id == person.person_id).with_for_update())
        if data.password is not None:
            encoded = hash_password(data.password.get_secret_value())
            if account is None:
                account = UserAccount(person_id=person.person_id, password_hash=encoded, is_active=True)
                db.add(account)
            else:
                account.password_hash = encoded  # Existing Is_active is deliberately preserved.
        db.flush()
        response = staff_response(member, person, roles, account is not None)
    return response


@router.post("/", response_model=StaffResponse, status_code=201)
def create_staff(data: StaffCreate, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    with staff_transaction(db):
        if db.scalar(select(Venue.venue_id).where(Venue.venue_id == data.venue_id).with_for_update()) is None:
            raise HTTPException(404, "Venue not found")
        if db.scalar(select(Person.person_id).where(or_(Person.phone == data.phone,
                func.lower(Person.email) == str(data.email).lower())).limit(1)) is not None:
            raise HTTPException(409, "A person with this email or phone number already exists.")
        person = Person(fname=data.fname, lname=data.lname, email=str(data.email), phone=data.phone)
        db.add(person)
        db.flush()
        member = Staff(person_id=person.person_id, venue_id=data.venue_id, hire_date=data.hire_date)
        db.add(member)
        db.flush()
        # ADMIN presence grants the same application permissions as every existing ADMIN.
        # Admin_level has no permission semantics in this application; retain its nullable DB default.
        db.add(Admin(staff_id=member.staff_id) if data.role == "manager" else DoorStaff(staff_id=member.staff_id))
        db.add(UserAccount(person_id=person.person_id,
            password_hash=hash_password(data.password.get_secret_value()), is_active=True))
        db.flush()
        response = staff_response(member, person, [data.role], True)
    return response
