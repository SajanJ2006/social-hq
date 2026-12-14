"""Read-only analytics using the same arrival/cancellation rules as Check-in."""
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException
from sqlalchemy import case, func, or_, select

from models import Guestlist, Promoter, Person, Event, Guest, Venue
from guestlist_service import REGISTERED, attendance_projection


def metric_rows():
    arrival, arrival_id, arrived = attendance_projection()
    eligible = or_(Guestlist.status == REGISTERED, arrived)
    valid_size = arrival.group_size >= 1
    return select(Guestlist.entry_id.label("entry_id"), Guestlist.promoter_id.label("promoter_id"),
        Guestlist.event_id.label("event_id"), Guestlist.person_id.label("person_id"),
        case((eligible, 1), else_=0).label("registrations"),
        case((arrived, 1), else_=0).label("arrivals"),
        case((arrived & valid_size, arrival.group_size), else_=0).label("people"),
        case((arrived & or_(arrival.group_size.is_(None), arrival.group_size < 1), 1), else_=0).label("unknown_size")
    ).outerjoin(arrival, arrival.attendance_id == arrival_id).subquery()


def stats(registrations, arrivals, people, unknown_size):
    registrations, arrivals = int(registrations or 0), int(arrivals or 0)
    rate = (Decimal(arrivals) * 100 / Decimal(registrations)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP) if registrations else Decimal(0)
    return dict(registrations=registrations, arrivals=arrivals,
        attendance=None if unknown_size else int(people or 0), conversion_rate=float(rate))


def summed_metrics(rows):
    return [func.sum(rows.c.registrations).label("registrations"), func.sum(rows.c.arrivals).label("arrivals"),
            func.sum(rows.c.people).label("people"), func.sum(rows.c.unknown_size).label("unknown_size")]


def promoter_performance(db, promoter_id=None):
    rows = metric_rows()
    totals = select(rows.c.promoter_id, *summed_metrics(rows)).group_by(rows.c.promoter_id).subquery()
    statement = select(Promoter, Person.fname, Person.lname, Person.email, Person.phone,
        totals.c.registrations, totals.c.arrivals, totals.c.people, totals.c.unknown_size
    ).outerjoin(Person, Person.person_id == Promoter.person_id).outerjoin(totals, totals.c.promoter_id == Promoter.promoter_id)
    if promoter_id is not None:
        statement = statement.where(Promoter.promoter_id == promoter_id)
    result = []
    for promoter, fname, lname, email, phone, registrations, arrivals, people, unknown_size in db.execute(statement).all():
        name = " ".join(value.strip() for value in (fname, lname) if value and value.strip()) or (promoter.alias or "").strip() or f"Promoter #{promoter.promoter_id}"
        result.append(dict(promoter_id=promoter.promoter_id, person_id=promoter.person_id, name=name,
            alias=promoter.alias, email=email, phone=phone, **stats(registrations, arrivals, people, unknown_size)))
    # Preserve Sajan's ordering, with a stable final tie-breaker.
    return sorted(result, key=lambda row: (-row["arrivals"], -row["conversion_rate"], -row["registrations"], row["promoter_id"]))


def promoter_event_history(db, promoter_id):
    rows = metric_rows()
    totals = select(rows.c.event_id, *summed_metrics(rows)).where(
        rows.c.promoter_id == promoter_id).group_by(rows.c.event_id).subquery()
    statement = select(totals, Event.Event_name, Event.Event_date).outerjoin(Event, Event.Event_id == totals.c.event_id).where(
        totals.c.registrations > 0).order_by(Event.Event_date.desc(), totals.c.event_id.desc())
    result = []
    for row in db.execute(statement).mappings().all():
        result.append(dict(Event_id=row["event_id"], Event_name=row["Event_name"] or f"Event #{row['event_id']}",
            Event_date=row["Event_date"], **stats(row["registrations"], row["arrivals"], row["people"], row["unknown_size"])))
    return result


def authorize_promoter(user, promoter_id):
    if "manager" in user["roles"]:
        return
    if "promoter" not in user["roles"] or promoter_id != user.get("promoter_id"):
        raise HTTPException(status_code=403, detail="You can only view your own promoter performance")


def one_promoter(db, promoter_id):
    rows = promoter_performance(db, promoter_id)
    if not rows:
        raise HTTPException(status_code=404, detail="Promoter not found")
    return rows[0]


def event_performance(db, promoter_id=None):
    """One result per event, including events with no registrations."""
    rows = metric_rows()
    query = select(rows.c.event_id, *summed_metrics(rows))
    if promoter_id is not None:
        query = query.where(rows.c.promoter_id == promoter_id)
    totals = query.group_by(rows.c.event_id).subquery()
    statement = select(Event, Venue.venue_name, Venue.capacity,
        totals.c.registrations, totals.c.arrivals, totals.c.people, totals.c.unknown_size
    ).outerjoin(Venue, Venue.venue_id == Event.Venue_id).outerjoin(totals, totals.c.event_id == Event.Event_id)
    result = []
    for event, venue_name, capacity, registrations, arrivals, people, unknown_size in db.execute(
            statement.order_by(Event.Event_date.desc(), Event.Event_id.desc())).all():
        result.append(dict(Event_id=event.Event_id, Event_name=event.Event_name,
            Event_date=event.Event_date, Event_type=event.Event_type, Start_time=event.Start_time,
            status=event.status, Staff_id=event.Staff_id, Venue_id=event.Venue_id,
            Venue_name=venue_name, Capacity=capacity,
            **stats(registrations, arrivals, people, unknown_size)))
    return result


def guest_category(arrivals):
    # Existing final UI thresholds, not a new database field or editable label.
    if arrivals >= 5:
        return "Regular"
    if arrivals >= 2:
        return "Returning"
    if arrivals == 1:
        return "First-time"
    return "New Guest"


def guest_performance(db, person_id=None):
    """Each guest's own registrations and arrivals across their event registrations."""
    rows = metric_rows()
    totals = select(rows.c.person_id, *summed_metrics(rows)).group_by(rows.c.person_id).subquery()
    statement = select(Guest.person_id, totals.c.registrations, totals.c.arrivals,
        totals.c.people, totals.c.unknown_size).outerjoin(totals, totals.c.person_id == Guest.person_id)
    if person_id is not None:
        statement = statement.where(Guest.person_id == person_id)
    result = []
    for identity, registrations, arrivals, people, unknown_size in db.execute(statement.order_by(Guest.person_id)).all():
        values = stats(registrations, arrivals, people, unknown_size)
        # Blackbook displays visits/registrations, not the size of the guest's group.
        result.append(dict(person_id=identity, registrations=values["registrations"],
            arrivals=values["arrivals"], conversion_rate=values["conversion_rate"],
            category=guest_category(values["arrivals"])))
    return result


def blackbook_summary(db):
    guests = guest_performance(db)
    return dict(summary=dict(total_guests=len(guests),
        attended_guests=sum(guest["arrivals"] > 0 for guest in guests),
        returning_guests=sum(guest["arrivals"] >= 2 for guest in guests)), guests=guests)
