"""Guestlist ownership and contact-only responses shared by the route aliases."""
from contextlib import contextmanager
from datetime import date
import re

from fastapi import HTTPException
from sqlalchemy import func, select, or_
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import aliased, selectinload

from models import Guestlist, Person, Guest, Promoter, Event, Attendance, Conversion


CANCELLED = 0  # Provisional mapping; independent of EVENT status.
REGISTERED = 1


def require_registration_user(user):
    if not any(role in user["roles"] for role in ("manager", "promoter")):
        raise HTTPException(status_code=403, detail="Access denied")


def scope_entries(statement, user):
    if "manager" in user["roles"] or "door_staff" in user["roles"]:
        return statement
    if "promoter" in user["roles"] and user.get("promoter_id") is not None:
        return statement.where(Guestlist.promoter_id == user["promoter_id"])
    raise HTTPException(status_code=403, detail="Access denied")


def authorize_entry(entry, user, writing=False):
    if writing:
        require_registration_user(user)
    if "manager" in user["roles"]:
        return
    if not writing and "door_staff" in user["roles"]:
        return
    if "promoter" in user["roles"]:
        if entry.promoter_id != user.get("promoter_id"):
            raise HTTPException(status_code=403, detail="You cannot access another promoter's registration")
        return
    if not writing and "door_staff" in user["roles"]:
        return
    raise HTTPException(status_code=403, detail="Access denied")


def find_entry(db, entry_id, user, writing=False, lock=False):
    statement = select(Guestlist).where(Guestlist.entry_id == entry_id)
    if lock:
        statement = statement.with_for_update()
    entry = db.scalar(statement)
    if entry is None:
        raise HTTPException(status_code=404, detail="Guestlist entry not found")
    authorize_entry(entry, user, writing)
    return entry


def has_arrived(db, entry):
    # Protect history even when legacy attendance has no CONVERSION link.
    return db.scalar(select(Attendance.attendance_id).where(
        Attendance.person_id == entry.person_id, Attendance.event_id == entry.event_id
    ).limit(1).with_for_update()) is not None or db.scalar(select(Conversion.entry_id).where(
        Conversion.entry_id == entry.entry_id).limit(1).with_for_update()) is not None


def attendance_projection():
    """Canonical one-row attendance projection shared by operational and analytics reads."""
    arrival = aliased(Attendance)
    # Prefer explicitly linked attendance; support legacy direct attendance too.
    # First recorded attendance wins deterministically if legacy data has duplicates.
    linked_arrival_id = select(Conversion.attendance_id).join(
        Attendance, Attendance.attendance_id == Conversion.attendance_id
    ).where(Conversion.entry_id == Guestlist.entry_id,
        or_(Attendance.person_id == Guestlist.person_id, Attendance.person_id.is_(None)),
        or_(Attendance.event_id == Guestlist.event_id, Attendance.event_id.is_(None))
    ).order_by(Conversion.attendance_id).limit(1).correlate(Guestlist).scalar_subquery()
    # Without an explicit link, BOTH identities must match. NULL is not a wildcard.
    direct_arrival_id = select(Attendance.attendance_id).where(
        Attendance.person_id == Guestlist.person_id, Attendance.event_id == Guestlist.event_id
    ).order_by(Attendance.attendance_id).limit(1).correlate(Guestlist).scalar_subquery()
    attendance_exists = select(Attendance.attendance_id).where(
        Attendance.person_id == Guestlist.person_id, Attendance.event_id == Guestlist.event_id
    ).exists()
    conversion_exists = select(Conversion.entry_id).join(
        Attendance, Attendance.attendance_id == Conversion.attendance_id
    ).where(Conversion.entry_id == Guestlist.entry_id,
        or_(Attendance.person_id == Guestlist.person_id, Attendance.person_id.is_(None)),
        or_(Attendance.event_id == Guestlist.event_id, Attendance.event_id.is_(None))
    ).exists()
    return arrival, func.coalesce(linked_arrival_id, direct_arrival_id), (attendance_exists | conversion_exists)


def list_entries(db, user, event_id=None, entry_id=None, promoter_id=None, person_id=None):
    promoter_person = aliased(Person)
    arrival, arrival_id, arrived = attendance_projection()
    statement = select(Guestlist, Person.fname, Person.lname, Person.phone, Event.Event_name,
        Promoter.alias, promoter_person.fname, promoter_person.lname,
        arrived.label("arrived"),
        arrival.attendance_id, arrival.group_size, arrival.check_in_time
    ).outerjoin(Person, Guestlist.person_id == Person.person_id).outerjoin(
        Event, Guestlist.event_id == Event.Event_id).outerjoin(
        Promoter, Guestlist.promoter_id == Promoter.promoter_id).outerjoin(
        promoter_person, Promoter.person_id == promoter_person.person_id).outerjoin(
        arrival, arrival.attendance_id == arrival_id)
    statement = scope_entries(statement, user)
    if event_id is not None:
        statement = statement.where(Guestlist.event_id == event_id)
    if entry_id is not None:
        statement = statement.where(Guestlist.entry_id == entry_id)
    if promoter_id is not None:
        statement = statement.where(Guestlist.promoter_id == promoter_id)
    if person_id is not None:
        statement = statement.where(Guestlist.person_id == person_id)
    rows = db.execute(statement.order_by(Guestlist.entry_id.desc())).all()
    result = []
    for entry, fname, lname, phone, event_name, alias, promoter_fname, promoter_lname, arrived, attendance_id, group_size, check_in_time in rows:
        guest_name = " ".join(value for value in (fname, lname) if value) or f"Guest #{entry.person_id}"
        promoter_name = " ".join(value for value in (promoter_fname, promoter_lname) if value) or alias or f"Promoter #{entry.promoter_id}"
        result.append(dict(entry_id=entry.entry_id, date_added=entry.date_added, status=entry.status,
            promoter_id=entry.promoter_id, person_id=entry.person_id, event_id=entry.event_id,
            fname=fname, lname=lname, phone=phone, guest_name=guest_name,
            event_name=event_name or f"Event #{entry.event_id}", promoter_name=promoter_name,
            arrived=bool(arrived), attendance_id=attendance_id, group_size=group_size, check_in_time=check_in_time))
    return result


def entry_response(db, user, entry_id):
    return list_entries(db, user, entry_id=entry_id)[0]


def select_promoter(db, user, requested):
    require_registration_user(user)
    if "manager" not in user["roles"]:
        own_id = user.get("promoter_id")
        if own_id is None or requested is not None and requested != own_id:
            raise HTTPException(status_code=403, detail="You can only register guests under your own promoter account")
        requested = own_id
    if requested is None:
        raise HTTPException(status_code=422, detail="Select a promoter")
    if db.get(Promoter, requested) is None:
        raise HTTPException(status_code=404, detail="Promoter not found")
    return requested


def validate_event(db, event_id):
    if db.get(Event, event_id) is None:
        raise HTTPException(status_code=404, detail="Event not found")


def find_guest_by_phone(db, phone):
    return db.scalar(select(Guest).join(Person, Guest.person_id == Person.person_id)
        .options(selectinload(Guest.person)).where(Person.phone == phone))



def search_registration_guests(db, query):
    """Bounded, contact-only search; never load the private Blackbook directory."""
    query = query.strip()
    statement = select(Guest).join(Person, Guest.person_id == Person.person_id).options(selectinload(Guest.person))
    if re.fullmatch(r"[0-9\s()+.\-]+", query):
        digits = "".join(char for char in query if char in "0123456789")
        if len(digits) == 11 and digits.startswith("1"):
            digits = digits[1:]
        if not 4 <= len(digits) <= 10:
            raise HTTPException(status_code=422, detail="Enter at least 4 phone digits, up to a complete 10-digit number")
        # A complete phone number is an identity, not a partial match.
        statement = statement.where(Person.phone == digits if len(digits) == 10 else Person.phone.contains(digits))
    else:
        tokens = query.lower().split()
        if len(query) < 2 or not tokens:
            raise HTTPException(status_code=422, detail="Enter at least 2 characters of the guest's name")
        for token in tokens:
            # Escape SQL wildcard characters so user input stays literal.
            statement = statement.where(or_(func.lower(Person.fname).startswith(token, autoescape=True),
                                            func.lower(Person.lname).startswith(token, autoescape=True)))
    guests = db.scalars(statement.order_by(func.lower(Person.fname), func.lower(Person.lname), Guest.person_id).limit(11)).all()
    return {"guests": [contact_response(guest) for guest in guests[:10]], "has_more": len(guests) > 10}


def contact_response(guest):
    # No email, birthday or notes are exposed by registration lookup.
    return dict(person_id=guest.person_id, fname=guest.person.fname,
                lname=guest.person.lname, phone=guest.person.phone)


def resolve_guest(db, data):
    if data.person_id is not None:
        guest = db.get(Guest, data.person_id)
        if guest is None:
            raise HTTPException(status_code=404, detail="Guest not found")
        return guest
    contact = data.guest
    guest = find_guest_by_phone(db, contact.phone)
    if guest is not None:
        same_name = all((getattr(guest.person, field) or "").strip().casefold() == getattr(contact, field).casefold()
                        for field in ("fname", "lname"))
        if not same_name and not data.reuse_existing_guest:
            raise HTTPException(status_code=409, detail="This phone belongs to an existing guest with a different name. Confirm reuse without editing their profile.")
        return guest
    if db.scalar(select(Person.person_id).where(Person.phone == contact.phone)) is not None:
        raise HTTPException(status_code=409, detail="This phone belongs to an existing person without a guest profile. Ask an ADMIN to resolve the record.")
    if contact.email is not None and db.scalar(select(Person.person_id).where(
        func.lower(Person.email) == str(contact.email).lower())) is not None:
        raise HTTPException(status_code=409, detail="A person with this email already exists. Search for their guest profile or ask an ADMIN to resolve the record.")
    guest = Guest(person=Person(**contact.model_dump(include={"fname", "lname", "phone", "email"})),
                  birthday=contact.birthday, notes=contact.notes)
    db.add(guest)
    db.flush()
    return guest


def check_duplicate(db, person_id, event_id, exclude_entry_id=None):
    statement = select(Guestlist.entry_id).where(Guestlist.person_id == person_id, Guestlist.event_id == event_id)
    if exclude_entry_id is not None:
        statement = statement.where(Guestlist.entry_id != exclude_entry_id)
    if db.scalar(statement) is not None:
        raise HTTPException(status_code=409, detail="This guest is already registered for this event")


@contextmanager
def registration_transaction(db):
    try:
        yield
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A guest or registration conflicts with existing records. Reload and try again.")
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to save guestlist changes")


def create_registration(db, user, event_id, data):
    with registration_transaction(db):
        require_registration_user(user)
        validate_event(db, event_id)
        promoter_id = select_promoter(db, user, data.promoter_id)
        guest = resolve_guest(db, data)
        check_duplicate(db, guest.person_id, event_id)
        entry = Guestlist(date_added=date.today(), status=data.status, promoter_id=promoter_id,
                          person_id=guest.person_id, event_id=event_id)
        db.add(entry)
        db.flush()
        entry_id = entry.entry_id
    return entry_response(db, user, entry_id)
