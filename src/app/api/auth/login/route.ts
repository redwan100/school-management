import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sanitizeUser, verifyPassword } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";

async function sanitizeWithDefaultTenant(user: any) {
  const sanitized = sanitizeUser(user);
  if (!sanitized.tenantId) {
    const defaultInst = await prisma.tenant.findFirst({ orderBy: { createdAt: "asc" } });
    if (defaultInst) {
      sanitized.tenantId = defaultInst.id;
      sanitized.tenantName = defaultInst.name;
      sanitized.tenantSlug = defaultInst.slug;
    }
  }
  return sanitized;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, roleQuickLogin, tenantSlug } = body;

    // 1. Standard email + password authentication (takes precedence when email is submitted)
    if (email) {
      const user = await prisma.user.findFirst({
        where: { email: email.toLowerCase().trim() },
        include: { tenant: true },
      });

      if (!user) {
        return NextResponse.json(
          { success: false, message: "Invalid credentials" },
          { status: 401 }
        );
      }

      if (!password || !user.passwordHash) {
        return NextResponse.json(
          { success: false, message: "Invalid credentials" },
          { status: 401 }
        );
      }

      const isValid = await verifyPassword(password, user.passwordHash);
      if (!isValid) {
        return NextResponse.json(
          { success: false, message: "Invalid credentials" },
          { status: 401 }
        );
      }

      const sanitized = await sanitizeWithDefaultTenant(user);

      await createAuditLog({
        tenantId: sanitized.tenantId,
        actorId: sanitized.id,
        actorName: sanitized.name,
        actorRole: String(sanitized.role),
        action: "LOGIN",
        module: "SECURITY",
        entityType: "User",
        entityId: sanitized.id,
        severity: "INFO",
        summary: `${sanitized.name} (${String(sanitized.role)}) signed in via email authentication`,
        newValues: { email: sanitized.email, authMethod: "PASSWORD" },
        request,
      });

      return NextResponse.json({
        success: true,
        user: sanitized,
        message: `Logged in as ${user.name} (${user.role})`,
      });
    }

    // 2. Quick role login switcher fallback (only when email is omitted)
    if (roleQuickLogin) {
      const whereClause: { role: typeof roleQuickLogin; tenant?: { slug: string } } = {
        role: roleQuickLogin,
      };
      if (tenantSlug && roleQuickLogin !== "SUPER_ADMIN") {
        whereClause.tenant = { slug: tenantSlug };
      }
      const demoUser = await prisma.user.findFirst({
        where: whereClause,
        include: { tenant: true },
      });

      if (demoUser) {
        const sanitized = await sanitizeWithDefaultTenant(demoUser);
        await createAuditLog({
          tenantId: sanitized.tenantId,
          actorId: sanitized.id,
          actorName: sanitized.name,
          actorRole: String(sanitized.role),
          action: "LOGIN",
          module: "SECURITY",
          entityType: "User",
          entityId: sanitized.id,
          severity: "INFO",
          summary: `${sanitized.name} (${String(sanitized.role)}) signed in via quick role switch`,
          newValues: { email: sanitized.email, authMethod: "QUICK_ROLE_LOGIN" },
          request,
        });
        return NextResponse.json({
          success: true,
          user: sanitized,
          message: `Logged in as ${demoUser.name} (${demoUser.role})`,
        });
      }
    }

    return NextResponse.json(
      { success: false, message: "Email is required" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Login API error:", error);
    return NextResponse.json(
      { success: false, message: "Authentication service error", error: String(error) },
      { status: 500 }
    );
  }
}
