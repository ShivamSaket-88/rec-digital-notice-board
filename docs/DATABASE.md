# REC Rewa Digital Notice Board — Database Architecture

Institution: **Rewa Engineering College, Rewa (M.P.)**  
Engine: **MySQL 8.0+ / MariaDB / AWS Aurora MySQL**  
Database Name: `rec_rewa_notice_board`

---

## 1. Schema Overview

The database schema is defined in `backend/database/schema.sql` and initialized with migrations in `backend/database/migrations/`.

```
                    ┌───────────────┐
                    │   branches    │
                    └───┬───────┬───┘
                        │       │
       branch_id (FK)   │       │ branch_id (FK)
                        ▼       ▼
                  ┌──────────┐ ┌──────────┐
                  │  users   │ │ notices  │
                  └────┬─────┘ └────┬─────┘
                       │           │
                       ▼           ▼
                  ┌───────────────────────┐
                  │      audit_logs       │
                  └───────────────────────┘
```

---

## 2. Table Specifications

### 2.1 `branches`
Represents the 5 foundational engineering branches of Rewa Engineering College.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT AUTO_INCREMENT | PRIMARY KEY | Unique branch identifier |
| `code` | VARCHAR(20) | UNIQUE, NOT NULL | Branch abbreviation (CSE, EC, EE, CE, ME) |
| `name` | VARCHAR(100) | NOT NULL | Full department title |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Record creation timestamp |

### 2.2 `users`
Accounts for the Principal (Super Administrator) and Department HODs.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT AUTO_INCREMENT | PRIMARY KEY | User identifier |
| `name` | VARCHAR(100) | NOT NULL | Full academic title and name |
| `email` | VARCHAR(100) | UNIQUE, NOT NULL | Official college email (login credential) |
| `password_hash` | VARCHAR(255) | NOT NULL | bcrypt salted hash (cost factor: 10) |
| `role` | ENUM('PRINCIPAL', 'HOD') | NOT NULL | System administrative role |
| `branch_id` | INT | NULL, FK -> branches(id) | Assigned department (NULL for Principal) |
| `is_active` | TINYINT(1) | DEFAULT 1, NOT NULL | Account status (1 = Active, 0 = Deactivated) |
| `must_change_password`| TINYINT(1) | DEFAULT 0, NOT NULL | 1 forces password update upon next login |
| `token_version` | INT | DEFAULT 1, NOT NULL | Incremented on password change to invalidate JWTs |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Account creation timestamp |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | Last profile update timestamp |

### 2.3 `notices`
Official college and departmental circulars, announcements, and orders.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT AUTO_INCREMENT | PRIMARY KEY | Notice identifier |
| `title` | VARCHAR(255) | NOT NULL | Notice title/subject |
| `content` | TEXT | NOT NULL | Full circular text description |
| `branch_id` | INT | NULL, FK -> branches(id) | Target branch (NULL = College-wide) |
| `author_id` | INT | NOT NULL, FK -> users(id) | Creator of notice |
| `category` | VARCHAR(50) | NOT NULL | Category (Academic, Exam, T&P, Event, General) |
| `scope` | ENUM('PUBLIC', 'INTERNAL') | DEFAULT 'PUBLIC', NOT NULL | Visibility audience |
| `status` | ENUM('PUBLISHED', 'ARCHIVED') | DEFAULT 'PUBLISHED', NOT NULL | Publication status |
| `attachment_path` | VARCHAR(255) | NULL | Relative URI to stored PDF document |
| `views_count` | INT | DEFAULT 0, NOT NULL | Public access counter |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Publication date |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | Edit timestamp |

### 2.4 `audit_logs`
Immutable security and administrative event ledger.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT AUTO_INCREMENT | PRIMARY KEY | Audit event identifier |
| `user_id` | INT | NULL | User who triggered the action |
| `user_name` | VARCHAR(100) | NULL | Name snapshot at time of event |
| `user_role` | VARCHAR(20) | NULL | Role snapshot at time of event |
| `action` | VARCHAR(100) | NOT NULL | Action code (e.g., PROFILE_UPDATE, HOD_RESET_PWD) |
| `details` | TEXT | NULL | Contextual information (no plaintext passwords/tokens) |
| `ip_address` | VARCHAR(45) | NULL | Client IP address |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Timestamp of action |

---

## 3. Security & Integrity Guarantees

1. **Foreign Key Cascades:** `branch_id` in `users` uses `ON DELETE SET NULL`. Foreign keys in `notices` use `ON DELETE RESTRICT` to protect audit trails.
2. **Password Hashing:** Passwords are never stored in plain text. Hashing is performed with `bcryptjs` with salt rounds = 10.
3. **Session Invalidation:** Updating passwords increments `token_version`. The auth middleware compares the token version in the JWT with the live database record.
4. **Email Uniqueness:** The `email` column enforces a strict `UNIQUE` constraint preventing duplicate registrations.
