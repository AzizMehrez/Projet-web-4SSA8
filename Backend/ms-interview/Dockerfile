FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
ENV PORT=8084
ENV CANDIDATE_SERVICE_URL=http://ms-candidate:8081
EXPOSE 8084
CMD ["node", "src/app.js"]
