from pdf_analyzer import analyze_pdf
from url_analyzer import analyze_url
from email_parser import parse_email

def dispatch_analysis(input_type: str, content: bytes = None, text: str = None):
    """
    Dispatcher: Picks the right analyzer based on input_type.
    input_type: "email" | "pdf" | "url"
    Returns standardized dict.
    """
    if input_type == "email":
        parsed = parse_email(text)
        indicators = ["Standard email format"]
        risk_points = 10
        lower = parsed["clean_body"].lower()
        
        if "urgent" in lower or "immediately" in lower:
            risk_points += 30
            indicators.append("Urgency language detected")
        if parsed["urls_count"] > 0:
            risk_points += 40
            indicators.append(f"Suspicious URLs found ({parsed['urls_count']})")
        if "password" in lower or "account" in lower:
            indicators.append("Credential harvesting pattern detected")
        if len(parsed["attachments"]) > 0:
            risk_points += 20
            indicators.append(f"Attachments detected ({len(parsed['attachments'])})")
        
        return {
            "extracted_text": parsed["clean_body"],
            "links": parsed["urls_list"],
            "indicators": indicators,
            "risk_points": risk_points,
            "metadata": parsed
        }
    
    elif input_type == "pdf":
        result = analyze_pdf(content)
        return result
    
    elif input_type == "url":
        result = analyze_url(text)
        return result
    
    else:
        raise ValueError(f"Unsupported input type: {input_type}")