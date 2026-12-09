import fitz  # PyMuPDF
import re

def analyze_pdf(file_bytes: bytes):
    """
    Parses PDF safely (no execution), extracts text, links, JS flag, metadata.
    Returns standard JSON format: {extracted_text, links, indicators, risk_points}
    """
    extracted_text = ""
    links = []
    indicators = []
    risk_points = 0
    has_javascript = False
    metadata = {}

    try:
        # Open PDF from memory buffer (never executes anything)
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        
        # 1. Metadata
        metadata = doc.metadata or {}

        # 2. Extract Text & Links page by page
        for page_num, page in enumerate(doc):
            extracted_text += page.get_text()
            
            # Extract all hyperlinks from this page
            for link in page.get_links():
                if "uri" in link:
                    links.append(link["uri"])
            
            # Check for embedded JavaScript (suspicious)
            # PyMuPDF allows checking for JS in annots/names
            if page.get_links():
                pass  # Links already captured

        # 3. Check for embedded JavaScript (PDF JS)
        # PyMuPDF's document object may have names dictionary with JS
        try:
            js_entries = doc.get_toc()  # Table of contents (not JS)
            # Proper JS check:
            if doc.is_pdf:
                # Check for /JS or /JavaScript in the PDF catalog
                xref_length = doc.xref_length()
                for xref in range(1, xref_length):
                    try:
                        obj_str = doc.xref_object(xref)
                        if "/JavaScript" in obj_str or "/JS" in obj_str:
                            has_javascript = True
                            break
                    except:
                        continue
        except:
            pass

        doc.close()

        # 4. Risk Assessment based on content
        lower_text = extracted_text.lower()
        
        if has_javascript:
            indicators.append("Embedded JavaScript detected in PDF (HIGH RISK)")
            risk_points += 50
        
        if len(links) > 0:
            indicators.append(f"{len(links)} embedded links found in PDF")
            risk_points += 10 * min(len(links), 3)  # Max 30 points
        
        if any(word in lower_text for word in ["urgent", "immediately", "verify", "suspended"]):
            indicators.append("Urgency/Phishing language detected in PDF text")
            risk_points += 20
        
        if any(word in lower_text for word in ["password", "login", "account", "bank"]):
            indicators.append("Credential-harvesting keywords found in PDF")
            risk_points += 15

        if len(extracted_text.strip()) < 10:
            indicators.append("PDF contains very little readable text (possibly image-based)")
            risk_points += 5

    except Exception as e:
        indicators.append(f"PDF parsing error: {str(e)}")
        risk_points += 10

    return {
        "extracted_text": extracted_text.strip(),
        "links": links,
        "indicators": indicators,
        "risk_points": risk_points,
        "metadata": metadata,
        "has_javascript": has_javascript
    }