# Stage 1: build the static files with Node
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve them with nginx. Node and node_modules are left behind.
# Official image, rebuilt often. "slim" leaves out the modules we don't use.
FROM nginx:1.30.9-alpine-slim

# Install the security fixes released since the image was built.
RUN apk upgrade --no-cache

# Let nginx run as non-root: no "user" directive, and it must own the files it writes.
RUN sed -i -e '/^user /d' -e 's#/run/nginx.pid#/tmp/nginx.pid#' /etc/nginx/nginx.conf \
    && chown -R 101:101 /etc/nginx/conf.d /var/cache/nginx

# The image replaces ${BACKEND_URL} in the template when the container starts.
ENV BACKEND_URL=http://backend:8000
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

# UID 101 is the nginx user. A non-root user can't count on port 80, so we use 8080.
USER 101
EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
