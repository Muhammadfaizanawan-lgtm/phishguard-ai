from sqlalchemy import Column, Integer, String, DateTime, Text
from datetime import datetime
from database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)

class EmailLog(Base):
    __tablename__ = "email_logs"
    id = Column(Integer, primary_key=True, index=True)
    sender = Column(String)
    subject = Column(String)
    date = Column(String)
    classification = Column(String)
    risk_score = Column(Integer)
    created_at = Column(DateTime, default=datetime.utcnow)
    input_type = Column(String, default="email")
    indicators_json = Column(Text, default="[]")
    breakdown_json = Column(Text, default="[]")
    risk_level = Column(String, default="Low")
    message_id = Column(String, nullable=True)
    is_own_email = Column(Integer, default=0)
    source = Column(String, default="Manual") 

class OTPVerification(Base):
    __tablename__ = "otp_verifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, index=True)
    otp_hash = Column(String)
    expires_at = Column(DateTime)
    attempts = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)