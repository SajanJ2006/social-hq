from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from database import get_db
from models import Guest, Promoter, Venue, Event, Attendance
from schemas import PromoterPerformanceResponse, PromoterPerformanceDetail, EventPerformanceResponse, BlackbookPerformanceResponse, GuestPerformanceDetail, DashboardEventResponse
from routers.auth import require_manager, get_current_user
from analytics_service import (metric_rows, promoter_performance, promoter_event_history,
    authorize_promoter, one_promoter)

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def dashboard_user(user):
    from guestlist_service import require_registration_user
    require_registration_user(user)
    if "manager" not in user["roles"] and user.get("promoter_id") is None:
        raise HTTPException(403, "Promoter profile required")


@router.get("/overview")
def get_overview(db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    # Global count cards exist on both ADMIN and Promoter overview screens.
    # Promoters never receive peers' booking totals or individual contact data here.
    dashboard_user(user)
    def count(model):
        return select(func.count()).select_from(model).scalar_subquery()
    totals = dict(db.execute(select(count(Guest).label("total_guests"),
        count(Promoter).label("total_promoters"), count(Venue).label("total_venues"),
        select(func.count()).select_from(Event).where(Event.status == 1).scalar_subquery().label("total_upcoming_events")
    )).mappings().one())
    if "manager" in user["roles"]:
        metrics = metric_rows()
        totals.update(dict(db.execute(select(count(Event).label("total_events"),
            count(Attendance).label("total_check_ins"),
            select(func.coalesce(func.sum(metrics.c.registrations),0)).scalar_subquery().label("total_registrations"),
            select(func.coalesce(func.sum(metrics.c.arrivals),0)).scalar_subquery().label("total_arrivals")
        )).mappings().one()))
    return totals


@router.get("/dashboard", response_model=DashboardEventResponse)
def get_dashboard_events(db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    from datetime import date, time
    from analytics_service import event_performance
    dashboard_user(user)
    rows = event_performance(db, promoter_id=None if "manager" in user["roles"] else user["promoter_id"])
    # Status is authoritative: Scheduled means not yet held, even if a saved date is old.
    scheduled = sorted((row for row in rows if row["status"] == 1), key=lambda row: (
        row["Event_date"] or date.max, row["Start_time"] or time.max, row["Event_id"]))
    completed = [row for row in rows if row["status"] == 3][:6]
    return dict(next_event=scheduled[0] if scheduled else None,
                scheduled_events=scheduled, completed_events=list(reversed(completed)))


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


@router.get("/events", response_model=list[EventPerformanceResponse])
def get_event_performance(db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    # Preserve current event/registration visibility; role-policy changes require approval.
    from guestlist_service import require_registration_user
    from analytics_service import event_performance
    require_registration_user(user)
    if "manager" not in user["roles"] and user.get("promoter_id") is None:
        raise HTTPException(403, "Promoter profile required")
    return event_performance(db, promoter_id=None if "manager" in user["roles"] else user["promoter_id"])


@router.get("/guests", response_model=BlackbookPerformanceResponse)
def get_blackbook_performance(db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    from analytics_service import blackbook_summary
    return blackbook_summary(db)


@router.get("/guests/{person_id}", response_model=GuestPerformanceDetail)
def get_guest_performance(person_id: int, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    from analytics_service import guest_performance
    from guestlist_service import list_entries
    guest = guest_performance(db, person_id)
    if not guest:
        raise HTTPException(404, "Guest not found")
    return {**guest[0], "history": list_entries(db, user, person_id=person_id)}
