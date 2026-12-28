# College Internal Marks Management System (InternalMarks ERP)

A full-stack, production-oriented **College Internal Marks Management System** built with React, Vite, Tailwind CSS, shadcn/ui, Node.js, Express.js, MongoDB, Mongoose, JWT, Zod, Recharts, ExcelJS, and jsPDF.

---

## Key Features

- **Role-Based Authentication**: Secure JWT + bcrypt authentication for **Admin** and **Staff** roles with protected frontend routes and backend RBAC middleware.
- **Student & Academic Management**: Manage Academic Years, Semesters, Students (with duplicate register number prevention scoped per academic year & semester), Subjects, and Staff assignments.
- **Centralized Configurable Calculation Engine**:
  - CIA 1, CIA 2, CIA 3 (max 30 each) → automatically selects **Best 2 of 3** and averages them.
  - Assignment 1 (max 5), Assignment 2 (max 5), Seminar (max 5), Model Exam (max 75).
  - `Raw Total = CIA Average + Assignment 1 + Assignment 2 + Seminar + Model Exam` (max **120**).
  - `Final Internal Mark = (Raw Total / 120) × 25`, rounded half-up to **2 decimal places**.
  - Calculation rules are stored in MongoDB (`Settings`) and editable by Administrators from **Settings & Backup → Assessment Rules** without changing code.
- **Staff Marks Entry Workspace**:
  - Subject-wise spreadsheet entry & Student-wise focused card view.
  - Real-time validation (rejects negative, above-max, and invalid inputs).
  - Debounced **auto-save** with clear per-row and global save status indicators.
  - **Save All**, **Calculate**, and **Final Submit** with confirmation dialog.
  - Complete **Audit History** tracking user, timestamp, old/new values, and reason for change.
- **Analytics Dashboard**: Total Students, Total Subjects, Average Internal, Highest & Lowest marks, Recharts visualizations (Subject-wise comparison, Grade distribution donut, Class performance, Score distribution), filters, search, and tie-aware ranking table.
- **Individual Student Marksheet**: Search by register number with quick suggestions, visual Best-2 CIA selection, step-by-step calculation breakdown, printable layout, and **PDF export (jsPDF)**.
- **Reports & Export**: Subject-wise and Class-wise consolidated reports with **Excel export (ExcelJS)**, **PDF export (jsPDF)**, and print-friendly layouts.
- **Backup & Restore**: Admin-only full JSON database export and restore (`merge` or `replace` mode with automatic current-admin safety preservation).

---

## Project Structure

```
CollegeInternalMarks/
├── package.json              # Root convenience scripts
├── README.md
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── tests/
│   │   └── marksCalculator.test.js
│   └── src/
│       ├── index.js          # Server entry & graceful shutdown
│       ├── app.js            # Express app & security middleware
│       ├── seed.js           # Demo data seeder (idempotent + --reset)
│       ├── config/           # env.js, db.js
│       ├── models/           # 8 Mongoose schemas
│       ├── utils/            # marksCalculator, excelExporter, validators, audit, errors
│       ├── middleware/       # auth (JWT/RBAC), validate (Zod), errorHandler
│       ├── controllers/      # Modular route controllers
│       └── routes/           # Express API routers
└── client/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── App.jsx           # Routing & ProtectedRoute
        ├── main.jsx
        ├── index.css         # White/lavender/blue ERP tokens & print CSS
        ├── lib/              # api, marksCalculator, pdfExporter, utils
        ├── context/          # AuthContext, AcademicContext
        ├── components/
        │   ├── ui/           # shadcn/ui Radix primitives
        │   ├── layout/       # AppShell, Sidebar, TopBar
        │   ├── shared/       # StatCard, EmptyState, ConfirmDialog, CalculationBreakdown...
        │   └── marks/        # AuditHistoryDrawer
        └── pages/            # 11 full API-connected pages
```

---

## Prerequisites

- **Node.js** `>= 18.0.0`
- **npm** `>= 9.0.0`
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string.

---

## Quick Start & Installation

### 1. Install Dependencies

From the project root (`c:\CollegeInternalMarks`):

```bash
npm run install:all
```

Or manually:

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure Environment Variables

**Backend (`server/.env`) — automated secret generation:**

```powershell
npm run env:setup
```

This creates `server/.env` from `server/.env.example` and automatically generates a **512-bit `JWT_SECRET`** locally using Node.js `crypto` (without printing or committing it).

Next, open **`server/.env`** and replace the `MONGODB_URI` placeholder with your **MongoDB Atlas** connection string pointing specifically to the separate **`college_internal_marks`** database:

```env
MONGODB_URI=mongodb+srv://<DB_USERNAME>:<DB_PASSWORD>@<CLUSTER_HOST>/college_internal_marks?retryWrites=true&w=majority
MONGODB_DB_NAME=college_internal_marks
```

> **Note:** Never reuse another project's database. Both `env.js` and `db.js` enforce `college_internal_marks` and abort startup if a different database name is configured.

**Frontend (`client/.env`):**

```powershell
Copy-Item client\.env.example client\.env
```

**Verify Environment & MongoDB Connection:**

```powershell
npm run env:check
```

This confirms `MONGODB_URI`, `MONGODB_DB_NAME`, and `JWT_SECRET` are valid, pings MongoDB, and reports clear diagnostic errors (authentication, DNS, IP allowlist, invalid URI) without exposing credentials.

> `.env` and `.env.*` (except `.env.example`) are ignored by `.gitignore`, `server/.gitignore`, and `client/.gitignore`. Never commit `.env` files to GitHub.

### 3. Seed Demo Data

```bash
npm run seed
```

To wipe and re-seed from scratch:

```bash
npm run seed:reset
```

#### Seeded Demo Accounts

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@college.edu` | `Admin@123` |
| **Staff (CS)** | `priya.nair@college.edu` | `Staff@123` |
| **Staff (CS)** | `arjun.menon@college.edu` | `Staff@123` |
| **Staff (IT)** | `kavitha.rao@college.edu` | `Staff@123` |

### 4. Run Backend and Frontend in Development

Open two terminals:

**Terminal 1 (Backend API — port 5000):**
```bash
npm run dev:server
```

**Terminal 2 (Frontend Vite — port 5173):**
```bash
npm run dev:client
```

Open **http://localhost:5173** in your browser. Vite proxies `/api` requests automatically to `http://localhost:5000`.

### 5. Run Tests & Production Build

**Calculation Engine Unit Tests (Node built-in test runner):**
```bash
npm run test:server
```

**Production Frontend Build:**
```bash
npm run build
```

---

## API Overview

| Module | Base Path | Notes |
|---|---|---|
| Health | `GET /api/health` | Service status check |
| Auth | `/api/auth` | `POST /login`, `GET /me`, `POST /change-password` |
| Staff | `/api/staff` | Admin-only CRUD |
| Academic | `/api/academic` | Years & Semesters CRUD (Admin writes, all auth reads) |
| Students | `/api/students` | CRUD + register lookup + filter metadata |
| Subjects | `/api/subjects` | CRUD + staff assignment & completion metrics |
| Marks | `/api/marks` | Sheet, single entry auto-save, bulk save, calculate, submit, unlock, marksheet |
| Analytics | `/api/analytics` | Dashboard KPIs, charts, rankings |
| Reports | `/api/reports` | Subject & class JSON + ExcelJS `.xlsx` downloads |
| Audit | `/api/audit` | Scoped audit history with filters & diffs |
| Settings | `/api/settings` | Public college info + Admin configurable assessment rules |
| Backup | `/api/backup` | Admin-only stats, JSON export, merge/replace restore |

---

## Design Assumptions

1. **Pure-JS bcrypt (`bcryptjs`)** is used instead of native `bcrypt` so installation succeeds cleanly on Windows without requiring Visual Studio C++ Build Tools.
2. **Draft vs Complete Marks**: When entering drafts, unentered components may be left blank (`null`). Live preview treats missing values as `0` and flags them under `missingComponents` so staff get immediate feedback and a warning before final submission.
3. **Editing Submitted Marks**: By default, assigned staff can edit submitted marks **with a mandatory audit reason** recorded in `AuditLog`. Administrators can turn this off in **Settings & Backup → Institution & Policies**.
4. **Tie-Breaking**: Equal CIA marks select the earlier exam order deterministically (e.g., CIA 1 and CIA 2 before CIA 3), and equal final internal marks share the same competition rank (`1, 2, 2, 4`).
5. **Security**: Never commit `.env` files, database URIs, or JWT secrets. No secrets are stored in frontend code.

