# =========================================================================
# Multi-stage Production Dockerfile for REC Rewa Digital Notice Board
# Compatible with Google Cloud Run, AWS ECS/App Runner, EC2 & Docker Compose
# =========================================================================

# Stage 1: Build Frontend and Backend Bundles
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Build frontend/dist and backend/dist/server.js
RUN npm run build

# Stage 2: Production Execution Environment
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./
RUN npm install --omit=dev

# Copy compiled frontend & backend artifacts and schema
COPY --from=builder /app/frontend/dist ./frontend/dist
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/database ./backend/database
COPY --from=builder /app/backend/package.json ./backend/package.json

# Create persistent runtime storage directory with secure permissions
RUN mkdir -p backend/storage && chown -R node:node /app

USER node

EXPOSE 3000 5000 8080

CMD ["node", "backend/dist/server.js"]
