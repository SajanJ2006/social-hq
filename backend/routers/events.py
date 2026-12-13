from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from models import Event, Guestlist, Attendance, Reservation, Guest, Promoter, Conversion, Admin, Venue
from schemas import EventCreate, EventResponse, EventUpdate, GuestlistCreate, GuestlistResponse, AttendanceResponse, ReservationResponse
from database import get_db
from routers.auth import get_current_user,require_manager,require_promoter,require_manager_or_door_staff,require_door_staff

router = APIRouter(
    prefix='/events',
    tags=["Events"]
)

@router.get("/", response_model=list[EventResponse])
def get_events(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    return db.scalars(select(Event).order_by(Event.Event_id.desc())).all()


@router.get("/{event_id}", response_model=EventResponse)
def get_event(event_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


def validate_event_references(data, db):
    if db.get(Venue, data.Venue_id) is None:
        raise HTTPException(status_code=404, detail="Venue not found")
    if db.get(Admin, data.Staff_id) is None:
        raise HTTPException(status_code=404, detail="Responsible manager not found")


def save_event(event, db):
    try:
        db.commit()
        db.refresh(event)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="The event references records that changed. Reload and try again.")
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to save event")
    return event


@router.post("/", response_model=EventResponse, status_code=201)
def create_event(event_data: EventCreate, db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    validate_event_references(event_data, db)
    event = Event(**event_data.model_dump())
    db.add(event)
    return save_event(event, db)


@router.put("/{event_id}", response_model=EventResponse)
def edit_event(event_id: int, event_data: EventUpdate, db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    validate_event_references(event_data, db)
    for field, value in event_data.model_dump().items():
        setattr(event, field, value)
    return save_event(event, db)


@router.get("/{event_id}/guestlist", response_model=GuestlistResponse)
def get_guestlist(event_id:int, db : Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    event = db.get(Event, event_id)

    if event is None :
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    statement = select(Guestlist).where(Guestlist.event_id == event_id)

    if "manager" in current_user["roles"]:
        pass

    elif "promoter" in current_user["roles"]:
        statement = statement.where(
            Guestlist.promoter_id == current_user["promoter_id"]
        )

    elif "door_staff" in current_user["roles"]:
        pass

    guestlist = db.scalars(statement).all()

    return guestlist

@router.post("/{event_id}/guestlist", response_model=GuestlistResponse)
def add_to_guestlist(event_id:int, guestlist_data:GuestlistCreate, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    if not any(role in current_user["roles"] for role in ["manager", "promoter"]):
        raise HTTPException(status_code=403, detail="Access denied")
    
    event = db.get(Event, event_id)

    if event is None :
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    guest = db.get(Guest, guestlist_data.person_id)

    if guest is None:
        raise HTTPException(status_code=404, detail="Guest not found")

    if "promoter" in current_user["roles"] and "manager" not in current_user["roles"]:
        promoter_id = current_user["promoter_id"]
    else:
        promoter_id = guestlist_data.promoter_id

        if promoter_id is None:
            raise HTTPException(status_code=400, detail="Promoter ID is required")

        promoter = db.get(Promoter, promoter_id)

        if promoter is None:
            raise HTTPException(status_code=404, detail="Promoter not found")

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
def get_attendances(event_id:int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    if not any(role in current_user["roles"] for role in ["manager", "promoter"]):
        raise HTTPException(status_code=403, detail="Access denied")
    
    event = db.get(Event, event_id)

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

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    statement = select(Attendance).where(Attendance.event_id == event_id)

    attendances = db.scalars(statement).all()

    return attendances

@router.get("/{event_id}/reservations", response_model=list[ReservationResponse])
def get_reservations(event_id:int, db : Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    event = db.get(Event, event_id)

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )
    
    if "manager" in current_user["roles"]:
        pass

    elif "promoter" in current_user["roles"]:
        statement = statement.where(
            Reservation.promoter_bid == current_user["promoter_id"]
        )

    else:
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to view reservations"
        )

    statement = select(Reservation).where(Reservation.event_id == event_id)

    reservations = db.scalars(statement).all()

    return reservations