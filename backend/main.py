import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import guests, guestlist, events, venues, reservation, attendance, promoters, conversion, auth, analytics, staff

app = FastAPI()

# Vite's default local origins; deployment origins can be explicitly configured.
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(guests.router)
app.include_router(guestlist.router)
app.include_router(events.router)
app.include_router(venues.router)
app.include_router(reservation.router)
app.include_router(attendance.router)
app.include_router(promoters.router)
app.include_router(conversion.router)
app.include_router(auth.router)
app.include_router(analytics.router)
app.include_router(staff.router)

@app.get("/")
def home():
    return {"message": "Nightclub Management API is running"}



