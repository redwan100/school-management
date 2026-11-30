import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sanitizeUser, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, roleQuickLogin, tenantSlug } = body;

    // 1. Quick demo login switcher by role (ideal for evaluating all portals)
    if (roleQuickLogin) {
      let whereClause: any = { role: roleQuickLogin };
      if (tenantSlug && roleQuickLogin !== "SUPER_ADMIN") {
        whereClause.tenant = { slug: tenantSlug };
      }
      const demoUser = await prisma.user.findFirst({
        where: whereClause,
        include: { tenant: true },
      });

      if (demoUser) {
        const sanitized = sanitizeUser(demoUser);
        if (!sanitized.tenantId) {
          const defaultInst = await prisma.tenant.findFirst({ orderBy: { createdAt: "asc" } });
          if (defaultInst) {
            sanitized.tenantId = defaultInst.id;
            sanitized.tenantName = defaultInst.name;
            sanitized.tenantSlug = defaultInst.slug;
          }
        }
        return NextResponse.json({
          success: true,
          user: sanitized,
          message: `Logged in as ${demoUser.name} (${demoUser.role})`,
        });
      }
    }

    // 2. Standard email + password authentication
    if (!email) {
      return NextResponse.json(
        { success: false, message: "Email is required" },
        { status: 400 }
      );
    }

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

    if (password && user.passwordHash) {
      const isValid = await verifyPassword(password, user.passwordHash);
      if (!isValid) {
        return NextResponse.json(
          { success: false, message: "Invalid credentials" },
          { status: 401 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      user: sanitizeUser(user),
      message: "Authentication successful",
    });
  } catch (error) {
    console.error("Login API error:", error);
    return NextResponse.json(
      { success: false, message: "Authentication service error", error: String(error) },
      { status: 500 }
    );
  }
}
