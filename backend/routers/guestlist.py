from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from models import Guestlist, Conversion
from schemas import GuestlistResponse, GuestlistUpdate, ConversionResponse
from database import get_db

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
def update_guestlist(entry_id:int, guestlist_data:GuestlistUpdate, db : Session = Depends(get_db)):
    guestlist = db.get(Guestlist, entry_id)

    if guestlist is None:
        raise HTTPException(
            status_code=404,
            detail="Guestlist not found"
        )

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
def delete_guestlist(entry_id:int, db : Session = Depends(get_db)):
    guestlist = db.get(Guestlist, entry_id)

    if guestlist is None:
        raise HTTPException(
            status_code=404,
            detail="Guestlist not found"
        )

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