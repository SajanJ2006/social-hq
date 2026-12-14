from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from models import Conversion, Guestlist, Attendance
from schemas import ConversionCreate, ConversionResponse
from database import get_db
from routers.auth import get_current_user, require_manager

router = APIRouter(
    prefix='/conversion',
    tags=["Conversion"]
)

@router.get("/", response_model=ConversionResponse)
def get_conversions(db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    if not any(role in current_user["roles"] for role in ["manager", "promoter"]):
        raise HTTPException(status_code=403, detail="Access denied")
    
    statement = select(Conversion)


    if "manager" not in current_user["roles"]:
        statement = statement.join(
            Guestlist,
            Conversion.entry_id == Guestlist.entry_id
        ).where(
            Guestlist.promoter_id == current_user["promoter_id"]
        )

    conversions = db.scalars(statement)

    return conversions

@router.get("/{entry_id}/{attendance_id}", response_model=ConversionResponse)
def get_conversion(entry_id:int, attendance_id:int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    conversion = db.get(Conversion, (entry_id, attendance_id))

    if conversion is None:
        raise HTTPException(
            status_code=404,
            detail="Conversion not found"
        )

    if "manager" not in current_user["roles"]:
        if "promoter" not in current_user["roles"]:
            raise HTTPException(status_code=403, detail="Access denied")

        guestlist_entry = db.get(Guestlist, entry_id)

        if guestlist_entry.promoter_id != current_user["promoter_id"]:
            raise HTTPException(status_code=403, detail="Access denied")

    return conversion

@router.delete("/{entry_id}/{attendance_id}")
def delete_conversion(entry_id:int, attendance_id:int, db : Session =Depends(get_db), current_user : dict = Depends(require_manager)):
    conversion = db.get(Conversion, (entry_id, attendance_id))

    if conversion is None:
        raise HTTPException(
            status_code=404,
            detail="Conversion not found"
        )

    db.delete(conversion)

    db.commit()

    return {"message" : "Conversion"}
    