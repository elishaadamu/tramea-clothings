FROM node:22-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/worker/package.json ./apps/worker/
COPY packages/ ./packages/
RUN npm ci --omit=dev
COPY apps/worker/ ./apps/worker/
CMD ["npm", "--workspace", "@tramea/worker", "run", "start"]
