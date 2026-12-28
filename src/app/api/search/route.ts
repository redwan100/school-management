import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  href: string;
  category: "students" | "staff" | "invoices" | "classes" | "exams";
}

export interface SearchResponsePayload {
  students: SearchResultItem[];
  staff: SearchResultItem[];
  invoices: SearchResultItem[];
  classes: SearchResultItem[];
  exams: SearchResultItem[];
}

const EMPTY_RESULTS: SearchResponsePayload = {
  students: [],
  staff: [],
  invoices: [],
  classes: [],
  exams: [],
};

const STUDENT_DIRECTORY_ROLES = new Set([
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "TEACHER",
  "ACCOUNTANT",
  "LIBRARIAN",
]);

const STAFF_DIRECTORY_ROLES = new Set([
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "TEACHER",
  "ACCOUNTANT",
  "LIBRARIAN",
]);

const INVOICE_SEARCH_ROLES = new Set([
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "ACCOUNTANT",
]);

const EXAM_SEARCH_ROLES = new Set([
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "TEACHER",
  "STUDENT",
  "PARENT",
]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();

    const headerUserId = (request.headers.get("x-user-id") || "").trim();
    const headerEmail = (request.headers.get("x-user-email") || "").trim().toLowerCase();
    const headerTenantId = (request.headers.get("x-tenant-id") || searchParams.get("tenantId") || "").trim();

    if (!headerUserId && !headerEmail) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Missing session credentials." },
        { status: 401 }
      );
    }

    const dbUser = await prisma.user.findFirst({
      where: headerUserId ? { id: headerUserId } : { email: headerEmail },
      select: {
        id: true,
        role: true,
        tenantId: true,
        isActive: true,
        studentProfile: {
          select: { id: true, gradeLevelId: true },
        },
        parentProfile: {
          select: {
            children: {
              select: { id: true, gradeLevelId: true },
            },
          },
        },
      },
    });

    if (!dbUser || !dbUser.isActive) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Account not found or inactive." },
        { status: 401 }
      );
    }

    const effectiveRole = String(dbUser.role).toUpperCase();
    const isSuperAdmin = effectiveRole === "SUPER_ADMIN";

    // Strict tenant isolation: non-super-admins are always pinned to their own tenantId
    const scopedTenantId = isSuperAdmin
      ? await resolveTenantId(headerTenantId || dbUser.tenantId || undefined)
      : dbUser.tenantId || (await resolveTenantId(headerTenantId || undefined));

    if (!scopedTenantId) {
      return NextResponse.json({
        success: true,
        query: q,
        data: EMPTY_RESULTS,
        total: 0,
      });
    }

    if (q.length < 2) {
      return NextResponse.json({
        success: true,
        query: q,
        data: EMPTY_RESULTS,
        total: 0,
      });
    }

    const canSearchStudents = STUDENT_DIRECTORY_ROLES.has(effectiveRole);
    const canSearchStaff = STAFF_DIRECTORY_ROLES.has(effectiveRole);
    const canSearchInvoices = INVOICE_SEARCH_ROLES.has(effectiveRole);
    const canSearchExams = EXAM_SEARCH_ROLES.has(effectiveRole);
    const isStudentOrParent = effectiveRole === "STUDENT" || effectiveRole === "PARENT";
    const scopedGradeLevelIds =
      effectiveRole === "STUDENT" && dbUser.studentProfile
        ? [dbUser.studentProfile.gradeLevelId]
        : effectiveRole === "PARENT" && dbUser.parentProfile?.children
        ? Array.from(new Set(dbUser.parentProfile.children.map((c) => c.gradeLevelId)))
        : [];

    const classTargetHref =
      effectiveRole === "SUPER_ADMIN" || effectiveRole === "SCHOOL_ADMIN"
        ? "/dashboard/subjects"
        : effectiveRole === "TEACHER" || isStudentOrParent
        ? "/dashboard/routine"
        : "/dashboard";

    const [studentRows, staffRows, invoiceRows, classRows, examRows] = await Promise.all([
      canSearchStudents
        ? prisma.studentProfile.findMany({
            where: {
              tenantId: scopedTenantId,
              OR: [
                { admissionNumber: { contains: q, mode: "insensitive" } },
                { rollNumber: { contains: q, mode: "insensitive" } },
                { user: { name: { contains: q, mode: "insensitive" } } },
                { user: { phone: { contains: q, mode: "insensitive" } } },
              ],
            },
            select: {
              id: true,
              admissionNumber: true,
              rollNumber: true,
              user: { select: { name: true, phone: true } },
              gradeLevel: { select: { name: true } },
              section: { select: { name: true } },
            },
            take: 5,
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),

      canSearchStaff
        ? prisma.staffProfile.findMany({
            where: {
              tenantId: scopedTenantId,
              OR: [
                { employeeId: { contains: q, mode: "insensitive" } },
                { designation: { contains: q, mode: "insensitive" } },
                { user: { name: { contains: q, mode: "insensitive" } } },
                { user: { email: { contains: q, mode: "insensitive" } } },
              ],
            },
            select: {
              id: true,
              employeeId: true,
              designation: true,
              user: { select: { name: true, email: true } },
            },
            take: 5,
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),

      canSearchInvoices
        ? prisma.studentInvoice.findMany({
            where: {
              tenantId: scopedTenantId,
              OR: [
                { invoiceNumber: { contains: q, mode: "insensitive" } },
                { student: { user: { name: { contains: q, mode: "insensitive" } } } },
              ],
            },
            select: {
              id: true,
              invoiceNumber: true,
              totalAmount: true,
              paidAmount: true,
              status: true,
              student: {
                select: {
                  user: { select: { name: true } },
                },
              },
            },
            take: 5,
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),

      prisma.gradeLevel.findMany({
        where: {
          tenantId: scopedTenantId,
          ...(isStudentOrParent
            ? { id: { in: scopedGradeLevelIds } }
            : {}),
          name: { contains: q, mode: "insensitive" },
        },
        select: {
          id: true,
          name: true,
          _count: { select: { sections: true, students: true } },
        },
        take: 5,
        orderBy: { orderIndex: "asc" },
      }),

      canSearchExams
        ? prisma.examGroup.findMany({
            where: {
              tenantId: scopedTenantId,
              ...(isStudentOrParent ? { isPublished: true } : {}),
              name: { contains: q, mode: "insensitive" },
            },
            select: {
              id: true,
              name: true,
              startDate: true,
              isPublished: true,
            },
            take: 5,
            orderBy: { startDate: "desc" },
          })
        : Promise.resolve([]),
    ]);

    const students: SearchResultItem[] = studentRows.map((s) => ({
      id: s.id,
      title: s.user.name,
      subtitle: `${s.gradeLevel.name} (${s.section.name}) • Roll #${s.rollNumber}${
        s.user.phone ? ` • ${s.user.phone}` : ""
      }`,
      badge: s.admissionNumber,
      href: "/dashboard/students",
      category: "students",
    }));

    const staff: SearchResultItem[] = staffRows.map((st) => ({
      id: st.id,
      title: st.user.name,
      subtitle: `${st.designation} • ${st.user.email}`,
      badge: st.employeeId,
      href: "/dashboard/staff",
      category: "staff",
    }));

    const invoices: SearchResultItem[] = invoiceRows.map((inv) => ({
      id: inv.id,
      title: `${inv.invoiceNumber} — ${inv.student.user.name}`,
      subtitle: `Total ${Number(inv.totalAmount).toLocaleString()} • Paid ${Number(
        inv.paidAmount
      ).toLocaleString()}`,
      badge: String(inv.status).replace(/_/g, " "),
      href: "/dashboard/finance",
      category: "invoices",
    }));

    const classes: SearchResultItem[] = classRows.map((cls) => ({
      id: cls.id,
      title: cls.name,
      subtitle: `${cls._count.sections} Section${cls._count.sections === 1 ? "" : "s"} • ${
        cls._count.students
      } Student${cls._count.students === 1 ? "" : "s"}`,
      badge: "Class",
      href: classTargetHref,
      category: "classes",
    }));

    const exams: SearchResultItem[] = examRows.map((ex) => ({
      id: ex.id,
      title: ex.name,
      subtitle: `Starts ${new Date(ex.startDate).toLocaleDateString()}`,
      badge: ex.isPublished ? "Published" : "Draft",
      href: "/dashboard/exams",
      category: "exams",
    }));

    const total =
      students.length + staff.length + invoices.length + classes.length + exams.length;

    return NextResponse.json({
      success: true,
      query: q,
      data: {
        students,
        staff,
        invoices,
        classes,
        exams,
      },
      total,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to execute global search",
        error: String(error),
      },
      { status: 500 }
    );
  }
}
