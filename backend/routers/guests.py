from fastapi import APIRouter, Depends, HTTPException
from database import get_db
from pydantic import BaseModel, EmailStr
from datetime import date
import MySQLdb

router = APIRouter(
  prefix='/guests',
  tags=["Guests"]
)

@router.get("/")
def get_guests(db=Depends(get_db)):
  cursor = db.cursor()

  cursor.execute("""
  SELECT * 
  FROM GUEST
  JOIN PERSON ON GUEST.Person_id = PERSON.Person_id
  """)

  results = cursor.fetchall()
  cursor.close()

  return results


@router.get("/{person.id}")
def get_guest(person_id:int, db=Depends(get_db)):
  cursor = db.cursor()

  cursor.execute("""
  SELECT * 
  FROM GUEST JOIN PERSON ON GUEST.Person_id = PERSON.Person_id
  WHERE GUEST.Person_id = %s
  """, (person_id,))

  result = cursor.fetchone()
  cursor.close()

  return result

class GuestUpdate(BaseModel):
  fname:str
  lname:str
  email:EmailStr
  phone:str
  birthday:date
  notes: str | None=None

@router.put("/{person.id}")
def update_guest(
  person_id: int,
  guest:GuestUpdate,
  db=Depends(get_db)
):
    cursor = db.cursor()
    try:
       cursor.execute("SELECT Person_id FROM GUEEST WHERE Person_id = %s", (person_id,))

       if cursor.fetchone() is None:
          raise HTTPException(
             status_code=404,
             detail="Guest not found"
          )

       cursor.execute("""
        UPDATE PERSON
        SET Fname = %s,
          Lname = %s,
          Email = %s,
          Phone=%s
        WHERE Person_id = %s
        """,
        (guest.fname, guest.lname, guest.email, guest.phone, person_id))

       cursor.execute("""
        UPDATE GUEST
        SET Birthday = %s,
          NOTES = %s
        WHERE Person_id = %s
        """, (guest.birthday, guest.notes, person_id))

       db.commmit()

       return{
          "message": "Guest updated successfully",
          "person_id": person_id
       }
    except Exception:
       db.rollback()
       raise
    finally:
      cursor.close()

@router.post("/")
def add_guest(guest: GuestUpdate, db=Depends(get_db)):
  cursor = db.cursor()

  try:
    cursor.execute("""
    INSERT INTO PERSON (Fname, Lname, Email, Phone)
    VALUES(%s, %s, %s, %s)
    """, (guest.fname, guest.lname, guest.email, guest.phone))

    person_id = cursor.lastrowid

    cursor.execute("""
    INSERT INTO GUEST (Person_id, Birthday, Notes)
    VALUES (%s, %s, %s)
    """,(person_id, guest.birthday, guest.notes))

    db.commit()

    return {
       "message":"Guest created successfully",
       "person_id": person_id
    }
  except Exception:
     db.rollback()
     raise
  finally:
     cursor.close()
