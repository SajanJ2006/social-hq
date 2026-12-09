from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select

from models import Person, Guest, Attendance, Reservation
from schemas import GuestCreate, GuestUpdate, GuestResponse, AttendanceResponse, ReservationResponse
from database import get_db


router = APIRouter(
  prefix='/guests',
  tags=["Guests"]
)

@router.get("/", response_model=GuestResponse)
def get_guests(db:Session = Depends(get_db)):
   statement = (select(Guest).options(selectinload(Guest.person)))

   guests = db.scalars(statement).all()

   return guests



@router.get("/{person_id}", response_model=GuestResponse)
def get_guest(person_id:int, db: Session = Depends(get_db)):
  statement = (
     select(Guest).options(selectinload(Guest.person).where(Guest.person_id == person_id))
  )

  guest = db.scalars(statement).first()

  return guest

@router.put("/{person_id}", response_model=GuestResponse)
def update_guest(
  person_id: int,
  guest_data:GuestUpdate,
  db: Session = Depends(get_db)
):
  guest = db.get(Guest, person_id)

  if guest is None:
     db.rollback()
     raise HTTPException(
        status_code=500,
        detail="Failed to update guest"
     )

  try:
     guest.person.fname = guest_data.fname
     guest.person.lname = guest_data.lname
     guest.person.email = guest_data.email
     guest.person.phone = guest_data.phone

     guest.birthday = guest_data.birthday
     guest.notes = guest_data.notes

     db.commit()
     db.refresh(guest)

     return guest
  except Exception:
     db.rollback()
     raise HTTPException(
        status_code=500,
        detail="Failed to update guest"
     )

@router.post("/", response_model=GuestResponse)
def add_guest(guest_data: GuestCreate, db : Session = Depends(get_db)):
   try:
      person = Person(
         fname=guest_data.fname,
         lname=guest_data.lname,
         email=guest_data.email,
         phone=guest_data.phone
      )

      db.add(person)

      db.flush()

      guest = Guest(
         person_id = person.person_id,
         birthday=guest_data.birthday,
         notes=guest_data.notes
      )

      db.add(guest)

      db.commit()
      db.refresh(guest)

      return guest
   except Exception:
      db.rollback()
      raise HTTPException(
         status_code=500,
         detail="Failed to create guest"
      )

@router.get("/{person_id}/attendance", response_model=list[AttendanceResponse])
def get_attendances(person_id:int, db : Session = Depends(get_db)):
   statement = select(Attendance).where(Attendance.person_id == person_id)

   attendances = db.scalars(statement).all()

   return attendances

@router.get("/{person_id}/reservations", response_model=ReservationResponse)
def get_reservations(person_id:int, db : Session = Depends(get_db)):
   guest = db.get(Guest, person_id)

   if guest is None:
      raise HTTPException(
         status_code=404,
         detail="Guest not found"
      )

   statement = select(Reservation).where(Reservation.guest_bid == guest.booker_id)

   reservations = db.scalars(statement).all()

   return reservations