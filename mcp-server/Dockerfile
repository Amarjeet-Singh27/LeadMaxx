FROM node:24-bookworm-slim
WORKDIR /app
COPY . .
RUN npm ci --workspace leadmaxx-mcp-server --include-workspace-root --no-audit
USER node
CMD ["npm","run","mcp"]
