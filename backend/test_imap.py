from imap_tools import MailBox

# Apni Gmail ID aur App Password yahan daalein
email = "faizan.zainawan@gmail.com" 
password = "efjnkaklwbyjgzfy"  # 16 characters bina space ke

try:
    print("Connecting to Gmail...")
    with MailBox('imap.gmail.com').login(email, password, initial_folder='INBOX') as mailbox:
        print("Successfully Connected!")
        for msg in mailbox.fetch(limit=1):
            print("Sample Email Subject:", msg.subject)
except Exception as e:
    print("ERROR DETAILS:", str(e))