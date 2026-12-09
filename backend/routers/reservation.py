from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from models import Reservation
from schemas import ReservationCreate, ReservationUpdate, ReservationResponse
from database import get_db

router = APIRouter(
    prefix='/reservations',
    tags=["Reservations"]
)

@router.get("/", response_model=ReservationResponse)
def get_reservations(db : Session = Depends(get_db)):
    statement = select(Reservation)

    reservations = db.scalars(statement).all()

    return reservations

@router.get("/{reservation_id}", response_model=ReservationResponse)
def get_reservation(reservation_id:int, db : Session = Depends(get_db)):
    statement = select(Reservation).where(Reservation.reservation_id == reservation_id)

    reservation = db.scalar(statement).first()

    return reservation

@router.post("/", response_model=ReservationResponse)
def create_reservation(reservation_data:ReservationCreate, db : Session = Depends(get_db)):
    try:
        reservation = Reservation(
            party_size = reservation_data.party_size,
            status = reservation_data.status,
            table_no = reservation_data.table_no,
            venue_id = reservation_data.venue_id,
            event_id = reservation_data.event_id,
            guest_bid = reservation_data.guest_bid,
            promoter_bid = reservation_data.promoter_bid,
            pcompany_bid = reservation_data.pcompany_bid
        )

        db.add(reservation)

        db.commit()

        db.refresh(reservation)

        return reservation
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to create reservation"
        )

@router.put("/{reservation_id}", response_model=ReservationResponse)
def update_reservation(reservation_id:int, reservation_data:ReservationUpdate, db : Session = Depends(get_db)):
    reservation = db.get(Reservation, reservation_id)

    if reservation is None:
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail="Reservation not found"
        )

    try:
        reservation.status = reservation_data.status
        reservation.party_size = reservation_data.party_size
        reservation.table_no = reservation_data.table_no

        db.commit()

        db.refresh(reservation)

        return reservation
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to update reservation"
        )

@router.delete("/{reservation_id}")
def delete_reservation(reservation_id:int, db : Session = Depends(get_db)):
    reservation = db.get(Reservation, reservation_id)

    if reservation is None:
        raise HTTPException(
            status_code=404,
            detail="Reservation not found"
        )

    db.delete(reservation)

    db.commit()

    return{"message": "Reservation deleted."}