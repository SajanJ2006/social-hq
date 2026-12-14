from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from database import get_db
from models import Promoter, Guestlist, Attendance, Conversion, Event, Venue
from schemas import GuestlistResponse, GuestlistUpdate, ConversionResponse, CheckInRequest, RegistrationPhone, AttendanceResponse, CheckInEventResponse, RegistrationSearchResponse
from routers.auth import get_current_user, require_manager_or_door_staff
from guestlist_service import (REGISTERED, require_registration_user, find_entry, list_entries,
    entry_response, has_arrived, select_promoter, validate_event, check_duplicate,
    registration_transaction, find_guest_by_phone, contact_response, search_registration_guests)

router = APIRouter(prefix="/guestlist", tags=["Guestlist"])


@router.get("/", response_model=list[GuestlistResponse])
def get_guestlists(db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    return list_entries(db, user)


@router.get("/check-in/events", response_model=list[CheckInEventResponse])
def check_in_events(db: Session = Depends(get_db), user: dict = Depends(require_manager_or_door_staff)):
    # Door staff need event/venue labels, not venue-management access.
    return db.execute(select(Event.Event_id, Event.Event_name, Event.Event_date,
        Event.Venue_id, Venue.venue_name.label("Venue_name"), Event.status).outerjoin(
        Venue, Event.Venue_id == Venue.venue_id).where(Event.status == 2)
        .order_by(Event.Event_date, Event.Event_id)).mappings().all()


@router.get("/promoters")
def promoter_options(db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    require_registration_user(user)
    statement = select(Promoter).options(selectinload(Promoter.person)).order_by(Promoter.promoter_id)
    if "manager" not in user["roles"]:
        statement = statement.where(Promoter.promoter_id == user.get("promoter_id"))
    return [dict(promoter_id=promoter.promoter_id,
        name=" ".join(value for value in (promoter.person.fname, promoter.person.lname) if value)
            or promoter.alias or f"Promoter #{promoter.promoter_id}")
        for promoter in db.scalars(statement).all()]


@router.post("/guest-lookup")
def lookup_guest(data: RegistrationPhone, db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    require_registration_user(user)
    guest = find_guest_by_phone(db, data.phone)
    return {"guest": contact_response(guest) if guest is not None else None}


@router.get("/guest-search", response_model=RegistrationSearchResponse)
def search_guests(q: str = Query(min_length=2, max_length=120), db: Session = Depends(get_db),
                  user: dict = Depends(get_current_user)):
    require_registration_user(user)
    return search_registration_guests(db, q)


@router.get("/{entry_id}", response_model=GuestlistResponse)
def get_guestlist(entry_id: int, db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    find_entry(db, entry_id, user)
    return entry_response(db, user, entry_id)


@router.put("/{entry_id}", response_model=GuestlistResponse)
def update_guestlist(entry_id: int, data: GuestlistUpdate, db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    with registration_transaction(db):
        entry = find_entry(db, entry_id, user, writing=True, lock=True)
        promoter_id = select_promoter(db, user, data.promoter_id)
        validate_event(db, data.event_id)
        if data.event_id != entry.event_id and has_arrived(db, entry):
            raise HTTPException(status_code=409, detail="A checked-in registration cannot move to another event")
        check_duplicate(db, entry.person_id, data.event_id, entry_id)
        entry.event_id = data.event_id
        entry.promoter_id = promoter_id
        entry.status = data.status
        # Cancellation never deletes attendance or CONVERSION history.
    return entry_response(db, user, entry_id)


@router.delete("/{entry_id}")
def delete_guestlist(entry_id: int, db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    with registration_transaction(db):
        entry = find_entry(db, entry_id, user, writing=True, lock=True)
        if has_arrived(db, entry):
            raise HTTPException(status_code=409, detail="Checked-in registrations cannot be deleted")
        db.delete(entry)
    return {"message": "Guestlist entry deleted"}


@router.get("/{entry_id}/conversion", response_model=list[ConversionResponse])
def get_conversions(entry_id: int, db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    find_entry(db, entry_id, user)
    return db.scalars(select(Conversion).where(Conversion.entry_id == entry_id)).all()


@router.post("/{entry_id}/arrive", response_model=AttendanceResponse, status_code=201)
def check_in_guest(entry_id: int, data: CheckInRequest, db: Session = Depends(get_db),
                   user: dict = Depends(require_manager_or_door_staff)):
    with registration_transaction(db):
        entry = find_entry(db, entry_id, user, lock=True)
        event = db.scalar(select(Event).where(Event.Event_id == entry.event_id).with_for_update())
        if event is None:
            raise HTTPException(status_code=404, detail="Event not found")
        if event.status != 2:  # EVENT Active; distinct from GUESTLIST Registered (1).
            raise HTTPException(status_code=409, detail="Guests can only check in while the event is Active")
        if has_arrived(db, entry):
            raise HTTPException(status_code=409, detail="Guest has already been checked in")
        if entry.status != REGISTERED:
            raise HTTPException(status_code=409, detail="Only registered guestlist entries can check in")
        attendance = Attendance(check_in_time=datetime.now(), group_size=data.group_size,
                                event_id=entry.event_id, person_id=entry.person_id)
        db.add(attendance)
        db.flush()
        db.add(Conversion(entry_id=entry_id, attendance_id=attendance.attendance_id))
    return attendance
