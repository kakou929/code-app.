FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/donnees PORT=4000
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY data ./data
COPY scripts ./scripts
VOLUME /donnees
EXPOSE 4000
USER node
CMD ["node", "src/server.js"]
