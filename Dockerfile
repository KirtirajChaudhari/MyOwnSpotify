FROM node:22.22.0-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit
COPY public public
COPY scripts scripts
COPY web web
COPY shared shared
COPY server server
COPY docs/catalogue/starter-manifest.json docs/catalogue/starter-manifest.json
# Fetches and checksums the starter recordings. Needs network at build time.
RUN npm run build && npm prune --omit=dev --ignore-scripts
FROM node:22.22.0-bookworm-slim
WORKDIR /app
COPY --from=build /app/dist dist
COPY --from=build /app/node_modules node_modules
COPY package.json .
COPY server server
COPY shared shared
RUN mkdir /data && chown node /data
USER node
ENV DATA=/data CONTAINER=yes
CMD ["node","server/main.js"]
