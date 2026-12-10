import type { DefaultSession } from "next-auth";
import type { PlanTier, UserRole } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      planTier: PlanTier;
    } & DefaultSession["user"];
  }
}
