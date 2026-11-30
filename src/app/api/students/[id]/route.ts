import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const student = await prisma.studentProfile.findUnique({
      where: { id },
      include: {
        user: true,
        gradeLevel: true,
        section: true,
        parent: true,
        attendances: { take: 10, orderBy: { date: "desc" } },
        invoices: { take: 5, orderBy: { createdAt: "desc" } },
      },
    });

    if (!student) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: student });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch student profile", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, phone, rollNumber, bloodGroup } = body;

    const updated = await prisma.studentProfile.update({
      where: { id },
      data: {
        rollNumber,
        bloodGroup,
        user: {
          update: {
            name,
            phone,
          },
        },
      },
      include: { user: true },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update student profile", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const student = await prisma.studentProfile.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!student) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    await prisma.user.delete({ where: { id: student.userId } });

    return NextResponse.json({ success: true, message: "Student deleted successfully" });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete student", error: String(error) },
      { status: 500 }
    );
  }
}
