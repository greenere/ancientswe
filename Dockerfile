FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json server.js ./
COPY scripts/site.js scripts/moderate.js scripts/stats.js ./scripts/
COPY api/guestbook.js api/attendance.js ./api/
COPY db/sqlite.js ./db/
COPY src/i18n/ ./src/i18n/
RUN command -v mountpoint && command -v setpriv
ENV NODE_ENV=production MASE_API_ONLY=1 PORT=8080
EXPOSE 8080
# Refuse to store visitor messages on the ephemeral root filesystem. Only
# directory setup runs as root. The HTTP server and database run as node.
CMD ["sh", "-ec", "mountpoint -q /data && install -d -m 700 -o node -g node /data/mase && exec setpriv --reuid=node --regid=node --init-groups node server.js"]
