import { NextRequest } from "next/server";
import { handlers as nextAuthHandlers } from "@/lib/auth";
import { getNeonAuth } from "@/lib/neon-auth";

const NEXTAUTH_SUBROUTES = new Set([
  "signin",
  "signout",
  "callback",
  "session",
  "csrf",
  "providers",
  "error",
  "_log",
]);

function isNextAuthRoute(pathSegments: string[]): boolean {
  const first = pathSegments[0] ?? "";
  return NEXTAUTH_SUBROUTES.has(first);
}

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  if (isNextAuthRoute(path)) {
    return nextAuthHandlers.GET(req);
  }
  const neonHandler = getNeonAuth().handler();
  return neonHandler.GET(req, { params: Promise.resolve({ path }) });
}

export async function POST(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  if (isNextAuthRoute(path)) {
    return nextAuthHandlers.POST(req);
  }
  const neonHandler = getNeonAuth().handler();
  return neonHandler.POST(req, { params: Promise.resolve({ path }) });
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const neonHandler = getNeonAuth().handler();
  return neonHandler.PUT(req, { params: Promise.resolve({ path }) });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const neonHandler = getNeonAuth().handler();
  return neonHandler.PATCH(req, { params: Promise.resolve({ path }) });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const neonHandler = getNeonAuth().handler();
  return neonHandler.DELETE(req, { params: Promise.resolve({ path }) });
}
