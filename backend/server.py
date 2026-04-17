from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
import bcrypt
import jwt
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime, timezone, timedelta

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_ALGORITHM = "HS256"

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=60),
        "type": "access"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

# Auth helper
async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["id"] = str(user["_id"])
        del user["_id"]
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_admin_user(request: Request) -> dict:
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ===== MODELS =====

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: Optional[str] = "user"

class UserRoleUpdate(BaseModel):
    role: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str
    created_at: Optional[datetime] = None

class DeskUpdate(BaseModel):
    is_available: Optional[bool] = None
    has_monitor: Optional[bool] = None

class BookingCreate(BaseModel):
    desk_id: int
    dates: List[str]  # List of dates in "YYYY-MM-DD" format

class BookingResponse(BaseModel):
    id: str
    desk_id: int
    user_id: str
    user_name: Optional[str] = None
    user_email: Optional[str] = None
    date: str
    created_at: datetime

# ===== AUTH ROUTES =====

@api_router.post("/auth/login")
async def login(data: UserLogin, response: Response):
    email = data.email.lower()
    user = await db.users.find_one({"email": email})
    
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    return {
        "id": user_id,
        "email": user["email"],
        "name": user["name"],
        "role": user["role"]
    }

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie(key="access_token", path="/")
    response.delete_cookie(key="refresh_token", path="/")
    return {"message": "Logged out successfully"}

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(status_code=401, detail="No refresh token")
    
    try:
        payload = jwt.decode(refresh_token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        user_id = str(user["_id"])
        new_access_token = create_access_token(user_id, user["email"])
        
        response.set_cookie(key="access_token", value=new_access_token, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
        
        return {"message": "Token refreshed"}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

# ===== ADMIN USER MANAGEMENT =====

@api_router.post("/admin/users", response_model=UserResponse)
async def create_user(data: UserCreate, request: Request):
    await get_admin_user(request)
    
    email = data.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    role = data.role if data.role in ("user", "admin") else "user"
    
    user_doc = {
        "email": email,
        "password_hash": hash_password(data.password),
        "name": data.name,
        "role": role,
        "created_at": datetime.now(timezone.utc)
    }
    
    result = await db.users.insert_one(user_doc)
    
    return UserResponse(
        id=str(result.inserted_id),
        email=email,
        name=data.name,
        role=role,
        created_at=user_doc["created_at"]
    )

@api_router.get("/admin/users", response_model=List[UserResponse])
async def list_users(request: Request):
    await get_admin_user(request)
    
    users = await db.users.find({}, {"password_hash": 0}).limit(100).to_list(100)
    return [
        UserResponse(
            id=str(u["_id"]),
            email=u["email"],
            name=u["name"],
            role=u["role"],
            created_at=u.get("created_at")
        )
        for u in users
    ]

@api_router.put("/admin/users/{user_id}/role")
async def update_user_role(user_id: str, data: UserRoleUpdate, request: Request):
    admin = await get_admin_user(request)
    
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Cannot change your own role")
    
    if data.role not in ("user", "admin"):
        raise HTTPException(status_code=400, detail="Invalid role")
    
    result = await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"role": data.role}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": f"Role updated to {data.role}"}

@api_router.delete("/admin/users/{user_id}")
async def delete_user(user_id: str, request: Request):
    admin = await get_admin_user(request)
    
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    
    result = await db.users.delete_one({"_id": ObjectId(user_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Also delete user's bookings
    await db.bookings.delete_many({"user_id": user_id})
    
    return {"message": "User deleted"}

# ===== DESK MANAGEMENT =====

@api_router.get("/desks")
async def get_desks():
    desks = await db.desks.find({}, {"_id": 0}).to_list(20)
    
    # Initialize desks if not exist
    if len(desks) == 0:
        desk_docs = [
            {"desk_id": i, "is_available": True, "has_monitor": False}
            for i in range(1, 13)
        ]
        await db.desks.insert_many(desk_docs)
        desks = desk_docs
    
    # Ensure has_monitor field exists for all desks
    for desk in desks:
        if "has_monitor" not in desk:
            desk["has_monitor"] = False
    
    return desks

@api_router.put("/admin/desks/{desk_id}")
async def update_desk(desk_id: int, data: DeskUpdate, request: Request):
    await get_admin_user(request)
    
    update_fields = {}
    if data.is_available is not None:
        update_fields["is_available"] = data.is_available
    if data.has_monitor is not None:
        update_fields["has_monitor"] = data.has_monitor
    
    if not update_fields:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.desks.update_one(
        {"desk_id": desk_id},
        {"$set": update_fields},
        upsert=True
    )
    
    return {"desk_id": desk_id, **update_fields}

# ===== BOOKINGS =====

@api_router.post("/bookings")
async def create_booking(data: BookingCreate, request: Request):
    user = await get_current_user(request)
    
    # Check if desk is available for booking
    desk = await db.desks.find_one({"desk_id": data.desk_id})
    if not desk or not desk.get("is_available", True):
        raise HTTPException(status_code=400, detail="Desk is not available for booking")
    
    created_bookings = []
    
    for date_str in data.dates:
        # Check if desk is already booked for this date
        existing = await db.bookings.find_one({
            "desk_id": data.desk_id,
            "date": date_str
        })
        
        if existing:
            raise HTTPException(
                status_code=400,
                detail=f"Desk {data.desk_id} is already booked for {date_str}"
            )
        
        booking_doc = {
            "desk_id": data.desk_id,
            "user_id": user["id"],
            "user_name": user["name"],
            "user_email": user["email"],
            "date": date_str,
            "created_at": datetime.now(timezone.utc)
        }
        
        result = await db.bookings.insert_one(booking_doc)
        created_bookings.append({
            "id": str(result.inserted_id),
            "desk_id": data.desk_id,
            "date": date_str
        })
    
    return {"bookings": created_bookings}

@api_router.get("/bookings")
async def get_my_bookings(request: Request):
    user = await get_current_user(request)
    
    bookings = await db.bookings.find({"user_id": user["id"]}).limit(500).to_list(500)
    
    return [
        {
            "id": str(b["_id"]),
            "desk_id": b["desk_id"],
            "date": b["date"],
            "created_at": b["created_at"].isoformat() if isinstance(b["created_at"], datetime) else b["created_at"]
        }
        for b in bookings
    ]

@api_router.get("/bookings/by-dates")
async def get_bookings_by_dates(dates: str, request: Request):
    """Get bookings for specific dates. dates is comma-separated list."""
    user = await get_current_user(request)
    
    date_list = [d.strip() for d in dates.split(",")]
    
    bookings = await db.bookings.find({"date": {"$in": date_list}}).to_list(1000)
    
    # For regular users, hide who booked; for admin, show names
    is_admin = user.get("role") == "admin"
    
    result = []
    for b in bookings:
        booking_data = {
            "id": str(b["_id"]),
            "desk_id": b["desk_id"],
            "date": b["date"],
            "is_mine": b["user_id"] == user["id"]
        }
        
        if is_admin:
            booking_data["user_name"] = b.get("user_name", "Unknown")
            booking_data["user_email"] = b.get("user_email", "")
        
        result.append(booking_data)
    
    return result

@api_router.delete("/bookings/{booking_id}")
async def cancel_booking(booking_id: str, request: Request):
    user = await get_current_user(request)
    
    booking = await db.bookings.find_one({"_id": ObjectId(booking_id)})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Users can only delete their own bookings, admins can delete any
    if booking["user_id"] != user["id"] and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Cannot cancel this booking")
    
    await db.bookings.delete_one({"_id": ObjectId(booking_id)})
    
    return {"message": "Booking cancelled"}

@api_router.get("/admin/bookings")
async def get_all_bookings(request: Request):
    await get_admin_user(request)
    
    bookings = await db.bookings.find({}).sort("date", -1).limit(500).to_list(500)
    
    return [
        {
            "id": str(b["_id"]),
            "desk_id": b["desk_id"],
            "user_name": b.get("user_name", "Unknown"),
            "user_email": b.get("user_email", ""),
            "date": b["date"],
            "created_at": b["created_at"].isoformat() if isinstance(b["created_at"], datetime) else b["created_at"]
        }
        for b in bookings
    ]

# ===== HEALTH CHECK =====

@api_router.get("/")
async def root():
    return {"message": "Coworking Desk Booking API"}

# ===== MEETING ROOM BOOKINGS =====

class MeetingRoomBookingCreate(BaseModel):
    date: str  # YYYY-MM-DD
    start_hour: int  # 0-23
    end_hour: int  # 1-24
    title: str
    description: Optional[str] = ""

class MeetingRoomBookingResponse(BaseModel):
    id: str
    date: str
    start_hour: int
    end_hour: int
    title: str
    description: str
    user_id: str
    user_name: str
    user_email: str
    created_at: datetime

@api_router.post("/meeting-room/bookings")
async def create_meeting_room_booking(data: MeetingRoomBookingCreate, request: Request):
    user = await get_current_user(request)
    
    # Validate hours (9:00 - 18:00)
    if data.start_hour < 9 or data.start_hour > 17:
        raise HTTPException(status_code=400, detail="Ora di inizio non valida (9-17)")
    if data.end_hour < 10 or data.end_hour > 18:
        raise HTTPException(status_code=400, detail="Ora di fine non valida (10-18)")
    if data.end_hour <= data.start_hour:
        raise HTTPException(status_code=400, detail="L'ora di fine deve essere dopo l'ora di inizio")
    
    # Check for overlapping bookings
    existing = await db.meeting_room_bookings.find({
        "date": data.date,
        "$or": [
            {"start_hour": {"$lt": data.end_hour, "$gte": data.start_hour}},
            {"end_hour": {"$gt": data.start_hour, "$lte": data.end_hour}},
            {"$and": [{"start_hour": {"$lte": data.start_hour}}, {"end_hour": {"$gte": data.end_hour}}]}
        ]
    }).to_list(10)
    
    if existing:
        raise HTTPException(status_code=400, detail="La sala riunioni è già prenotata in questo orario")
    
    booking_doc = {
        "date": data.date,
        "start_hour": data.start_hour,
        "end_hour": data.end_hour,
        "title": data.title,
        "description": data.description or "",
        "user_id": user["id"],
        "user_name": user["name"],
        "user_email": user["email"],
        "created_at": datetime.now(timezone.utc)
    }
    
    result = await db.meeting_room_bookings.insert_one(booking_doc)
    
    return {
        "id": str(result.inserted_id),
        "date": data.date,
        "start_hour": data.start_hour,
        "end_hour": data.end_hour,
        "title": data.title
    }

@api_router.get("/meeting-room/bookings")
async def get_meeting_room_bookings(request: Request):
    """Get all meeting room bookings for the current user"""
    user = await get_current_user(request)
    
    bookings = await db.meeting_room_bookings.find(
        {"user_id": user["id"]}
    ).sort("date", 1).limit(200).to_list(200)
    
    return [
        {
            "id": str(b["_id"]),
            "date": b["date"],
            "start_hour": b["start_hour"],
            "end_hour": b["end_hour"],
            "title": b["title"],
            "description": b.get("description", ""),
            "user_name": b["user_name"],
            "created_at": b["created_at"].isoformat() if isinstance(b["created_at"], datetime) else b["created_at"]
        }
        for b in bookings
    ]

@api_router.get("/meeting-room/bookings/by-month")
async def get_meeting_room_bookings_by_month(year: int, month: int, request: Request):
    """Get meeting room bookings for a specific month with daily summary"""
    await get_current_user(request)
    
    # Create date range for the month
    start_date = f"{year}-{month:02d}-01"
    if month == 12:
        end_date = f"{year + 1}-01-01"
    else:
        end_date = f"{year}-{month + 1:02d}-01"
    
    bookings = await db.meeting_room_bookings.find({
        "date": {"$gte": start_date, "$lt": end_date}
    }).sort("date", 1).limit(500).to_list(500)
    
    # Group by date and calculate hours
    daily_summary = {}
    for b in bookings:
        date = b["date"]
        hours = b["end_hour"] - b["start_hour"]
        if date not in daily_summary:
            daily_summary[date] = {"total_hours": 0, "bookings": []}
        daily_summary[date]["total_hours"] += hours
        daily_summary[date]["bookings"].append({
            "id": str(b["_id"]),
            "start_hour": b["start_hour"],
            "end_hour": b["end_hour"],
            "title": b["title"],
            "user_name": b["user_name"]
        })
    
    return daily_summary

@api_router.get("/meeting-room/bookings/by-date")
async def get_meeting_room_bookings_by_date(date: str, request: Request):
    """Get all meeting room bookings for a specific date"""
    user = await get_current_user(request)
    is_admin = user.get("role") == "admin"
    
    bookings = await db.meeting_room_bookings.find(
        {"date": date}
    ).sort("start_hour", 1).limit(50).to_list(50)
    
    return [
        {
            "id": str(b["_id"]),
            "date": b["date"],
            "start_hour": b["start_hour"],
            "end_hour": b["end_hour"],
            "title": b["title"],
            "description": b.get("description", ""),
            "user_name": b["user_name"] if is_admin or b["user_id"] == user["id"] else "Prenotato",
            "user_email": b["user_email"] if is_admin else "",
            "is_mine": b["user_id"] == user["id"],
            "created_at": b["created_at"].isoformat() if isinstance(b["created_at"], datetime) else b["created_at"]
        }
        for b in bookings
    ]

@api_router.delete("/meeting-room/bookings/{booking_id}")
async def cancel_meeting_room_booking(booking_id: str, request: Request):
    user = await get_current_user(request)
    
    booking = await db.meeting_room_bookings.find_one({"_id": ObjectId(booking_id)})
    if not booking:
        raise HTTPException(status_code=404, detail="Prenotazione non trovata")
    
    # Users can only delete their own bookings, admins can delete any
    if booking["user_id"] != user["id"] and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Non puoi cancellare questa prenotazione")
    
    await db.meeting_room_bookings.delete_one({"_id": ObjectId(booking_id)})
    
    return {"message": "Prenotazione cancellata"}

@api_router.get("/admin/meeting-room/bookings")
async def get_all_meeting_room_bookings(request: Request):
    """Admin: Get all meeting room bookings"""
    await get_admin_user(request)
    
    bookings = await db.meeting_room_bookings.find({}).sort("date", -1).limit(500).to_list(500)
    
    return [
        {
            "id": str(b["_id"]),
            "date": b["date"],
            "start_hour": b["start_hour"],
            "end_hour": b["end_hour"],
            "title": b["title"],
            "description": b.get("description", ""),
            "user_name": b["user_name"],
            "user_email": b["user_email"],
            "created_at": b["created_at"].isoformat() if isinstance(b["created_at"], datetime) else b["created_at"]
        }
        for b in bookings
    ]

# ===== PARKING BOOKINGS =====

# Parking spots configuration: 8 spots in 3 zones (based on map image)
# Zone A (top-left): spots 1, 2 (horizontal pair)
# Zone B (center): spot 84 (top) + spots 41, 42, 43 (L-shape below)
# Zone C (bottom-right): spots 10A, 10B (vertical pair)
PARKING_SPOTS = [1, 2, 84, 41, 42, 43, "10A", "10B"]

class ParkingBookingCreate(BaseModel):
    spot_id: str
    date: str  # YYYY-MM-DD
    period: str  # "morning", "afternoon", "full_day"

@api_router.get("/parking/spots")
async def get_parking_spots():
    """Get all parking spots with availability"""
    # Get availability from database
    spots_db = await db.parking_spots.find({}, {"_id": 0}).to_list(20)
    
    # Initialize spots if not exist
    if len(spots_db) == 0:
        spot_docs = [
            {"spot_id": str(spot_id), "is_available": True}
            for spot_id in PARKING_SPOTS
        ]
        await db.parking_spots.insert_many(spot_docs)
        spots_db = spot_docs
    
    # Create dict for quick lookup
    spots_dict = {str(s["spot_id"]): s["is_available"] for s in spots_db}
    
    return {
        "spots": [
            {"spot_id": str(spot_id), "is_available": spots_dict.get(str(spot_id), True)}
            for spot_id in PARKING_SPOTS
        ],
        "zones": {
            "A": {"name": "Zona A", "spots": ["1", "2"], "position": "top-left"},
            "B": {"name": "Zona B", "spots": ["84", "41", "42", "43"], "position": "center"},
            "C": {"name": "Zona C", "spots": ["10A", "10B"], "position": "bottom-right"}
        }
    }

@api_router.put("/admin/parking/spots/{spot_id}")
async def update_parking_spot_availability(spot_id: str, data: DeskUpdate, request: Request):
    """Admin: Toggle parking spot availability"""
    await get_admin_user(request)
    
    valid_spots = [str(s) for s in PARKING_SPOTS]
    if spot_id not in valid_spots:
        raise HTTPException(status_code=400, detail="Posto parcheggio non valido")
    
    await db.parking_spots.update_one(
        {"spot_id": spot_id},
        {"$set": {"is_available": data.is_available}},
        upsert=True
    )
    
    return {"spot_id": spot_id, "is_available": data.is_available}

@api_router.post("/parking/bookings")
async def create_parking_booking(data: ParkingBookingCreate, request: Request):
    user = await get_current_user(request)
    
    # Validate spot
    valid_spots = [str(s) for s in PARKING_SPOTS]
    if data.spot_id not in valid_spots:
        raise HTTPException(status_code=400, detail="Posto parcheggio non valido")
    
    # Check if spot is available for booking
    spot = await db.parking_spots.find_one({"spot_id": data.spot_id})
    if spot and not spot.get("is_available", True):
        raise HTTPException(status_code=400, detail="Questo parcheggio non è disponibile per la prenotazione")
    
    # Validate period
    if data.period not in ["morning", "afternoon", "full_day"]:
        raise HTTPException(status_code=400, detail="Periodo non valido (morning, afternoon, full_day)")
    
    # Check for conflicts
    existing = await db.parking_bookings.find({
        "spot_id": data.spot_id,
        "date": data.date
    }).to_list(10)
    
    for booking in existing:
        # Check for overlap
        if data.period == "full_day" or booking["period"] == "full_day":
            raise HTTPException(status_code=400, detail=f"Parcheggio {data.spot_id} già prenotato per questa data")
        if data.period == booking["period"]:
            raise HTTPException(status_code=400, detail=f"Parcheggio {data.spot_id} già prenotato per {data.period}")
    
    booking_doc = {
        "spot_id": data.spot_id,
        "date": data.date,
        "period": data.period,
        "user_id": user["id"],
        "user_name": user["name"],
        "user_email": user["email"],
        "created_at": datetime.now(timezone.utc)
    }
    
    result = await db.parking_bookings.insert_one(booking_doc)
    
    return {
        "id": str(result.inserted_id),
        "spot_id": data.spot_id,
        "date": data.date,
        "period": data.period
    }

@api_router.get("/parking/bookings")
async def get_my_parking_bookings(request: Request):
    """Get current user's parking bookings"""
    user = await get_current_user(request)
    
    bookings = await db.parking_bookings.find(
        {"user_id": user["id"]}
    ).sort("date", 1).limit(200).to_list(200)
    
    return [
        {
            "id": str(b["_id"]),
            "spot_id": b["spot_id"],
            "date": b["date"],
            "period": b["period"],
            "created_at": b["created_at"].isoformat() if isinstance(b["created_at"], datetime) else b["created_at"]
        }
        for b in bookings
    ]

@api_router.get("/parking/bookings/by-date")
async def get_parking_bookings_by_date(date: str, request: Request):
    """Get all parking bookings for a specific date"""
    user = await get_current_user(request)
    is_admin = user.get("role") == "admin"
    
    bookings = await db.parking_bookings.find({"date": date}).to_list(50)
    
    return [
        {
            "id": str(b["_id"]),
            "spot_id": b["spot_id"],
            "date": b["date"],
            "period": b["period"],
            "user_name": b["user_name"] if is_admin or b["user_id"] == user["id"] else "Prenotato",
            "is_mine": b["user_id"] == user["id"]
        }
        for b in bookings
    ]

@api_router.delete("/parking/bookings/{booking_id}")
async def cancel_parking_booking(booking_id: str, request: Request):
    user = await get_current_user(request)
    
    booking = await db.parking_bookings.find_one({"_id": ObjectId(booking_id)})
    if not booking:
        raise HTTPException(status_code=404, detail="Prenotazione non trovata")
    
    if booking["user_id"] != user["id"] and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Non puoi cancellare questa prenotazione")
    
    await db.parking_bookings.delete_one({"_id": ObjectId(booking_id)})
    
    return {"message": "Prenotazione cancellata"}

@api_router.get("/admin/parking/bookings")
async def get_all_parking_bookings(request: Request):
    """Admin: Get all parking bookings"""
    await get_admin_user(request)
    
    bookings = await db.parking_bookings.find({}).sort("date", -1).limit(500).to_list(500)
    
    return [
        {
            "id": str(b["_id"]),
            "spot_id": b["spot_id"],
            "date": b["date"],
            "period": b["period"],
            "user_name": b["user_name"],
            "user_email": b["user_email"],
            "created_at": b["created_at"].isoformat() if isinstance(b["created_at"], datetime) else b["created_at"]
        }
        for b in bookings
    ]

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Startup event
@app.on_event("startup")
async def startup_event():
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.bookings.create_index([("desk_id", 1), ("date", 1)])
    await db.meeting_room_bookings.create_index([("date", 1), ("start_hour", 1)])
    await db.parking_bookings.create_index([("spot_id", 1), ("date", 1)])
    
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@example.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        hashed = hash_password(admin_password)
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hashed,
            "name": "Admin",
            "role": "admin",
            "created_at": datetime.now(timezone.utc)
        })
        logger.info(f"Admin user created: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password)}}
        )
        logger.info("Admin password updated")
    
    # Initialize desks if not exist
    desks_count = await db.desks.count_documents({})
    if desks_count == 0:
        desk_docs = [{"desk_id": i, "is_available": True} for i in range(1, 13)]
        await db.desks.insert_many(desk_docs)
        logger.info("Desks initialized")
    
    # Write credentials to memory
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"""# Test Credentials

## Admin
- Email: {admin_email}
- Password: {admin_password}
- Role: admin

## Auth Endpoints
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me
- POST /api/auth/refresh

## Admin Endpoints
- POST /api/admin/users
- GET /api/admin/users
- DELETE /api/admin/users/{{user_id}}
- PUT /api/admin/desks/{{desk_id}}
- GET /api/admin/bookings

## User Endpoints
- GET /api/desks
- POST /api/bookings
- GET /api/bookings
- GET /api/bookings/by-dates?dates=2025-01-01,2025-01-02
- DELETE /api/bookings/{{booking_id}}
""")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
