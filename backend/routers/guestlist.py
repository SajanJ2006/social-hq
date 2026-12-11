from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select
import datetime

from models import Guestlist, Conversion, Attendance
from schemas import GuestlistResponse, GuestlistUpdate, ConversionResponse, CheckInRequest
from database import get_db
from routers.auth import get_current_user, require_manager, require_manager_or_door_staff,require_promoter

router = APIRouter(
    prefix='/guestlist',
    tags=["Guestlist"]
)

@router.get("/", response_model=GuestlistResponse)
def get_guestlist(db : Session = Depends(get_db)):
    statement = select(Guestlist)

    guestlists = db.scalars(statement).all()

    return guestlists

@router.get("/{entry_id}", response_model=GuestlistResponse)
def get_guestlist(entry_id:int, db : Session = Depends(get_db)):
    statement = select(Guestlist).where(Guestlist.entry_id == entry_id)

    guestlist = db.scalar(statement).first()

    return guestlist

@router.put("/{entry_id}", response_model=GuestlistResponse)
def update_guestlist(entry_id:int, guestlist_data:GuestlistUpdate, db : Session = Depends(get_db), current_user :dict = Depends(get_current_user)):
    guestlist = db.get(Guestlist, entry_id)

    if guestlist is None:
        raise HTTPException(
            status_code=404,
            detail="Guestlist not found"
        )

    if "manager" not in current_user["roles"]:
        if "promoter" not in current_user["roles"]:
            raise HTTPException(status_code=403, detail="Access denied")

        
        if guestlist.promoter_id != current_user["promoter_id"]:
            raise HTTPException(status_code=403, detail="You cannot edit this entry")

    try:
        guestlist.date_added = guestlist_data.date_added
        guestlist.status = guestlist_data.status
        guestlist.promoter_id = guestlist_data.promoter_id
        guestlist.person_id = guestlist_data.promoter_id

        db.commit()

        db.refresh(guestlist)

        return guestlist
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to update guestlist"
        )

@router.delete("/{entry_id}")
def delete_guestlist(entry_id:int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    guestlist = db.get(Guestlist, entry_id)

    if guestlist is None:
        raise HTTPException(
            status_code=404,
            detail="Guestlist not found"
        )

    if "manager" not in current_user["roles"]:
        if "promoter" not in current_user["roles"]:
            raise HTTPException(status_code=403, detail="Access denied")

        if guestlist.promoter_id != current_user["promoter_id"]:
            raise HTTPException(status_code=403, detail="You cannot delete this entry")

    db.delete(guestlist)

    db.commit()

    return {"message" : "Guestlist deleted."}

@router.get("/{entry_id}/conversion", response_model=ConversionResponse)
def get_conversion(entry_id:int, db : Session = Depends(get_db)):
    guestlist = db.get(Guestlist, entry_id)

    if guestlist is None:
        raise HTTPException(
            status_code=404,
            detail="Guestlist not found"
        )

    statement = select(Conversion).where(Conversion.entry_id == guestlist.entry_id)

    conversions = db.scalars(statement).all()

    return conversions

@router.post("/{entry_id}/arrive")
def check_in_guest(entry_id : int, data : CheckInRequest, db : Session = Depends(get_db), current_user : dict = Depends(require_manager_or_door_staff)):
    entry = db.get(Guestlist, entry_id)

    if entry is None:
        raise HTTPException(
            status_code=404,
            detail="Guestlist entry not found"
        )

    existing = db.scalar(
        select(Attendance).where(
            Attendance.event_id == entry.event_id,
            Attendance.person_id == entry.person_id
        )
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Guest has already been checked in"
        )

    attendance = Attendance(
        check_in_time=datetime.now(),
        group_size=data.group_size,
        event_id=entry.event_id,
        person_id=entry.person_id
    )

    try:
        db.add(attendance)
        db.flush()

        conversion = Conversion(
            entry_id=entry.entry_id,
            attendance_id=attendance.attendance_id
        )

        db.add(conversion)
        db.commit()
        db.refresh(attendance)

    except Exception:
        db.rollback()
        raise

    return attendance