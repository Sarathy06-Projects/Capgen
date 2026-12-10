import { NextResponse, connection } from "next/server";
import {
  PutObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { prisma } from "@/lib/db";
import { getR2Bucket, getR2Client, isR2Configured } from "@/lib/r2";
import {
  invokeNeonFunction,
  checkNeonAiGateway,
  getNeonRealtimeStatus,
} from "@/lib/neon-services";

export async function GET(req: Request) {
  await connection();

  // 1. Postgres
  let postgresOk = false;
  let presetCount = 0;
  try {
    await prisma.$queryRaw`SELECT 1`;
    presetCount = await prisma.captionPreset.count();
    postgresOk = true;
  } catch {
    postgresOk = false;
  }

  // 2. Neon Object Storage (write -> head -> delete roundtrip)
  let objectStorageOk = false;
  let objectStorageBucket: string | null = null;
  if (isR2Configured()) {
    try {
      const client = getR2Client();
      const bucket = getR2Bucket();
      objectStorageBucket = bucket;
      const probeKey = `_health/probe-${Date.now()}.txt`;
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: probeKey,
          Body: "ok",
          ContentType: "text/plain",
        })
      );
      await client.send(new HeadObjectCommand({ Bucket: bucket, Key: probeKey }));
      await client.send(
        new DeleteObjectCommand({ Bucket: bucket, Key: probeKey })
      );
      objectStorageOk = true;
    } catch {
      objectStorageOk = false;
    }
  }

  // 3. Neon Auth (/api/auth/get-session)
  let neonAuthOk = false;
  let neonAuthStatus = 0;
  try {
    const origin = new URL(req.url).origin;
    const authRes = await fetch(`${origin}/api/auth/get-session`);
    neonAuthStatus = authRes.status;
    const ct = authRes.headers.get("content-type") ?? "";
    neonAuthOk = authRes.ok && ct.includes("application/json");
  } catch {
    neonAuthOk = false;
  }

  // 4. Neon Functions (hello)
  const fnResult = await invokeNeonFunction("hello");

  // 5. Neon AI Gateway
  const aiGateway = await checkNeonAiGateway();

  // 6. Neon Realtime
  const realtime = getNeonRealtimeStatus();

  return NextResponse.json({
    postgres: { ok: postgresOk, presetCount },
    objectStorage: { ok: objectStorageOk, bucket: objectStorageBucket },
    neonAuth: { ok: neonAuthOk, status: neonAuthStatus },
    functions: fnResult,
    aiGateway,
    realtime,
  });
}
