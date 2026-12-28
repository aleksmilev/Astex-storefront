# syntax=docker/dockerfile:1
ARG WEB_PROJECT=astex-web

FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY web/package.json web/package-lock.json ./
RUN npm ci

# ---- dev: source is bind-mounted ----
FROM deps AS dev
EXPOSE 4200
CMD ["npx", "ng", "serve", "--host=0.0.0.0", "--proxy-config=proxy.conf.json"]

FROM deps AS build
ARG WEB_PROJECT
COPY web/ .
RUN npx ng build

# ---- prod ----
FROM node:24-bookworm-slim AS prod
ARG WEB_PROJECT
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist/${WEB_PROJECT}/ ./
USER node
EXPOSE 4000
CMD ["node", "server/server.mjs"]
