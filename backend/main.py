from fastapi import FastAPI, HTTPException, Depends, Header, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from datetime import datetime, timedelta
from jose import JWTError, jwt
import models
from database import SessionLocal, engine
from email_parser import parse_email
from email_sender import send_otp_email
import threading
import secrets
import hashlib
import json
from pdf_analyzer import analyze_pdf
from url_analyzer import analyze_url
from image_analyzer import analyze_image
from office_analyzer import analyze_office
from explainability import (get_risk_level, build_breakdown_email, build_breakdown_url,
                            build_breakdown_pdf, build_breakdown_image, build_breakdown_office,
                            generate_summary)
from mailbox_fetcher import start_auto_scanner, mailbox_credentials

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="PhishGuard AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

threading.Thread(target=start_auto_scanner, daemon=True).start()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = "phishguard_super_secret_key"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

class UserCreate(BaseModel):
    full_name: str
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class EmailInput(BaseModel):
    content: str

class MailboxConfig(BaseModel):
    email: EmailStr
    app_password: str

class OTPVerify(BaseModel):
    email: EmailStr
    otp_code: str

class URLInput(BaseModel):
    url: str

class ChangePassword(BaseModel):
    old_password: str
    new_password: str

# --- Auth Endpoints ---

@app.post("/api/register")
def register_user(user: UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    hashed_pw = pwd_context.hash(user.password)
    new_user = models.User(full_name=user.full_name, email=user.email, hashed_password=hashed_pw)
    db.add(new_user); db.commit(); db.refresh(new_user)
    return {"message": "User registered successfully", "user_id": new_user.id}

@app.post("/api/login")
def login_user(user: UserLogin, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if not db_user or not pwd_context.verify(user.password, db_user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    otp_code = str(secrets.randbelow(900000) + 100000)
    otp_hash = hashlib.sha256(otp_code.encode()).hexdigest()
    expires_at = datetime.utcnow() + timedelta(minutes=5)
    
    db.query(models.OTPVerification).filter(models.OTPVerification.user_id == db_user.id).delete()
    new_otp = models.OTPVerification(user_id=db_user.id, otp_hash=otp_hash, expires_at=expires_at, attempts=0)
    db.add(new_otp); db.commit()
    
    email_sent = send_otp_email(db_user.email, otp_code)
    if not email_sent:
        print(f"[DEBUG] OTP for {db_user.email}: {otp_code}")
        raise HTTPException(status_code=500, detail="Failed to send OTP email")
    
    return {"status": "pending_mfa", "message": "OTP sent to your email", "email": db_user.email}

@app.post("/api/verify-otp")
def verify_otp(data: OTPVerify, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.email == data.email).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
    otp_record = db.query(models.OTPVerification).filter(
        models.OTPVerification.user_id == db_user.id
    ).order_by(models.OTPVerification.created_at.desc()).first()
    if not otp_record:
        raise HTTPException(status_code=400, detail="No OTP request found")
    if datetime.utcnow() > otp_record.expires_at:
        db.delete(otp_record); db.commit()
        raise HTTPException(status_code=400, detail="OTP expired")
    if otp_record.attempts >= 5:
        db.delete(otp_record); db.commit()
        raise HTTPException(status_code=400, detail="Too many wrong attempts")
    
    input_hash = hashlib.sha256(data.otp_code.encode()).hexdigest()
    if input_hash != otp_record.otp_hash:
        otp_record.attempts += 1; db.commit()
        raise HTTPException(status_code=400, detail=f"Invalid OTP. {4 - otp_record.attempts} attempts left.")
    
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode = {"sub": db_user.email, "exp": expire}
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    db.delete(otp_record); db.commit()
    return {"access_token": encoded_jwt, "token_type": "bearer", "full_name": db_user.full_name}

# --- Analysis Endpoints ---

@app.post("/api/analyze-email")
def analyze_email(email: EmailInput, authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    parsed_data = parse_email(email.content)
    breakdown, risk_score = build_breakdown_email(parsed_data, [])
    risk_level = get_risk_level(risk_score)
    summary = generate_summary(risk_level, breakdown)
    classification = "Phishing Detected" if risk_score >= 60 else "Likely Safe"
    
    indicators = [b["reason"] for b in breakdown if b["points"] > 0]
    
    db = SessionLocal()
    try:
        new_log = models.EmailLog(
            sender=parsed_data["sender"], subject=parsed_data["subject"], date=parsed_data["date"],
            classification=classification, risk_score=min(risk_score, 100),
            input_type="email", indicators_json=json.dumps(indicators),
            breakdown_json=json.dumps(breakdown), risk_level=risk_level,
            source="Manual"
        )
        db.add(new_log); db.commit()
    finally:
        db.close()
    
    return {
        "classification": classification, "risk_score": min(risk_score, 100),
        "risk_level": risk_level, "summary": summary, "breakdown": breakdown,
        "indicators": indicators, "parsed_metadata": parsed_data
    }

@app.post("/api/analyze-pdf")
async def analyze_pdf_endpoint(file: UploadFile = File(...), authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large")
    if not content.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Invalid PDF")
    
    result = analyze_pdf(content)
    breakdown, risk_score = build_breakdown_pdf(result)
    has_content = len(result["extracted_text"].strip()) > 10
    risk_level = "Inconclusive" if not has_content else get_risk_level(risk_score)
    summary = generate_summary(risk_level, breakdown, has_content)
    classification = "Inconclusive" if not has_content else ("Phishing Detected" if risk_score >= 60 else "Likely Safe")
    
    db = SessionLocal()
    try:
        new_log = models.EmailLog(
            sender="PDF Upload", subject=file.filename,
            date=datetime.utcnow().strftime("%Y-%m-%d %H:%M"),
            classification=classification, risk_score=min(risk_score, 100),
            input_type="pdf", indicators_json=json.dumps(result["indicators"]),
            breakdown_json=json.dumps(breakdown), risk_level=risk_level,
            source="Manual"
        )
        db.add(new_log); db.commit()
    finally:
        db.close()
    
    return {
        "classification": classification, "risk_score": min(risk_score, 100),
        "risk_level": risk_level, "summary": summary, "breakdown": breakdown,
        "indicators": result["indicators"],
        "parsed_metadata": {"extracted_text": result["extracted_text"][:500], "links": result["links"], "has_javascript": result.get("has_javascript", False)},
        "input_type": "pdf"
    }

@app.post("/api/analyze-url")
async def analyze_url_endpoint(data: URLInput, authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    if not data.url.strip():
        raise HTTPException(status_code=400, detail="URL empty")
    
    result = analyze_url(data.url.strip())
    breakdown, risk_score = build_breakdown_url(data.url, result)
    risk_level = get_risk_level(risk_score)
    summary = generate_summary(risk_level, breakdown)
    classification = "Phishing Detected" if risk_score >= 60 else "Likely Safe"
    
    db = SessionLocal()
    try:
        new_log = models.EmailLog(
            sender="URL Analysis", subject=data.url[:80],
            date=datetime.utcnow().strftime("%Y-%m-%d %H:%M"),
            classification=classification, risk_score=min(risk_score, 100),
            input_type="url", indicators_json=json.dumps(result["indicators"]),
            breakdown_json=json.dumps(breakdown), risk_level=risk_level,
            source="Manual"
        )
        db.add(new_log); db.commit()
    finally:
        db.close()
    
    return {
        "classification": classification, "risk_score": min(risk_score, 100),
        "risk_level": risk_level, "summary": summary, "breakdown": breakdown,
        "indicators": result["indicators"],
        "parsed_metadata": {"url": data.url, "links": result["links"]},
        "input_type": "url"
    }

@app.post("/api/analyze-image")
async def analyze_image_endpoint(file: UploadFile = File(...), authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large")
    is_png = content.startswith(b'\x89PNG\r\n\x1a\n')
    is_jpeg = content.startswith(b'\xff\xd8\xff')
    if not (is_png or is_jpeg):
        raise HTTPException(status_code=400, detail="Invalid image")
    
    result = analyze_image(content)
    breakdown, risk_score = build_breakdown_image(result)
    has_content = len(result["extracted_text"].strip()) > 5
    risk_level = "Inconclusive" if not has_content else get_risk_level(risk_score)
    summary = generate_summary(risk_level, breakdown, has_content)
    classification = "Inconclusive" if not has_content else ("Phishing Detected" if risk_score >= 60 else "Likely Safe")
    
    db = SessionLocal()
    try:
        new_log = models.EmailLog(
            sender="Image Upload", subject=file.filename,
            date=datetime.utcnow().strftime("%Y-%m-%d %H:%M"),
            classification=classification, risk_score=min(risk_score, 100),
            input_type="image", indicators_json=json.dumps(result["indicators"]),
            breakdown_json=json.dumps(breakdown), risk_level=risk_level,
            source="Manual"
        )
        db.add(new_log); db.commit()
    finally:
        db.close()
    
    return {
        "classification": classification, "risk_score": min(risk_score, 100),
        "risk_level": risk_level, "summary": summary, "breakdown": breakdown,
        "indicators": result["indicators"],
        "parsed_metadata": {"extracted_text": result["extracted_text"][:500], "links": result["links"]},
        "input_type": "image"
    }

@app.post("/api/analyze-office")
async def analyze_office_endpoint(file: UploadFile = File(...), authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large")
    if not content.startswith(b'PK\x03\x04'):
        raise HTTPException(status_code=400, detail="Invalid Office file")
    if not file.filename.lower().endswith(('.docx', '.xlsx')):
        raise HTTPException(status_code=400, detail="Only .docx/.xlsx allowed")
    
    result = analyze_office(content, file.filename)
    breakdown, risk_score = build_breakdown_office(result)
    has_content = len(result["extracted_text"].strip()) > 5
    risk_level = "Inconclusive" if not has_content else get_risk_level(risk_score)
    summary = generate_summary(risk_level, breakdown, has_content)
    classification = "Inconclusive" if not has_content else ("Phishing Detected" if risk_score >= 60 else "Likely Safe")
    
    db = SessionLocal()
    try:
        new_log = models.EmailLog(
            sender="Office File Upload", subject=file.filename,
            date=datetime.utcnow().strftime("%Y-%m-%d %H:%M"),
            classification=classification, risk_score=min(risk_score, 100),
            input_type="office", indicators_json=json.dumps(result["indicators"]),
            breakdown_json=json.dumps(breakdown), risk_level=risk_level,
            source="Manual"
        )
        db.add(new_log); db.commit()
    finally:
        db.close()
    
    return {
        "classification": classification, "risk_score": min(risk_score, 100),
        "risk_level": risk_level, "summary": summary, "breakdown": breakdown,
        "indicators": result["indicators"],
        "parsed_metadata": {"extracted_text": result["extracted_text"][:500], "links": result["links"], "has_macro": result.get("has_macro", False)},
        "input_type": "office"
    }

@app.post("/api/upload-email")
async def upload_email(file: UploadFile = File(...), authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    if not file.filename.endswith(('.txt', '.eml', '.html')):
        raise HTTPException(status_code=400, detail="Only .txt, .eml, and .html files are allowed")
    content = await file.read()
    try:
        text_content = content.decode('utf-8')
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="File encoding not supported")
    return {"filename": file.filename, "content": text_content, "message": "File read successfully"}

# --- Mailbox & Logs Endpoints ---

@app.post("/api/mailbox/connect")
def connect_mailbox(config: MailboxConfig):
    from imap_tools import MailBox
    clean_email = config.email.strip()
    clean_password = config.app_password.replace(" ", "")
    try:
        with MailBox('imap.gmail.com').login(clean_email, clean_password) as mailbox:
            pass
        mailbox_credentials["email"] = clean_email
        mailbox_credentials["password"] = clean_password
        return {"status": "Connected", "email": clean_email}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Connection failed: {str(e)}")

@app.get("/api/mailbox/status")
def get_mailbox_status():
    if mailbox_credentials["email"]:
        return {"status": "Connected", "email": mailbox_credentials["email"]}
    return {"status": "Disconnected", "email": None}

@app.get("/api/logs")
def get_logs(
    skip: int = 0, 
    limit: int = 20, 
    risk_level: str = None,
    search: str = None,
    authorization: str = Header(None)
):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    db = SessionLocal()
    try:
        query = db.query(models.EmailLog)
        
        if risk_level and risk_level != "All":
            if risk_level == "Low":
                query = query.filter(models.EmailLog.risk_score <= 29)
            elif risk_level == "Medium":
                query = query.filter(models.EmailLog.risk_score >= 30, models.EmailLog.risk_score <= 59)
            elif risk_level == "High":
                query = query.filter(models.EmailLog.risk_score >= 60)
        
        if search:
            query = query.filter(
                (models.EmailLog.sender.ilike(f"%{search}%")) | 
                (models.EmailLog.subject.ilike(f"%{search}%"))
            )
        
        total = query.count()
        logs = query.order_by(models.EmailLog.created_at.desc()).offset(skip).limit(limit).all()
        return {"logs": logs, "total": total}
    finally:
        db.close()

@app.delete("/api/logs/delete-all")
def delete_all_logs(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    db = SessionLocal()
    try:
        db.query(models.EmailLog).delete()
        db.commit()
        return {"message": "All history deleted successfully"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        db.close()

@app.delete("/api/logs/{log_id}")
def delete_log(log_id: int, authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    db = SessionLocal()
    try:
        log = db.query(models.EmailLog).filter(models.EmailLog.id == log_id).first()
        if not log:
            raise HTTPException(status_code=404, detail="Log not found")
        db.delete(log)
        db.commit()
        return {"message": "Log deleted successfully"}
    finally:
        db.close()

@app.get("/api/logs/{log_id}/details")
def get_log_details(log_id: int, authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    db = SessionLocal()
    try:
        log = db.query(models.EmailLog).filter(models.EmailLog.id == log_id).first()
        if not log:
            raise HTTPException(status_code=404, detail="Log not found")
        
        breakdown = json.loads(log.breakdown_json or "[]")
        if not breakdown and log.input_type == "email":
            parsed_data = {
                "sender": log.sender, "subject": log.subject, "date": log.date,
                "clean_body": log.subject or "", "urls_count": 0,
                "attachments": [], "raw_email": ""
            }
            breakdown, _ = build_breakdown_email(parsed_data, [])
        
        return {
            "id": log.id, "sender": log.sender, "subject": log.subject,
            "date": log.date, "message_id": log.message_id or "N/A",
            "input_type": log.input_type, "source": log.source or "Manual",
            "risk_level": log.risk_level, "risk_score": log.risk_score,
            "breakdown": breakdown, "clean_body": log.subject or ""
        }
    finally:
        db.close()

@app.get("/api/dashboard/stats")
def get_dashboard_stats(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    db = SessionLocal()
    try:
        logs = db.query(models.EmailLog).all()
        
        def get_level(score):
            if score <= 29: return "Low"
            elif score <= 59: return "Medium"
            else: return "High"
        
        phishing_count = sum(1 for l in logs if get_level(l.risk_score) == "High")
        suspicious_count = sum(1 for l in logs if get_level(l.risk_score) == "Medium")
        safe_count = sum(1 for l in logs if get_level(l.risk_score) == "Low")
        
        pie_data = [
            {"name": "Phishing", "value": phishing_count},
            {"name": "Suspicious", "value": suspicious_count},
            {"name": "Safe", "value": safe_count}
        ]
        
        from collections import defaultdict
        days = defaultdict(lambda: {"Low": 0, "Medium": 0, "High": 0})
        for log in logs:
            if log.created_at:
                day_str = log.created_at.strftime("%Y-%m-%d")
                level = get_level(log.risk_score)
                days[day_str][level] += 1
        
        line_data = []
        for i in range(6, -1, -1):
            day = (datetime.utcnow() - timedelta(days=i)).strftime("%Y-%m-%d")
            line_data.append({
                "date": day[-5:], "Low": days[day]["Low"],
                "Medium": days[day]["Medium"], "High": days[day]["High"]
            })
        
        sender_counts = defaultdict(int)
        for log in logs:
            if get_level(log.risk_score) == "High":
                sender_counts[log.sender] += 1
        top_senders = sorted(sender_counts.items(), key=lambda x: x[1], reverse=True)[:5]
        bar_data = [{"sender": s[:15], "count": c} for s, c in top_senders]
        
        return {
            "pie_data": pie_data, "line_data": line_data, "bar_data": bar_data,
            "stats": {
                "total": len(logs), "high_risk": phishing_count,
                "files_scanned": sum(1 for l in logs if l.input_type in ('pdf', 'image', 'office')),
                "emails_fetched": sum(1 for l in logs if l.input_type == 'email')
            }
        }
    finally:
        db.close()

@app.get("/api/user/profile")
def get_profile(authorization: str = Header(None), db: Session = Depends(get_db)):
    if not authorization:
        raise HTTPException(status_code=401)
    try:
        token = authorization.split(" ")[1]
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
    except:
        raise HTTPException(status_code=401)
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user:
        raise HTTPException(status_code=404)
    return {"full_name": user.full_name, "email": user.email}

@app.post("/api/user/change-password")
def change_password(data: ChangePassword, authorization: str = Header(None), db: Session = Depends(get_db)):
    if not authorization:
        raise HTTPException(status_code=401)
    try:
        token = authorization.split(" ")[1]
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
    except:
        raise HTTPException(status_code=401)
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user or not pwd_context.verify(data.old_password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Old password is incorrect")
    user.hashed_password = pwd_context.hash(data.new_password)
    db.commit()
    return {"message": "Password changed successfully"}

@app.get("/")
def read_root():
    return {"message": "PhishGuard AI Backend is running!"}