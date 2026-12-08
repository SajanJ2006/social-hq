from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select

from models import Event
from schemas import EventCreate, EventResponse, EventUpdate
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

    event = db.scalars(statement)

    return event


@router.post("/", response_model=EventResponse)
def create_event(event_data : EventCreate,db : Session = Depends(get_db)):
    try:
        event = Event(
            event_id = event_data.event_id,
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

