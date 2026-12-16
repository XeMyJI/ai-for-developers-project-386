FROM node:22.24.0-bookworm-slim

WORKDIR /app

ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

COPY package.json package-lock.json ./
COPY spec/package.json spec/package.json
COPY server/package.json server/package.json
COPY web/package.json web/package.json

RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "server/src/index.ts"]
