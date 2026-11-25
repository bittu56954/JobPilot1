# Production Deployment Guide: Linux & Puppeteer Dependencies

This guide details the operating system prerequisites, system libraries, and sandbox execution configurations required for running JobPilot AI's automated agents (Puppeteer, Chromium, Headless Chrome) on Linux environments (Ubuntu/Debian, Alpine, RHEL/Amazon Linux).

---

## 1. Linux Shared Library Prerequisites (Ubuntu / Debian / Docker)

When running Puppeteer on bare Linux virtual machines (AWS EC2, Lightsail) or containerized environments (Render, Railway, Docker, AWS ECS/Fargate), headless Chromium requires shared C++ and X11 system libraries. If these are missing, Chromium crashes with `error while loading shared libraries` or `browser failed to launch`.

### Ubuntu / Debian Package Installation

Run the following apt-get command during server provisioning or include it in your `Dockerfile`:

```bash
sudo apt-get update && sudo apt-get install -y \
  ca-certificates \
  fonts-liberation \
  libasound2 \
  libatk-bridge2.0-0 \
  libatk1.0-0 \
  libc6 \
  libcairo2 \
  libcups2 \
  libdbus-1-3 \
  libexpat1 \
  libfontconfig1 \
  libgbm1 \
  libgcc1 \
  libglib2.0-0 \
  libgtk-3-0 \
  libnspr4 \
  libnss3 \
  libpango-1.0-0 \
  libpangocairo-1.0-0 \
  libstdc++6 \
  libx11-6 \
  libx11-xcb1 \
  libxcb1 \
  libxcomposite1 \
  libxcursor1 \
  libxdamage1 \
  libxext6 \
  libxfixes3 \
  libxi6 \
  libxrandr2 \
  libxrender1 \
  libxss1 \
  libxtst6 \
  lsb-release \
  wget \
  xdg-utils
```

---

## 2. Dockerfile Template for Containerized Deployments

If deploying via container to Render, Railway, AWS ECS, or Fly.io, use this production-hardened multi-stage Dockerfile:

```dockerfile
# ---- Base Stage with Node.js & Chromium Libraries ----
FROM node:20-bullseye-slim AS base

ENV NODE_ENV=production \
    PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=false \
    PUPPETEER_EXECUTABLE_PATH=""

# Install system dependencies for Chromium headless
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-ipafont-gothic \
    fonts-wqy-zenhei \
    fonts-thai-tlwg \
    fonts-kacst \
    fonts-freefont-ttf \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# ---- Build Stage (Frontend) ----
FROM base AS builder
WORKDIR /app
COPY package*.json ./
COPY frontend/package*.json ./frontend/
COPY backend/package*.json ./backend/

RUN npm --prefix frontend install
RUN npm --prefix backend install --omit=dev

COPY frontend ./frontend
RUN npm --prefix frontend run build

# ---- Production Runtime ----
FROM base AS runner
WORKDIR /app

# Copy built frontend assets and backend code
COPY --from=builder /app/frontend/dist ./frontend/dist
COPY backend ./backend
COPY package.json ./

# Expose backend port
EXPOSE 5000

# Set environment
ENV PORT=5000 \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Run backend production server
CMD ["node", "backend/src/server.js"]
```

---

## 3. Puppeteer Launch Flags & Sandbox Considerations

In containerized or cloud environments, Docker containers run without access to standard `/dev/shm` shared memory unless configured, and Linux security prevents standard Chrome sandboxing if running as `root`.

Recommended launch arguments configured in JobPilot AI:

```javascript
const browser = await puppeteer.launch({
  headless: 'new', // or true
  args: [
    '--no-sandbox',                // Necessary in root container environments
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',      // Writes temp files to /tmp instead of /dev/shm (avoids memory crashes)
    '--disable-accelerated-2d-canvas',
    '--no-first-run',
    '--no-zygote',
    '--single-process',             // Optional for low-memory VPS (use cautiously)
    '--disable-gpu'
  ]
});
```

---

## 4. Minimum Compute Requirements for Puppeteer Workers

- **vCPU:** Minimum 1 vCPU (2 vCPUs recommended for concurrent worker execution).
- **RAM:** Minimum 1 GB RAM (2 GB recommended). If running under 1 GB, enable 1–2 GB swap space to prevent kernel OOM (Out Of Memory) kills during Chromium launches.
- **Disk:** At least 2 GB free disk space for Puppeteer browser cache and temporary PDF resume parsing.

