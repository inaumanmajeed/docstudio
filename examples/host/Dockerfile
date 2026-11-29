FROM node:24.20.0-bookworm-slim AS build
WORKDIR /src
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm run host:build

FROM node:24.20.0-bookworm-slim
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    DATA_DIR=/data \
    APP_BUNDLE=/app/app.js \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    XDG_CACHE_HOME=/tmp/cache
WORKDIR /app
COPY --from=build /src/host-dist/ ./
RUN npm install --no-save --omit=dev --ignore-scripts --no-audit --no-fund playwright@1.65.1 \
    && npx playwright install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --no-create-home docstudio \
    && mkdir /data \
    && chown docstudio /data
USER 10001
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:8080/healthz').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "index.mjs"]
