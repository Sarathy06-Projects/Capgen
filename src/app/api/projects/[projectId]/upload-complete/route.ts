import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { deleteR2Object, headR2Object, isR2Configured } from "@/lib/r2";
import { getUserEntitlementSummary } from "@/lib/entitlements";
import { serializeProject } from "@/lib/serialization";
import { runInstantTranscription } from "@/lib/instant-transcribe";
import { isSourceVideoExpired } from "@/lib/video-retention";

export async function POST(
  _req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
  });

  if (!project || !project.originalVideoKey) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const originalVideoAsset = await prisma.mediaAsset.findFirst({
    where: { projectId, type: "ORIGINAL_VIDEO", r2Key: project.originalVideoKey },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  if (originalVideoAsset && isSourceVideoExpired(originalVideoAsset.createdAt)) {
    return NextResponse.json(
      { error: "The original video expired and was removed after 6 hours." },
      { status: 410 }
    );
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      { error: "Cloudflare R2 is not configured." },
      { status: 503 }
    );
  }

  const head = await headR2Object(project.originalVideoKey);
  if (!head.exists) {
    return NextResponse.json(
      {
        error:
          "Uploaded video was not found in object storage. Please retry the upload.",
      },
      { status: 400 }
    );
  }

  const actualSize = head.contentLength ?? Number(project.fileSize ?? BigInt(0));
  const quota = await getUserEntitlementSummary(user.id);
  const declaredSize = Number(project.fileSize ?? BigInt(0));
  const storageWithoutThisProject = Math.max(
    0,
    quota.usage.storageBytes - declaredSize
  );
  const uploadLimitError =
    actualSize > quota.entitlements.maxFileSizeBytes
      ? `Uploaded file exceeds your ${quota.entitlements.name} plan limit of ${Math.round(quota.entitlements.maxFileSizeBytes / (1024 * 1024))} MB.`
      : storageWithoutThisProject + actualSize > quota.entitlements.maxStorageBytes
        ? `Storage quota exceeded on ${quota.entitlements.name} plan.`
        : null;

  if (uploadLimitError) {
    await deleteR2Object(project.originalVideoKey);
    await prisma.project.update({
      where: { id: projectId },
      data: { status: "failed", fileSize: BigInt(0), errorMessage: uploadLimitError },
    });
    return NextResponse.json({ error: uploadLimitError }, { status: 413 });
  }

  // Idempotency: check if an active or pending transcription job already exists
  const existingJob = await prisma.transcriptionJob.findFirst({
    where: {
      projectId,
      status: { in: ["pending", "running"] },
    },
  });

  if (existingJob) {
    return NextResponse.json({
      project: serializeProject(project),
      job: existingJob,
      alreadyQueued: true,
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    const updatedProject = await tx.project.update({
      where: { id: projectId },
      data: {
        status: "uploaded",
        fileSize: BigInt(actualSize),
        errorMessage: null,
      },
    });

    await tx.mediaAsset.create({
      data: {
        projectId,
        type: "ORIGINAL_VIDEO",
        r2Key: project.originalVideoKey!,
        mimeType: head.contentType ?? "video/mp4",
        sizeBytes: BigInt(actualSize),
      },
    });

    const job = await tx.transcriptionJob.create({
      data: {
        projectId,
        userId: user.id,
        status: "pending",
        stage: "queued",
        language: project.language,
      },
    });

    return { updatedProject, job };
  });

  // Run instant Deepgram URL transcription directly so captions are ready in seconds
  // even when the external FFmpeg worker container is not running.
  const instantResult = await runInstantTranscription(projectId, result.job.id);
  const refreshedProject = await prisma.project.findUnique({
    where: { id: projectId },
  });

  return NextResponse.json({
    project: serializeProject(refreshedProject ?? result.updatedProject),
    job: result.job,
    instantResult,
  });
}
