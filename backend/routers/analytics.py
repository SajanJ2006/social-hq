
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func, text
from sqlalchemy.orm import Session

from database import get_db
from models import Guest, Promoter, Venue, Event, Guestlist, Attendance, Conversion
from routers.auth import require_manager

router = APIRouter(
    prefix="/analytics",
    tags=["Analytics"]
)


@router.get("/overview")
def get_overview(db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    result = db.execute(text("CALL GetOverviewAnalytics()"))

    analytics = result.mappings().one()

    return analytics


@router.get("/promoters")
def get_promoter_analytics(db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    result = db.execute(text("CALL GetPromoterAnalytics()"))

    analytics = result.mappings.all()

    return [dict(row) for row in analytics]


@router.get("/promoters/{promoter_id}")
def get_individual_promoter_analytics(promoter_id: int, db: Session = Depends(get_db), current_user: dict = Depends(require_manager)):
    result = db.execute(
        text(
            "CALL GetIndividualPromoterAnalytics(:promoter_id)"
        ),
        {"promoter_id": promoter_id}
    )

    analytics = result.mappings().first()

    if analytics is None:
        raise HTTPException(
            status_code=404,
            detail="Promoter not found"
        )

    return dict(analytics)
