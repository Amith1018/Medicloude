# MediCloude Database Setup (`medicloude_db`)

## Architecture
- Centralized MySQL 8.0+ database: `medicloude_db`
- **Primary Schema Management:** Django ORM & Django Migrations (`backend/apps/*/migrations/`).
- Supplementary SQL scripts (`database/schema.sql`, `database/seed.sql`) are provided for reference/controlled inspection.

## MySQL 8 Setup Commands
```sql
CREATE DATABASE medicloude_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'medicloude_user'@'localhost' IDENTIFIED BY '<strong-password>';
GRANT ALL PRIVILEGES ON medicloude_db.* TO 'medicloude_user'@'localhost';
FLUSH PRIVILEGES;
```

Run Django migrations from `backend/`:
```bash
python manage.py migrate
python manage.py bootstrap_super_admin --email admin@yourdomain.com --password '<strong-password>'
# Or in local dev/testing only:
python manage.py seed_dev
```
