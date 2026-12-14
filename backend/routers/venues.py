from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select

from models import Venue, VenueTable, Reservation
from schemas import VenueCreate, VenueResponse, VenueUpdate, VenueTableCreate, VenueTableResponse, ReservationResponse
from database import get_db
from routers.auth import get_current_user,require_door_staff,require_manager_or_door_staff,require_manager,require_promoter

router = APIRouter(
  prefix="/venues",
  tags=["Venues"]
)

@router.get("/", response_model=list[VenueResponse])
def get_venues(db : Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
  statement = select(Venue)

  if not any(
          role in current_user["roles"]
          for role in ["manager", "promoter"]
      ):
          raise HTTPException(
              status_code=403,
              detail="You do not have permission to view venues"
          )
  
  venues = db.scalars(statement).all()
  
  return venues


@router.post("/", response_model=VenueResponse)
def add_venue(venue_data : VenueCreate, db:Session = Depends(get_db), current_user : dict = Depends(require_manager)):
  try :
    venue = Venue(
      venue_id = venue_data.venue_id,
      capacity = venue_data.capacity,
      venue_name = venue_data.venue_name,
      address = venue_data.address
    )
    
    
    db.add(venue)
    
    db.commit()
    
    db.refresh(venue)
    
    return venue
  except Exception:
    db.rollback()
    raise HTTPException(
      status_code=500,
      detail="Failed to create venue"
    )

@router.get("/{venue_id}", response_model=VenueResponse)
def get_venue(venue_id:int, db : Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
  statement = (select(Venue).where(Venue.venue_id == venue_id))

  if not any(
          role in current_user["roles"]
          for role in ["manager", "promoter"]
      ):
          raise HTTPException(
              status_code=403,
              detail="You do not have permission to view venues"
          )

  venue = db.scalars(statement).first()

  return venue


@router.put("/{venue_id}", response_model=VenueResponse)
def update_venue(venue_id:int, venue_data:VenueUpdate, db : Session = Depends(get_db), current_user: dict = Depends(require_manager)):
  venue = db.get(Venue, venue_id)

  if venue is None:
    db.rollback()
    raise HTTPException(
      status_code=404,
      detail="Failed to find venue"
    )  

  try:
    venue.venue_name = venue_data.venue_name
    venue.address = venue_data.address
    venue.capacity = venue_data.capacity

    db.commit()
    db.refresh(venue)

    return venue
  except Exception:
    db.rollback()
    raise HTTPException(
      status_code=500,
      detail="Failed to update guest"
    )



@router.post("/{venue_id}/tables", response_model=VenueTableResponse)
def create_venue_table(venue_id: int, table_data: VenueTableCreate, db : Session = Depends(get_db), current_user: dict = Depends(require_manager)):
  venue = db.get(Venue, venue_id)

  if venue is None:
    raise HTTPException(
      status_code=404,
      detail="Venue not found"
    )

  venue_table = VenueTable(
    venue_id = venue_id,
    table_no = table_data.table_no,
    section = table_data.section,
    seats = table_data.seats
  )

  db.add(venue_table)

  db.commit()

  db.refresh(venue_table)

  return venue_table

@router.get("/{venue_id}/tables", response_model=list[VenueTableResponse])
def get_tables(venue_id:int, db : Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
  venue = db.get(Venue, venue_id)

  if not any(
        role in current_user["roles"]
        for role in ["manager", "promoter"]
    ):
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to view venues"
        ) 

  if venue is None:
    db.rollback()
    raise HTTPException(
      status_code=404,
      detail="Venue not found"
    )

  statement = select(VenueTable).where(VenueTable.venue_id == venue_id)

  tables = db.scalars(statement).all()

  return tables

@router.get("/{venue_id}/reservations", response_model=list[ReservationResponse])
def get_reservations(venue_id:int, db : Session = Depends(get_db), current_user : dict = Depends(require_manager)):
  venue = db.get(Venue, venue_id)

  if venue is None:
    raise HTTPException(
      status_code=404,
      detail="Venue not found"
    )

  statement = select(Reservation).where(Reservation.venue_id == venue_id)

  reservations = db.scalars(statement).all()

  return reservations

@router.delete("/{venue_id}")
def remove_venue(venue_id: int, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    from deletion_service import delete_venue
    return delete_venue(db, venue_id)


@router.delete("/{venue_id}/tables/{table_no}")
def remove_table(venue_id: int, table_no: int, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    from deletion_service import delete_table
    return delete_table(db, venue_id, table_no)
