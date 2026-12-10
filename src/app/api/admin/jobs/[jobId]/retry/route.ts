import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";

const retrySchema = z.object({
  jobType: z.enum(["transcription", "render"]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { jobId } = await context.params;
  const parsed = retrySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid jobType" }, { status: 400 });
  }

  if (parsed.data.jobType === "transcription") {
    const job = await prisma.transcriptionJob.findUnique({ where: { id: jobId } });
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    const updated = await prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: job.projectId },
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

  const renderJob = await prisma.renderJob.findUnique({ where: { id: jobId } });
  if (!renderJob) {
    return NextResponse.json({ error: "Render job not found" }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: renderJob.projectId },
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
