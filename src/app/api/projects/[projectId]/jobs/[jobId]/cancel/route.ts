import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { getCurrentPeriodKey } from "@/lib/plans";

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
    if (job.status === "completed" || job.status === "cancelled") {
      return NextResponse.json({ job });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: { status: "cancelled" },
      });
      return tx.transcriptionJob.update({
        where: { id: jobId },
        data: { status: "cancelled", completedAt: new Date() },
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
  if (renderJob.status === "completed" || renderJob.status === "cancelled") {
    return NextResponse.json({ job: renderJob });
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: { status: "ready_for_editing" },
    });
    const cancelled = await tx.renderJob.update({
      where: { id: jobId },
      data: { status: "cancelled", completedAt: new Date() },
    });
    const reservation = await tx.exportRecord.findFirst({
      where: { renderJobId: jobId, userId: user.id, r2Key: null },
      select: { id: true, createdAt: true },
    });
    if (reservation) {
      await tx.exportRecord.delete({ where: { id: reservation.id } });
      await tx.usageRecord.updateMany({
        where: {
          userId: user.id,
          periodKey: getCurrentPeriodKey(reservation.createdAt),
          exportsCount: { gt: 0 },
        },
        data: { exportsCount: { decrement: 1 } },
      });
    }
    return cancelled;
  });

  return NextResponse.json({ job: updated });
}
