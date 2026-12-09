from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from models import Conversion, Guestlist, Attendance
from schemas import ConversionCreate, ConversionResponse
from database import get_db

router = APIRouter(
    prefix='/conversion',
    tags=["Conversion"]
)

@router.get("/", response_model=ConversionResponse)
def get_conversions(db : Session = Depends(get_db)):
    statement = select(Conversion)

    conversions = db.scalars(statement)

    return conversions

@router.get("/{entry_id}/{attendance_id}", response_model=ConversionResponse)
def get_conversion(entry_id:int, attendance_id:int, db : Session = Depends(get_db)):
    statement = select(Conversion).where(Conversion.attendance_id == attendance_id, Conversion.entry_id == entry_id)

    conversion = db.scalars(statement).first()

    return conversion

@router.put("/", response_model=ConversionResponse)
def create_conversion(conversion_data=ConversionCreate, db : Session = Depends(get_db)):
    attendance = db.get(Attendance, conversion_data.attendance_id)

    if attendance is None:
        raise HTTPException(
            status_code=404,
            detail="Attendance record not found"
        )

    guestlist= db.get(Guestlist, conversion_data.entry_id)

    if guestlist is None:
        raise HTTPException(
            status_code=404,
            detail="Guestlist not found"
        )

    if(attendance.person_id == guestlist.person_id):
        try:
            conversion = Conversion(
                entry_id = conversion_data.entry_id,
                attendance_id = conversion_data.attendance_id
            )

            db.add(conversion)

            db.commit()

            db.refresh(conversion)

            return conversion
        except Exception:
            db.rollback()
            raise HTTPException(
                status_code=500,
                detail="Failed to create conversion"
            )
    else:
        raise HTTPException(
            status_code=500,
            detail="Failed to create conversion"
        )


@router.delete("/{entry_id}/{attendance_id}")
def delete_conversion(entry_id:int, attendance_id:int, db : Session =Depends(get_db)):
    conversion = db.get(Conversion, (entry_id, attendance_id))

    if conversion is None:
        raise HTTPException(
            status_code=404,
            detail="Conversion not found"
        )

    db.delete(conversion)

    db.commit()

    return {"message" : "Conversion"}
    