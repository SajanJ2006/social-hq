from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select

from models import Venue
from schemas import VenueCreate, VenueResponse
from database import get_db

router = APIRouter(
  prefix="/venues",
  tags=["Venues"]
)

@router.get("/", response_model=VenueResponse)
def get_venues(db : Session = Depends(get_db)):
  statement = select(Venue)
  
  venues = db.scalars(statement).all()
  
  return venues


@router.post("/", response_model=VenueResponse)
def add_venue(venue_data : VenueCreate, db:Session = Depends(get_db)):
  try :
    venue = Venue(
      venue_id = venue_data.venue_id
      capacity = venue_data.capacity
      venue_name = venue_data.venue_name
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