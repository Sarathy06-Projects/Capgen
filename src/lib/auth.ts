import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import type { UserRole, PlanTier } from "@prisma/client";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

const providers = [
  ...(isGoogleOAuthConfigured()
    ? [
        Google({
          clientId: process.env.AUTH_GOOGLE_ID!,
          clientSecret: process.env.AUTH_GOOGLE_SECRET!,
          allowDangerousEmailAccountLinking: false,
        }),
      ]
    : []),
  Credentials({
    name: "Email & Password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(rawCredentials) {
      const parsed = credentialsSchema.safeParse(rawCredentials);
      if (!parsed.success) return null;

      const email = parsed.data.email.toLowerCase().trim();
      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user || !user.passwordHash) return null;

      const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!valid) return null;

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
      };
    },
  }),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET || process.env.NEON_AUTH_COOKIE_SECRET,
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers,
  events: {
    async createUser({ user }) {
      if (!user.id) return;
      const periodEnd = new Date();
      periodEnd.setMonth(periodEnd.getMonth() + 1);

      await prisma.$transaction([
        prisma.subscription.upsert({
          where: { userId: user.id },
          create: {
            userId: user.id,
            planTier: "FREE",
            status: "ACTIVE",
            currentPeriodEnd: periodEnd,
          },
          update: {},
        }),
        ...(isAdminEmail(user.email)
          ? [
              prisma.user.update({
                where: { id: user.id },
                data: { role: "ADMIN" },
              }),
            ]
          : []),
      ]);
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) {
        token.userId = user.id;
      }

      const userId = (token.userId as string | undefined) ?? token.sub;
      if (userId) {
        const dbUser = await prisma.user.findUnique({
          where: { id: userId },
          select: {
            role: true,
            email: true,
            subscription: {
              select: { planTier: true, status: true, currentPeriodEnd: true },
            },
          },
        });
        if (dbUser) {
          let role: UserRole = dbUser.role;
          if (role !== "ADMIN" && isAdminEmail(dbUser.email)) {
            await prisma.user.update({
              where: { id: userId },
              data: { role: "ADMIN" },
            });
            role = "ADMIN";
          }
          token.role = role;
          const subActive =
            dbUser.subscription?.status === "ACTIVE" ||
            dbUser.subscription?.status === "TRIALING";
          const withinPaidPeriod =
            !dbUser.subscription?.currentPeriodEnd ||
            dbUser.subscription.currentPeriodEnd > new Date();
          token.planTier = subActive
            && withinPaidPeriod
            ? dbUser.subscription?.planTier ?? "FREE"
            : "FREE";
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.userId as string) ?? token.sub ?? "";
        session.user.role = (token.role as UserRole) ?? "USER";
        session.user.planTier = (token.planTier as PlanTier) ?? "FREE";
      }
      return session;
    },
  },
});

export async function requireSessionUser() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }
  return session.user;
}
