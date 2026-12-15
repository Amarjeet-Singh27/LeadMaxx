FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY . .
RUN npm ci --workspace leadmaxx-frontend --include-workspace-root --no-audit && npx vite build frontend
FROM nginx:alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
