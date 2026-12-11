from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from models import Attendance, Guest, Event, Conversion, Guestlist
from schemas import AttendanceCreate, AttendanceResponse, AttendanceUpdate, ConversionResponse
from database import get_db
from routers.auth import get_current_user, require_manager, require_promoter

router = APIRouter(
    prefix='/attendance',
    tags=["Attendance"]
)

@router.get("/", response_model=AttendanceResponse)
def get_attendances(db : Session = Depends(get_db), current_user : dict = Depends(require_manager)):
    statement = select(Attendance)

    attendances = db.scalars(statement).all()

    return attendances

@router.get("/{attendance_id}", response_model=AttendanceResponse)
def get_attendance(attendance_id: int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    attendance = db.get(Attendance, attendance_id)

    if "manager" not in current_user["roles"]:
        if "promoter" not in current_user["roles"]:
            raise HTTPException(status_code=403, detail="Access denied")

        statement = select(Conversion).join(
            Guestlist,
            Conversion.entry_id == Guestlist.entry_id
        ).where(
            Conversion.attendance_id == attendance_id,
            Guestlist.promoter_id == current_user["promoter_id"]
        )

    if attendance is None:
        raise HTTPException(
            status_code=404,
            detail="Attendance record not found"
        )

    if db.scalar(statement) is None:
        raise HTTPException(status_code=403, detail="Access denied")

    return attendance

@router.get("/{attendance_id}/conversion", response_model=list[ConversionResponse])
def get_conversions(attendance_id:int, db : Session = Depends(get_db)):
    attendance = db.get(Attendance, attendance_id)

    if attendance is None:
        raise HTTPException(
            status_code=404,
            detail="Attendance record not found"
        )

    statement = select(Conversion).where(Conversion.attendance_id == attendance_id)

    conversions = db.scalars(statement).all()

    return conversions

@router.delete("/{attendance_id}")
def delete_attendance(attendance_id: int, db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    attendance = db.get(Attendance, attendance_id)

    if attendance is None:
        raise HTTPException(
            status_code=404, 
            detail="Attendance not found"
            )

    db.delete(attendance)
    db.commit()

    return {"message": "Attendance deleted successfully"}