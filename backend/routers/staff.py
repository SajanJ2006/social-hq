"""Manager-only directory and deletion for the existing Staff UI."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from database import get_db
from models import Staff, Admin, DoorStaff
from routers.auth import require_manager
from deletion_service import delete_staff

router = APIRouter(prefix="/staff", tags=["Staff"])


@router.get("/")
def list_staff(db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    managers = set(db.scalars(select(Admin.staff_id)).all())
    door = set(db.scalars(select(DoorStaff.staff_id)).all())
    members = db.scalars(select(Staff).options(selectinload(Staff.person)).order_by(Staff.staff_id)).all()
    return [dict(staff_id=member.staff_id, person_id=member.person_id,
                 fname=member.person.fname if member.person else None,
                 lname=member.person.lname if member.person else None,
                 email=member.person.email if member.person else None,
                 phone=member.person.phone if member.person else None,
                 hire_date=member.hire_date, venue_id=member.venue_id,
                 roles=(["manager"] if member.staff_id in managers else []) +
                       (["door_staff"] if member.staff_id in door else []))
            for member in members]


@router.delete("/{staff_id}")
def remove_staff(staff_id: int, db: Session = Depends(get_db), user: dict = Depends(require_manager)):
    return delete_staff(db, staff_id, user)
