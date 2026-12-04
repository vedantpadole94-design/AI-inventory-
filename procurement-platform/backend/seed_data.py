"""
Script to seed the database with demo users.
"""
import logging
from app.core.database import SessionLocal, engine, Base
from app.models.user import User
from app.core.security import hash_password

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def seed_users():
    # 1. Create tables if they don't exist
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        # 2. Check if owner already exists
        owner = db.query(User).filter(User.email == "owner@smartprocure.ai").first()
        if owner:
            logger.info("Database already seeded. Skipping.")
            return

        # 3. Create the 4 demo users
        users = [
            User(email="owner@smartprocure.ai", full_name="Admin Owner", hashed_password=hash_password("owner123"), role="owner", is_active=True),
            User(email="manager@smartprocure.ai", full_name="Procurement Manager", hashed_password=hash_password("manager123"), role="manager", is_active=True),
            User(email="analyst@smartprocure.ai", full_name="Data Analyst", hashed_password=hash_password("analyst123"), role="analyst", is_active=True),
            User(email="worker@smartprocure.ai", full_name="Warehouse Worker", hashed_password=hash_password("worker123"), role="worker", is_active=True),
        ]
        
        db.add_all(users)
        db.commit()
        logger.info("✅ Successfully created 4 demo users!")
        logger.info("👤 owner@smartprocure.ai / owner123")
        logger.info("👤 manager@smartprocure.ai / manager123")
        logger.info("👤 analyst@smartprocure.ai / analyst123")
        logger.info("👤 worker@smartprocure.ai / worker123")
        
    except Exception as e:
        logger.error(f"❌ Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_users()
