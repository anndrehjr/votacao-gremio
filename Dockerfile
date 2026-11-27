FROM node:22-alpine AS dependencias
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:22-alpine AS compilacao
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=dependencias /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS producao
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
COPY --from=compilacao /app/public ./public
COPY --from=compilacao --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=dependencias --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=compilacao --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=compilacao --chown=nextjs:nodejs /app/scripts ./scripts
USER nextjs
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrar.mjs && node server.js"]
