import { NextResponse } from "next/server";
import { z } from "zod";
import type { ProjectStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { assertCanCreateProject, getUserEntitlementSummary } from "@/lib/entitlements";
import { buildR2Key, createSignedUploadUrl, isR2Configured, createSignedDownloadUrl } from "@/lib/r2";
import { getDefaultCaptionConfig } from "@/lib/caption-engine";
import { checkRateLimit } from "@/lib/rate-limit";
import { serializeProject } from "@/lib/serialization";

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);

const createProjectSchema = z.object({
  title: z.string().trim().min(1).max(120),
  filename: z.string().trim().min(1).max(200),
  mimeType: z.string().trim(),
  fileSizeBytes: z.number().int().positive(),
  durationSeconds: z.number().positive().max(43_200).optional(),
  language: z.string().trim().min(2).max(16).default("en"),
  autoDetectLanguage: z.boolean().default(true),
});

export async function GET(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status");

  const where = {
    userId: user.id,
    ...(statusFilter && statusFilter !== "all"
      ? statusFilter === "processing"
        ? {
            status: {
              in: [
                "pending",
                "uploading",
                "uploaded",
                "extracting_audio",
                "transcribing",
                "generating_captions",
                "rendering",
              ] satisfies ProjectStatus[],
            },
          }
        : { status: statusFilter as never }
      : {}),
  };

  const [projects, summary] = await Promise.all([
    prisma.project.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: {
        _count: {
          select: { captionGroups: true, exports: true },
        },
      },
    }),
    getUserEntitlementSummary(user.id),
  ]);

  const enriched = await Promise.all(
    projects.map(async (p) => {
      let thumbnailUrl: string | null = null;
      if (p.thumbnailKey && isR2Configured()) {
        try {
          thumbnailUrl = await createSignedDownloadUrl({
            key: p.thumbnailKey,
            expiresInSeconds: 3600,
          });
        } catch {
          thumbnailUrl = null;
        }
      }
      return {
        ...serializeProject(p),
        thumbnailUrl,
      };
    })
  );

  return NextResponse.json(
    {
      projects: enriched,
      quota: {
        ...summary,
        usage: {
          ...summary.usage,
        },
      },
    },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } }
  );
}

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = checkRateLimit(`create-project:${user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment before creating another project." },
      { status: 429 }
    );
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      {
        error:
          "Cloudflare R2 storage is not configured. Add R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME to your environment.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 }
      );
    }

    const {
      title,
      filename,
      mimeType,
      fileSizeBytes,
      durationSeconds,
      language,
      autoDetectLanguage,
    } =
      parsed.data;

    if (!ALLOWED_VIDEO_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: "Unsupported video format. Allowed formats: MP4, MOV, WEBM." },
        { status: 400 }
      );
    }

    const quotaCheck = await assertCanCreateProject(
      user.id,
      fileSizeBytes,
      durationSeconds
    );
    if (!quotaCheck.ok) {
      return NextResponse.json(
        { error: quotaCheck.reason },
        { status: quotaCheck.code }
      );
    }

    const defaultConfig = getDefaultCaptionConfig();

    const project = await prisma.project.create({
      data: {
        userId: user.id,
        title,
        status: "uploading",
        language,
        autoDetectLanguage,
        ...(durationSeconds ? { duration: durationSeconds } : {}),
        fileSize: BigInt(fileSizeBytes),
        activePresetId: defaultConfig.presetId,
        captionConfiguration: {
          create: {
            configJson: defaultConfig as never,
          },
        },
      },
    });

    const r2Key = buildR2Key(user.id, project.id, "original", filename);

    await prisma.project.update({
      where: { id: project.id },
      data: { originalVideoKey: r2Key },
    });

    const uploadUrl = await createSignedUploadUrl({
      key: r2Key,
      contentType: mimeType,
      contentLength: fileSizeBytes,
      expiresInSeconds: 1800,
    });

    return NextResponse.json(
      {
        project: serializeProject({ ...project, originalVideoKey: r2Key }),
        uploadUrl,
        r2Key,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/projects POST] error:", err);
    return NextResponse.json(
      { error: "Failed to initialize project upload." },
      { status: 500 }
    );
  }
}
