FROM node:22-bookworm-slim

# Install FFmpeg (with libass), FFprobe, and core fonts for accurate subtitle rendering
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    fonts-inter \
    fonts-dejavu-core \
    fonts-liberation \
    fonts-noto-core \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy worker package files and install dependencies
COPY worker/package.json worker/tsconfig.json ./worker/
RUN cd worker && npm install --omit=dev

# Copy Prisma schema and generate client
COPY prisma ./prisma/
RUN cd worker && npx prisma generate --schema=../prisma/schema.prisma

# Copy shared caption engine and worker source
COPY src/lib/caption-engine ./src/lib/caption-engine/
COPY src/lib/plans.ts src/lib/video-retention.ts ./src/lib/
COPY worker/src ./worker/src/

ENV NODE_ENV=production
ENV WORKER_TEMP_DIR=/tmp/capgen-worker

RUN mkdir -p /tmp/capgen-worker

EXPOSE 8080

WORKDIR /app/worker
CMD ["npm", "start"]
