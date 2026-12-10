from sqlalchemy import Column, Integer, String, Date, ForeignKey, DateTime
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
    booker_id = Column("Booker_id", Integer)

    person = relationship("Person", back_populates="guest")
    attendance = relationship("Attendance", back_populates="guest")

class Promoter(Base):
    __tablename__ = "PROMOTER"

    promoter_id = Column("Promoter_id", Integer, primary_key=True, autoincrement=True)
    person_id = Column("Person_id", Integer, ForeignKey("PERSON.person_id"))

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
    __tablename__ = "Event"

    event_id = Column("Event_id", Integer, primary_key=True, autoincrement=True)
    event_name = Column("Event_name", String(50))
    event_date = Column("Event_date", Date)
    event_type = Column("Event_type", Integer)
    staff_id = Column("Staff_id", Integer, ForeignKey("ADMIN.Staff_id"))

    admin = relationship("Admin")
    guestlist = relationship("Guestlist", back_populates="event")
    attendance = relationship("Attendance", back_populates="event")

class VenueTable(Base):
    __tablename__ = "VENUE_TABLE"

    venue_id = Column("Venue_id", Integer, primary_key=True, ForeignKey=("VENUE.Venue_id"))
    table_no = Column("Table_no", Integer, primary_key=True)
    section = Column("Section", Integer)
    seats = Column("Seats", Integer)

    venue = relationship("Venue", back_populates="tables")

class Guestlist(Base):
    __tablename__ = "GUESTLIST"

    entry_id = Column("Entry_id", Integer, autoincrement=True, primary_key=True)
    date_added = Column("Date_added", Date)
    status = Column("Status", Integer)
    promoter_id = Column("Promoter_id", Integer, ForeignKey("PROMOTER.Promoter_id"))
    person_id = Column("Person_id", Integer, ForeignKey("GUEST.Person_id"))
    event_id = Column("Event_id", Integer, ForeignKey("EVENT.event_id"))

    event = relationship("Event", back_populates="guestlist")
    guest = relationship("Guest")
    promoter = relationship("Promoter")
    conversions = relationship("Conversion")

class Attendance(Base):
    __tablename__ = "ATTENDANCE"

    attendance_id = Column("Attendance_id", Integer, autoincrement=True, primary_key=True)
    check_in_time = Column("Check_in_time", DateTime)
    group_size = Column("Group_size", Integer)
    event_id = Column("Event_id", Integer, ForeignKey("EVENT.Event_id"))
    person_id = Column("Person_id", Integer, ForeignKey("GUEST.Person_id"))

    event = relationship("Event", back_populates="attendance")
    guest = relationship("Guest", back_populates="attendance")
    conversions = relationship("Conversion")

class Reservation(Base):
    __tablename__ = "RESERVATION"

    reservation_id = Column("Reservation_id",Integer ,autoincrement=True, primary_key=True)
    party_size = Column("Party_size", Integer)
    status = Column("Status", Integer)
    table_no = Column("Table_no", Integer, ForeignKey("VENUE_TABLE.Table_no"))
    venue_id = Column("Venue_id", Integer, ForeignKey("VENUE.Venue_id"))
    guest_bid = Column("Guest_bid", Integer, ForeignKey("GUEST.Booker_id"))
    promoter_bid = Column("Promoter_bid", Integer, ForeignKey("PROMOTER.Promoter_id"))
    pcompany_bid = Column("PCompany_bid", Integer, ForeignKey("PROMOTER_COMPANY.Booker_id"))

class Promoter_Company(Base):
    __tablename__ = "PROMOTER_COMPANY"

    company_id = Column("Company_id", Integer, autoincrement=True, primary_key=True)
    company_name = Column("Company_name", String(50))
    company_phone = Column("Company_phone", String(12))
    booker_id = Column("Booker_id", Integer)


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

    guestlist_entry = relationship("Guestlist")
    attendance = relationship("Attendance")

class UserAccount(Base):
    __tablename__ = "USER_ACCOUNT"

    person_id = Column(
        "Person_id",
        Integer,
        ForeignKey("PERSON.Person_id"),
        primary_key=True
    )

    password_hash = Column(
        "Password_hash",
        String(255),
        nullable=False
    )

class DoorStaff(Base):
    __tablename__ = "DOOR_STAFF"

    staff_id = Column(
        "Staff_id",
        Integer,
        ForeignKey("STAFF.Staff_id"),
        primary_key=True
    )

    staff = relationship("Staff")
