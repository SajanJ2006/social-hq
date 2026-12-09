from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from models import Attendance, Guest, Event, Conversion
from schemas import AttendanceCreate, AttendanceResponse, AttendanceUpdate, ConversionResponse
from database import get_db

router = APIRouter(
    prefix='/attendance',
    tags=["Attendance"]
)

@router.get("/", response_model=AttendanceResponse)
def get_attendances(db : Session = Depends(get_db)):
    statement = select(Attendance)

    attendances = db.scalars(statement).all()

    return attendances

@router.post("/", response_model=AttendanceResponse)
def add_attendance(attendance_data:AttendanceCreate, db : Session = Depends(get_db)):
    try:
        attendance = Attendance(
            check_in_time = attendance_data.check_in_time,
            group_size = attendance_data.group_size,
            event_id = attendance_data.event_id,
            person_id = attendance_data.person_id
        )

        db.add(attendance)

        db.commit()

        db.refresh(attendance)

        return attendance
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to create attendance"
        )

@router.get("/{attendance_id}", response_model=AttendanceResponse)
def get_attendance(attendance_id: int, db : Session = Depends(get_db)):
    attendance = db.get(Attendance, attendance_id)

    if attendance is None:
        raise HTTPException(
            status_code=404,
            detail="Attendance record not found"
        )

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