import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");

    const tenantId = await resolveTenantId(tenantParam);

    const routes = await prisma.transportRoute.findMany({
      where: { tenantId },
      include: {
        stops: { orderBy: { stopOrder: "asc" } },
        allocations: true,
      },
      orderBy: { routeName: "asc" },
    });

    return NextResponse.json({ success: true, data: routes });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch transport routes", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { routeName, startPoint, endPoint, fareMonthly, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    if (!routeName || !startPoint || !endPoint) {
      return NextResponse.json({ success: false, message: "Route name, start and end points required" }, { status: 400 });
    }

    const route = await prisma.transportRoute.create({
      data: {
        routeName,
        startPoint,
        endPoint,
        fareMonthly: Number(fareMonthly) || 0,
        tenantId,
      },
    });

    return NextResponse.json({ success: true, data: route, message: "Transport route created!" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create transport route", error: String(error) },
      { status: 500 }
    );
  }
}
