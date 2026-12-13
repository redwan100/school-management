import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const target = searchParams.get("target") || "STUDENT"; // "STUDENT" or "STAFF"
    const sectionId = searchParams.get("sectionId");
    const studentId = searchParams.get("studentId");
    const staffId = searchParams.get("staffId");
    const dateStr = searchParams.get("date");

    const tenantId = await resolveTenantId(tenantParam);
    const scope = await getCallerStudentScope(request, tenantId);

    // 1. Staff / Teacher Attendance Query
    if (target === "STAFF" || staffId) {
      if (scope.isScoped) {
        return NextResponse.json({ success: true, target: "STAFF", data: [] });
      }
      const staffWhere: any = {};
      if (tenantId) staffWhere.tenantId = tenantId;
      if (staffId) staffWhere.staffId = staffId;
      if (dateStr) staffWhere.date = new Date(dateStr);

      const staffAttendances = await prisma.staffAttendance.findMany({
        where: staffWhere,
        include: {
          staff: {
            include: {
              user: { select: { id: true, name: true, email: true, phone: true } },
              department: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { date: "desc" },
        take: 100,
      });

      return NextResponse.json({ success: true, target: "STAFF", data: staffAttendances });
    }

    // 2. Student Attendance Query
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (sectionId) where.sectionId = sectionId;
    if (studentId) where.studentId = studentId;
    if (dateStr) where.date = new Date(dateStr);
    if (scope.isScoped) {
      where.studentId = { in: scope.studentIds };
    }

    const attendances = await prisma.studentAttendance.findMany({
      where,
      include: {
        student: {
          include: { user: { select: { name: true, email: true } } },
        },
        section: true,
      },
      orderBy: { date: "desc" },
      take: 100,
    });

    return NextResponse.json({ success: true, target: "STUDENT", data: attendances });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch attendance logs", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, date, sectionId, tenantId: rawTenantId, records, staffId, checkIn, checkOut, status, remarks } = body;

    if (date) {
      const datePart = String(date).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
        return NextResponse.json(
          { success: false, message: "Invalid attendance date format. Use YYYY-MM-DD." },
          { status: 400 }
        );
      }
      const now = new Date();
      const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const utcToday = now.toISOString().slice(0, 10);
      const maxAllowedToday = localToday > utcToday ? localToday : utcToday;
      if (datePart > maxAllowedToday) {
        return NextResponse.json(
          {
            success: false,
            message: `Future / advanced dates (${datePart}) cannot be set for attendance. Maximum allowed date is ${localToday}.`,
          },
          { status: 400 }
        );
      }
    }

    const tenantId = await resolveTenantId(rawTenantId);
    const attendanceDate = date ? new Date(date) : new Date();

    // 1. Teacher / Staff Attendance Recording (Batch or Clock-in)
    if (type === "STAFF") {
      // Single Teacher Clock-in / status update
      if (staffId) {
        const record = await prisma.staffAttendance.upsert({
          where: {
            staffId_date: { staffId, date: attendanceDate },
          },
          update: {
            status: status || "PRESENT",
            checkIn: checkIn ? new Date(checkIn) : new Date(),
            checkOut: checkOut ? new Date(checkOut) : undefined,
            remarks,
          },
          create: {
            staffId,
            date: attendanceDate,
            checkIn: checkIn ? new Date(checkIn) : new Date(),
            status: status || "PRESENT",
            remarks,
            tenantId,
          },
        });

        return NextResponse.json({
          success: true,
          data: record,
          message: "Faculty clock-in attendance logged!",
        });
      }

      // Batch Staff Attendance Roster
      if (Array.isArray(records)) {
        const staffRecords = await Promise.all(
          records.map((r: { staffId: string; status: any; checkIn?: string; checkOut?: string; remarks?: string }) =>
            prisma.staffAttendance.upsert({
              where: {
                staffId_date: { staffId: r.staffId, date: attendanceDate },
              },
              update: {
                status: r.status || "PRESENT",
                checkIn: r.checkIn ? new Date(r.checkIn) : undefined,
                checkOut: r.checkOut ? new Date(r.checkOut) : undefined,
                remarks: r.remarks,
              },
              create: {
                staffId: r.staffId,
                date: attendanceDate,
                status: r.status || "PRESENT",
                checkIn: r.checkIn ? new Date(r.checkIn) : new Date(),
                checkOut: r.checkOut ? new Date(r.checkOut) : undefined,
                remarks: r.remarks,
                tenantId,
              },
            })
          )
        );

        return NextResponse.json({
          success: true,
          data: staffRecords,
          message: `Synchronized attendance for ${staffRecords.length} faculty and staff!`,
        });
      }
    }

    // 2. Student Roll Call Attendance
    if (!sectionId || !Array.isArray(records)) {
      return NextResponse.json({ success: false, message: "sectionId and records array required for student roll call" }, { status: 400 });
    }

    const createdRecords = await Promise.all(
      records.map((r: { studentId: string; status: any; remarks?: string }) =>
        prisma.studentAttendance.upsert({
          where: {
            studentId_date: { studentId: r.studentId, date: attendanceDate },
          },
          update: {
            status: r.status || "PRESENT",
            remarks: r.remarks,
          },
          create: {
            studentId: r.studentId,
            sectionId,
            date: attendanceDate,
            status: r.status || "PRESENT",
            remarks: r.remarks,
            tenantId,
          },
        })
      )
    );

    return NextResponse.json({
      success: true,
      data: createdRecords,
      message: `Synchronized attendance for ${createdRecords.length} students!`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to submit attendance records", error: String(error) },
      { status: 500 }
    );
  }
}

// 3. Admin / Authorized Update of Individual Attendance Record
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, type = "STUDENT", status, remarks, checkIn, checkOut } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Attendance record ID is required for editing" },
        { status: 400 }
      );
    }

    if (type === "STAFF") {
      const updated = await prisma.staffAttendance.update({
        where: { id },
        data: {
          status: status || undefined,
          remarks: remarks !== undefined ? remarks : undefined,
          checkIn: checkIn ? new Date(checkIn) : undefined,
          checkOut: checkOut ? new Date(checkOut) : undefined,
        },
        include: {
          staff: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              department: { select: { id: true, name: true } },
            },
          },
        },
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: "Staff attendance record updated successfully",
      });
    }

    // Default to STUDENT attendance update
    const updated = await prisma.studentAttendance.update({
      where: { id },
      data: {
        status: status || undefined,
        remarks: remarks !== undefined ? remarks : undefined,
      },
      include: {
        student: {
          include: { user: { select: { name: true, email: true } } },
        },
        section: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Student attendance record updated successfully",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update attendance record", error: String(error) },
      { status: 500 }
    );
  }
}

// 4. Admin Delete of Attendance Record
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const type = searchParams.get("type") || "STUDENT"; // "STUDENT" or "STAFF"

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Attendance record ID is required for deletion" },
        { status: 400 }
      );
    }

    if (type === "STAFF") {
      await prisma.staffAttendance.delete({
        where: { id },
      });
      return NextResponse.json({
        success: true,
        message: "Staff attendance entry deleted successfully",
      });
    }

    await prisma.studentAttendance.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Student attendance entry deleted successfully",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete attendance record", error: String(error) },
      { status: 500 }
    );
  }
}
