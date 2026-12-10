import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { headR2Object, isR2Configured } from "@/lib/r2";
import { adjustStorageUsage } from "@/lib/entitlements";
import { serializeProject } from "@/lib/serialization";
import { runInstantTranscription } from "@/lib/instant-transcribe";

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

  await adjustStorageUsage(user.id, actualSize);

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
