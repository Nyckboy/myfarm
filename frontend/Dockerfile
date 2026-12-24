# Stage 1: build the static files with Node
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve them with nginx. Node and node_modules are left behind.
FROM nginxinc/nginx-unprivileged:stable-alpine

# The image replaces ${BACKEND_URL} in the template when the container starts.
ENV BACKEND_URL=http://backend:8000
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

# This image already runs as UID 101 (non-root), so it listens on 8080, not 80.
USER 101
EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
