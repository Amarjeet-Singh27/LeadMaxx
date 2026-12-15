FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY --chown=node:node . .
RUN npm ci --no-audit && npm run generate && npm run check
USER node
CMD ["npm","run","api"]
