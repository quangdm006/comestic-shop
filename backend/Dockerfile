# Backend image: 3 stages so the final image has no TypeScript compiler,
# no devDependencies and no source .ts files.

# ---- Stage 1: compile TypeScript -> dist/ ----
FROM node:26-alpine AS build
WORKDIR /app
# Copy only package files first: this layer (npm ci) stays cached
# until dependencies change, so code-only changes rebuild fast.
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY seed ./seed
RUN npm run build

# ---- Stage 2: production dependencies only ----
FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---- Stage 3: runtime ----
FROM node:26-alpine
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app
# Files stay owned by root, so the app (running as "node") can read
# but not modify its own code.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
# Needed by "npm run migrate" (run as a separate Job, not at startup).
COPY migrations ./migrations

# Non-root user that already exists in the official node image (uid 1000).
USER node
EXPOSE 3000
# Run node directly (not "npm start") so node is PID 1 and receives
# SIGTERM from Kubernetes -> graceful shutdown in src/server.ts works.
CMD ["node", "dist/src/server.js"]
