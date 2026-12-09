import email
from email import policy
from bs4 import BeautifulSoup
import re

def parse_email(raw_email_text: str):
    msg = email.message_from_string(raw_email_text, policy=policy.default)
    
    sender = msg.get("From", "Unknown")
    receiver = msg.get("To", "Unknown")
    subject = msg.get("Subject", "No Subject")
    date = msg.get("Date", "Unknown")
    message_id = msg.get("Message-ID", "Unknown")
    
    plain_body = ""
    html_body = ""
    attachments = []
    
    if msg.is_multipart():
        for part in msg.walk():
            content_type = part.get_content_type()
            content_disposition = str(part.get("Content-Disposition"))
            
            if "attachment" in content_disposition:
                filename = part.get_filename()
                if filename:
                    attachments.append({"filename": filename, "type": content_type})
            else:
                if content_type == "text/plain":
                    plain_body += part.get_content()
                elif content_type == "text/html":
                    html_body += part.get_content()
    else:
        if msg.get_content_type() == "text/plain":
            plain_body = msg.get_content()
        elif msg.get_content_type() == "text/html":
            html_body = msg.get_content()

    clean_text = plain_body
    if not clean_text and html_body:
        soup = BeautifulSoup(html_body, "html.parser")
        clean_text = soup.get_text(separator="\n")
    
    url_pattern = re.compile(r'http[s]?://\S+')
    urls_found = url_pattern.findall(clean_text)
    clean_text_with_placeholder = url_pattern.sub('[URL]', clean_text)
    
    return {
        "sender": sender,
        "receiver": receiver,
        "subject": subject,
        "date": date,
        "message_id": message_id,
        "body_preview": clean_text[:200] + "..." if len(clean_text) > 200 else clean_text,
        "clean_body": clean_text_with_placeholder,
        "urls_count": len(urls_found),
        "urls_list": urls_found,
        "attachments": attachments,
        "raw_email": raw_email_text
    }