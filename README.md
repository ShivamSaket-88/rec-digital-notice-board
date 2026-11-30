# REC Rewa – Digital Notice Board Portal

A secure, production-grade, modular Digital Notice Board and Document Repository for **Rewa Engineering College, Rewa (M.P.)** (Govt. Autonomous Institution, Estd. 1964).

---

## 🏛️ Architecture & Clean Modular Directory Structure

```text
rec-rewa-notice-board/
│
├── frontend/                        # React SPA (Vite + Tailwind CSS + TypeScript)
│   ├── public/                      # Static assets (official logo, favicons)
│   │   ├── rec-logo.png
│   │   ├── rec-logo.svg
│   │   └── favicon.ico
│   ├── src/
│   │   ├── assets/                  # High-resolution logos & illustrations
│   │   ├── components/
│   │   │   ├── common/              # Reusable UI widgets (RecRewaLogo, SetupGuideModal)
│   │   │   ├── layout/              # Structural components (Header, Footer)
│   │   │   ├── notices/             # Notice cards, filters & PDF preview
│   │   │   └── forms/               # Login, notice forms, HOD management & password forms
│   │   ├── pages/
│   │   │   ├── public/              # Public Notice Board page
│   │   │   ├── auth/                # Staff & faculty authentication page
│   │   │   ├── principal/           # Principal super-administrator dashboard
│   │   │   ├── hod/                 # Department Head management dashboard
│   │   │   └── profile/             # Self-service profile & password management
│   │   ├── services/                # Axios REST API services (api, authService, noticeService, userService)
│   │   ├── hooks/                   # Custom hooks (useAuth, useNotices)
│   │   ├── context/                 # AuthContext & React state management
│   │   ├── utils/                   # Date & text formatters
│   │   ├── styles/                  # Tailwind stylesheet
│   │   ├── App.tsx                  # Root frontend application
│   │   └── main.tsx                 # Client bootstrap
│   ├── .env.example                 # Frontend environment variables template
│   ├── .gitignore                   # Frontend gitignore rules
│   ├── index.html                   # HTML entry point with metadata
│   ├── package.json                 # Independent frontend package manifest
│   ├── tsconfig.json                # Frontend TypeScript configuration
│   └── vite.config.ts               # Standalone Vite configuration & dev proxy
│
├── backend/                         # Express.js REST API & Business Logic
│   ├── src/
│   │   ├── config/                  # Database manager & environment configs (database.ts, appConfig.ts)
│   │   ├── controllers/             # Request handlers (authController, noticeController, metaController)
│   │   ├── routes/                  # Express routers (authRoutes, profileRoutes, principalRoutes, noticeRoutes)
│   │   ├── models/                  # Domain types and database schemas
│   │   ├── middleware/              # JWT auth, RBAC permissions, rate limiters & error handlers
│   │   ├── services/                # Storage service (local filesystem / AWS S3)
│   │   ├── validators/              # Email, password & notice input validation
│   │   ├── utils/                   # Logger & standard API response formatters
│   │   ├── jobs/                    # Orphaned file cleanup & expired notice maintenance
│   │   ├── app.ts                   # Express application setup
│   │   └── server.ts                # Server listener entry point
│   ├── database/
│   │   ├── schema.sql               # Production MySQL 8.0 schema
│   │   ├── migrations/              # Incremental SQL migrations
│   │   └── seeds/                   # Seed data (5 engineering departments)
│   ├── scripts/
│   │   ├── initializePrincipal.ts   # Safe CLI setup (does NOT overwrite existing password)
│   │   └── resetUserPassword.ts     # CLI tool for password resets
│   ├── storage/                     # Local PDF document storage
│   │   └── .gitkeep
│   ├── tests/
│   │   └── api.test.ts              # Automated backend test suite
│   ├── .env.example                 # Backend environment configuration template
│   ├── .gitignore                   # Backend gitignore rules
│   ├── package.json                 # Independent backend package manifest
│   └── tsconfig.json                # Backend TypeScript configuration
│
├── docs/                            # Comprehensive System Documentation
│   ├── API.md                       # Full REST API endpoint reference
│   ├── DATABASE.md                  # Database entity diagrams and table schemas
│   └── DEPLOYMENT.md                # Local setup and AWS production deployment guide
│
├── .gitignore                       # Root gitignore
├── package.json                     # Root orchestrator package.json
└── README.md                        # Master project guide
```

---

## 🚀 Running the Project

### 1. Root Workspace (Integrated Fullstack Dev)
From the repository root:
```bash
# Install dependencies
npm install

# Start both frontend & backend concurrently (Vite dev server + Express backend)
npm run dev

# Run automated tests
npm run test

# Build production bundle
npm run build
```

### 2. Standalone Backend
```bash
cd backend
npm install
npm run dev
# Backend runs on http://localhost:5000 (Health check: http://localhost:5000/api/health)
```

### 3. Standalone Frontend
```bash
cd frontend
npm install
npm run dev
# Frontend runs on http://localhost:3000 and proxies /api requests to backend
```

---

## 🔐 Credentials & Default Configuration

- **Super Administrator (Principal):**
  - **Email:** `admin@recrewa.ac.in`
  - **Password:** `Admin@rewa200026`
  - **Name:** Prof. (Dr.) Rajendra Prasad Tiwari

- **Engineering Departments (Branches):**
  1. `CSE` – Computer Science and Engineering
  2. `EC` – Electronics and Communication Engineering
  3. `EE` – Electrical Engineering
  4. `CE` – Civil Engineering
  5. `ME` – Mechanical Engineering

---

## 🛡️ Role-Based Access Control (RBAC)

### 1. Principal (Super Administrator)
- View and update own profile (name, email, password).
- View all HOD accounts and their assigned engineering branches.
- Update any HOD's name, email, and assigned branch (branch reassignments take immediate effect).
- Reset any HOD's password with a temporary password (flags user to change password at next login).
- Activate or deactivate any HOD account (deactivated accounts cannot log in or publish notices).
- Full college-wide notice management (publish, edit, delete, publish scope: Public / Internal).

### 2. Head of Department (HOD)
- View own profile and account details.
- Update own name, email, and password (requires current password).
- Publish, update, and delete notices **strictly for their own assigned branch**.
- Cannot alter other HODs, change assigned branch, or access Principal-only features.

### 3. Public Audience (Students / Visitors)
- View only **PUBLISHED** notices marked as **PUBLIC**.
- Search notices by keyword, filter by department or category.
- View and download attached official circular PDF files (max 10MB).
