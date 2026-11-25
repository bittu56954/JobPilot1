FROM node:20-bullseye-slim

# Install latest Chromium and required dependencies for headless automation
RUN apt-get update \
    && apt-get install -y wget gnupg ca-certificates procps libxss1 libnss3 libasound2 libatk-bridge2.0-0 libgtk-3-0 libgbm1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
COPY backend/package*.json ./backend/

RUN npm install --prefix backend --omit=dev

COPY . .

EXPOSE 5000

ENV NODE_ENV=production
ENV PORT=5000
ENV HEADLESS=true

CMD ["node", "backend/src/server.js"]

