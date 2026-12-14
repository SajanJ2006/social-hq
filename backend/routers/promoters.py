from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from models import Promoter, Guestlist, Reservation
from schemas import PromoterCreate, PromoterUpdate, PromoterResponse, GuestlistResponse, ReservationResponse
from database import get_db
from auth import get_current_user, require_manager, require_promoter, require_door_staff

router = APIRouter(
    prefix='/promoters',
    tags=["Promoters"]
)

@router.get("/", response_model=PromoterResponse)
def get_promoters(db : Session = Depends(get_db), current_user : dict = Depends(require_manager)):
    statement = select(Promoter)

    promoters = db.scalars(statement).all()

    return promoters

@router.get("/{promoter_id}", response_model=PromoterResponse)
def get_promoter(promoter_id: int, db : Session = Depends(get_db), current_user : dict = Depends(require_manager)):
    statement = select(Promoter).where(Promoter.promoter_id == promoter_id)

    promoter = db.scalars(statement)

    return promoter

@router.post("/", response_model=PromoterResponse)
def add_promoter(promoter_data:PromoterCreate, db: Session = Depends(get_db), current_user : dict = Depends(require_manager)):
    try:
        promoter = Promoter(
            promoter_id = promoter_data.promoter_id ,
            alias = promoter_data.alias,
            person_id = promoter_data.person_id
        )

        db.add(promoter)

        db.commit()

        db.refresh(promoter)

        return promoter
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to create promoter"
        )

@router.put("/{promoter_id}", response_model=PromoterResponse)
def update_promoter(promoter_id: int, promoter_data:PromoterUpdate, db : Session = Depends(get_db), current_user : dict = Depends(require_manager)):
    promoter = db.get(Promoter, promoter_id)

    if promoter is None:
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail="Failed to find promoter"
        )

    try:
        promoter.alias = promoter_data.alias
        db.commit()

        db.refresh(promoter)

        return promoter
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to update promoter"
        )

@router.get("/{promoter_id}/guestlist", response_model=GuestlistResponse)
def get_guestlist(promoter_id:int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    promoter = db.get(Promoter, promoter_id)

    if promoter is None:
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail="Failed to find promoter"
        )

    if "manager" not in current_user["roles"]:
        if (
            "promoter" not in current_user["roles"]
            or promoter_id != current_user["promoter_id"]
        ):
            raise HTTPException(
                status_code=403,
                detail="You cannot view another promoter's reservations"
            )

    statement = select(Guestlist).where(Guestlist.promoter_id == promoter_id)

    guestlist = db.scalars(statement).all()

    return guestlist

@router.get("/{promoter_id}/reservations", response_model=list[ReservationResponse])
def get_responses(promoter_id:int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    promoter = db.get(Promoter, promoter_id)

    if promoter is None:
        raise HTTPException(
            status_code=404,
            detail="Promoter not found"
        )
    
    if "manager" not in current_user["roles"]:
        if (
            "promoter" not in current_user["roles"]
            or promoter_id != current_user["promoter_id"]
        ):
            raise HTTPException(
                status_code=403,
                detail="You cannot view another promoter's reservations"
            )

    statement = select(Reservation).where(Reservation.promoter_bid == promoter.promoter_id)

    reservations = db.scalars(statement).all()

    return reservations
    