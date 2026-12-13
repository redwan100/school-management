import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");

    const tenantId = await resolveTenantId(tenantParam);
    const scope = await getCallerStudentScope(request, tenantId);

    const books = await prisma.book.findMany({
      where: { tenantId },
      include: {
        issues: {
          ...(scope.isScoped ? { where: { studentId: { in: scope.studentIds } } } : {}),
          include: {
            student: {
              include: { user: { select: { name: true, email: true } } },
            },
            staff: {
              include: { user: { select: { name: true, email: true } } },
            },
          },
          orderBy: { issueDate: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: books });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch library books", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      type,
      bookId,
      studentId,
      staffId,
      issueId,
      dueDate,
      title,
      author,
      isbn,
      publisher,
      category,
      totalCopies,
      availableCopies,
      tenantId: rawTenantId,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Issue Book to Student or Staff
    if (type === "ISSUE") {
      if (!bookId) {
        return NextResponse.json({ success: false, message: "bookId is required" }, { status: 400 });
      }

      const book = await prisma.book.findUnique({ where: { id: bookId } });
      if (!book || book.availableCopies <= 0) {
        return NextResponse.json({ success: false, message: "Book is currently out of stock" }, { status: 400 });
      }

      let resolvedStudentId = studentId;
      if (!resolvedStudentId && !staffId) {
        const firstStudent = await prisma.studentProfile.findFirst({ where: { tenantId } });
        resolvedStudentId = firstStudent?.id;
      }

      const issue = await prisma.bookIssue.create({
        data: {
          bookId,
          studentId: resolvedStudentId || null,
          staffId: staffId || null,
          issueDate: new Date(),
          dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 14 * 86400000), // 14-day borrowing
          status: "ISSUED",
          tenantId,
        },
      });

      await prisma.book.update({
        where: { id: bookId },
        data: { availableCopies: { decrement: 1 } },
      });

      return NextResponse.json({
        success: true,
        data: issue,
        message: `Book "${book.title}" successfully issued!`,
      }, { status: 201 });
    }

    // 2. Return Issued Book
    if (type === "RETURN") {
      if (!issueId) {
        return NextResponse.json({ success: false, message: "issueId is required" }, { status: 400 });
      }

      const issue = await prisma.bookIssue.findUnique({ where: { id: issueId } });
      if (!issue) {
        return NextResponse.json({ success: false, message: "Issue record not found" }, { status: 404 });
      }

      const updated = await prisma.bookIssue.update({
        where: { id: issueId },
        data: {
          returnDate: new Date(),
          status: "RETURNED",
        },
      });

      await prisma.book.update({
        where: { id: issue.bookId },
        data: { availableCopies: { increment: 1 } },
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: "Book successfully checked in and returned to library circulation!",
      });
    }

    // 3. Default: Add New Book to Catalog
    if (!title || !author) {
      return NextResponse.json({ success: false, message: "Title and Author are required" }, { status: 400 });
    }

    const copies = Number(totalCopies) || 5;

    const book = await prisma.book.create({
      data: {
        title,
        author,
        isbn: isbn || null,
        publisher: publisher || null,
        category: category || "General Reference",
        totalCopies: copies,
        availableCopies: availableCopies ? Number(availableCopies) : copies,
        tenantId,
      },
    });

    return NextResponse.json({ success: true, data: book, message: "Book accessioned to library!" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to process library operation", error: String(error) },
      { status: 500 }
    );
  }
}
