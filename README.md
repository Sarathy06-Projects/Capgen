# CapGen AI — Video Caption Generator & Studio Editor

Production-ready SaaS platform for AI-powered video transcription, synchronized caption generation, real-time studio editing, and FFmpeg/libass video rendering.

## Architecture

- **Frontend & API**: Next.js (App Router, TypeScript, Tailwind CSS) — hosted on **Vercel**
- **Database**: **Neon PostgreSQL** with **Prisma ORM**
- **Authentication**: NextAuth v5 (Google OAuth + Email/Password credentials)
- **Object Storage**: **Cloudflare R2** with direct-to-R2 signed upload & download URLs
- **Speech Recognition**: **Deepgram Nova-2** (word-level timestamps, language detection, punctuation, diarization)
- **Video Processing Worker**: Containerized Node.js + **FFmpeg / FFprobe / libass** worker (`worker/`)

## Quick Start (Local Development)

1. **Configure Environment Variables**:
   Copy `.env.example` to `.env` and fill in your credentials:
   - `DATABASE_URL` and `DIRECT_URL` (Neon PostgreSQL)
   - `AUTH_SECRET` (`openssl rand -base64 32`)
   - `AUTH_GOOGLE_ID` & `AUTH_GOOGLE_SECRET` (Google Cloud Console OAuth 2.0)
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` (Cloudflare R2)
   - `DEEPGRAM_API_KEY` (Deepgram Console)
   - `WORKER_AUTH_SECRET`

2. **Initialize Database & Seed Presets**:
   ```bash
   npm install
   npx prisma db push
   npm run db:seed
   ```

3. **Run Next.js App**:
   ```bash
   npm run dev
   ```

4. **Run the FFmpeg Processing Worker** (requires FFmpeg + FFprobe installed locally or via Docker):
   ```bash
   cd worker
   npm install
   npm run dev
   ```
   Keep the worker running: it processes jobs and deletes uploaded source videos after their six-hour retention period (checked once per minute).

## Cloudflare R2 CORS Configuration

Because uploads go directly from the browser to Cloudflare R2 using signed `PUT` URLs, configure CORS on your R2 bucket:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://your-domain.vercel.app"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["Content-Type", "Content-Length"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

## Vercel Deployment (Frontend + Serverless API)

1. Push the repository to GitHub/GitLab.
2. Import into Vercel.
3. Add all environment variables from `.env.example`.
4. Set Build Command: `npx prisma generate && npm run build`.
5. Add Google OAuth Authorized Redirect URI: `https://your-domain.vercel.app/api/auth/callback/google`.

## Containerized Worker Deployment (Fly.io / Railway / Cloud Run / ECS)

Build from the repository root so the worker shares `prisma/schema.prisma` and `src/lib/caption-engine/`:

```bash
docker build -f worker/Dockerfile -t capgen-worker .
```

Set the same `DATABASE_URL`, `R2_*`, `DEEPGRAM_API_KEY`, and `WORKER_AUTH_SECRET` environment variables on the container service. Allocate at least 2 vCPU and 2–4 GB RAM for smooth 1080p FFmpeg H.264 + libass encoding.
