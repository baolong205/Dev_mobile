FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
COPY scripts ./scripts
# Ảnh sản phẩm + ảnh nền cảm biến (/media) và bản web của app (trang chủ)
COPY media ./media
COPY web-app ./web-app
USER node
EXPOSE 3000
# /api/health trả 503 khi MQTT/MongoDB chưa sẵn sàng; healthcheck chỉ coi 200 là khỏe.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "src/server.js"]
