from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime
import uuid


class TrustedContact(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    email: Optional[EmailStr] = None


class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: EmailStr
    phone: str
    pin: str  # 4 digit PIN
    trusted_contacts: List[TrustedContact] = []
    is_monitoring: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)
    

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    phone: str
    pin: str


class UserLogin(BaseModel):
    email: EmailStr
    pin: str


class BackupData(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    file_name: str
    file_type: str
    file_data: str  # base64 encoded
    created_at: datetime = Field(default_factory=datetime.utcnow)


class BackupDataCreate(BaseModel):
    user_id: str
    file_name: str
    file_type: str
    file_data: str


class EmergencyLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    trigger_type: str  # "manual" or "automatic"
    sensor_data: Optional[dict] = None
    location: Optional[dict] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    status: str  # "triggered", "notified", "completed", "cancelled"
    

class EmergencyTrigger(BaseModel):
    user_id: str
    trigger_type: str
    sensor_data: Optional[dict] = None
    location: Optional[dict] = None


class SensorData(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    accelerometer: Optional[dict] = None
    gyroscope: Optional[dict] = None
    location: Optional[dict] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class NotificationRequest(BaseModel):
    user_id: str
    message: str
    emergency_type: str
