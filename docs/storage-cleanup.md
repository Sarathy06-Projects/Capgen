# Automatic storage cleanup

CapGen stores project assets in the linked Neon Object Storage bucket `uploads` (private, S3-compatible). The Neon production branch is in `aws-us-east-2`; its storage credentials are injected into Neon Functions as `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_REGION`.

The scheduled Neon Function is displayed as `capgen-storage-cleanup`. Its valid Neon slug is `capgenstoragecleanup` because Neon function slugs do not allow hyphens. The `capgen-storage-cleanup-15m` trigger calls `/cleanup` every 15 minutes (`*/15 * * * *`, UTC).

## Retention behavior

- Asset expiry is six hours after the newest database creation timestamp referencing that object key. Database timestamp comparisons use UTC.
- Only project asset keys matching CapGen's `users/<user>/projects/<project>/{original,audio,thumbnails,exports}/<file>` layout are eligible.
- Assets marked permanent, and every asset referenced by an actively processing project, pending transcription/render job, or running transcription/render job are protected.
- A running job older than 30 minutes is reported in structured logs for investigation; its files remain protected.
- The function claims up to 100 unique keys per run with `FOR UPDATE SKIP LOCKED`. Failed rows are retried. Provider SDK retries transient failures, and missing objects count as cleaned.
- Before deletion, the function checks object metadata. If the object is newer than its DB record or its size changed, it resets the six-hour window instead of deleting it.
- Successful deletion marks the cleanup row and asset records deleted, and clears project/render/export storage pointers. Projects, captions, jobs, accounts, and billing records are retained.
- The worker's previous one-minute source-video deletion loop has been removed; it continues to process jobs as before.

## Environment

Neon injects the S3 endpoint, region, and credentials from the `uploads` bucket. The function configuration sets `CAPGEN_STORAGE_BUCKET` to `uploads` (override through `.env.local` only if the configured storage bucket changes). `CAPGEN_CLEANUP_ALERT_WEBHOOK` is optional; when set, a JSON alert is sent after repeated deletion failures. Without it, repeated failures are emitted as structured error logs for the configured log monitor.

## Deploy

The repository's linked branch is `production` (see `.neon`). This project uses Prisma `db push` and has no migration baseline; apply the additive schema change with the existing workflow, then deploy the function and trigger:

```powershell
npx prisma db push
npx prisma generate
neon config plan --env .env.local
neon deploy --env .env.local
neon functions get capgenstoragecleanup --branch production
neon triggers list --output json --branch production
```

Review the plan before applying it. The current config reapplies the existing `hello` function with its same source and settings, in addition to creating the cleanup function and trigger. If the branch does not support Function Triggers, leave the cleanup function deployed and resolve trigger support before enabling a schedule.

To run locally, use `neon dev`; only invoke the scheduled route with a valid local Neon trigger delivery. Do not send a hand-crafted trigger to production: the deployed function verifies Neon's trigger-delivery header.

The isolated branch integration harness is `scripts/storage-cleanup-branch-test.ts`. With `.env.test` pointed at a disposable `storage-cleanup-test-*` branch, run `npx tsx scripts/storage-cleanup-branch-test.ts run` to exercise retention, active/permanent protection, missing-object handling, retries, replacement checks, database pointer updates, and duplicate runs against a mock S3 endpoint. Run `npx tsx scripts/storage-cleanup-branch-test.ts provider-smoke` to verify the Neon bucket's actual upload/head/delete API. The harness refuses to run against any branch whose name does not start with `storage-cleanup-test-`.

## Rollback

Disable the `capgen-storage-cleanup-15m` trigger with `neon triggers disable <trigger-id> --branch production`. Remove the trigger and function declarations from `neon.ts` and deploy the config to stop future runs. Keep the additive database columns and cleanup table during rollback; they do not affect application reads. Objects already deleted are not recreated by disabling the trigger, so use an available storage backup or Neon branch restore if recovery is needed.
