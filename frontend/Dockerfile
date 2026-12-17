# Frontend image: build the React app with Node, then serve the static
# files with nginx. Node is not in the final image.

# ---- Stage 1: build ----
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Stage 2: serve ----
# nginx-unprivileged runs as a non-root user and listens on 8080
# (a non-root process cannot bind to port 80).
FROM nginxinc/nginx-unprivileged:stable-alpine
# Files in /etc/nginx/templates/ go through envsubst at container start:
# ${BACKEND_URL} is replaced with the env var, result goes to conf.d/.
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
# Default = name of the backend service in docker-compose / Kubernetes.
# Override with -e BACKEND_URL=... without rebuilding the image.
ENV BACKEND_URL=http://backend:3000
EXPOSE 8080
