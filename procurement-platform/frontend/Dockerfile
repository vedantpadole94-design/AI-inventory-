# ═══════════════════════════════════════════════════════════════════
# FILE: frontend/Dockerfile
# ═══════════════════════════════════════════════════════════════════
# PURPOSE: Multi-stage Docker container build for React Vite frontend
# WHY: Builds optimized static bundle and serves via high-performance Nginx.
# USED BY: docker-compose.yml, Cloud Deployment
# ═══════════════════════════════════════════════════════════════════

# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

# Production serve stage
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html

# Custom nginx config for SPA routing & API proxy
RUN echo 'server { \
    listen 80; \
    location / { \
        root /usr/share/nginx/html; \
        index index.html index.htm; \
        try_files $uri $uri/ /index.html; \
    } \
    location /api/ { \
        proxy_pass http://backend:8000/api/; \
        proxy_set_header Host $host; \
        proxy_set_header X-Real-IP $remote_addr; \
    } \
    location /static/ { \
        proxy_pass http://backend:8000/static/; \
    } \
}' > /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
