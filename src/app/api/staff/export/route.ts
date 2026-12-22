import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";
import { buildCsvDocument } from "@/lib/csv";

export const dynamic = "force-dynamic";

export const STAFF_CSV_HEADERS = [
  "name",
  "email",
  "phone",
  "employeeId",
  "role",
  "roleLabel",
  "designation",
  "qualification",
  "departmentName",
  "baseSalary",
  "joiningDate",
  "bloodGroup",
  "emergencyContact",
  "address",
];

function extractMetaField(raw?: string | null) {
  let bloodGroup = "";
  let emergencyContact = "";
  let address = "";

  if (!raw) return { bloodGroup, emergencyContact, address };

  const addrParts: string[] = [];
  for (const seg of raw.split("|").map((s) => s.trim())) {
    if (seg.startsWith("Blood:")) {
      bloodGroup = seg.replace("Blood:", "").trim();
    } else if (seg.startsWith("Address:")) {
      address = seg.replace("Address:", "").trim();
    } else if (
      seg.startsWith("Village:") ||
      seg.startsWith("City:") ||
      seg.startsWith("District:") ||
      seg.startsWith("Post:")
    ) {
      addrParts.push(seg.replace(/^(Village|City|District):\s*/i, "").trim());
    } else if (seg) {
      emergencyContact = seg;
    }
  }

  if (!address && addrParts.length > 0) {
    address = addrParts.join(", ");
  }

  return { bloodGroup, emergencyContact, address };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const isTemplate = searchParams.get("template") === "1";
    const search = searchParams.get("search")?.trim() || "";
    const designation = searchParams.get("designation")?.trim() || "";
    const roleLabel = searchParams.get("roleLabel")?.trim() || "";

    const tenantId = await resolveTenantId(tenantParam);
    const actor = await resolveAuditActor(request);

    if (actor.actorRole === "STUDENT" || actor.actorRole === "PARENT") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Only staff or administrators can export staff data." },
        { status: 403 }
      );
    }

    if (isTemplate) {
      const firstDept = await prisma.department.findFirst({
        where: tenantId ? { tenantId } : {},
        select: { name: true },
        orderBy: { name: "asc" },
      });

      const sampleRow = [
        "Dr. Mahmudul Hasan",
        "mahmudul.hasan@ideal.edu",
        "+8801711223344",
        "",
        "TEACHER",
        "Teaching Faculty / Lecturer",
        "Senior Lecturer in Physics",
        "M.Sc in Physics, B.Ed",
        firstDept?.name || "Science",
        "65000",
        new Date().toISOString().slice(0, 10),
        "A_POSITIVE",
        "+8801811223344",
        "Banani, Dhaka",
      ];

      const csv = buildCsvDocument(STAFF_CSV_HEADERS, [sampleRow]);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="staff-faculty-template.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const andConditions: Record<string, unknown>[] = [];
    if (tenantId) {
      andConditions.push({ tenantId });
    }
    if (roleLabel && roleLabel !== "ALL") {
      andConditions.push({
        OR: [
          { roleLabel: { equals: roleLabel, mode: "insensitive" } },
          { user: { role: roleLabel.toUpperCase() } },
        ],
      });
    }
    if (designation) {
      andConditions.push({
        OR: [
          { designation: { contains: designation, mode: "insensitive" } },
          { qualification: { contains: designation, mode: "insensitive" } },
        ],
      });
    }
    if (search) {
      andConditions.push({
        OR: [
          { employeeId: { contains: search, mode: "insensitive" } },
          { designation: { contains: search, mode: "insensitive" } },
          { user: { name: { contains: search, mode: "insensitive" } } },
          { user: { email: { contains: search, mode: "insensitive" } } },
          { user: { phone: { contains: search, mode: "insensitive" } } },
        ],
      });
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    const staff = await prisma.staffProfile.findMany({
      where,
      include: {
        user: { select: { name: true, email: true, phone: true, role: true } },
        department: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const rows = staff.map((st) => {
      const meta = extractMetaField(st.emergencyContact);
      return [
        st.user?.name || "",
        st.user?.email || "",
        st.user?.phone || "",
        st.employeeId || "",
        String(st.user?.role || "TEACHER"),
        st.roleLabel || "",
        st.designation || "",
        st.qualification || "",
        st.department?.name || "",
        Number(st.baseSalary || 0),
        st.joiningDate ? st.joiningDate.toISOString().slice(0, 10) : "",
        meta.bloodGroup,
        meta.emergencyContact,
        meta.address,
      ];
    });

    await createAuditLog({
      tenantId: tenantId || actor.tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "EXPORT",
      module: "STAFF",
      entityType: "StaffProfile",
      severity: "WARNING",
      summary: `Exported ${staff.length} staff & faculty record(s) to CSV`,
      newValues: { exportedCount: staff.length, roleFilter: roleLabel || "ALL" },
      request,
    });

    const csv = buildCsvDocument(STAFF_CSV_HEADERS, rows);
    const stamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="staff-faculty-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/staff/export error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to export staff directory", error: String(error) },
      { status: 500 }
    );
  }
}
