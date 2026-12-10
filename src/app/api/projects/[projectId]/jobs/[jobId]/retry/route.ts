import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";

const bodySchema = z.object({
  jobType: z.enum(["transcription", "render"]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string; jobId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId, jobId } = await context.params;
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid jobType" }, { status: 400 });
  }

  if (parsed.data.jobType === "transcription") {
    const job = await prisma.transcriptionJob.findFirst({
      where: { id: jobId, projectId, userId: user.id },
    });
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (job.status !== "failed" && job.status !== "cancelled") {
      return NextResponse.json(
        { error: "Only failed or cancelled jobs can be retried." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: { status: "uploaded", errorMessage: null },
      });
      return tx.transcriptionJob.update({
        where: { id: jobId },
        data: {
          status: "pending",
          stage: "queued",
          errorMessage: null,
          lockedAt: null,
          lockedBy: null,
        },
      });
    });

    return NextResponse.json({ job: updated });
  }

  const renderJob = await prisma.renderJob.findFirst({
    where: { id: jobId, projectId, userId: user.id },
  });
  if (!renderJob) {
    return NextResponse.json({ error: "Render job not found" }, { status: 404 });
  }
  if (renderJob.status !== "failed" && renderJob.status !== "cancelled") {
    return NextResponse.json(
      { error: "Only failed or cancelled render jobs can be retried." },
      { status: 400 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: { status: "rendering", errorMessage: null },
    });
    return tx.renderJob.update({
      where: { id: jobId },
      data: {
        status: "pending",
        progress: 0,
        errorMessage: null,
        lockedAt: null,
        lockedBy: null,
      },
    });
  });

  return NextResponse.json({ job: updated });
}
