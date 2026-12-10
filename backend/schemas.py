import datetime

from pydantic import BaseModel, EmailStr, ConfigDict, Field
from datetime import date


# Guest Schemas
class GuestCreate(BaseModel):
    fname : str
    lname : str
    email : EmailStr
    phone : str
    birthday : date
    notes : str | None=None

class GuestUpdate(BaseModel):
    fname : str
    lname : str
    email : EmailStr
    phone : str
    birthday : date
    notes : str | None=None

# Promoter Schemas
class PromoterCreate(BaseModel):
    person_id : int
    alias : str

class PromoterUpdate(BaseModel):
    alias:str

# Venue Schemas
class VenueCreate(BaseModel):
    address : str
    capacity: int
    venue_name: str

class VenueUpdate(BaseModel):
    address: str
    capacity: int
    venue_name: str

# Venue Table Schemas
class VenueTableCreate(BaseModel):
    table_no = int
    section = int
    seats = int

class VenueTableResponse(BaseModel):
    table_no = int
    section = int
    seats = int

# Staff Schemas
class StaffCreate(BaseModel):
    hire_date : date
    person_id : int
    venue_id : int

class StaffUpdate(BaseModel):
    hire_date : date
    venue_id : int

#Admin Schemas
class AdminCreate(BaseModel):
    staff_id: int
    admin_level:int

class AdminUpdate(BaseModel):
    admin_level:int

#Door Staff Schema
class DoorStaffCreate(BaseModel):
    staff_id : int

#Event Schemas
class EventCreate(BaseModel):
    event_name : str
    event_date : date
    event_type : int
    staff_id : int

class EventUpdate(BaseModel):
    event_name : str
    event_date : date
    event_type : int
    staff_id : int

#Guestlist Schemas
class GuestlistCreate(BaseModel):
    date_added : date
    status : int
    promoter_id : int | None = None
    person_id : int
    event_id : int

class GuestlistUpdate(BaseModel):
    date_added : date
    status : int
    promoter_id : int
    person_id : int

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
    group_size: int = Field(gt=0)


#Responses
class PersonResponse(BaseModel):
    person_id : int
    fname : str
    lname : str
    email : str
    phone : str

    model_config = ConfigDict(from_attributes=True)

class GuestResponse(BaseModel):
    birthday : date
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
    address : int
    capacity : int
    venue_name : int

    model_config = ConfigDict(from_attributes=True)

class VenueTableResponse(BaseModel):
    venue_id : int
    table_no : int
    section : int
    seats : int

    model_config = ConfigDict(from_attributes=True)

class StaffResponse(BaseModel):
    staff_id  : int
    hire_date : date
    person_id : int
    venue_id : int

    model_config = ConfigDict(from_attributes=True)

class AdminResponse(BaseModel):
    staff_id : int
    admin_level : int

    model_config = ConfigDict(from_attributes=True)

class DoorStaffResponse(BaseModel):
    staff_id : int

    model_config = ConfigDict(from_attributes=True)

class EventResponse(BaseModel):
    event_id : int
    event_name : str
    event_date : date
    event_type : int
    staff_id : int

    model_config = ConfigDict(from_attributes=True)

class GuestlistResponse(BaseModel):
    entry_id : int
    date_added : int
    status : int
    promoter_id : int
    person_id : int
    event_id : int

    model_config = ConfigDict(from_attributes=True)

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