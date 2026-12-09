from fastapi import FastAPI, Depends
from database import get_db
import MySQLdb

from routers import guests, guestlist, events, venues, reservation, attendance, promoters, conversion, auth

app = FastAPI()

app.include_router(guests.router)
app.include_router(events.router)
app.include_router(venues.router)
app.include_router(reservation.router)
app.include_router(attendance.router)
app.include_router(promoters.router)
app.include_router(conversion.router)
app.include_router(auth.router)

@app.get("/")
def home():
    return {"message": "Nightclub Management API is running"}



