"""Delete only unused records; never cascade away booking or attendance history."""
from contextlib import contextmanager

from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from models import (Person, Guest, Promoter, Staff, Admin, DoorStaff, UserAccount,
                    Event, Venue, VenueTable, Guestlist, Attendance, Reservation)


@contextmanager
def deletion_transaction(db):
    try:
        yield
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Linked records prevent deletion. Reload to check current relationships.")
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(500, "Failed to delete record. No deletion was committed.")


def locked(db, model, condition, label):
    row = db.scalar(select(model).where(condition).with_for_update())
    if row is None:
        raise HTTPException(404, f"{label} not found")
    return row


def refuse_links(db, checks, message):
    for model, condition in checks:
        if db.scalar(select(model).where(condition).limit(1)) is not None:
            raise HTTPException(409, message)


def delete_event(db, event_id):
    with deletion_transaction(db):
        locked(db, Event, Event.Event_id == event_id, "Event")
        refuse_links(db, [(Guestlist, Guestlist.event_id == event_id),
                          (Attendance, Attendance.event_id == event_id),
                          (Reservation, Reservation.event_id == event_id)],
                     "Events with registrations, attendance or reservations cannot be deleted. Cancel the event instead.")
        db.execute(delete(Event).where(Event.Event_id == event_id))
    return {"message": "Event deleted"}


def delete_guest(db, person_id):
    with deletion_transaction(db):
        locked(db, Person, Person.person_id == person_id, "Guest")
        guest = locked(db, Guest, Guest.person_id == person_id, "Guest")
        checks = [(Guestlist, Guestlist.person_id == person_id),
                  (Attendance, Attendance.person_id == person_id)]
        if guest.booker_id is not None:
            checks.append((Reservation, Reservation.guest_bid == guest.booker_id))
        refuse_links(db, checks, "Guests with registration, attendance or reservation history cannot be deleted.")
        db.execute(delete(Guest).where(Guest.person_id == person_id))
        # PERSON can be shared by several profiles; never remove another role or account.
        shared = any(db.scalar(select(model).where(condition).limit(1)) is not None
                     for model, condition in [(Staff, Staff.person_id == person_id),
                                              (Promoter, Promoter.person_id == person_id),
                                              (UserAccount, UserAccount.person_id == person_id)])
        if not shared:
            db.execute(delete(Person).where(Person.person_id == person_id))
    return {"message": "Guest deleted"}


def delete_promoter(db, promoter_id):
    with deletion_transaction(db):
        promoter = locked(db, Promoter, Promoter.promoter_id == promoter_id, "Promoter")
        if promoter.person_id is not None:
            locked(db, Person, Person.person_id == promoter.person_id, "Person")
        refuse_links(db, [(Guestlist, Guestlist.promoter_id == promoter_id),
                          (Reservation, Reservation.promoter_bid == promoter_id)],
                     "Promoters with registrations or reservations cannot be deleted. Their performance history must be preserved.")
        db.execute(delete(Promoter).where(Promoter.promoter_id == promoter_id))
    return {"message": "Promoter profile deleted; contact record and sign-in account preserved"}


def delete_staff(db, staff_id, user):
    with deletion_transaction(db):
        member = locked(db, Staff, Staff.staff_id == staff_id, "Staff member")
        if member.person_id == user["person_id"]:
            raise HTTPException(409, "You cannot delete your own staff profile.")
        if member.person_id is not None:
            locked(db, Person, Person.person_id == member.person_id, "Person")
        refuse_links(db, [(Event, Event.Staff_id == staff_id)],
                     "Staff responsible for events cannot be deleted. Reassign those events first.")
        # Remove only this staff profile and its role markers, not PERSON/USER_ACCOUNT.
        db.execute(delete(Admin).where(Admin.staff_id == staff_id))
        db.execute(delete(DoorStaff).where(DoorStaff.staff_id == staff_id))
        db.execute(delete(Staff).where(Staff.staff_id == staff_id))
    return {"message": "Staff profile deleted; contact record, other profiles and sign-in account preserved"}


def delete_venue(db, venue_id):
    with deletion_transaction(db):
        locked(db, Venue, Venue.venue_id == venue_id, "Venue")
        refuse_links(db, [(Event, Event.Venue_id == venue_id),
                          (Staff, Staff.venue_id == venue_id),
                          (VenueTable, VenueTable.venue_id == venue_id),
                          (Reservation, Reservation.venue_id == venue_id)],
                     "Venues with events, assigned staff, VIP tables or reservations cannot be deleted.")
        db.execute(delete(Venue).where(Venue.venue_id == venue_id))
    return {"message": "Venue deleted"}


def delete_table(db, venue_id, table_no):
    with deletion_transaction(db):
        locked(db, VenueTable, (VenueTable.venue_id == venue_id) & (VenueTable.table_no == table_no), "VIP table")
        refuse_links(db, [(Reservation, (Reservation.venue_id == venue_id) & (Reservation.table_no == table_no))],
                     "VIP tables with reservations cannot be deleted.")
        db.execute(delete(VenueTable).where(VenueTable.venue_id == venue_id, VenueTable.table_no == table_no))
    return {"message": "VIP table deleted"}
