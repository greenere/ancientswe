FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY server.js ./
COPY scripts/site.js ./scripts/
COPY api/guestbook.js ./api/
USER node
ENV NODE_ENV=production MASE_API_ONLY=1 PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
