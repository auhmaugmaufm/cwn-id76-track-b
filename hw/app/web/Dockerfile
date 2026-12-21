FROM node:22-bookworm-slim
ENV NEXT_TELEMETRY_DISABLED=1 TZ=Asia/Bangkok
WORKDIR /app
# build context = hw/app (docker-compose.yml)
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
# DESIGN §6.1: one prefix regex for web + mock · lib/text.ts reads process.cwd()/../shared = /shared
COPY shared /shared
COPY web/ ./
RUN npm run build && chown -R node:node /app/.next
USER node
EXPOSE 3430
CMD ["npm","start"]
