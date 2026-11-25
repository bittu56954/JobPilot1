# Production Deployment Checklist & Runbook

This guide covers deployment procedures for **Render**, **Railway**, and **AWS (EC2 / ECS)**, including rollbacks and database backup procedures.

---

## 1. Hosting Architecture & Requirements

| Component | Architecture Role | Minimum Specification | Recommended Specification |
| :--- | :--- | :--- | :--- |
| **Node.js Web App** | API + Static Assets Serving | 1 vCPU, 512 MB RAM | 2 vCPUs, 2 GB RAM |
| **Puppeteer Worker** | Browser Automation & ATS Parsing | 1 vCPU, 1 GB RAM | 2 vCPUs, 2 GB RAM |
| **MongoDB Database** | Persistent Document Store | Shared Cluster (M0/M2) | Dedicated Cluster (M10+) |
| **Redis Cache** | Session / Ephemeral Store | Optional in v1.0.0 | Redis 7.x (256 MB) |

> [!IMPORTANT]
> **Single Scheduler Instance Requirement (Condition 3):**
> JobPilot AI's daily recurring scheduler (`backgroundScheduler`) and auto-apply queue worker run as in-process daemons inside `server.js`.
> 
> **Cloud Replica Restriction:**
> - In all cloud container hosts (Render, Railway, AWS ECS, Kubernetes, Docker Swarm), you MUST configure strictly **one backend container replica** (`numInstances: 1` or `replicas: 1`).
> - This restriction prevents duplicate automation ticks, split-brain executions, and duplicate job applications across multiple containers.
> - Verified configuration manifests provided:
>   - `render.yaml`: `numInstances: 1`
>   - `railway.toml`: `numReplicas = 1`
>   - `docker-compose.yml`: `deploy.replicas: 1`
> 
> **Horizontal Scaling Architecture Roadmap:**
> If business throughput requires scaling to multiple web API container replicas in the future, decouple the worker daemon:
> 1. Set environment variable `DISABLE_IN_PROCESS_SCHEDULER=true` on web API instances.
> 2. Spin up a single dedicated worker container (`node backend/src/workers/backgroundScheduler.js`).
> 3. Or deploy distributed locking via Redis (e.g. Redlock with `REDIS_URL`) or MongoDB atomic lease locking (`findOneAndUpdate` with TTL) before invoking `scheduler.tickScheduler()`.

---

## 2. Cloud Platform Deployment Checklist

### Option A: Render (Web Service + Static or Integrated)

1. **Create Render Web Service**:
   - Environment: `Node`
   - Build Command: `npm install && npm --prefix frontend install && npm --prefix frontend run build && npm --prefix backend install --omit=dev`
   - Start Command: `node backend/src/server.js`
2. **Configure Environment Variables**:
   - `NODE_ENV=production`
   - `PORT=5000` (or leave default, Render sets `PORT`)
   - `CLIENT_URL=https://your-app-name.onrender.com`
   - `COOKIE_DOMAIN=your-app-name.onrender.com`
   - `MONGODB_URI=mongodb+srv://...`
   - `JWT_SECRET=<64-char-random-hex>`
   - `BILLING_ENABLED=false`
   - `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=false`
3. **Health Check Path**:
   - Set `/api/health` as the HTTP Health Check endpoint.

### Option B: Railway

1. **Connect Repository**:
   - Link GitHub repository to a new Railway Project.
2. **Build & Deploy Configuration**:
   - Nixpacks or Dockerfile will detect Node.js.
   - Set Custom Build Command: `npm run postinstall && npm run build`
   - Set Custom Start Command: `node backend/src/server.js`
3. **Configure Environment Variables**:
   - Add all variables from the [Required Environment Variables](#3-required-environment-variables) section in the Railway dashboard.
4. **Deploy Service**:
   - Trigger deployment and inspect build logs to ensure `frontend/dist` is generated and MongoDB connects cleanly.

### Option C: AWS (Elastic Beanstalk / EC2 / ECS)

1. **EC2 Ubuntu 22.04 LTS Setup**:
   - Install Node.js 20 LTS via NodeSource.
   - Install Puppeteer dependencies: `sudo apt-get install -y libgbm1 libnss3 ...` (see [LINUX_PUPPETEER_DEPENDENCIES.md](file:///c:/Users/Admin/OneDrive/Desktop/LEARN%20TRAINING/MERN%20PROJECT%201%20MONTH/Tranding%20Project/docs/LINUX_PUPPETEER_DEPENDENCIES.md)).
2. **Clone & Build**:
   ```bash
   git clone <repo_url> /var/www/jobpilot
   cd /var/www/jobpilot
   npm install
   npm run build
   ```
3. **Process Manager (PM2)**:
   - Start single instance:
     ```bash
     pm2 start backend/src/server.js --name "jobpilot-prod" -i 1
     pm2 save
     pm2 startup
     ```
4. **Nginx Reverse Proxy & SSL**:
   - Proxy incoming requests on port 80/443 to `http://127.0.0.1:5000`.
   - Enable Certbot Let's Encrypt SSL.

---

## 3. Required Environment Variables

| Variable | Required | Production Value / Description | Example |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes | Must be `production` | `production` |
| `PORT` | Yes | Listening port | `5000` |
| `CLIENT_URL` | Yes | Public HTTPS URL of the application | `https://jobpilot.yourdomain.com` |
| `COOKIE_DOMAIN` | Optional | Domain for auth cookies | `jobpilot.yourdomain.com` |
| `MONGODB_URI` | Yes | MongoDB Atlas replica connection URI | `mongodb+srv://...` |
| `JWT_SECRET` | Yes | High-entropy secret (>=32 characters) | `openssl rand -hex 32` |
| `BILLING_ENABLED` | Yes | Master switch for monetization | `false` |
| `AI_PROVIDER` | Yes | Active AI parsing provider | `mock_semantic` or `openai` |
| `HEADLESS` | Yes | Browser headless execution | `true` |
| `UPLOAD_DIR` | Yes | Local resume storage directory | `./uploads` |
| `MAX_RESUME_SIZE_MB`| Yes | Maximum resume file size limit | `5` |

---

## 4. Rollback & Database Backup Instructions

### A. Database Backup (MongoDB Atlas / CLI)

1. **Automated Cloud Backup (Recommended)**:
   - In MongoDB Atlas, enable Continuous Cloud Backups (Point-in-time recovery).
   - Before any production update, create an On-Demand Snapshot in Atlas Console -> **Backup** -> **Take Snapshot**.
2. **Manual CLI Backup (`mongodump`)**:
   ```bash
   mongodump --uri="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/jobpilot_ai" --out="./backups/backup_$(date +%Y%m%d_%H%M%S)"
   ```

### B. Database Restore (`mongorestore`)

To restore the database state:
```bash
mongorestore --uri="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/jobpilot_ai" --drop "./backups/backup_<timestamp>/jobpilot_ai"
```

### C. Application Code Rollback

- **Git / Platform Rollback**:
  - **Render / Railway**: Select the previous deployment commit from the Deployments tab and click **Rollback to this deploy**.
  - **AWS / Bare Metal**:
    ```bash
    git checkout <previous_stable_tag_or_commit>
    npm run build
    pm2 restart jobpilot-prod --update-env
    ```
- **Post-Rollback Health Check**:
  - Run `curl -f https://<your-domain>/api/health` to confirm HTTP 200 and healthy status.

