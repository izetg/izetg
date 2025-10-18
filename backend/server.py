from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from typing import List, Optional
from datetime import datetime
from models import (
    User, UserCreate, UserLogin, 
    TrustedContact, BackupData, BackupDataCreate,
    EmergencyLog, EmergencyTrigger, SensorData,
    NotificationRequest
)


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# ==================== USER ROUTES ====================

@api_router.post("/auth/register", response_model=User)
async def register_user(user_data: UserCreate):
    """Register a new user"""
    # Check if user already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="User already exists")
    
    user = User(**user_data.dict())
    await db.users.insert_one(user.dict())
    return user


@api_router.post("/auth/login", response_model=User)
async def login_user(login_data: UserLogin):
    """Login user with email and PIN"""
    user = await db.users.find_one({
        "email": login_data.email,
        "pin": login_data.pin
    })
    
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    return User(**user)


@api_router.get("/users/{user_id}", response_model=User)
async def get_user(user_id: str):
    """Get user by ID"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return User(**user)


@api_router.put("/users/{user_id}/monitoring")
async def toggle_monitoring(user_id: str, is_monitoring: bool):
    """Toggle monitoring status"""
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {"is_monitoring": is_monitoring}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"success": True, "is_monitoring": is_monitoring}


# ==================== TRUSTED CONTACTS ROUTES ====================

@api_router.post("/users/{user_id}/contacts")
async def add_trusted_contact(user_id: str, contact: TrustedContact):
    """Add a trusted contact"""
    result = await db.users.update_one(
        {"id": user_id},
        {"$push": {"trusted_contacts": contact.dict()}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return contact


@api_router.get("/users/{user_id}/contacts", response_model=List[TrustedContact])
async def get_trusted_contacts(user_id: str):
    """Get all trusted contacts for a user"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return [TrustedContact(**contact) for contact in user.get("trusted_contacts", [])]


@api_router.delete("/users/{user_id}/contacts/{contact_id}")
async def delete_trusted_contact(user_id: str, contact_id: str):
    """Delete a trusted contact"""
    result = await db.users.update_one(
        {"id": user_id},
        {"$pull": {"trusted_contacts": {"id": contact_id}}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"success": True}


# ==================== BACKUP ROUTES ====================

@api_router.post("/backup", response_model=BackupData)
async def create_backup(backup: BackupDataCreate):
    """Create a backup of user data"""
    backup_obj = BackupData(**backup.dict())
    await db.backups.insert_one(backup_obj.dict())
    return backup_obj


@api_router.get("/backup/{user_id}", response_model=List[BackupData])
async def get_backups(user_id: str):
    """Get all backups for a user"""
    backups = await db.backups.find({"user_id": user_id}).to_list(1000)
    return [BackupData(**backup) for backup in backups]


@api_router.delete("/backup/{user_id}")
async def delete_user_backups(user_id: str):
    """Delete all backups for a user (emergency trigger)"""
    result = await db.backups.delete_many({"user_id": user_id})
    return {"success": True, "deleted_count": result.deleted_count}


# ==================== EMERGENCY ROUTES ====================

@api_router.post("/emergency/trigger", response_model=EmergencyLog)
async def trigger_emergency(emergency: EmergencyTrigger):
    """Trigger emergency protocol"""
    from notification_service import notification_service
    
    # Create emergency log
    emergency_log = EmergencyLog(
        user_id=emergency.user_id,
        trigger_type=emergency.trigger_type,
        sensor_data=emergency.sensor_data,
        location=emergency.location,
        status="triggered"
    )
    
    await db.emergency_logs.insert_one(emergency_log.dict())
    
    # Get user and trusted contacts
    user = await db.users.find_one({"id": emergency.user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Send real SMS and Email notifications
    contacts = user.get("trusted_contacts", [])
    if contacts:
        try:
            result = notification_service.send_emergency_notifications(
                user_name=user.get("name", "Kullanıcı"),
                contacts=contacts,
                location=emergency.location,
                emergency_type=emergency.trigger_type
            )
            logging.info(f"Notification result: {result}")
        except Exception as e:
            logging.error(f"Failed to send notifications: {e}")
    
    # Update status to notified
    await db.emergency_logs.update_one(
        {"id": emergency_log.id},
        {"$set": {"status": "notified"}}
    )
    
    emergency_log.status = "notified"
    return emergency_log


@api_router.post("/emergency/cancel/{emergency_id}")
async def cancel_emergency(emergency_id: str):
    """Cancel an emergency (false alarm)"""
    result = await db.emergency_logs.update_one(
        {"id": emergency_id},
        {"$set": {"status": "cancelled"}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Emergency log not found")
    
    return {"success": True}


@api_router.get("/emergency/{user_id}", response_model=List[EmergencyLog])
async def get_emergency_logs(user_id: str):
    """Get all emergency logs for a user"""
    logs = await db.emergency_logs.find({"user_id": user_id}).to_list(1000)
    return [EmergencyLog(**log) for log in logs]


# ==================== SENSOR DATA ROUTES ====================

@api_router.post("/sensors/log")
async def log_sensor_data(sensor_data: SensorData):
    """Log sensor data"""
    await db.sensor_data.insert_one(sensor_data.dict())
    return {"success": True}


@api_router.get("/sensors/{user_id}")
async def get_sensor_data(user_id: str, limit: int = 100):
    """Get recent sensor data for a user"""
    data = await db.sensor_data.find({"user_id": user_id}).sort("timestamp", -1).limit(limit).to_list(limit)
    return data


# ==================== NOTIFICATION ROUTES (MOCK) ====================

@api_router.post("/notify/send")
async def send_notification(notification: NotificationRequest):
    """Send notifications to trusted contacts (MOCK for now)"""
    user = await db.users.find_one({"id": notification.user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    contacts = user.get("trusted_contacts", [])
    
    # TODO: Implement actual SMS/Email sending with Twilio/SendGrid
    # For MVP, we'll just return success
    
    return {
        "success": True,
        "message": "Notifications sent (MOCK)",
        "recipients": len(contacts),
        "contacts": [{"name": c["name"], "phone": c.get("phone", "N/A")} for c in contacts]
    }


# ==================== HEALTH CHECK ====================

@api_router.get("/")
async def root():
    return {"message": "Emergency Data Protection API", "version": "1.0.0"}


@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow()}


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
