from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from models import Event, Guestlist, Attendance, Reservation
from schemas import EventCreate, EventResponse, EventUpdate, GuestlistCreate, GuestlistResponse, AttendanceResponse, ReservationResponse
from database import get_db

router = APIRouter(
    prefix='/events',
    tags=["Events"]
)

@router.get("/", response_model=EventResponse)
def get_events(db:Session = Depends(get_db)):
    statement = select(Event)

    events = db.scalars(statement).all()

    return events

@router.get("/{event_id}", response_model=EventResponse)
def get_event(event_id:int, db : Session = Depends(get_db)):
    statement = (
        select(Event).where(Event.event_id == event_id)
    )

    event = db.scalars(statement).first()

    return event


@router.post("/", response_model=EventResponse)
def create_event(event_data : EventCreate,db : Session = Depends(get_db)):
    try:
        event = Event(
            event_name = event_data.event_name,
            event_date = event_data.event_date,
            event_type = event_data.event_type,
            staff_id = event_data.staff_id
        )

        db.add(event)

        db.commit()

        db.refresh(event)

        return event
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to create event"
        )

@router.put("/{event_id}", response_model=EventResponse)
def edit_event(event_data:EventUpdate, event_id:int, db : Session = Depends(get_db)):
    event = db.get(Event, event_id)

    if event is None:
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail="Failed to find event"
        )

    try:
        event.event_name = event_data.event_name
        event.event_type = event_data.event_type
        event.event_date = event_data.event_date
        event.staff_id = event_data.staff_id

        db.commit()

        db.refresh(event)

        return event
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to update event"
        )

@router.get("/{event_id}/guestlist", response_model=GuestlistResponse)
def get_guestlist(event_id:int, db : Session = Depends(get_db)):
    event = db.get(Event, event_id)

    if event is None :
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    statement = select(Guestlist).where(Guestlist.event_id == event_id)

    guestlist = db.scalars(statement).all()

    return guestlist

@router.post("/{event_id}/guestlist", response_model=GuestlistResponse)
def add_to_guestlist(event_id:int, guestlist_data:GuestlistCreate, db : Session = Depends(get_db)):
    event = db.get(Event, event_id)

    if event is None :
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    guestlist = Guestlist(
        entry_id = guestlist_data.entry_id,
        date_added = guestlist_data.date_added,
        status = guestlist_data.status,
        promoter_id = guestlist_data.promoter_id,
        person_id = guestlist_data.person_id,
        event_id = guestlist_data.event_id
    )

    db.add(guestlist)

    db.commit()

    db.refresh(guestlist)

    return guestlist


@router.get("/{event_id}/attendance}", response_model=list[AttendanceResponse])
def get_attendances(event_id:int, db : Session = Depends(get_db)):
    event = db.get(Event, event_id)

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    statement = select(Attendance).where(Attendance.event_id == event_id)

    attendances = db.scalars(statement).all()

    return attendances

@router.get("/{event_id}/reservations", response_model=list[ReservationResponse])
def get_reservations(event_id:int, db : Session = Depends(get_db)):
    event = db.get(Event, event_id)

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    statement = select(Reservation).where(Reservation.event_id == event_id)

    reservations = db.scalars(statement).all()

    return reservations