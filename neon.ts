import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Declare your Neon services here
  preview: {
    realtime: true,
  },
  auth: true,
  aiGateway: true,
  functions: {
    hello: { name: "Hello World", source: "./hello.ts" },
    capgenstoragecleanup: {
      name: "capgen-storage-cleanup",
      source: "./neon-functions/capgen-storage-cleanup/index.ts",
      env: {
        CAPGEN_STORAGE_BUCKET: {
          value: process.env.CAPGEN_STORAGE_BUCKET ?? "uploads",
          required: true,
        },
        CAPGEN_CLEANUP_ALERT_WEBHOOK: {
          value: process.env.CAPGEN_CLEANUP_ALERT_WEBHOOK,
          required: false,
        },
      },
    },
  },
  buckets: {
    // "private" is the default; use "public_read" for anonymous reads
    uploads: { access: "private" },
  },
  triggers: {
    "capgen-storage-cleanup-15m": {
      type: "schedule",
      function: "capgenstoragecleanup",
      cron: "*/15 * * * *",
      functionPath: "/cleanup",
      enabled: true,
    },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
