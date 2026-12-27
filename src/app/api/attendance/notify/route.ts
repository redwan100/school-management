import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { sendAttendanceAlertBatchEmails, sendAttendanceAlertEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

const ALLOWED_NOTIFY_ROLES = new Set([
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "ADMIN",
  "TEACHER",
]);

interface NotifyStudentPayload {
  studentId: string;
  attendanceRate?: number;
  presentDays?: number;
  lateDays?: number;
  absentDays?: number;
  excusedDays?: number;
  recordedDays?: number;
}

function normalizeRoleHeader(rawRole?: string | null): string {
  return String(rawRole || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

function formatDbDateLabel(dateValue?: Date | null): string | null {
  if (!dateValue) return null;
  return dateValue.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export async function POST(request: Request) {
  try {
    let role = normalizeRoleHeader(request.headers.get("x-user-role"));
    const userId = String(request.headers.get("x-user-id") || "").trim();

    if (!ALLOWED_NOTIFY_ROLES.has(role) && userId) {
      const caller = await prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });
      if (caller?.role) {
        role = normalizeRoleHeader(caller.role);
      }
    }

    if (!ALLOWED_NOTIFY_ROLES.has(role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized: Only Admin or Faculty can send student attendance alert emails.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const rawTenantId = body.tenantId || request.headers.get("x-tenant-id");
    const tenantId = (await resolveTenantId(rawTenantId)) || "";

    if (!tenantId) {
      return NextResponse.json(
        { success: false, message: "Tenant context is required." },
        { status: 400 }
      );
    }

    const rawItems: NotifyStudentPayload[] = Array.isArray(body.students)
      ? body.students
      : body.studentId
      ? [
          {
            studentId: String(body.studentId).trim(),
            attendanceRate: body.attendanceRate,
            presentDays: body.presentDays,
            lateDays: body.lateDays,
            absentDays: body.absentDays,
            excusedDays: body.excusedDays,
            recordedDays: body.recordedDays,
          },
        ]
      : [];

    const validItems = rawItems.filter((item) => Boolean(String(item?.studentId || "").trim()));
    if (validItems.length === 0) {
      return NextResponse.json(
        { success: false, message: "At least one studentId is required." },
        { status: 400 }
      );
    }

    const isBatch = Array.isArray(body.students);
    const periodLabel = String(body.periodLabel || "Last 30 Days");
    const thresholdPercent = Number(body.threshold ?? 75);
    const studentIds = Array.from(new Set(validItems.map((i) => String(i.studentId).trim())));

    const [tenant, students, latestAbsences] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          address: true,
          brandColor: true,
          logoUrl: true,
          website: true,
          tagline: true,
        },
      }),
      prisma.studentProfile.findMany({
        where: { id: { in: studentIds }, tenantId },
        include: {
          user: { select: { name: true, email: true } },
          gradeLevel: { select: { name: true } },
          section: { select: { name: true } },
          parent: {
            select: {
              guardianName: true,
              fatherName: true,
              motherName: true,
              user: { select: { email: true } },
            },
          },
        },
      }),
      prisma.studentAttendance.findMany({
        where: {
          tenantId,
          studentId: { in: studentIds },
          status: "ABSENT",
        },
        orderBy: { date: "desc" },
        select: { studentId: true, date: true },
      }),
    ]);

    const studentById = new Map(students.map((s) => [s.id, s]));
    const latestAbsentByStudent = new Map<string, Date>();
    for (const row of latestAbsences) {
      if (!latestAbsentByStudent.has(row.studentId)) {
        latestAbsentByStudent.set(row.studentId, row.date);
      }
    }

    const buildAlertPayload = (student: (typeof students)[number], item: NotifyStudentPayload) => {
      return {
        to: student.user?.email?.trim() || "",
        studentName: student.user?.name || "Student",
        institutionName: tenant?.name || "Our School",
        className: student.gradeLevel?.name || "Class",
        sectionName: student.section?.name || null,
        rollNumber: student.rollNumber,
        admissionNumber: student.admissionNumber,
        periodLabel,
        latestAbsentDateLabel: formatDbDateLabel(latestAbsentByStudent.get(student.id)),
        attendanceRate: Number(item.attendanceRate ?? 0),
        presentDays: Number(item.presentDays ?? 0),
        lateDays: Number(item.lateDays ?? 0),
        absentDays: Number(item.absentDays ?? 0),
        excusedDays: Number(item.excusedDays ?? 0),
        recordedDays: Number(item.recordedDays ?? 0),
        thresholdPercent,
        supportPhone: tenant?.phone || null,
        supportEmail: tenant?.email || null,
        brandColor: tenant?.brandColor || null,
        logoUrl: tenant?.logoUrl || null,
        schoolAddress: tenant?.address || null,
        schoolWebsite: tenant?.website || null,
        schoolTagline: tenant?.tagline || null,
        replyTo: tenant?.email || null,
      };
    };

    if (!isBatch) {
      const item = validItems[0];
      const student = studentById.get(item.studentId);
      if (!student) {
        return NextResponse.json(
          { success: false, message: "Student record not found for this institution." },
          { status: 404 }
        );
      }

      const recipientEmail = student.user?.email?.trim();
      if (!recipientEmail) {
        return NextResponse.json(
          {
            success: false,
            message: `No email address is registered on ${student.user?.name || "this student"}'s profile.`,
          },
          { status: 400 }
        );
      }

      const emailResult = await sendAttendanceAlertEmail(buildAlertPayload(student, item));

      if (!emailResult.success) {
        return NextResponse.json(
          {
            success: false,
            message: emailResult.error || "Failed to send attendance alert via Resend.",
          },
          { status: emailResult.statusCode || 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `Attendance alert email sent to ${recipientEmail}`,
        data: {
          messageId: emailResult.id,
          recipientEmail,
          studentId: student.id,
          sentIds: [student.id],
          sentMap: { [student.id]: recipientEmail },
        },
      });
    }

    // Batch mode: dispatch via Resend Batch API (up to 100 emails per call)
    const missingItems: Array<{ studentId: string; name: string; email: string; error: string; statusCode?: number }> = [];
    const batchInputs: Array<ReturnType<typeof buildAlertPayload> & { studentId: string }> = [];

    for (const item of validItems) {
      const student = studentById.get(item.studentId);
      if (!student) {
        missingItems.push({
          studentId: item.studentId,
          name: "Unknown Student",
          email: "",
          error: "Student record not found for this institution.",
          statusCode: 404,
        });
        continue;
      }
      batchInputs.push({
        ...buildAlertPayload(student, item),
        studentId: student.id,
      });
    }

    const batchResult = await sendAttendanceAlertBatchEmails(batchInputs);
    const sentIds = batchResult.sent.map((s) => s.studentId);
    const sentMap: Record<string, string> = {};
    for (const s of batchResult.sent) {
      sentMap[s.studentId] = s.recipientEmail;
    }

    const failed = [
      ...missingItems,
      ...batchResult.failed.map((f) => ({
        studentId: f.studentId,
        name: f.studentName,
        email: f.email,
        error: f.error,
        statusCode: f.statusCode,
      })),
    ];

    if (sentIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: failed[0]?.error || batchResult.message || "Failed to dispatch notification emails.",
          data: {
            sentCount: 0,
            failedCount: failed.length,
            sentIds,
            sentMap,
            failed,
          },
        },
        { status: failed[0]?.statusCode || batchResult.statusCode || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        failed.length > 0
          ? `Sent attendance alert emails to ${sentIds.length} student(s) (${failed.length} failed).`
          : `Attendance alert emails sent to all ${sentIds.length} student(s)!`,
      data: {
        sentCount: sentIds.length,
        failedCount: failed.length,
        sentIds,
        sentMap,
        failed,
      },
    });
  } catch (error: any) {
    console.error("Attendance Notify POST Error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Failed to send notification email." },
      { status: 500 }
    );
  }
}
