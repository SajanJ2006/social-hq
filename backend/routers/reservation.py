from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from models import Reservation, Event, VenueTable
from schemas import ReservationCreate, ReservationUpdate, ReservationResponse
from database import get_db
from routers.auth import get_current_user, require_manager, require_promoter, require_manager_or_door_staff, require_door_staff

router = APIRouter(
    prefix='/reservations',
    tags=["Reservations"]
)

@router.get("/", response_model=ReservationResponse)
def get_reservations(db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    statement = select(Reservation)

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

    reservations = db.scalars(statement).all()

    return reservations

@router.get("/{reservation_id}", response_model=ReservationResponse)
def get_reservation(reservation_id:int, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    statement = select(Reservation).where(Reservation.reservation_id == reservation_id)

    reservation = db.scalar(statement).first()

    if "manager" not in current_user["roles"]:
            if (
                "promoter" not in current_user["roles"]
                or reservation.promoter_bid != current_user["promoter_id"]
            ):
                raise HTTPException(
                    status_code=403,
                    detail="You cannot access this reservation"
                )

    return reservation

@router.post("/{event_id}", response_model=ReservationResponse)
def create_reservation(event_id:int,data:ReservationCreate, db : Session = Depends(get_db), current_user : dict = Depends(get_current_user)):
    if not any(role in current_user["roles"] for role in ["manager", "promoter"]):
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to create reservations"
        )

    event = db.get(Event, event_id)

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.venue_id != data.venue_id:
        raise HTTPException(
            status_code=400,
            detail="The selected venue does not belong to this event"
        )

    venue_table = db.get(VenueTable, (data.venue_id, data.table_no))

    if venue_table is None:
        raise HTTPException(status_code=404, detail="Venue table not found")

    if data.party_size > venue_table.seats:
        raise HTTPException(
            status_code=400,
            detail="Party size exceeds table capacity"
        )

    if "promoter" in current_user["roles"] and "manager" not in current_user["roles"]:
        if data.guest_bid is not None or data.pcompany_bid is not None:
            raise HTTPException(
                status_code=403,
                detail="Promoters can only create reservations under their own ID"
            )

        guest_bid = None
        promoter_bid = current_user["promoter_id"]
        pcompany_bid = None

    else:
        bookers = [
            data.guest_bid,
            data.promoter_bid,
            data.pcompany_bid
        ]

        if sum(value is not None for value in bookers) != 1:
            raise HTTPException(
                status_code=400,
                detail="A reservation must have exactly one booker"
            )

        guest_bid = data.guest_bid
        promoter_bid = data.promoter_bid
        pcompany_bid = data.pcompany_bid

    reservation = Reservation(
        party_size=data.party_size,
        status=data.status,
        venue_id=data.venue_id,
        table_no=data.table_no,
        event_id=event_id,
        guest_bid=guest_bid,
        promoter_bid=promoter_bid,
        pcompany_bid=pcompany_bid
    )

    db.add(reservation)
    db.commit()
    db.refresh(reservation)

    return reservation

@router.delete("/{reservation_id}")
def delete_reservation(reservation_id:int, db : Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    reservation = db.get(Reservation, reservation_id)

    if reservation is None:
        raise HTTPException(
            status_code=404,
            detail="Reservation not found"
        )

    db.delete(reservation)

    db.commit()

    return{"message": "Reservation deleted."}