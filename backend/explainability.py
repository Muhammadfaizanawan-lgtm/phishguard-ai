# --- Thresholds & Safe Senders ---

def get_risk_level(score: int) -> str:
    """0-29 Low, 30-59 Medium, 60-100 High"""
    if score <= 29:
        return "Low"
    elif score <= 59:
        return "Medium"
    else:
        return "High"

KNOWN_SAFE_DOMAINS = [
    "linkedin.com", "google.com", "microsoft.com", "github.com",
    "apple.com", "amazon.com", "facebook.com", "twitter.com",
    "duolingo.com", "spotify.com", "netflix.com", "dropbox.com",
    "slack.com", "zoom.us", "adobe.com", "salesforce.com"
]

def is_safe_sender(sender: str, raw_email: str = "") -> bool:
    """SPF/DKIM pass hone par hi trusted sender maanein"""
    if not sender:
        return False
    sender_lower = sender.lower()
    
    # Check if SPF/DKIM pass headers exist in raw email
    has_spf = "spf=pass" in raw_email.lower() or "dkim=pass" in raw_email.lower()
    
    # LinkedIn, Google, etc. ke liye strict check
    trusted_domains = ["linkedin.com", "google.com", "microsoft.com", "github.com"]
    for domain in trusted_domains:
        if domain in sender_lower:
            return has_spf  # Sirf tab trust karein jab SPF/DKIM pass ho
    return False

def build_breakdown_email(parsed_data, indicators):
    breakdown = []
    risk_score = 0
    lower_body = parsed_data["clean_body"].lower()
    sender = parsed_data.get("sender", "")
    
    # Trusted sender check (SPF/DKIM pass)
    if is_safe_sender(sender, parsed_data.get("raw_email", "")):
        breakdown.append({
            "indicator": "Trusted Sender (SPF/DKIM Pass)",
            "reason": f"Sender ({sender[:30]}) authenticated via SPF/DKIM",
            "points": 0
        })
        # Trusted sender hone ke baad bhi links check karein
        if parsed_data["urls_count"] > 0:
            breakdown.append({
                "indicator": "Embedded URLs (Trusted Sender)",
                "reason": f"{parsed_data['urls_count']} link(s) found - scanned for safety",
                "points": 5  # Kam points kyunki sender trusted hai
            })
            risk_score += 5
        
        # Attachments check
        if len(parsed_data["attachments"]) > 0:
            breakdown.append({
                "indicator": "Attachments (Trusted Sender)",
                "reason": f"{len(parsed_data['attachments'])} attachment(s) found",
                "points": 5
            })
            risk_score += 5
        
        return breakdown, risk_score
    
    # Baqi normal checks
    if "urgent" in lower_body or "immediately" in lower_body:
        breakdown.append({"indicator": "Urgency Language", "reason": "Found 'urgent/immediately' - common phishing tactic", "points": 15})
        risk_score += 15
    
    if parsed_data["urls_count"] > 0:
        breakdown.append({"indicator": "Embedded URL", "reason": f"{parsed_data['urls_count']} link(s) found - could be malicious", "points": 20})
        risk_score += 20
    
    if "password" in lower_body or "account" in lower_body:
        breakdown.append({"indicator": "Credential Keywords", "reason": "Mentioned 'password/account' - possible harvesting", "points": 10})
        risk_score += 10
    
    if len(parsed_data["attachments"]) > 0:
        breakdown.append({"indicator": "Attachments", "reason": f"{len(parsed_data['attachments'])} attachment(s) found", "points": 15})
        risk_score += 15

    if ("verification code" in lower_body or "otp" in lower_body) and parsed_data["urls_count"] == 0:
        if "phishguard" in sender.lower() or "localhost" in sender.lower():
            breakdown.append({"indicator": "Verification Code (Internal)", "reason": "Legitimate OTP email from our system", "points": -20})
            risk_score -= 20
    
    risk_score = max(risk_score, 0)
    return breakdown, risk_score

# --- Other Analyzers ---

def build_breakdown_url(url, result):
    breakdown = []
    for ind in result["indicators"]:
        points = 0
        if "IP address" in ind: points = 30
        elif "lookalike" in ind.lower(): points = 40
        elif "@" in ind: points = 25
        elif "long" in ind.lower(): points = 10
        elif "subdomain" in ind.lower(): points = 15
        elif "https" in ind.lower(): points = 15
        elif "shortener" in ind.lower(): points = 20
        elif "keyword" in ind.lower(): points = 10
        elif "TLD" in ind: points = 20
        breakdown.append({"indicator": "URL Check", "reason": ind, "points": points})
    return breakdown, result["risk_points"]

def build_breakdown_pdf(result):
    breakdown = []
    for ind in result["indicators"]:
        points = 0
        if "JavaScript" in ind: points = 50
        elif "embedded links" in ind.lower(): points = 10 * len(result["links"])
        elif "Urgency" in ind: points = 20
        elif "Credential" in ind: points = 15
        elif "little" in ind.lower(): points = 5
        breakdown.append({"indicator": "PDF Check", "reason": ind, "points": points})
    return breakdown, result["risk_points"]

def build_breakdown_image(result):
    breakdown = []
    for ind in result["indicators"]:
        points = 0
        if "QR Code" in ind: points = 30
        elif "Urgency" in ind: points = 25
        elif "Credential" in ind: points = 20
        elif "little" in ind.lower(): points = 5
        breakdown.append({"indicator": "Image Check", "reason": ind, "points": points})
    return breakdown, result["risk_points"]

def build_breakdown_office(result):
    breakdown = []
    for ind in result["indicators"]:
        points = 0
        if "Macro" in ind: points = 40
        elif "legacy" in ind.lower(): points = 15
        elif "Urgency" in ind: points = 20
        elif "Credential" in ind: points = 15
        elif "hyperlink" in ind.lower(): points = 5 * len(result["links"])
        breakdown.append({"indicator": "Office Check", "reason": ind, "points": points})
    return breakdown, result["risk_points"]

# --- Summary Generation ---

def generate_summary(risk_level, breakdown, has_content=True):
    if not has_content:
        return "Inconclusive: No analyzable content found. Please upload a valid file."
    
    suspicious_links = sum(1 for b in breakdown if "URL" in b["indicator"] and b["points"] > 0)
    urgent = any("Urgency" in b["indicator"] for b in breakdown)
    
    if risk_level == "High":
        parts = []
        if suspicious_links > 0:
            parts.append(f"{suspicious_links} suspicious link(s)")
        if urgent:
            parts.append("urgent language")
        return f"High risk: {', '.join(parts) if parts else 'multiple indicators'} detected."
    elif risk_level == "Medium":
        return "Medium risk: Some suspicious indicators were found. Review carefully."
    else:
        return "Low risk: No strong phishing indicators found."