import docx
import openpyxl
import io
import zipfile

def analyze_office(file_bytes: bytes, filename: str):
    extracted_text = ""
    links = []
    indicators = []
    risk_points = 0
    has_macro = False

    try:
        # Check for macro (vbaProject.bin) inside ZIP structure
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as z:
            if any("vbaProject.bin" in name for name in z.namelist()):
                has_macro = True
                indicators.append("Macro (vbaProject.bin) found inside file - NEVER EXECUTED")
                risk_points += 40

        # Check old/high risk extensions
        if filename.lower().endswith(('.doc', '.xls', '.docm', '.xlsm')):
            indicators.append("File uses legacy/macro-enabled format (higher risk)")
            risk_points += 15

        # Parse DOCX
        if filename.lower().endswith('.docx'):
            doc = docx.Document(io.BytesIO(file_bytes))
            for para in doc.paragraphs:
                extracted_text += para.text + "\n"
            
            # Extract hyperlinks from rels
            for rel in doc.part.rels.values():
                if "hyperlink" in rel.reltype:
                    links.append(rel.target_ref)
        
        # Parse XLSX
        elif filename.lower().endswith('.xlsx'):
            wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
            for sheet in wb.sheetnames:
                ws = wb[sheet]
                for row in ws.iter_rows(values_only=True):
                    for cell in row:
                        if cell:
                            extracted_text += str(cell) + " "
            wb.close()

        # Risk scoring based on content
        lower_text = extracted_text.lower()
        if any(w in lower_text for w in ["urgent", "verify", "immediately", "suspended"]):
            indicators.append("Urgency language detected")
            risk_points += 20
        
        if any(w in lower_text for w in ["password", "login", "account", "bank"]):
            indicators.append("Credential-harvesting keywords detected")
            risk_points += 15

        if len(links) > 0:
            indicators.append(f"{len(links)} hyperlinks found in document")
            risk_points += 5 * min(len(links), 4)

    except Exception as e:
        indicators.append(f"Office file analysis error: {str(e)}")
        risk_points += 10

    return {
        "extracted_text": extracted_text,
        "links": links,
        "indicators": indicators,
        "risk_points": risk_points,
        "has_macro": has_macro
    }