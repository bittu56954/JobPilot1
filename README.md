# JobPilot AI - Multi-Platform Autonomous Job Application Engine

JobPilot AI is a production-grade full-stack MERN application designed to automate, track, and score job applications across platforms like LinkedIn, Naukri, and modern ATS engines (Greenhouse, Lever, Ashby, Workable, BambooHR, Automattic, Jobvite, SmartRecruiters).

---

## 📁 Project Structure

```
JobPilot-AI/
│
├── frontend/                     # React 19 + Vite + Tailwind CSS Single Page Application
│   ├── public/                   # Static assets & SVG icons
│   ├── src/
│   │   ├── assets/               # Visual assets & illustrations
│   │   ├── components/           # UI components
│   │   │   └── layout/           # Navbar, Sidebar, AppLayout, PageHeader
│   │   ├── pages/                # Route views (Dashboard, Jobs, AutoApply, Resumes, etc.)
│   │   ├── layouts/              # Shared layout wrappers
│   │   ├── hooks/                # Custom React hooks
│   │   ├── services/             # Axios API client & endpoints
│   │   ├── redux/                # State management store & slices
│   │   ├── context/              # Auth & Toast context providers
│   │   ├── utils/                # Frontend helper utilities
│   │   ├── routes/               # Route guards (ProtectedRoute)
│   │   ├── styles/               # Styling configuration
│   │   ├── App.jsx               # Application root component
│   │   └── main.jsx              # React DOM entry point
│   ├── dist/                     # Production build output
│   ├── package.json              # Frontend dependencies and scripts
│   ├── vite.config.js            # Vite configuration & backend proxy
│   └── .env.example              # Sample frontend environment variables
│
├── backend/                      # Express 5 REST API & Automation Engine
│   ├── src/
│   │   ├── config/               # Database, Stripe, and environment validators
│   │   ├── controllers/          # Endpoint controllers (auth, jobs, matching, resumes, etc.)
│   │   ├── models/               # Mongoose data schemas (User, Job, Application, Resume, etc.)
│   │   ├── routes/               # Modular Express routes
│   │   ├── middleware/           # Authentication, error handling, file uploads
│   │   ├── services/             # Core business logic (AI matching, ATS connectors)
│   │   ├── workers/              # Background queues & schedulers
│   │   ├── schedulers/           # Centralized scheduler exports
│   │   ├── utils/                # Cryptography & AES-256 helpers
│   │   ├── app.js                # Express app configuration, SPA serving & middleware
│   │   └── server.js             # Server bootstrapper, graceful shutdown & DB connection
│   ├── tests/                    # Backend regression, security & ATS integration tests
│   ├── uploads/                  # Secure resume storage directory
│   ├── scratch/                  # Automation logs, diagnostics & browser profiles
│   ├── package.json              # Backend dependencies and scripts
│   └── .env.example              # Sample backend environment variables
│
├── package.json                  # Root orchestration package.json
├── .gitignore                    # Project-wide git ignore rules
├── .env.example                  # Root template for full-stack environments
└── README.md                     # Documentation & setup guide
```

---

## 🔒 Security & Environment Architecture

All credentials, database keys, secrets, and private tokens are strictly quarantined to the backend runtime. The frontend Vite bundle only receives non-sensitive flags prefixed with `VITE_`.

### Secret Segregation Matrix

| Credential / Variable | Backend (`backend/.env`) | Frontend (`frontend/.env`) | Client Exposed |
| :--- | :--- | :--- | :--- |
| `MONGODB_URI` | ✅ Required | ❌ Never | ❌ No |
| `JWT_SECRET` | ✅ Required (≥32 chars) | ❌ Never | ❌ No |
| `ENCRYPTION_KEY` | ✅ Required (32 bytes) | ❌ Never | ❌ No |
| `STRIPE_SECRET_KEY` | ✅ Required if billing enabled | ❌ Never | ❌ No |
| `STRIPE_WEBHOOK_SECRET`| ✅ Required if billing enabled | ❌ Never | ❌ No |
| `ATS Partner API Keys` | ✅ Required for partner sync | ❌ Never | ❌ No |
| `NAUKRI_PASSWORD` | ✅ Stored/encrypted on backend | ❌ Never | ❌ No |
| `VITE_API_BASE_URL` | ❌ N/A | ✅ `/api` or API URL | Bundled into client JS |

### Environment Setup

1. **Backend Environment** (`backend/.env`):
   ```bash
   cp backend/.env.example backend/.env
   ```
   Fill in your `MONGODB_URI`, generated `JWT_SECRET`, `CLIENT_URL`, etc.

2. **Frontend Environment** (`frontend/.env`):
   ```bash
   cp frontend/.env.example frontend/.env
   ```
   In unified production or local dev, set `VITE_API_BASE_URL=/api`.

---

## 💻 Local Development Setup (Windows PowerShell)

### 1. Install Dependencies
Run from the root directory:
```powershell
npm run install:all
```
Or individually:
```powershell
npm install
npm --prefix frontend install
npm --prefix backend install
```

### 2. Start Development Servers
```powershell
npm run dev
```
- **Frontend SPA**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000`
- Vite dev server proxies `/api` calls directly to `http://127.0.0.1:5000`.

---

## 🧪 Testing Suite (PowerShell Commands)

JobPilot AI enforces strict separation between offline unit/mock tests and live external network integrations:

### 1. Security, Authorization & Regression Tests (Offline / Mocked)
```powershell
npm --prefix backend run test:security
```
Verifies 14 core requirements: JWT verification, AES-256 encryption, multi-tenant user isolation, resume authorization, 75%/80% match scoring boundaries, duplicate prevention, and idempotent worker restart.

### 2. Universal ATS Integration Test (Offline / Mock Mode)
```powershell
npm --prefix backend run test:universal-ats
```
Tests ATS platform detection (Greenhouse, Lever, Ashby, Workable, Workday, SmartRecruiters, iCIMS, Automattic), secret extraction logic, and application payload serialization across all 8 supported ATS engines without sending external network traffic.

### 3. Live External Greenhouse Integration Test (Outbound Internet Required)
```powershell
node -e "const GreenhouseConnector = require('./backend/src/services/providers/GreenhouseConnector'); const gh = new GreenhouseConnector(); gh.validateBoardToken('stripe').then(r => console.log('Live Greenhouse validation:', r)).catch(e => console.error(e));"
```
Performs a live network call against the official Greenhouse Public Job Board API (`https://boards-api.greenhouse.io/v1/boards/stripe/jobs`). Verifies real board resolution and returns live active job counts (e.g. >700 active positions).

### 4. Live Naukri Browser Automation & Diagnostics (Desktop Environment)
```powershell
npm --prefix backend run test:naukri
```
Runs 26 automated checks verifying Chromium process launch, anti-detection stealth profiles, hardware-accelerated viewport rendering, login state detection, timeout diagnostics, anti-bot/CAPTCHA gates, and strict anti-fabrication submission guards.

---

## 🚢 Production Deployment

### Option A: Unified Full-Stack Node/Express Deployment (Recommended)
In this architecture, the Express server serves both the REST API and the compiled React SPA static assets (`frontend/dist`), with HTML5 History API fallback for nested client routes (`/applications`, `/jobs`, `/dashboard`, etc.).

#### Step 1: Build the Frontend
```powershell
npm run build
```
Generates production assets in `frontend/dist`.

#### Step 2: Configure Production Environment (`backend/.env`)
```ini
PORT=5000
NODE_ENV=production
CLIENT_URL=https://your-domain.com
COOKIE_DOMAIN=your-domain.com
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/jobpilot_ai?retryWrites=true&w=majority
JWT_SECRET=use_a_secure_random_64_character_hex_string
ENCRYPTION_KEY=use_a_secure_random_32_byte_hex_string
BILLING_ENABLED=false
```

#### Step 3: Start Production Server
```powershell
npm start
```
- Serves API routes on `/api/*`.
- Serves Vite client assets with HTTP caching and gzip/brotli compression.
- Serves `frontend/dist/index.html` for all nested SPA routes upon browser refresh.
- Initiates MongoDB connection pool, recovers interrupted queue tasks, starts the persistent background queue worker, and activates the Asia/Kolkata daily 10:00 AM - 3:00 PM IST background scheduler.
- Listens for `SIGTERM` and `SIGINT` signals for graceful teardown of active workers, HTTP listeners, and database sockets.

---

### Option B: Separate Frontend & Backend Hosting Architecture
For high-scale setups distributing static assets via CDNs (e.g., Vercel, Netlify, Cloudflare Pages, AWS S3/CloudFront) and API workloads via containerized servers (e.g., Render, Railway, AWS ECS, DigitalOcean App Platform):

#### 1. Frontend Hosting (Vercel / Netlify / CloudFront)
- **Root Directory**: `frontend`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variable**:
  ```ini
  VITE_API_BASE_URL=https://api.your-domain.com/api
  ```
- **SPA Rewrites**:
  - *Netlify (`frontend/public/_redirects`)*:
    ```
    /*    /index.html   200
    ```
  - *Vercel (`frontend/vercel.json`)*:
    ```json
    {
      "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
    }
    ```

#### 2. Backend Hosting (Linux / Container / VM)
- **Root Directory**: `backend`
- **Start Command**: `npm start` (`node src/server.js`)
- **Environment Variables**:
  ```ini
  PORT=5000
  NODE_ENV=production
  CLIENT_URL=https://app.your-domain.com
  COOKIE_DOMAIN=.your-domain.com
  MONGODB_URI=mongodb+srv://...
  JWT_SECRET=...
  ENCRYPTION_KEY=...
  ```
- **CORS & Cookie Rules**:
  - `cors` origin is dynamically validated against `CLIENT_URL`.
  - `cookie-parser` issues tokens with `httpOnly: true`, `secure: true`, and `sameSite: 'lax'`.
  - When hosted across subdomains (e.g. `app.your-domain.com` and `api.your-domain.com`), ensure cookies are set on the root domain (`.your-domain.com`).

---

## 🔄 Graceful Shutdown & Recovery Architecture

The backend includes native process supervision:
1. **Interrupt Signals (`SIGTERM`, `SIGINT`)**:
   - Stops the recurring background scheduler from scheduling new runs.
   - Signals active workers to finish their current job step.
   - Closes the HTTP listener to reject new incoming connections.
   - Closes the Mongoose connection pool cleanly.
   - Implements a bounded 10-second forced exit timer to prevent hung node processes.
2. **Crash Recovery (`recoverStaleJobs`)**:
   - On server startup, queries `BackgroundJob` for jobs stranded in `running` status due to a host or container crash.
   - If retries remain (`retryCount < maxRetries`), releases the worker lock and resets status to `queued`.
   - If max retries are exceeded, marks the job as `failed` with descriptive diagnostic metadata.
