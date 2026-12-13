import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { createSignedDownloadUrl, deleteR2Object, isR2Configured } from "@/lib/r2";
import { serializeProject, bigIntToNumber } from "@/lib/serialization";
import { runInstantTranscription } from "@/lib/instant-transcribe";
import { getUserEntitlementSummary } from "@/lib/entitlements";
import { CAPTION_PRESETS } from "@/lib/caption-engine";
import { getSourceVideoExpiresAt, isSourceVideoExpired } from "@/lib/video-retention";

const patchProjectSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  activePresetId: z.string().trim().max(64).optional(),
  configJson: z.record(z.string(), z.unknown()).optional(),
  captionGroups: z
    .array(
      z.object({
        id: z.string().optional(),
        groupIndex: z.number().int().nonnegative(),
        text: z.string().min(1).max(500),
        start: z.number().nonnegative(),
        end: z.number().positive(),
        speaker: z.number().int().nullable().optional(),
        words: z.array(
          z.object({
            word: z.string(),
            start: z.number().nonnegative(),
            end: z.number().nonnegative(),
            confidence: z.number().default(1),
            speaker: z.number().int().nullable().optional(),
          })
        ),
      })
    )
    .optional(),
  createRevision: z.boolean().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;

  // If a transcription job is sitting in `pending` (e.g. queued before instant mode or retried),
  // process it immediately via Deepgram URL transcription.
  const pendingTx = await prisma.transcriptionJob.findFirst({
    where: { projectId, userId: user.id, status: "pending" },
    orderBy: { createdAt: "asc" },
  });
  if (pendingTx) {
    await runInstantTranscription(projectId, pendingTx.id);
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    include: {
      captionConfiguration: true,
      captionGroups: { orderBy: { groupIndex: "asc" } },
      transcriptionWords: {
        orderBy: [{ source: "asc" }, { wordIndex: "asc" }],
      },
      transcriptionJobs: { orderBy: { createdAt: "desc" }, take: 5 },
      renderJobs: { orderBy: { createdAt: "desc" }, take: 10 },
      exports: { orderBy: { createdAt: "desc" }, take: 20 },
      mediaAssets: {
        where: { type: "ORIGINAL_VIDEO" },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  let videoUrl: string | null = null;
  let thumbnailUrl: string | null = null;
  const originalVideoUploadedAt = project.mediaAssets[0]?.createdAt ?? null;
  const sourceVideoExpiresAt = originalVideoUploadedAt
    ? getSourceVideoExpiresAt(originalVideoUploadedAt).toISOString()
    : null;
  const sourceVideoExpired = originalVideoUploadedAt
    ? isSourceVideoExpired(originalVideoUploadedAt)
    : false;

  if (isR2Configured() && !sourceVideoExpired) {
    if (project.originalVideoKey) {
      try {
        videoUrl = await createSignedDownloadUrl({
          key: project.originalVideoKey,
          expiresInSeconds: 7200,
        });
      } catch {
        videoUrl = null;
      }
    }
    if (project.thumbnailKey) {
      try {
        thumbnailUrl = await createSignedDownloadUrl({
          key: project.thumbnailKey,
          expiresInSeconds: 7200,
        });
      } catch {
        thumbnailUrl = null;
      }
    }
  }

  const { mediaAssets, ...projectData } = project;
  void mediaAssets;

  return NextResponse.json({
    project: {
      ...serializeProject(projectData),
      sourceVideoExpiresAt,
      videoUrl,
      thumbnailUrl,
      renderJobs: project.renderJobs.map((r) => ({
        ...r,
        outputSizeBytes: bigIntToNumber(r.outputSizeBytes),
      })),
      exports: project.exports.map((e) => ({
        ...e,
        sizeBytes: bigIntToNumber(e.sizeBytes),
      })),
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const existing = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = patchProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 }
      );
    }

    const { title, activePresetId, configJson, captionGroups, createRevision } =
      parsed.data;

    const presetFromConfig =
      configJson && typeof configJson.presetId === "string"
        ? configJson.presetId
        : undefined;
    const requestedPresetId = activePresetId ?? presetFromConfig;
    const requestedPreset = CAPTION_PRESETS.find(
      (preset) => preset.slug === requestedPresetId
    );
    const entitlementSummary = await getUserEntitlementSummary(user.id);
    if (requestedPreset?.isPro && !entitlementSummary.entitlements.allowAllPresets) {
      return NextResponse.json(
        { error: "This caption preset requires Creator Pro or Studio & Agency." },
        { status: 403 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextVersion = existing.version + 1;

      const proj = await tx.project.update({
        where: { id: projectId },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(activePresetId !== undefined ? { activePresetId } : {}),
          version: nextVersion,
        },
      });

      if (configJson) {
        await tx.captionConfiguration.upsert({
          where: { projectId },
          create: {
            projectId,
            configJson: configJson as never,
          },
          update: {
            configJson: configJson as never,
          },
        });
      }

      if (captionGroups) {
        await tx.captionGroup.deleteMany({ where: { projectId } });
        if (captionGroups.length > 0) {
          await tx.captionGroup.createMany({
            data: captionGroups.map((g, idx) => ({
              projectId,
              groupIndex: idx,
              text: g.text,
              start: g.start,
              end: Math.max(g.start + 0.05, g.end),
              speaker: g.speaker ?? null,
              wordsJson: g.words as never,
            })),
          });
        }

        // Sync EDITED transcription words from edited caption groups
        await tx.transcriptionWord.deleteMany({
          where: { projectId, source: "EDITED" },
        });
        const flattenedWords = captionGroups.flatMap((g) => g.words);
        if (flattenedWords.length > 0) {
          await tx.transcriptionWord.createMany({
            data: flattenedWords.map((w, idx) => ({
              projectId,
              source: "EDITED",
              wordIndex: idx,
              word: w.word,
              start: w.start,
              end: w.end,
              confidence: w.confidence ?? 1,
              speaker: w.speaker ?? null,
            })),
          });
        }
      }

      if (createRevision) {
        await tx.projectRevision.create({
          data: {
            projectId,
            version: nextVersion,
            snapshotJson: {
              title: proj.title,
              activePresetId: proj.activePresetId,
              configJson,
              captionGroupsCount: captionGroups?.length ?? null,
            } as never,
          },
        });
      }

      return proj;
    });

    return NextResponse.json({
      project: serializeProject(updated),
      savedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/projects/[projectId] PATCH] error:", err);
    return NextResponse.json(
      { error: "Failed to save project changes." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;

  // If a transcription job is sitting in `pending` (e.g. queued before instant mode or retried),
  // process it immediately via Deepgram URL transcription.
  const pendingTx = await prisma.transcriptionJob.findFirst({
    where: { projectId, userId: user.id, status: "pending" },
    orderBy: { createdAt: "asc" },
  });
  if (pendingTx) {
    await runInstantTranscription(projectId, pendingTx.id);
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    include: {
      mediaAssets: true,
      exports: true,
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const keysToDelete = new Set<string>();
  if (project.originalVideoKey) keysToDelete.add(project.originalVideoKey);
  if (project.thumbnailKey) keysToDelete.add(project.thumbnailKey);
  if (project.audioKey) keysToDelete.add(project.audioKey);
  for (const asset of project.mediaAssets) keysToDelete.add(asset.r2Key);
  for (const exp of project.exports) {
    if (exp.r2Key) keysToDelete.add(exp.r2Key);
  }

  const keysInUse = keysToDelete.size
    ? await prisma.project.findMany({
        where: {
          userId: user.id,
          id: { not: projectId },
          OR: [
            { originalVideoKey: { in: Array.from(keysToDelete) } },
            { thumbnailKey: { in: Array.from(keysToDelete) } },
            { audioKey: { in: Array.from(keysToDelete) } },
          ],
        },
        select: {
          originalVideoKey: true,
          thumbnailKey: true,
          audioKey: true,
        },
      })
    : [];
  const referencedKeys = new Set(
    keysInUse.flatMap((other) =>
      [other.originalVideoKey, other.thumbnailKey, other.audioKey].filter(
        (key): key is string => Boolean(key)
      )
    )
  );

  await Promise.allSettled(
    Array.from(keysToDelete)
      .filter((key) => !referencedKeys.has(key))
      .map((key) => deleteR2Object(key))
  );

  await prisma.project.delete({ where: { id: projectId } });

  return NextResponse.json({ deleted: true });
}
