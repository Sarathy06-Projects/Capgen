import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { bigIntToNumber } from "@/lib/serialization";

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [
    totalUsers,
    activeSubscriptions,
    totalProjects,
    totalExports,
    usageAgg,
    storageProjects,
    failedTranscriptionJobs,
    failedRenderJobs,
    queuedTranscriptionJobs,
    queuedRenderJobs,
    recentUsers,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.subscription.count({
      where: { planTier: { not: "FREE" }, status: "ACTIVE" },
    }),
    prisma.project.count(),
    prisma.exportRecord.count({ where: { format: "MP4" } }),
    prisma.usageRecord.aggregate({ _sum: { transcriptionMinutes: true } }),
    prisma.project.findMany({
      select: { id: true, userId: true, originalVideoKey: true, fileSize: true },
    }),
    prisma.transcriptionJob.findMany({
      where: { status: "failed" },
      orderBy: { updatedAt: "desc" },
      take: 25,
      include: {
        project: { select: { title: true } },
        user: { select: { email: true } },
      },
    }),
    prisma.renderJob.findMany({
      where: { status: "failed" },
      orderBy: { updatedAt: "desc" },
      take: 25,
      include: {
        project: { select: { title: true } },
        user: { select: { email: true } },
      },
    }),
    prisma.transcriptionJob.count({
      where: { status: { in: ["pending", "running"] } },
    }),
    prisma.renderJob.count({
      where: { status: { in: ["pending", "running"] } },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        subscription: { select: { planTier: true, status: true } },
        _count: { select: { projects: true } },
      },
    }),
  ]);

  const storedVideoKeys = new Set<string>();
  const totalStorageBytes = storageProjects.reduce((total, project) => {
    const key = `${project.userId}:${project.originalVideoKey ?? project.id}`;
    if (storedVideoKeys.has(key)) return total;
    storedVideoKeys.add(key);
    return total + Number(project.fileSize ?? BigInt(0));
  }, 0);

  return NextResponse.json({
    metrics: {
      totalUsers,
      activeSubscriptions,
      totalProjects,
      totalRenderedVideos: totalExports,
      totalProcessingMinutes: Number(
        (usageAgg._sum.transcriptionMinutes ?? 0).toFixed(1)
      ),
      totalStorageBytes,
      queuedJobs: queuedTranscriptionJobs + queuedRenderJobs,
      failedJobsCount: failedTranscriptionJobs.length + failedRenderJobs.length,
    },
    failedTranscriptionJobs,
    failedRenderJobs: failedRenderJobs.map((r) => ({
      ...r,
      outputSizeBytes: bigIntToNumber(r.outputSizeBytes),
    })),
    recentUsers,
  });
}
