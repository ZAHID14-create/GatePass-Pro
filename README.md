# GatePass Pro – Visitor Gate Pass Management System (MERN Stack)

**GatePass Pro** is a full-stack web application engineered with **React.js (Vite)**, **Node.js**, **Express.js**, and **MongoDB (Mongoose)**. It streamlines corporate security desk operations, automates purpose-based host assignments, generates unique sequential gate passes, enforces 2-out-of-3 blocked visitor screening, tracks active visitors inside the premises, issues downloadable PDF gate passes and departure slips, manages employee host records, and generates daily visitor audit reports.

---

## 1. Technology Stack

| Component | Technology | Verified Version / Details |
|---|---|---|
| **Frontend** | React.js | React 18.3, React Router DOM, Vite 5.4, FontAwesome 6 |
| **Backend** | Node.js + Express.js | Node.js 24, Express 4.21 |
| **Authentication** | JWT + bcryptjs | Stateless signed bearer tokens (`jsonwebtoken`) & salted password hashing (`bcryptjs`) |
| **Database** | MongoDB + Mongoose | MongoDB 9.0, Mongoose 8.8 |
| **API Architecture** | REST APIs | JWT-protected JSON payloads & `application/pdf` binary streams |
| **PDF Generation** | PDFKit | Dynamic Gate Pass, Exit Pass & A4 Landscape Daily Report PDFs |
| **Cryptography** | Node.js `crypto` | AES-256-GCM (`aes-256-gcm`) for visitor ID proof numbers at rest |

---

## 2. Project Folder Structure

```text
GatePass with GUI/
├── backend/
│   ├── config/
│   │   ├── db.js                       # MongoDB connection with mandatory MONGODB_URI check
│   │   ├── purposeMapping.js           # 11 official purposes, prefixes, and round-robin hosts
│   │   └── seedData.js                 # Idempotent seeding for initial admin, 10 employees & 11 counters
│   ├── controllers/
│   │   ├── adminController.js          # Password-protected demonstration data reset endpoint
│   │   ├── authController.js           # Admin login, session check (/me) & logout endpoints
│   │   ├── blockedVisitorController.js # Blocked visitor list, add, remove handlers
│   │   ├── dashboardController.js      # Real-time KPI summary and today's visitor activity
│   │   ├── employeeController.js       # Employee directory CRUD endpoints
│   │   ├── reportController.js         # Daily report JSON and PDF streaming
│   │   └── visitorController.js        # Registration, exit, inside list, purposes & slip PDFs
│   ├── middleware/
│   │   ├── authMiddleware.js           # JWT verification, revocation check & active admin guard
│   │   └── errorHandler.js             # Centralized HTTP error and 404 handling
│   ├── models/
│   │   ├── Admin.js                    # Mongoose schema for administrator accounts (bcrypt hashed)
│   │   ├── BlockedVisitor.js           # Mongoose schema for barred visitors
│   │   ├── Employee.js                 # Mongoose schema for corporate host employees
│   │   ├── GatePass.js                 # Mongoose schema for issued gate passes
│   │   ├── PassCounter.js              # Per-purpose sequential pass counter schema
│   │   └── Visitor.js                  # Mongoose schema for visitor records
│   ├── routes/
│   │   ├── authRoutes.js               # /api/auth/login, /me, /logout router
│   │   └── gatePassRoutes.js           # Modular Express REST router (/api/*) with requireAuth
│   ├── scripts/
│   │   └── resetAdminCredentials.js    # Interactive CLI to securely create/reset admin password
│   ├── services/
│   │   ├── adminResetService.js        # Pre-reset JSON backup snapshot & collection reset
│   │   ├── authService.js              # Credential verification, login, and token revocation
│   │   ├── gatePassService.js          # Validation, screening, host assignment & CRUD services
│   │   └── pdfService.js               # Server-side PDF document generation (PDFKit)
│   ├── tests/
│   │   └── api.test.js                 # Automated backend & MongoDB integration tests
│   ├── utils/
│   │   ├── dateTimeUtil.js             # Asia/Kolkata date filtering & duration formatting
│   │   ├── idEncryptionUtil.js         # AES-256-GCM ID encryption/decryption utility
│   │   └── jwtUtil.js                  # JWT signing, verification, and server-side revocation
│   ├── .env.example                    # Backend environment variables template
│   ├── package.json
│   └── server.js                       # Express entrypoint
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── admin/ResetConfirmationModal.jsx
│   │   │   ├── auth/ProtectedRoute.jsx
│   │   │   ├── blocked/{AddBlockedModal,RemoveBlockedModal}.jsx
│   │   │   ├── common/Sidebar.jsx
│   │   │   ├── employees/EmployeeFormModal.jsx
│   │   │   ├── exit/{ConfirmVisitorExitModal,ExitApplicationScreen,ExitPassModal}.jsx
│   │   │   └── passes/{AccessDeniedModal,GatePassModal}.jsx
│   │   ├── context/
│   │   │   ├── AuthenticationContext.jsx # JWT session verification, login & logout state
│   │   │   └── GatePassContext.jsx       # Shared application state and route navigation
│   │   ├── hooks/useClock.js           # Live header clock hook
│   │   ├── pages/
│   │   │   ├── BlockedVisitorsPage.jsx
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── EmployeesPage.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   ├── RecordExitPage.jsx
│   │   │   ├── RegisterVisitorPage.jsx
│   │   │   ├── ReportsPage.jsx
│   │   │   └── VisitorsInsidePage.jsx
│   │   ├── services/api.js             # REST API client helper
│   │   ├── styles/style.css            # Application theme and responsive styling
│   │   ├── utils/formatters.js         # Date/time formatting & ID validation metadata
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js                  # Vite dev server with /api proxy to Express
├── .env.example
├── .gitignore
└── README.md
```

---

## 3. Preserved Features & Business Rules

1. **Real-Time Dashboard:**
   - Displays 4 live KPI cards (`Total Visitors Today`, `Currently Inside`, `Visitors Exited Today`, `Total Blocked Visitors`) and today's `Recent Visitor Activity` table (`Asia/Kolkata` date).
2. **Single-Page Visitor Registration:**
   - Validates 10-digit phone numbers and 6 ID proof types (`Aadhaar Card` 12-digit, `PAN Card` `ABCDE1234F`, `Passport`, `Driving Licence`, `Voter ID Card`, `Other Government-Issued Photo ID`).
   - Prevents duplicate active entries (`status = 'INSIDE'`) for the same phone number or ID proof.
   - Encrypts ID proof numbers at rest with **AES-256-GCM** before storing in MongoDB.
   - Automatically generates purpose-prefixed unique sequential pass numbers (`PASS-O001`, `PASS-P001`, etc.) and displays an interactive printable & PDF-downloadable Gate Pass modal.
3. **Automatic Host Assignment & Employee Management:**
   - Automatically assigns hosts across 11 visit purposes backed by 10 seeded corporate employees, preserving alternating round-robin assignment between **Hemanth M** and **Joshua Jebaasir A** for **Project / Work Discussion**.
   - Saved `employeeRef` / `employeeId` persists in each visitor record so dashboard and report queries never alter round-robin state.
   - Includes **Employee Directory** UI for listing, searching, adding, and editing employee host records in MongoDB.
4. **Blocked Visitor Management (2-out-of-3 Screening):**
   - Stacked two-table layout: **Blocked Visitors** (top) and **Visitors List (Entered and Exited Today)** (bottom).
   - Screens incoming registrations against Name (case-insensitive trimmed), Phone Number (exact trimmed), and decrypted ID Proof Number (case-insensitive trimmed); matching 2 of 3 attributes denies registration with HTTP `403` and opens the **Access Denied** modal.
5. **Record Visitor Exit & Departure Slip PDF:**
   - Displays all active visitors inside (`Pass Number`, `Name`, `Phone Number`, `ID Proof`, `ID Proof Number`, `Purpose`, `Action`).
   - Recording exit sets `exitDateTime`, updates status to `EXITED` in both `visitors` and `gatepasses`, calculates net duration, and renders a printable & PDF-downloadable Exit Pass slip.
6. **View Visitors Currently Inside:**
   - Displays all active (`INSIDE`) visitors across all dates with columns: `Name`, `Phone Number`, `Entry Time`, `Floor`, `Room`, `Pass Number`, `Purpose`, plus live search and refresh.
7. **Daily Visitor Report:**
   - Displays 13 audit columns (`Pass Number`, `Name`, `Phone Number`, `ID Proof`, `ID Proof Number`, `Purpose`, `Host Employee`, `Floor Number`, `Room Number`, `Entry Time`, `Exit Time`, `Status`, `Visit Duration`), summary cards, date filter, browser print view, and A4-landscape PDF export.
8. **Exit Application & Password-Protected Reset Application:**
   - **Exit Application:** Displays a full-screen white/blue thank-you view with a 10-second countdown and a `← Back to GatePass Pro` button that works during the countdown and becomes disabled when the timer reaches `0`, without pop-ups or shutting down the server.
   - **Reset Application:** Opens a confirmation modal requiring Administrator User ID, Administrator Password, and an explicit confirmation checkbox. The backend verifies both the authenticated JWT session and matching `bcryptjs`-hashed administrator credentials before saving a JSON database snapshot in `backend/backups/`, clearing `visitors`, `gatepasses`, and `blockedvisitors`, and resetting pass counters to `0` while preserving `admins`, `employees`, and `passcounters`.
9. **Administrator Login Authentication & Protected Routes:**
   - Startup lands on `/login` (`LoginPage.jsx`) displaying `GatePass Pro` / `Visitor Access and Security Management System` with User ID, Password, show/hide toggle, client validation, and credential error handling.
   - All application views (`/dashboard`, `/register`, `/blocked`, `/exit`, `/inside`, `/report`, `/employees`) are guarded by `ProtectedRoute.jsx` and persist authenticated sessions across refreshes via `GET /api/auth/me`.
   - All operational API endpoints and PDF downloads require `Authorization: Bearer <token>`, and logging out revokes the active JWT server-side.

---

## 4. Prerequisites & Environment Setup

1. **Node.js** (v18+ or v24+ verified) and **npm**
2. **MongoDB Server** running locally (default `mongodb://127.0.0.1:27017`)

### Configure Environment Variables

Copy `backend/.env.example` to `backend/.env` and set your configuration values (do **not** commit `.env`):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/gatepass_db
GATEPASS_ID_KEY=replace-with-strong-random-encryption-secret
JWT_SECRET=replace-with-strong-random-jwt-secret
JWT_EXPIRES_IN=8h
ADMIN_USER_ID=admin
ADMIN_PASSWORD=replace-with-strong-initial-admin-password
CORS_ORIGIN=http://localhost:5173
```

`MONGODB_URI`, `GATEPASS_ID_KEY`, and `JWT_SECRET` are mandatory; the backend aborts startup cleanly if any required configuration variable is missing. `ADMIN_USER_ID` and `ADMIN_PASSWORD` are required when seeding the initial administrator account into an empty `admins` collection (passwords are hashed with `bcryptjs` and never stored in plaintext).

### Create or Reset Administrator Password

If you need to set a new administrator password or create an administrator account after initial setup:

```powershell
cd backend
npm run reset-admin
```

The interactive CLI prompts for the Administrator User ID (defaulting to `ADMIN_USER_ID` / `admin`) and a new password (minimum 8 characters, masked input), hashes it with `bcryptjs`, and updates the `admins` collection in MongoDB.

---

## 5. Installation & Running the Application

### Step 1: Install Dependencies

```powershell
cd backend
npm install

cd ..\frontend
npm install
```

### Step 2: Start the Backend Server (Port `5000`)

```powershell
cd backend
npm start
```

Upon startup, Express connects to MongoDB, verifies `GATEPASS_ID_KEY`, and seeds the 10 corporate employees and 11 pass counters if not already present.

### Step 3: Start the React Frontend (Port `5173`)

Open a second terminal window:

```powershell
cd frontend
npm run dev
```

Open your browser and navigate to:

```text
http://localhost:5173
```

*(Alternatively, run `npm run build` inside `frontend/` to generate `frontend/dist/`, which the Express server automatically serves directly at `http://localhost:5000`).*

---

## 6. REST API Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server and MongoDB connection health check |
| `POST` | `/api/auth/login` | Public | Authenticate administrator and issue signed JWT |
| `GET` | `/api/auth/me` | Protected | Validate active JWT and return authenticated admin profile |
| `POST` | `/api/auth/logout` | Protected | Revoke active JWT server-side and end session |
| `GET` | `/api/purposes` | Protected | List all 11 official visit purposes |
| `GET` | `/api/purposes/mappings` | Protected | Purpose-to-host preview metadata |
| `GET` | `/api/dashboard/stats` | Protected | Today's KPI counts and recent visitor activity |
| `POST` | `/api/visitor/check-blocked-step1` | Protected | Name + phone blocked pre-check |
| `POST` | `/api/visitor/register` | Protected | Validate, screen, assign host, encrypt ID & issue pass |
| `GET` | `/api/visitors` | Protected | List visitors (supports `?status=` and `?search=`) |
| `GET` | `/api/visitors/inside` | Protected | All active (`INSIDE`) visitors across dates |
| `GET` | `/api/visitors/exited-today` | Protected | Today's exited visitors eligible for blocking |
| `POST` | `/api/visitor/exit` | Protected | Record departure timestamp and compute visit duration |
| `GET` | `/api/visitor/pdf/:passNumber` | Protected | Download Gate Pass PDF |
| `GET` | `/api/visitor/exit-pdf/:passNumber` | Protected | Download Exit Pass PDF |
| `GET` | `/api/blocked` | Protected | List all blocked visitor records |
| `POST` | `/api/blocked/add` | Protected | Block an exited visitor with mandatory reason |
| `DELETE` | `/api/blocked/remove/:id` | Protected | Remove visitor from blocked list |
| `GET` | `/api/reports/daily` | Protected | 13-column daily visitor report (`?date=YYYY-MM-DD`) |
| `GET` | `/api/reports/daily/pdf` | Protected | Download A4 landscape Daily Visitor Report PDF |
| `GET` | `/api/employees` | Protected | List active host employees |
| `POST` | `/api/employees` | Protected | Create a new employee record |
| `PUT` | `/api/employees/:employeeId` | Protected | Update an existing employee record |
| `POST` | `/api/admin/reset-demonstration-data` | Protected + Creds | Verify admin User ID/password + confirmation, backup & reset |

---

## 7. Automated Testing

Run the backend integration test suite against MongoDB (`gatepass_test_db`):

```powershell
cd backend
npm test
```

Build the React production bundle:

```powershell
cd frontend
npm run build
```
