from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from models import Person, Guest, Attendance, Reservation, Conversion, Guestlist
from schemas import GuestCreate, GuestUpdate, GuestResponse, AttendanceResponse, ReservationResponse
from database import get_db
from routers.auth import get_current_user, require_manager


router = APIRouter(prefix="/guests", tags=["Guests"])


def find_guest(db, person_id):
    guest = db.scalar(
        select(Guest).options(selectinload(Guest.person))
        .where(Guest.person_id == person_id)
    )
    if guest is None:
        raise HTTPException(status_code=404, detail="Guest not found")
    return guest


def check_contact_conflict(db, data, person_id=None):
    # PERSON's contact details are unique across guests, staff and promoters.
    conditions = [Person.phone == data.phone]
    if data.email is not None:
        conditions.append(func.lower(Person.email) == str(data.email).lower())
    statement = select(Person.person_id).where(or_(*conditions))
    if person_id is not None:
        statement = statement.where(Person.person_id != person_id)
    if db.scalar(statement) is not None:
        raise HTTPException(status_code=409, detail="A person with this email or phone number already exists.")


def save_guest(db, guest):
    try:
        # PERSON and GUEST are saved together; neither survives a failed write.
        db.commit()
        db.refresh(guest)
        return guest
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A person with this email or phone number already exists.")
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to save guest")


@router.get("/", response_model=list[GuestResponse])
def get_guests(db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    return db.scalars(
        select(Guest).options(selectinload(Guest.person)).order_by(Guest.person_id)
    ).all()


@router.get("/{person_id}", response_model=GuestResponse)
def get_guest(person_id: int, db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    return find_guest(db, person_id)


@router.put("/{person_id}", response_model=GuestResponse)
def update_guest(person_id: int, guest_data: GuestUpdate, db: Session = Depends(get_db),
                 current_user: dict = Depends(require_manager)):
    guest = find_guest(db, person_id)
    check_contact_conflict(db, guest_data, person_id)
    for field in ("fname", "lname", "email", "phone"):
        setattr(guest.person, field, getattr(guest_data, field))
    guest.birthday = guest_data.birthday
    guest.notes = guest_data.notes
    return save_guest(db, guest)


@router.post("/", response_model=GuestResponse, status_code=201)
def add_guest(guest_data: GuestCreate, db: Session = Depends(get_db),
              current_user: dict = Depends(require_manager)):
    check_contact_conflict(db, guest_data)
    person = Person(**guest_data.model_dump(include={"fname", "lname", "email", "phone"}))
    guest = Guest(person=person, birthday=guest_data.birthday, notes=guest_data.notes)
    db.add(guest)
    return save_guest(db, guest)


@router.get("/{person_id}/attendance", response_model=list[AttendanceResponse])
def get_attendances(person_id:int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
   if not any(role in current_user["roles"] for role in ["manager", "promoter"]):
        raise HTTPException(status_code=403, detail="Access denied")
    
   statement = select(Attendance).where(Attendance.person_id == person_id)

   if "manager" not in current_user["roles"]:
      statement = statement.join(
         Conversion,
         Attendance.attendance_id == Conversion.attendance_id
      ).join(
         Guestlist,
         Conversion.entry_id == Guestlist.entry_id
      ).where(
         Guestlist.promoter_id == current_user["promoter_id"]
      )

   attendances = db.scalars(statement).all()

   return attendances

@router.get("/{person_id}/reservations", response_model=ReservationResponse)
def get_reservations(person_id:int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
   if not any(role in current_user["roles"] for role in ["manager", "promoter"]):
      raise HTTPException(
         status_code=403,
         detail="You do not have permission to view guest reservations"
      )


   guest = db.get(Guest, person_id)

   if guest is None:
      raise HTTPException(
         status_code=404,
         detail="Guest not found"
      )

   if "manager" not in current_user["roles"]:
      statement = statement.where(
         Reservation.promoter_bid == current_user["promoter_id"]
      )

   statement = select(Reservation).where(Reservation.guest_bid == guest.booker_id)

   reservations = db.scalars(statement).all()

   return reservations

@router.delete("/{person_id}")
def remove_guest(person_id: int, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    from deletion_service import delete_guest
    return delete_guest(db, person_id)
