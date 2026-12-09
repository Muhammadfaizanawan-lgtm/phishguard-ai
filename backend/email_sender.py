import smtplib
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from dotenv import load_dotenv

load_dotenv()

SMTP_EMAIL = os.getenv("SMTP_EMAIL")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")
SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587

def send_otp_email(recipient_email: str, otp_code: str):
    try:
        msg = MIMEMultipart()
        msg['From'] = f"PhishGuard AI <{SMTP_EMAIL}>"
        msg['To'] = recipient_email
        msg['Subject'] = "Your PhishGuard AI Verification Code"

        body = f"""
        <html>
        <body style="font-family: Arial, sans-serif; background-color: #0f172a; color: #ffffff; padding: 20px;">
            <div style="max-width: 500px; margin: auto; background-color: #1e293b; padding: 30px; border-radius: 10px; border: 1px solid #334155;">
                <h2 style="color: #06b6d4; text-align: center;">PhishGuard AI</h2>
                <p style="text-align: center; color: #94a3b8;">Your one-time password (OTP) is:</p>
                <div style="text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #06b6d4; margin: 20px 0;">
                    {otp_code}
                </div>
                <p style="text-align: center; color: #94a3b8; font-size: 12px;">This code expires in 5 minutes. Do not share it with anyone.</p>
            </div>
        </body>
        </html>
        """
        msg.attach(MIMEText(body, 'html'))

        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT)
        server.starttls()
        server.login(SMTP_EMAIL, SMTP_PASSWORD)
        server.send_message(msg)
        server.quit()
        return True
    except Exception as e:
        print(f"SMTP Error: {e}")
        return False