import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { createSignedDownloadUrl, isR2Configured } from "@/lib/r2";

export async function GET(
  _req: Request,
  context: { params: Promise<{ exportId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { exportId } = await context.params;
  const record = await prisma.exportRecord.findFirst({
    where: { id: exportId, userId: user.id },
    include: { project: { select: { title: true } } },
  });

  if (!record || !record.r2Key) {
    return NextResponse.json({ error: "Export not found" }, { status: 404 });
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      { error: "Object storage is not configured." },
      { status: 503 }
    );
  }

  await prisma.exportRecord.update({
    where: { id: exportId },
    data: { downloadCount: { increment: 1 } },
  });

  const safeTitle = record.project.title.replace(/[^a-zA-Z0-9_-]/g, "_");
  const ext = record.format.toLowerCase();
  const url = await createSignedDownloadUrl({
    key: record.r2Key,
    expiresInSeconds: 3600,
    downloadFilename: `${safeTitle}_${record.resolution ?? "export"}.${ext}`,
  });

  return NextResponse.json({ downloadUrl: url });
}
