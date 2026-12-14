FROM node:22.22.0-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates xvfb xauth libgtk-3-0 libnss3 libasound2 libgbm1 libxss1 libx11-xcb1 libdrm2 libxkbcommon0 libnotify4 libxtst6 fonts-dejavu-core
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit && node node_modules/electron/install.js
COPY public public
COPY scripts scripts
COPY shared shared
COPY web web
COPY server server
COPY desktop desktop
COPY LICENSE THIRD_PARTY_NOTICES.md ./
COPY docs/dependency-licenses.txt docs/dependency-licenses.txt
RUN npm run build && node scripts/desktop.js && chown root:root artifacts/Timbra-*/chrome-sandbox && chmod 4755 artifacts/Timbra-*/chrome-sandbox && tar -C artifacts -czf /tmp/Timbra-linux-x64-unsigned.tar.gz Timbra-0.1.0-linux-x64
USER node
ENV TIMBRA_SMOKE=1
CMD ["xvfb-run","-a","artifacts/Timbra-0.1.0-linux-x64/electron"]
