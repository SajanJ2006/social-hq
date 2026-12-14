
from pydantic import BaseModel, EmailStr, SecretStr, ConfigDict, Field, field_validator, model_validator
from datetime import date, datetime, time
from typing import Literal


# Guest profiles use the existing API names; ORM columns retain the SQL DDL names.
class GuestInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fname: str = Field(min_length=1, max_length=50)
    lname: str = Field(min_length=1, max_length=50)
    email: EmailStr | None = Field(default=None, max_length=100)
    phone: str
    birthday: date | None = None
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("fname", "lname", "notes", mode="before")
    @classmethod
    def trim_text(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        if isinstance(value, str):
            return value.strip().lower() or None
        return value

    @field_validator("birthday", mode="before")
    @classmethod
    def normalize_optional_birthday(cls, value):
        return (value.strip() or None) if isinstance(value, str) else value

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value):
        digits = "".join(char for char in value if char in "0123456789")
        if len(digits) == 11 and digits.startswith("1"):
            digits = digits[1:]
        if len(digits) != 10:
            raise ValueError("Enter a valid 10-digit phone number")
        return digits

    @field_validator("birthday")
    @classmethod
    def validate_birthday(cls, value):
        if value is not None and value > date.today():
            raise ValueError("Birthday cannot be in the future")
        return value


class GuestCreate(GuestInput):
    pass


class GuestUpdate(GuestInput):
    pass

# Full Name is split only under the user's approved first-word/remainder rule.
class PromoterInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=101)
    alias: str | None = Field(default=None, max_length=50)
    email: EmailStr = Field(max_length=100)
    phone: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def normalize_name(cls, value):
        return " ".join(value.split()) if isinstance(value, str) else value

    @field_validator("alias", "email", "phone", mode="before")
    @classmethod
    def optional_text(cls, value):
        if isinstance(value, str):
            return value.strip() or None
        return value

    @field_validator("email", mode="before")
    @classmethod
    def lower_email(cls, value):
        return value.lower() if isinstance(value, str) else value

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value):
        return GuestInput.normalize_phone(value) if value is not None else None

    @model_validator(mode="after")
    def check_name_columns(self):
        first, _, remainder = self.name.partition(" ")
        if len(first) > 50 or len(remainder) > 50:
            raise ValueError("First name and remaining name must each fit 50 characters")
        return self


class PromoterCreate(PromoterInput):
    password: SecretStr = Field(min_length=8, max_length=1024)


class PromoterUpdate(PromoterInput):
    password: SecretStr | None = Field(default=None, min_length=8, max_length=1024)

    @field_validator("password", mode="before")
    @classmethod
    def blank_password(cls, value):
        return None if value == "" else value


# Venue JSON keeps the existing lowercase API contract; columns retain DDL names.
class VenueInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    venue_name: str = Field(min_length=1, max_length=50)
    address: str = Field(min_length=1, max_length=100)
    capacity: int = Field(strict=True, ge=1, le=2147483647)

    @field_validator("venue_name", "address", mode="before")
    @classmethod
    def trim_text(cls, value):
        return value.strip() if isinstance(value, str) else value


class VenueCreate(VenueInput):
    pass


class VenueUpdate(VenueInput):
    pass


class VenueTableUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    section: int = Field(strict=True, ge=1, le=2147483647)
    seats: int = Field(strict=True, ge=1, le=2147483647)


class VenueTableCreate(VenueTableUpdate):
    table_no: int = Field(strict=True, ge=1, le=2147483647)


# Staff contact/profile fields match Sajan's existing form.
class StaffInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    fname: str = Field(min_length=1, max_length=50)
    lname: str = Field(min_length=1, max_length=50)
    email: EmailStr = Field(max_length=100)
    phone: str
    role: Literal["manager", "door_staff"]
    venue_id: int = Field(strict=True, ge=1, le=2147483647)
    hire_date: date

    @field_validator("fname", "lname", mode="before")
    @classmethod
    def trim_name(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value):
        return GuestInput.normalize_phone(value)


class StaffCreate(StaffInput):
    password: SecretStr = Field(min_length=8, max_length=1024)


class StaffUpdate(StaffInput):
    password: SecretStr | None = Field(default=None, min_length=8, max_length=1024)

    @field_validator("password", mode="before")
    @classmethod
    def blank_password(cls, value):
        return None if value == "" else value

#Admin Schemas
class AdminCreate(BaseModel):
    staff_id: int
    admin_level:int

class AdminUpdate(BaseModel):
    admin_level:int

#Door Staff Schema
class DoorStaffCreate(BaseModel):
    staff_id : int

# Event data uses the exact DDL names; labels are a frontend concern.
class EventWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")

    Event_name: str = Field(min_length=1, max_length=50)
    Event_date: date
    # Provisional mapping: 1 Rap, 2 EDM, 3 House, 4 R&B.
    Event_type: int = Field(strict=True, ge=1, le=4)
    Staff_id: int = Field(strict=True, gt=0)
    Venue_id: int = Field(strict=True, gt=0)
    Start_time: time
    # 0 Canceled, 1 Scheduled, 2 Active, 3 Completed.
    status: int = Field(strict=True, ge=0, le=3)

    @field_validator("Event_name", mode="before")
    @classmethod
    def trim_name(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("Start_time", mode="before")
    @classmethod
    def require_clock_time(cls, value):
        if not isinstance(value, (str, time)):
            raise ValueError("Start time must be a clock time, such as 22:00")
        return value

    @field_validator("Start_time")
    @classmethod
    def require_local_seconds(cls, value):
        if value.tzinfo is not None or value.microsecond:
            raise ValueError("Start time must be a local clock time with whole seconds")
        return value


class EventCreate(EventWrite):
    pass


class EventUpdate(EventWrite):
    pass

# Guestlist Status is independent of EVENT status.
# PROVISIONAL: 0 Cancelled, 1 Registered. Confirm with the group before revising.
class RegistrationGuest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    fname: str = Field(min_length=1, max_length=50)
    lname: str = Field(min_length=1, max_length=50)
    phone: str

    @field_validator("fname", "lname", mode="before")
    @classmethod
    def trim_name(cls, value):
        return GuestInput.trim_text(value)

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value):
        return GuestInput.normalize_phone(value)


class RegistrationPhone(BaseModel):
    model_config = ConfigDict(extra="forbid")
    phone: str

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value):
        return GuestInput.normalize_phone(value)


class GuestlistCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    guest: RegistrationGuest | None = None
    person_id: int | None = Field(default=None, strict=True, gt=0)
    promoter_id: int | None = Field(default=None, strict=True, gt=0)
    status: int = Field(default=1, strict=True, ge=0, le=1)
    reuse_existing_guest: bool = Field(default=False, strict=True)

    @model_validator(mode="after")
    def choose_guest(self):
        if (self.guest is None) == (self.person_id is None):
            raise ValueError("Supply either guest contact details or an existing person_id")
        return self


class GuestlistUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    event_id: int = Field(strict=True, gt=0)
    promoter_id: int = Field(strict=True, gt=0)
    status: int = Field(strict=True, ge=0, le=1)

#Attendance Schemas
class AttendanceCreate(BaseModel):
    check_in_time : datetime
    group_size : int
    event_id : int
    person_id : int

class AttendanceUpdate(BaseModel):
    check_in_time : datetime
    group_size : int

#Reservation Schemas
class ReservationCreate(BaseModel):
    party_size : int
    status : int
    table_no : int
    venue_id : int
    event_id : int
    guest_bid : int | None = None
    promoter_bid : int | None = None
    pcompany_bid : int | None = None

class ReservationUpdate(BaseModel):
    party_size : int
    status : int
    table_no : int

#Conversion Schemas
class ConversionCreate(BaseModel):
    entry_id: int
    attendance_id: int

#Account Schemas 
class AccountCreate(BaseModel):
    person_id: int
    password: str = Field(min_length=8)


class AccountUpdate(BaseModel):
    is_active: bool

#Door staff Schema
class DoorStaffCreate(BaseModel):
    staff_id: int

#Check In schema
class CheckInRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    group_size: int = Field(strict=True, gt=0, le=2147483647)


#Responses
class PersonResponse(BaseModel):
    person_id : int
    fname : str | None
    lname : str | None
    email : str | None
    phone : str | None

    model_config = ConfigDict(from_attributes=True)

class GuestResponse(BaseModel):
    birthday : date | None
    notes : str | None = None
    person : PersonResponse

    model_config = ConfigDict(from_attributes=True)

class PromoterResponse(BaseModel):
    promoter_id : int
    person_id : int
    alias : str

    model_config = ConfigDict(from_attributes=True)

class VenueResponse(BaseModel):
    venue_id : int
    address : str | None
    capacity : int | None
    venue_name : str | None

    model_config = ConfigDict(from_attributes=True)

class VenueTableResponse(BaseModel):
    venue_id : int
    table_no : int
    section : int | None
    seats : int | None

    model_config = ConfigDict(from_attributes=True)

class StaffResponse(BaseModel):
    staff_id: int
    person_id: int | None
    fname: str | None
    lname: str | None
    email: str | None
    phone: str | None
    hire_date: date | None
    venue_id: int | None
    roles: list[Literal["manager", "door_staff"]]
    has_account: bool = False

    model_config = ConfigDict(from_attributes=True)

class AdminResponse(BaseModel):
    staff_id : int
    admin_level : int

    model_config = ConfigDict(from_attributes=True)

class DoorStaffResponse(BaseModel):
    staff_id : int

    model_config = ConfigDict(from_attributes=True)

class EventResponse(BaseModel):
    Event_id: int
    Event_name: str | None
    Event_date: date | None
    Event_type: int | None
    Staff_id: int | None
    Venue_id: int | None
    Start_time: time | None
    status: int | None

    model_config = ConfigDict(from_attributes=True)

class GuestlistResponse(BaseModel):
    entry_id: int
    date_added: date | None
    status: int | None
    promoter_id: int | None
    person_id: int
    event_id: int
    fname: str | None
    lname: str | None
    phone: str | None
    guest_name: str
    event_name: str
    promoter_name: str
    arrived: bool
    attendance_id: int | None = None
    group_size: int | None = None
    check_in_time: datetime | None = None

    model_config = ConfigDict(from_attributes=True)

class CheckInEventResponse(BaseModel):
    Event_id: int
    Event_name: str | None
    Event_date: date | None
    Venue_id: int | None
    Venue_name: str | None
    status: int


class AttendanceResponse(BaseModel):
    attendance_id : int
    check_in_time : datetime
    group_size : int
    event_id : int
    person_id : int

    model_config = ConfigDict(from_attributes=True)

class ReservationResponse(BaseModel):
    reservation_id : int
    party_size : int
    status : int
    table_no : int
    venue_id : int
    event_id : int
    guest_bid : int
    promoter_bid : int
    pcompany_bid : int

    model_config = ConfigDict(from_attributes=True)

class ConversionResponse(BaseModel):
    entry_id: int
    attendance_id: int

    model_config = ConfigDict(from_attributes=True)

class AccountResponse(BaseModel):
    person_id: int
    is_active: bool

    model_config = ConfigDict(from_attributes=True)

class DoorStaffResponse(BaseModel):
    staff_id: int

    model_config = ConfigDict(from_attributes=True)

# Read-only promoter performance; no guest contacts/notes are included.
class PromoterPerformanceStats(BaseModel):
    registrations: int = Field(ge=0)
    arrivals: int = Field(ge=0)
    attendance: int | None = Field(ge=0)
    conversion_rate: float = Field(ge=0, le=100)


class PromoterPerformanceResponse(PromoterPerformanceStats):
    promoter_id: int
    person_id: int | None
    name: str
    alias: str | None
    email: str | None
    phone: str | None


class PromoterEventPerformanceResponse(PromoterPerformanceStats):
    Event_id: int
    Event_name: str
    Event_date: date | None


class PromoterPerformanceDetail(PromoterPerformanceResponse):
    events: list[PromoterEventPerformanceResponse]


# Responses consumed by the final Events/Blackbook statistics and history UI.
class EventPerformanceResponse(EventResponse, PromoterPerformanceStats):
    Venue_name: str | None
    Capacity: int | None


class GuestPerformanceResponse(BaseModel):
    person_id: int
    registrations: int = Field(ge=0)
    arrivals: int = Field(ge=0)
    conversion_rate: float = Field(ge=0, le=100)
    category: Literal["New Guest", "First-time", "Returning", "Regular"]


class BlackbookSummary(BaseModel):
    total_guests: int = Field(ge=0)
    attended_guests: int = Field(ge=0)
    returning_guests: int = Field(ge=0)


class BlackbookPerformanceResponse(BaseModel):
    summary: BlackbookSummary
    guests: list[GuestPerformanceResponse]


class GuestPerformanceDetail(GuestPerformanceResponse):
    history: list[GuestlistResponse]


class DashboardEventResponse(BaseModel):
    next_event: EventPerformanceResponse | None
    scheduled_events: list[EventPerformanceResponse]
    completed_events: list[EventPerformanceResponse]
