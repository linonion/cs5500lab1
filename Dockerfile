FROM node:22-alpine AS backend-build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY shared ./shared
RUN npm run build

FROM node:22-alpine AS frontend-build

WORKDIR /app
COPY client/package.json client/package-lock.json ./client/
RUN npm ci --prefix client
COPY client ./client
COPY shared ./shared
RUN npm run build --prefix client

FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=backend-build /app/dist ./dist
COPY --from=frontend-build /app/client/dist ./dist/public
USER node
EXPOSE 3000
CMD ["sh", "-c", "node dist/scripts/seed-resources.js && node dist/app.js"]
