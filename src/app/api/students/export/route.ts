import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";
import { buildCsvDocument } from "@/lib/csv";

export const dynamic = "force-dynamic";

export const STUDENT_CSV_HEADERS = [
  "name",
  "email",
  "phone",
  "admissionNumber",
  "rollNumber",
  "className",
  "sectionName",
  "gender",
  "dateOfBirth",
  "admissionDate",
  "bloodGroup",
  "religion",
  "address",
  "isActive",
  "fatherName",
  "fatherPhone",
  "fatherOccupation",
  "motherName",
  "motherPhone",
  "motherOccupation",
  "guardianName",
  "guardianPhone",
  "guardianRelation",
];

function formatBloodForCsv(bg?: string | null): string {
  if (!bg) return "";
  return bg.replace("_POSITIVE", "+").replace("_NEGATIVE", "-").replace("_", "");
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const isTemplate = searchParams.get("template") === "1";
    const gradeLevelId = searchParams.get("gradeLevelId")?.trim() || "";
    const nameFilter = searchParams.get("name")?.trim() || "";
    const search = searchParams.get("search")?.trim() || "";

    const tenantId = await resolveTenantId(tenantParam);
    const actor = await resolveAuditActor(request);

    if (actor.actorRole === "STUDENT" || actor.actorRole === "PARENT") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Only staff or administrators can export admissions." },
        { status: 403 }
      );
    }

    if (isTemplate) {
      const firstGrade = await prisma.gradeLevel.findFirst({
        where: tenantId ? { tenantId } : {},
        include: { sections: { take: 1, orderBy: { name: "asc" } } },
        orderBy: { orderIndex: "asc" },
      });

      const sampleClass = firstGrade?.name || "Class 10";
      const sampleSection = firstGrade?.sections?.[0]?.name || "Section A";

      const sampleRow = [
        "Ayaan Rahman",
        "ayaan.rahman@ideal.edu",
        "+8801711223344",
        "",
        "",
        sampleClass,
        sampleSection,
        "MALE",
        "2012-05-14",
        new Date().toISOString().slice(0, 10),
        "O+",
        "Islam",
        "House 14, Road 6, Dhanmondi, Dhaka",
        "true",
        "Tariqur Rahman",
        "+8801811223344",
        "Engineer",
        "Nusrat Jahan",
        "+8801911223344",
        "Educator",
        "Tariqur Rahman",
        "+8801811223344",
        "Father",
      ];

      const csv = buildCsvDocument(STUDENT_CSV_HEADERS, [sampleRow]);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="student-admission-template.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const scope = await getCallerStudentScope(request, tenantId);
    const baseWhere: Record<string, unknown> = {};
    if (tenantId) baseWhere.tenantId = tenantId;
    if (scope.isScoped) baseWhere.id = { in: scope.studentIds };

    const andConditions: Record<string, unknown>[] = [];
    if (gradeLevelId && gradeLevelId !== "ALL") {
      andConditions.push({ gradeLevelId });
    }
    if (nameFilter) {
      andConditions.push({
        user: { name: { contains: nameFilter, mode: "insensitive" } },
      });
    }
    if (search) {
      andConditions.push({
        OR: [
          { admissionNumber: { contains: search, mode: "insensitive" } },
          { rollNumber: { contains: search, mode: "insensitive" } },
          { user: { name: { contains: search, mode: "insensitive" } } },
          { user: { email: { contains: search, mode: "insensitive" } } },
        ],
      });
    }

    const where = andConditions.length > 0 ? { ...baseWhere, AND: andConditions } : baseWhere;

    const students = await prisma.studentProfile.findMany({
      where,
      include: {
        user: { select: { name: true, email: true, phone: true, isActive: true } },
        gradeLevel: { select: { name: true } },
        section: { select: { name: true } },
        parent: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const rows = students.map((st) => [
      st.user?.name || "",
      st.user?.email || "",
      st.user?.phone || "",
      st.admissionNumber || "",
      st.rollNumber || "",
      st.gradeLevel?.name || "",
      st.section?.name || "",
      st.gender || "MALE",
      st.dateOfBirth ? st.dateOfBirth.toISOString().slice(0, 10) : "",
      st.admissionDate ? st.admissionDate.toISOString().slice(0, 10) : "",
      formatBloodForCsv(st.bloodGroup),
      st.religion || "",
      st.address || st.parent?.residentialAddress || "",
      st.user?.isActive !== false ? "true" : "false",
      st.parent?.fatherName || "",
      st.parent?.fatherPhone || "",
      st.parent?.fatherOccupation || "",
      st.parent?.motherName || "",
      st.parent?.motherPhone || "",
      st.parent?.motherOccupation || "",
      st.parent?.guardianName || "",
      st.parent?.guardianPhone || "",
      st.parent?.guardianRelation || "",
    ]);

    await createAuditLog({
      tenantId: tenantId || actor.tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "EXPORT",
      module: "STUDENTS",
      entityType: "StudentProfile",
      severity: "WARNING",
      summary: `Exported ${students.length} student admission record(s) to CSV`,
      newValues: { exportedCount: students.length, gradeLevelId: gradeLevelId || "ALL" },
      request,
    });

    const csv = buildCsvDocument(STUDENT_CSV_HEADERS, rows);
    const stamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="student-admissions-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/students/export error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to export student admissions", error: String(error) },
      { status: 500 }
    );
  }
}
