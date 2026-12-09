import re
from urllib.parse import urlparse

# Common URL shorteners
SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "rebrand.ly"]

# Lookalike patterns (typosquatting)
LOOKALIKE_DOMAINS = ["paypa1", "g00gle", "faceb00k", "amaz0n", "micros0ft", "app1e"]

def analyze_url(url: str):
    """
    Analyzes the URL text only (never visits/opens it).
    Returns standard JSON format: {extracted_text, links, indicators, risk_points}
    """
    indicators = []
    risk_points = 0
    links = [url]
    extracted_text = f"URL Analysis: {url}"

    try:
        # Basic validation
        if not url.startswith(("http://", "https://")):
            url = "http://" + url  # Just for parsing
        
        parsed = urlparse(url)
        domain = parsed.netloc.lower()
        path = parsed.path.lower()

        # 1. Check Length
        if len(url) > 75:
            indicators.append(f"URL is unusually long ({len(url)} characters)")
            risk_points += 10

        # 2. Check for IP address instead of domain
        ip_pattern = re.compile(r'^(\d{1,3}\.){3}\d{1,3}(:\d+)?$')
        if ip_pattern.match(domain.split(":")[0]):
            indicators.append("URL uses raw IP address instead of domain")
            risk_points += 30

        # 3. Check for "@" symbol (used to hide real domain)
        if "@" in url:
            indicators.append("URL contains '@' symbol (possible obfuscation)")
            risk_points += 25

        # 4. Check subdomain count (e.g., login.secure.paypal.com.attacker.com)
        domain_parts = domain.split(".")
        if len(domain_parts) > 3:
            indicators.append(f"Excessive subdomains detected ({len(domain_parts)-2} subdomains)")
            risk_points += 15

        # 5. Check HTTPS
        if not url.startswith("https://"):
            indicators.append("URL does not use HTTPS (insecure)")
            risk_points += 15

        # 6. Check URL shortener
        if any(short in domain for short in SHORTENERS):
            indicators.append("URL uses a shortener service (destination hidden)")
            risk_points += 20

        # 7. Check lookalike domain
        if any(fake in domain for fake in LOOKALIKE_DOMAINS):
            indicators.append("Lookalike/typosquatting domain detected")
            risk_points += 40

        # 8. Check suspicious keywords in URL
        suspicious_words = ["login", "verify", "secure", "account", "update", "bank", "password", "signin"]
        found_words = [word for word in suspicious_words if word in domain or word in path]
        if found_words:
            indicators.append(f"Suspicious keywords in URL: {', '.join(found_words)}")
            risk_points += 10 * min(len(found_words), 3)

        # 9. Check for suspicious TLDs
        suspicious_tlds = [".tk", ".ml", ".ga", ".cf", ".gq", ".xyz", ".top"]
        if any(domain.endswith(tld) for tld in suspicious_tlds):
            indicators.append("URL uses a frequently abused TLD")
            risk_points += 20

    except Exception as e:
        indicators.append(f"URL parsing error: {str(e)}")
        risk_points += 5

    return {
        "extracted_text": extracted_text,
        "links": links,
        "indicators": indicators,
        "risk_points": risk_points
    }