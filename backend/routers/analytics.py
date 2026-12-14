from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from database import get_db
from models import Guest, Promoter, Venue, Event, Attendance
from schemas import PromoterPerformanceResponse, PromoterPerformanceDetail
from routers.auth import require_manager, get_current_user
from analytics_service import (metric_rows, promoter_performance, promoter_event_history,
    authorize_promoter, one_promoter)

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview")
def get_overview(db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    # Real table counts; this route no longer depends on installed legacy procedures.
    metrics = metric_rows()
    def count(model):
        return select(func.count()).select_from(model).scalar_subquery()
    return dict(db.execute(select(count(Guest).label("total_guests"), count(Promoter).label("total_promoters"),
        count(Venue).label("total_venues"), count(Event).label("total_events"), count(Attendance).label("total_check_ins"),
        select(func.coalesce(func.sum(metrics.c.registrations),0)).scalar_subquery().label("total_registrations"),
        select(func.coalesce(func.sum(metrics.c.arrivals),0)).scalar_subquery().label("total_arrivals")
    )).mappings().one())


@router.get("/promoters", response_model=list[PromoterPerformanceResponse])
def get_promoter_analytics(db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    return promoter_performance(db)


@router.get("/promoters/me", response_model=PromoterPerformanceResponse)
def get_my_performance(db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    if "promoter" not in user["roles"] or user.get("promoter_id") is None:
        raise HTTPException(status_code=403, detail="This account does not have a promoter profile")
    return one_promoter(db, user["promoter_id"])


@router.get("/promoters/{promoter_id}", response_model=PromoterPerformanceDetail)
def get_individual_promoter_analytics(promoter_id: int, db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    authorize_promoter(user, promoter_id)
    promoter = one_promoter(db, promoter_id)
    return {**promoter, "events": promoter_event_history(db, promoter_id)}
