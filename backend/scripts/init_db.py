from sqlalchemy import select

from app import crud, models
from app.bootstrap import DEFAULT_CONFIG
from app.config import settings
from app.database import Base, SessionLocal, engine


def main():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        admin = crud.get_user_by_email(db, settings.admin_email)
        if not settings.admin_password:
            raise RuntimeError('ADMIN_PASSWORD must be injected at initialization')
        if not admin:
            crud.create_user(db, settings.admin_email, settings.admin_password, is_admin=True)
        elif not crud.security.verify_password(settings.admin_password, admin.hashed_password):
            admin.hashed_password = crud.security.hash_password(settings.admin_password)
            db.add(admin)
        for k, v in DEFAULT_CONFIG.items():
            row = db.scalar(select(models.SystemConfig).where(models.SystemConfig.key == k))
            if row is None:
                db.add(models.SystemConfig(key=k, value=v))
        db.commit()
        print('init_db complete')
        print(f'admin_email={settings.admin_email}')
        print('admin_password=<injected at init only>')
    finally:
        db.close()


if __name__ == '__main__':
    main()
