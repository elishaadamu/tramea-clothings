import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@tramea/database";
import {
  ForbiddenError,
  hasPermission,
  isAdminRole,
  UnauthorizedError,
  type PermissionKey,
} from "@tramea/shared";

export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  secret: process.env.BETTER_AUTH_SECRET ?? "tramea-local-dev-secret-replace-before-prod-0123456789",
  baseURL: process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
    },
  },
});

export interface SessionContext {
  userId: string;
  email: string;
  name: string;
  roles: string[];
  isAdmin: boolean;
}

export async function getSessionContext(): Promise<SessionContext | null> {
  try {
    const reqHeaders = await headers();
    const session = await auth.api.getSession({ headers: reqHeaders });
    if (!session?.user) return null;

    const userRoles = await db.userRole.findMany({
      where: { userId: session.user.id },
      include: { role: true },
    });
    const roles = userRoles.map((ur) => ur.role.code);

    return {
      userId: session.user.id,
      email: session.user.email,
      name: session.user.name,
      roles,
      isAdmin: isAdminRole(roles),
    };
  } catch {
    return null;
  }
}

export async function requireSessionApi(): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) throw new UnauthorizedError();
  return ctx;
}

export async function requireAdminApi(permission?: PermissionKey): Promise<SessionContext> {
  const ctx = await requireSessionApi();
  if (!ctx.isAdmin) throw new ForbiddenError("Administrator access required.");
  if (permission && !hasPermission(ctx.roles, permission)) {
    throw new ForbiddenError(`Missing required permission: ${permission}`);
  }
  return ctx;
}

export async function requireCustomerPage(redirectTo = "/login"): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) redirect(redirectTo);
  return ctx;
}

export async function requireAdminPage(permission?: PermissionKey): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login?next=/admin");
  if (!ctx.isAdmin) redirect("/account?error=forbidden");
  if (permission && !hasPermission(ctx.roles, permission)) {
    redirect("/admin?error=forbidden");
  }
  return ctx;
}
