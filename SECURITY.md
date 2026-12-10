# CapGen AI — Security Audit Summary

1. **Authentication & Session Isolation**:
   - Protected routes and API endpoints verify session identity via `requireSessionUser()` (`src/lib/auth.ts`).
   - All project, job, and export queries scope by `userId: user.id` to prevent IDOR.
   - Admin endpoints (`/api/admin/*`) enforce `user.role === "ADMIN"`.

2. **Secret & Credential Hygiene**:
   - `DEEPGRAM_API_KEY`, `R2_SECRET_ACCESS_KEY`, `DATABASE_URL`, `AUTH_SECRET`, `STRIPE_SECRET_KEY`, and `WORKER_AUTH_SECRET` are strictly server/worker-side and never exposed to client bundles.

3. **Object Storage Security**:
   - Direct-to-R2 signed `PUT` URLs expire in 30 minutes and bind `ContentType` and `ContentLength`.
   - Object keys are strictly prefixed (`users/{userId}/projects/{projectId}/...`) with sanitized filenames (`sanitizeFilename`).
   - Signed `GET` URLs expire in 1–2 hours.

4. **FFmpeg / Worker Safety**:
   - All `ffmpeg` and `ffprobe` invocations use `execFile` / `spawn` with argument arrays (no shell interpolation, preventing command injection).
   - Temporary job directories are isolated per job ID and cleaned up in `finally` blocks.
   - Stale job locks are recovered safely; atomic `updateMany` prevents duplicate job execution and double billing.

5. **Quota & Billing Integrity**:
   - All plan limits (file size, project count, monthly transcription minutes, monthly exports, resolution, watermark) are enforced server-side in `src/lib/entitlements.ts`.
   - Stripe webhooks verify `stripe-signature` using HMAC-SHA256 with `crypto.timingSafeEqual` and a 5-minute replay window.
