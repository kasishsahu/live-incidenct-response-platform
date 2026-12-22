import argparse
import getpass

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.entities import User
from app.models.enums import UserRole


def create_admin(email: str) -> None:
    password = getpass.getpass("Admin password (10+ characters): ")
    if len(password) < 10:
        raise SystemExit("Password must contain at least 10 characters.")
    with SessionLocal.begin() as db:
        user = db.scalar(select(User).where(User.email == email.lower()))
        if user:
            user.role = UserRole.ADMIN
            user.hashed_password = hash_password(password)
        else:
            db.add(
                User(email=email.lower(), hashed_password=hash_password(password), role=UserRole.ADMIN)
            )
    print(f"Administrator account ready: {email.lower()}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Payment Gateway administration tools")
    commands = parser.add_subparsers(dest="command", required=True)
    admin_parser = commands.add_parser("create-admin", help="Create or promote an administrator account")
    admin_parser.add_argument("email")
    args = parser.parse_args()
    if args.command == "create-admin":
        create_admin(args.email)


if __name__ == "__main__":
    main()
