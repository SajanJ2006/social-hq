from sqlalchemy import Column, Integer, String, Date, ForeignKey, DateTime, Boolean, Time, UniqueConstraint, ForeignKeyConstraint
from sqlalchemy.orm import relationship
from database import Base


class Person(Base):
    __tablename__ = "PERSON"

    person_id = Column(
        "Person_id", Integer, primary_key=True, autoincrement=True
    )

    fname = Column("Fname", String(50))
    lname = Column("Lname", String(50))
    email = Column("Email", String(100))
    phone = Column("Phone", String(12))
    created_at = Column("Created_at", String(50))

    guest = relationship("Guest", back_populates="person")

class Guest(Base):
    __tablename__ = "GUEST"

    person_id = Column("Person_id", Integer, ForeignKey("PERSON.Person_id"), primary_key=True)

    birthday = Column("Birthday", Date)
    notes = Column("Notes", String(500))
    booker_id = Column("Booker_id", Integer, unique=True)

    person = relationship("Person", back_populates="guest")
    attendance = relationship("Attendance", back_populates="guest")

class Promoter(Base):
    __tablename__ = "PROMOTER"

    promoter_id = Column("Promoter_id", Integer, primary_key=True, autoincrement=True)
    person_id = Column("Person_id", Integer, ForeignKey("PERSON.Person_id"))

    alias = Column("Alias", String(50))

    person = relationship("Person")

class Venue(Base):
    __tablename__ = "VENUE"

    venue_id = Column("Venue_id", Integer, primary_key=True, autoincrement=True)
    address = Column("Address", String(100))
    capacity = Column("Capacity", Integer)
    venue_name = Column("Venue_name", String(50))

    staff = relationship("Staff", back_populates="venue")
    tables = relationship("VenueTable", back_populates="venue")

class Staff(Base):
    __tablename__ = "STAFF"

    staff_id = Column("Staff_id", Integer, primary_key=True, autoincrement=True)
    hire_date = Column("Hire_date", Date)
    person_id = Column("Person_id", Integer, ForeignKey("PERSON.Person_id"))
    venue_id = Column("Venue_id", Integer, ForeignKey("VENUE.Venue_id"))

    person = relationship("Person")
    venue = relationship("Venue", back_populates="staff")

class Admin(Base):
    __tablename__ = "ADMIN"

    staff_id = Column("Staff_id", Integer, ForeignKey("STAFF.Staff_id"), primary_key=True)

    admin_level = Column("Admin_level", Integer)

    staff = relationship("Staff")

class Event(Base):
    __tablename__ = "EVENT"

    # Event attributes intentionally match the exact DDL column names.
    Event_id = Column("Event_id", Integer, primary_key=True, autoincrement=True)
    Event_name = Column("Event_name", String(50))
    Event_date = Column("Event_date", Date)
    Event_type = Column("Event_type", Integer)
    Staff_id = Column("Staff_id", Integer, ForeignKey("ADMIN.Staff_id"))
    Venue_id = Column("Venue_id", Integer, ForeignKey("VENUE.Venue_id"))
    # Nullable for legacy rows; new/updated events require values at the API.
    Start_time = Column("Start_time", Time, nullable=True)
    status = Column("status", Integer, nullable=True)

    admin = relationship("Admin")
    venue = relationship("Venue")
    guestlist = relationship("Guestlist", back_populates="event")
    attendance = relationship("Attendance", back_populates="event")

class VenueTable(Base):
    __tablename__ = "VENUE_TABLE"

    venue_id = Column("Venue_id", Integer, ForeignKey("VENUE.Venue_id"), primary_key=True)
    table_no = Column("Table_no", Integer, primary_key=True)
    section = Column("Section", Integer)
    seats = Column("Seats", Integer)

    venue = relationship("Venue", back_populates="tables")

class Guestlist(Base):
    __tablename__ = "GUESTLIST"
    __table_args__ = (UniqueConstraint("Person_id", "Event_id", name="uq_guestlist_person_event"),)

    entry_id = Column("Entry_id", Integer, autoincrement=True, primary_key=True)
    date_added = Column("Date_added", Date)
    status = Column("Status", Integer)
    promoter_id = Column("Promoter_id", Integer, ForeignKey("PROMOTER.Promoter_id"))
    person_id = Column("Person_id", Integer, ForeignKey("GUEST.Person_id"))
    event_id = Column("Event_id", Integer, ForeignKey("EVENT.Event_id"))

    event = relationship("Event", back_populates="guestlist")
    guest = relationship("Guest")
    promoter = relationship("Promoter")
    conversions = relationship("Conversion", back_populates="guestlist_entry")

class Attendance(Base):
    __tablename__ = "ATTENDANCE"

    attendance_id = Column("Attendance_id", Integer, autoincrement=True, primary_key=True)
    check_in_time = Column("Check_in_time", DateTime)
    group_size = Column("Group_size", Integer)
    event_id = Column("Event_id", Integer, ForeignKey("EVENT.Event_id"))
    person_id = Column("Person_id", Integer, ForeignKey("GUEST.Person_id"))

    event = relationship("Event", back_populates="attendance")
    guest = relationship("Guest", back_populates="attendance")
    conversions = relationship("Conversion", back_populates="attendance")

class Reservation(Base):
    __tablename__ = "RESERVATION"
    # Match the existing DDL: table identity is (Venue_id, Table_no), not Table_no alone.
    __table_args__ = (ForeignKeyConstraint(
        ["Venue_id", "Table_no"], ["VENUE_TABLE.Venue_id", "VENUE_TABLE.Table_no"]
    ),)

    reservation_id = Column("Reservation_id",Integer ,autoincrement=True, primary_key=True)
    party_size = Column("Party_size", Integer)
    status = Column("Status", Integer)
    table_no = Column("Table_no", Integer)
    venue_id = Column("Venue_id", Integer)
    event_id = Column("Event_id", Integer, ForeignKey("EVENT.Event_id"))
    guest_bid = Column("Guest_bid", Integer, ForeignKey("GUEST.Booker_id"))
    promoter_bid = Column("Promoter_bid", Integer, ForeignKey("PROMOTER.Promoter_id"))
    pcompany_bid = Column("PCompany_bid", Integer, ForeignKey("PROMOTER_COMPANY.Booker_id"))

class Promoter_Company(Base):
    __tablename__ = "PROMOTER_COMPANY"

    company_id = Column("Company_id", Integer, autoincrement=True, primary_key=True)
    company_name = Column("Company_name", String(50))
    company_phone = Column("Company_phone", String(12))
    booker_id = Column("Booker_id", Integer, unique=True)


class Conversion(Base):
    __tablename__ = "CONVERSION"

    entry_id = Column(
        "Entry_id",
        Integer,
        ForeignKey("GUESTLIST.Entry_id"),
        primary_key=True
    )

    attendance_id = Column(
        "Attendance_id",
        Integer,
        ForeignKey("ATTENDANCE.Attendance_id"),
        primary_key=True
    )

    guestlist_entry = relationship("Guestlist", back_populates="conversions")
    attendance = relationship("Attendance", back_populates="conversions")

class UserAccount(Base):
    __tablename__ = "USER_ACCOUNT"

    person_id = Column(
        "Person_id",
        Integer,
        ForeignKey("PERSON.Person_id"),
        primary_key=True
    )

    password_hash = Column(
        "Pass_hash",
        String(255),
        nullable=False
    )

    is_active = Column("Is_active", Boolean, nullable=False, default=True, server_default="1")

class DoorStaff(Base):
    __tablename__ = "DOOR_STAFF"

    staff_id = Column(
        "Staff_id",
        Integer,
        ForeignKey("STAFF.Staff_id"),
        primary_key=True
    )

    staff = relationship("Staff")
