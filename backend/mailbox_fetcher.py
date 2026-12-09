import time
from imap_tools import MailBox
from email_parser import parse_email
from database import SessionLocal
import models
import json

mailbox_credentials = {"email": None, "password": None}

def fetch_emails(email_user, email_pass):
    fetched_results = []
    db = SessionLocal()
    try:
        with MailBox('imap.gmail.com').login(email_user, email_pass, initial_folder='INBOX') as mailbox:
            for msg in mailbox.fetch(limit=5, reverse=True):
                message_id = str(msg.uid)
                
                # 1. Duplicate Check
                existing = db.query(models.EmailLog).filter(
                    models.EmailLog.message_id == message_id
                ).first()
                if existing:
                    continue
                
                raw_email = msg.obj.as_string()
                parsed_data = parse_email(raw_email)
                
                # 2. Skip our own OTP/Verification emails
                sender_lower = parsed_data["sender"].lower()
                subject_lower = parsed_data["subject"].lower()
                is_own = 0
                
                if "phishguard" in sender_lower or "phishguard" in subject_lower:
                    is_own = 1
                if "verification code" in subject_lower or "otp" in subject_lower:
                    is_own = 1
                
                if is_own == 1:
                    continue  # Skip storing in history
                
                # 3. Analyze and Save
                from explainability import build_breakdown_email, get_risk_level
                breakdown, risk_score = build_breakdown_email(parsed_data, [])
                risk_level = get_risk_level(risk_score)
                classification = "Phishing Detected" if risk_score >= 60 else "Likely Safe"
                
                new_log = models.EmailLog(
                    sender=parsed_data["sender"],
                    subject=parsed_data["subject"],
                    date=parsed_data["date"],
                    classification=classification,
                    risk_score=min(risk_score, 100),
                    input_type="email",
                    indicators_json=json.dumps([b["reason"] for b in breakdown]),
                    breakdown_json=json.dumps(breakdown),
                    risk_level=risk_level,
                    message_id=message_id,
                    is_own_email=is_own,
                    source="Mailbox"  # NAYA
                )
                db.add(new_log)
                db.commit()
                
                fetched_results.append(parsed_data)
                
    except Exception as e:
        print(f"IMAP Connection Error: {e}")
    finally:
        db.close()
    return fetched_results

def start_auto_scanner():
    while True:
        if mailbox_credentials["email"] and mailbox_credentials["password"]:
            try:
                print("Auto-scanning mailbox...")
                new_emails = fetch_emails(mailbox_credentials["email"], mailbox_credentials["password"])
                if new_emails:
                    print(f"Found {len(new_emails)} new emails!")
            except Exception as e:
                print(f"Auto-scan error: {e}")
        time.sleep(60)