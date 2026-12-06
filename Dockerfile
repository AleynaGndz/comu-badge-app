# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
ENV DOCKER_BUILD=1
RUN npm run lint:backend && npm run typecheck:backend && npm run test:backend
# Compilation imports server modules. Use placeholders, never production secrets.
RUN SUPABASE_URL=https://docker-build.invalid \
    SUPABASE_SERVICE_ROLE_KEY=docker-build-placeholder-not-a-secret \
    npm run build

FROM base AS runner
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
RUN mkdir -p .next/cache && chown node:node .next/cache
USER node
EXPOSE 3000
# This unauthenticated probe exercises the server without querying the database.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/auth/me',{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.status===401?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
