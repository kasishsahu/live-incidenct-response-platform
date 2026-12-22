import os
import secrets

os.environ.setdefault("SECRET_KEY", secrets.token_urlsafe(48))
os.environ.setdefault("WEBHOOK_SECRET", secrets.token_urlsafe(48))