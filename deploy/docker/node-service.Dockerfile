# Единый Dockerfile для всех Node.js-сервисов монорепозитория.
# Сборка: docker build -f deploy/docker/node-service.Dockerfile --build-arg SERVICE_PATH=services/catalog-service -t newzello/catalog-service .

FROM node:22-alpine AS build
ARG SERVICE_PATH
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
# package.json всех пакетов нужны, чтобы npm ci сверился с package-lock.json
COPY packages/shared/package.json packages/shared/
COPY services/auth-service/package.json services/auth-service/
COPY services/catalog-service/package.json services/catalog-service/
COPY services/subscription-service/package.json services/subscription-service/
COPY services/billing-service/package.json services/billing-service/
COPY gateway/package.json gateway/
COPY client/package.json client/
RUN npm ci --workspace packages/shared --workspace ${SERVICE_PATH} --include-workspace-root=false
COPY packages/shared packages/shared
COPY ${SERVICE_PATH} ${SERVICE_PATH}
RUN npm run build -w packages/shared && npm run build -w ${SERVICE_PATH} \
 && npm prune --omit=dev --workspace packages/shared --workspace ${SERVICE_PATH}

FROM node:22-alpine AS runtime
ARG SERVICE_PATH
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/${SERVICE_PATH}/package.json ./service/package.json
COPY --from=build /app/${SERVICE_PATH}/dist ./service/dist
USER node
WORKDIR /app/service
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=3s CMD wget -qO- http://127.0.0.1:${PORT:-4000}/healthz || exit 1
CMD ["node", "dist/index.js"]
