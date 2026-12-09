import pytesseract
from PIL import Image
from pyzbar.pyzbar import decode
from url_analyzer import analyze_url
import io

# Tesseract ka path (Windows ke liye)
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

def analyze_image(file_bytes: bytes):
    extracted_text = ""
    links = []
    indicators = []
    risk_points = 0

    try:
        img = Image.open(io.BytesIO(file_bytes))
        
        # 1. OCR
        extracted_text = pytesseract.image_to_string(img).strip()
        
        # 2. QR Code Detection
        decoded_objects = decode(img)
        for obj in decoded_objects:
            decoded_data = obj.data.decode('utf-8')
            links.append(decoded_data)
            indicators.append(f"QR Code detected: {decoded_data[:60]}...")
            risk_points += 30
            
            # Analyze the link found in QR code with existing URL analyzer
            url_result = analyze_url(decoded_data)
            risk_points += url_result["risk_points"]
            indicators.extend(url_result["indicators"])

        # 3. Text Analysis
        lower_text = extracted_text.lower()
        if any(w in lower_text for w in ["urgent", "verify", "immediately", "suspended"]):
            indicators.append("Urgency language detected in image text")
            risk_points += 25
        
        if any(w in lower_text for w in ["password", "account", "login", "bank"]):
            indicators.append("Credential-harvesting keywords detected in image text")
            risk_points += 20

        if len(extracted_text.strip()) < 5:
            indicators.append("Very little text extracted from image (possibly empty)")
            risk_points += 5

    except Exception as e:
        indicators.append(f"Image analysis error: {str(e)}")
        risk_points += 10

    return {
        "extracted_text": extracted_text,
        "links": links,
        "indicators": indicators,
        "risk_points": risk_points
    }