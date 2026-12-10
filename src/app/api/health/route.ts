import { NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { isR2Configured } from "@/lib/r2";
import { isGoogleOAuthConfigured } from "@/lib/auth";

export async function GET() {
  await connection();
  let dbOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }

  return NextResponse.json(
    {
      status: dbOk ? "ok" : "degraded",
      database: dbOk ? "connected" : "disconnected",
      r2Configured: isR2Configured(),
      deepgramConfigured: Boolean(process.env.DEEPGRAM_API_KEY),
      googleOAuthConfigured: isGoogleOAuthConfigured(),
      timestamp: new Date().toISOString(),
    },
    { status: dbOk ? 200 : 503 }
  );
}
