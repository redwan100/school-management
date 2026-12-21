import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { isClassFeePaid } from "@/lib/fee-matching";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";

export const dynamic = "force-dynamic";

function isFeeAdmin(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN" || role === "ACCOUNTANT";
}

function getCallerContext(
  request: Request,
  fallback?: { role?: string | null; userId?: string | null; email?: string | null }
) {
  const role = String(
    request.headers.get("x-user-role") || fallback?.role || ""
  )
    .trim()
    .toUpperCase();
  const userId = String(
    request.headers.get("x-user-id") || fallback?.userId || ""
  ).trim();
  const email = String(
    request.headers.get("x-user-email") || fallback?.email || ""
  )
    .trim()
    .toLowerCase();

  return { role, userId, email };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const gradeLevelId = searchParams.get("gradeLevelId");
    const activeOnly = searchParams.get("activeOnly") === "true";
    const search = searchParams.get("search")?.trim() || "";
    const frequency = searchParams.get("frequency")?.trim().toUpperCase() || "";
    const status = searchParams.get("status")?.trim().toUpperCase() || "";
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");

    const isPaginated = pageParam !== null || limitParam !== null;
    const rawPage = pageParam ? parseInt(pageParam, 10) : 1;
    const rawLimit = limitParam ? parseInt(limitParam, 10) : 8;
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 8;
    let page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;

    const { role, userId, email } = getCallerContext(request, {
      role: searchParams.get("role"),
      userId: searchParams.get("userId"),
      email: searchParams.get("email"),
    });

    const tenantId = await resolveTenantId(tenantParam);
    const baseWhere: any = { tenantId };
    if (activeOnly || role === "STUDENT" || role === "PARENT") {
      baseWhere.isActive = true;
    }
    let studentMeta: any = null;
    let studentIdsForPaidCheck: string[] = [];

    if (role === "STUDENT" || role === "PARENT") {
      if (!userId && !email) {
        return NextResponse.json({
          success: true,
          data: [],
          paidFees: [],
          totalClassFeesCount: 0,
          allFeesPaid: false,
          studentMeta: null,
          summary: {
            totalFeesCount: 0,
            totalAssignedAmount: 0,
            distinctClassesCount: 0,
            withImagesCount: 0,
          },
          pagination: {
            page: 1,
            limit,
            total: 0,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        });
      }

      const user = await prisma.user.findFirst({
        where: userId
          ? { id: userId, tenantId }
          : { email, tenantId },
        include: {
          studentProfile: {
            include: {
              gradeLevel: { select: { id: true, name: true, orderIndex: true } },
              section: { select: { id: true, name: true } },
            },
          },
          parentProfile: {
            include: {
              children: {
                include: {
                  gradeLevel: { select: { id: true, name: true, orderIndex: true } },
                  section: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      });

      if (role === "STUDENT" && user?.studentProfile) {
        baseWhere.gradeLevelId = user.studentProfile.gradeLevelId;
        studentIdsForPaidCheck = [user.studentProfile.id];
        studentMeta = {
          studentId: user.studentProfile.id,
          studentName: user.name,
          className: user.studentProfile.gradeLevel?.name || "Enrolled Class",
          gradeLevelId: user.studentProfile.gradeLevelId,
          sectionName: user.studentProfile.section?.name || "",
          rollNumber: user.studentProfile.rollNumber,
          admissionNumber: user.studentProfile.admissionNumber,
        };
      } else if (
        role === "PARENT" &&
        user?.parentProfile?.children &&
        user.parentProfile.children.length > 0
      ) {
        const gradeIds = Array.from(
          new Set(user.parentProfile.children.map((c) => c.gradeLevelId))
        );
        baseWhere.gradeLevelId = { in: gradeIds };
        studentIdsForPaidCheck = user.parentProfile.children.map((c) => c.id);
        const firstChild = user.parentProfile.children[0];
        studentMeta = {
          studentId: firstChild.id,
          studentName: user.name,
          className: firstChild.gradeLevel?.name || "Ward Class",
          gradeLevelId: firstChild.gradeLevelId,
          sectionName: firstChild.section?.name || "",
          rollNumber: firstChild.rollNumber,
          admissionNumber: firstChild.admissionNumber,
        };
      } else {
        return NextResponse.json({
          success: true,
          data: [],
          paidFees: [],
          totalClassFeesCount: 0,
          allFeesPaid: false,
          studentMeta: null,
          summary: {
            totalFeesCount: 0,
            totalAssignedAmount: 0,
            distinctClassesCount: 0,
            withImagesCount: 0,
          },
          pagination: {
            page: 1,
            limit,
            total: 0,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        });
      }
    } else if (!isFeeAdmin(role)) {
      return NextResponse.json(
        { success: false, message: "Your role does not have permission to access class fees." },
        { status: 403 }
      );
    }

    const andConditions: any[] = [];
    if (isFeeAdmin(role) && gradeLevelId && gradeLevelId !== "ALL") {
      andConditions.push({ gradeLevelId });
    }
    if (frequency && frequency !== "ALL") {
      andConditions.push({ frequency });
    }
    if (isFeeAdmin(role) && status === "ACTIVE") {
      andConditions.push({ isActive: true });
    } else if (isFeeAdmin(role) && status === "INACTIVE") {
      andConditions.push({ isActive: false });
    }
    if (search) {
      andConditions.push({
        OR: [
          { title: { contains: search, mode: "insensitive" } },
          { description: { contains: search, mode: "insensitive" } },
          { gradeLevel: { name: { contains: search, mode: "insensitive" } } },
        ],
      });
    }

    const where: any =
      andConditions.length > 0 ? { ...baseWhere, AND: andConditions } : baseWhere;

    const feeInclude = {
      gradeLevel: {
        select: { id: true, name: true, orderIndex: true },
      },
    };

    if (role === "STUDENT" || role === "PARENT") {
      const [allRoleFees, filteredRoleFees, paidInvoices] = await Promise.all([
        prisma.classFee.findMany({
          where: baseWhere,
          include: feeInclude,
          orderBy: [{ createdAt: "desc" }],
        }),
        prisma.classFee.findMany({
          where,
          include: feeInclude,
          orderBy: [{ createdAt: "desc" }],
        }),
        studentIdsForPaidCheck.length
          ? prisma.studentInvoice.findMany({
              where: {
                tenantId,
                studentId: { in: studentIdsForPaidCheck },
                status: "PAID",
              },
              include: { items: true },
            })
          : Promise.resolve([]),
      ]);

      const allUnpaid = allRoleFees.filter((fee) => !isClassFeePaid(fee, paidInvoices));
      const paidFees = allRoleFees.filter((fee) => isClassFeePaid(fee, paidInvoices));
      const filteredUnpaid = filteredRoleFees.filter((fee) => !isClassFeePaid(fee, paidInvoices));

      const total = filteredUnpaid.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      if (isPaginated && page > totalPages) page = totalPages;

      const pagedData = isPaginated
        ? filteredUnpaid.slice((page - 1) * limit, page * limit)
        : filteredUnpaid;

      return NextResponse.json({
        success: true,
        data: pagedData,
        paidFees,
        totalClassFeesCount: allRoleFees.length,
        allFeesPaid: allRoleFees.length > 0 && allUnpaid.length === 0,
        studentMeta,
        summary: {
          totalFeesCount: allUnpaid.length,
          totalAssignedAmount: allUnpaid.reduce((acc, f) => acc + Number(f.amount || 0), 0),
          distinctClassesCount: new Set(allUnpaid.map((f) => f.gradeLevelId)).size,
          withImagesCount: allUnpaid.filter((f) => Boolean(f.imageUrl)).length,
        },
        pagination: {
          page: isPaginated ? page : 1,
          limit: isPaginated ? limit : total || 1,
          total,
          totalPages: isPaginated ? totalPages : 1,
          hasNextPage: isPaginated ? page < totalPages : false,
          hasPrevPage: isPaginated ? page > 1 : false,
        },
      });
    }

    const [total, allSummaryFees] = await Promise.all([
      prisma.classFee.count({ where }),
      prisma.classFee.findMany({
        where: baseWhere,
        select: {
          id: true,
          amount: true,
          gradeLevelId: true,
          imageUrl: true,
        },
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    if (isPaginated && page > totalPages) page = totalPages;

    const fees = await prisma.classFee.findMany({
      where,
      include: feeInclude,
      orderBy: [{ createdAt: "desc" }],
      ...(isPaginated ? { skip: (page - 1) * limit, take: limit } : {}),
    });

    const summary = {
      totalFeesCount: allSummaryFees.length,
      totalAssignedAmount: allSummaryFees.reduce((acc, f) => acc + Number(f.amount || 0), 0),
      distinctClassesCount: new Set(allSummaryFees.map((f) => f.gradeLevelId)).size,
      withImagesCount: allSummaryFees.filter((f) => Boolean(f.imageUrl)).length,
    };

    return NextResponse.json({
      success: true,
      data: fees,
      paidFees: [],
      totalClassFeesCount: allSummaryFees.length,
      allFeesPaid: false,
      studentMeta,
      summary,
      pagination: {
        page: isPaginated ? page : 1,
        limit: isPaginated ? limit : total || 1,
        total,
        totalPages: isPaginated ? totalPages : 1,
        hasNextPage: isPaginated ? page < totalPages : false,
        hasPrevPage: isPaginated ? page > 1 : false,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to load class fees", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      title,
      amount,
      frequency,
      dueDate,
      description,
      imageUrl,
      isActive,
      gradeLevelId,
      gradeLevelIds,
      tenantId: rawTenantId,
      role: bodyRole,
    } = body;

    const { role } = getCallerContext(request, { role: bodyRole });
    if (!isFeeAdmin(role)) {
      return NextResponse.json(
        { success: false, message: "Only Admin / Super Admin is authorized to create fees." },
        { status: 403 }
      );
    }

    const cleanTitle = String(title || "").trim();
    const numericAmount = Number(amount);

    if (!cleanTitle) {
      return NextResponse.json(
        { success: false, message: "Fee title is required." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return NextResponse.json(
        { success: false, message: "Fee amount must be greater than 0." },
        { status: 400 }
      );
    }

    const targetGradeIds: string[] = Array.isArray(gradeLevelIds) && gradeLevelIds.length > 0
      ? Array.from(new Set(gradeLevelIds.map((id: any) => String(id).trim()).filter(Boolean)))
      : gradeLevelId
      ? [String(gradeLevelId).trim()]
      : [];

    if (targetGradeIds.length === 0) {
      return NextResponse.json(
        { success: false, message: "Please assign at least one class for this fee." },
        { status: 400 }
      );
    }

    const tenantId = await resolveTenantId(rawTenantId);

    const validGrades = await prisma.gradeLevel.findMany({
      where: { tenantId, id: { in: targetGradeIds } },
      select: { id: true },
    });

    if (validGrades.length !== targetGradeIds.length) {
      return NextResponse.json(
        { success: false, message: "One or more selected classes do not exist." },
        { status: 400 }
      );
    }

    const parsedDueDate = dueDate ? new Date(dueDate) : null;
    if (parsedDueDate && Number.isNaN(parsedDueDate.getTime())) {
      return NextResponse.json(
        { success: false, message: "Invalid due date format." },
        { status: 400 }
      );
    }

    const allowedFrequencies = new Set(["MONTHLY", "ONETIME", "YEARLY", "TERM"]);
    const cleanFrequency = allowedFrequencies.has(String(frequency || "").toUpperCase())
      ? String(frequency).toUpperCase()
      : "MONTHLY";

    const cleanDescription = description ? String(description).trim() : null;
    const cleanImageUrl = imageUrl ? String(imageUrl).trim() : null;
    const isFeeActive = typeof isActive === "boolean" ? isActive : true;
    const defaultDueDate = parsedDueDate || new Date(Date.now() + 15 * 86400000);

    let academicYear = await prisma.academicYear.findFirst({
      where: { tenantId },
      orderBy: [{ isCurrent: "desc" }, { createdAt: "desc" }],
    });

    if (!academicYear) {
      const yr = new Date().getFullYear();
      academicYear = await prisma.academicYear.create({
        data: {
          name: `${yr}-${yr + 1}`,
          startDate: new Date(yr, 0, 1),
          endDate: new Date(yr, 11, 31),
          isCurrent: true,
          tenantId,
        },
      });
    }

    const enrolledStudents = await prisma.studentProfile.findMany({
      where: {
        tenantId,
        gradeLevelId: { in: targetGradeIds },
      },
      select: { id: true, gradeLevelId: true },
      orderBy: { rollNumber: "asc" },
    });

    const studentsByGrade = new Map<string, string[]>();
    for (const st of enrolledStudents) {
      const list = studentsByGrade.get(st.gradeLevelId) || [];
      list.push(st.id);
      studentsByGrade.set(st.gradeLevelId, list);
    }

    const timestampPrefix = Date.now().toString().slice(-6);
    let invoiceSeq = 1;

    const { createdFees, autoInvoicesCreated } = await prisma.$transaction(
      async (tx) => {
        const feesList: any[] = [];
        let createdInvoicesCount = 0;

        for (const gId of targetGradeIds) {
          const createdFee = await tx.classFee.create({
            data: {
              title: cleanTitle,
              amount: numericAmount,
              frequency: cleanFrequency,
              dueDate: parsedDueDate,
              description: cleanDescription,
              imageUrl: cleanImageUrl,
              isActive: isFeeActive,
              gradeLevelId: gId,
              tenantId,
            },
            include: {
              gradeLevel: { select: { id: true, name: true, orderIndex: true } },
            },
          });
          feesList.push(createdFee);

          const targetStudents = isFeeActive ? studentsByGrade.get(gId) || [] : [];
          for (const studentId of targetStudents) {
            const uniqueInvNumber = `INV-${timestampPrefix}-${String(
              invoiceSeq++
            ).padStart(3, "0")}`;

            await tx.studentInvoice.create({
              data: {
                invoiceNumber: uniqueInvNumber,
                studentId,
                academicYearId: academicYear.id,
                dueDate: defaultDueDate,
                subTotal: numericAmount,
                totalAmount: numericAmount,
                paidAmount: 0,
                status: "UNPAID",
                tenantId,
                items: {
                  create: [
                    {
                      description: cleanTitle,
                      amount: numericAmount,
                      classFeeId: createdFee.id,
                    },
                  ],
                },
              },
            });
            createdInvoicesCount += 1;
          }
        }

        return {
          createdFees: feesList,
          autoInvoicesCreated: createdInvoicesCount,
        };
      }
    );

    const invoiceSummary =
      autoInvoicesCreated > 0
        ? ` & ${autoInvoicesCreated} student invoice(s) auto-created!`
        : "!";

    return NextResponse.json(
      {
        success: true,
        data: createdFees.length === 1 ? createdFees[0] : createdFees,
        count: createdFees.length,
        autoInvoicesCreated,
        message:
          createdFees.length > 1
            ? `Fee assigned to ${createdFees.length} classes${invoiceSummary}`
            : `Class fee created${invoiceSummary}`,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create class fee", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      title,
      amount,
      frequency,
      dueDate,
      description,
      imageUrl,
      isActive,
      gradeLevelId,
      role: bodyRole,
    } = body;

    const { role } = getCallerContext(request, { role: bodyRole });
    if (!isFeeAdmin(role)) {
      return NextResponse.json(
        { success: false, message: "Only Admin / Super Admin is authorized to update fees." },
        { status: 403 }
      );
    }

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Fee ID is required." },
        { status: 400 }
      );
    }

    const cleanTitle = title !== undefined ? String(title).trim() : undefined;
    if (cleanTitle !== undefined && !cleanTitle) {
      return NextResponse.json(
        { success: false, message: "Fee title cannot be empty." },
        { status: 400 }
      );
    }

    const numericAmount = amount !== undefined ? Number(amount) : undefined;
    if (numericAmount !== undefined && (!Number.isFinite(numericAmount) || numericAmount <= 0)) {
      return NextResponse.json(
        { success: false, message: "Fee amount must be greater than 0." },
        { status: 400 }
      );
    }

    let parsedDueDate: Date | null | undefined = undefined;
    if (dueDate === "" || dueDate === null) {
      parsedDueDate = null;
    } else if (dueDate !== undefined) {
      const d = new Date(dueDate);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json(
          { success: false, message: "Invalid due date format." },
          { status: 400 }
        );
      }
      parsedDueDate = d;
    }

    const allowedFrequencies = new Set(["MONTHLY", "ONETIME", "YEARLY", "TERM"]);
    const cleanFrequency =
      frequency && allowedFrequencies.has(String(frequency).toUpperCase())
        ? String(frequency).toUpperCase()
        : undefined;

    const existingFee = await prisma.classFee.findUnique({
      where: { id },
      include: { gradeLevel: { select: { name: true } } },
    });

    if (!existingFee) {
      return NextResponse.json(
        { success: false, message: "Class fee not found." },
        { status: 404 }
      );
    }

    const actor = await resolveAuditActor(request);
    const beforeSnapshot = {
      title: existingFee.title,
      amount: Number(existingFee.amount),
      frequency: existingFee.frequency,
      dueDate: existingFee.dueDate,
      description: existingFee.description,
      isActive: existingFee.isActive,
      gradeLevelId: existingFee.gradeLevelId,
    };

    const updated = await prisma.$transaction(async (tx) => {
      const nextFee = await tx.classFee.update({
        where: { id },
        data: {
          ...(cleanTitle !== undefined ? { title: cleanTitle } : {}),
          ...(numericAmount !== undefined ? { amount: numericAmount } : {}),
          ...(cleanFrequency ? { frequency: cleanFrequency } : {}),
          ...(parsedDueDate !== undefined ? { dueDate: parsedDueDate } : {}),
          ...(description !== undefined
            ? { description: description ? String(description).trim() : null }
            : {}),
          ...(imageUrl !== undefined
            ? { imageUrl: imageUrl ? String(imageUrl).trim() : null }
            : {}),
          ...(typeof isActive === "boolean" ? { isActive } : {}),
          ...(gradeLevelId ? { gradeLevelId: String(gradeLevelId).trim() } : {}),
        },
        include: {
          gradeLevel: { select: { id: true, name: true, orderIndex: true } },
        },
      });

      const afterSnapshot = {
        title: nextFee.title,
        amount: Number(nextFee.amount),
        frequency: nextFee.frequency,
        dueDate: nextFee.dueDate,
        description: nextFee.description,
        isActive: nextFee.isActive,
        gradeLevelId: nextFee.gradeLevelId,
      };

      await createAuditLog(
        {
          tenantId: nextFee.tenantId,
          actorId: actor.actorId,
          actorName: actor.actorName,
          actorRole: actor.actorRole,
          action: "UPDATE",
          module: "FEES",
          entityType: "ClassFee",
          entityId: nextFee.id,
          severity: "CRITICAL",
          summary: `Updated class fee "${nextFee.title}" (${nextFee.gradeLevel?.name || "Class"}) — amount ${Number(nextFee.amount)}`,
          before: beforeSnapshot,
          after: afterSnapshot,
          request,
        },
        tx
      );

      return nextFee;
    });

    const isStatusOnlyToggle =
      typeof isActive === "boolean" &&
      cleanTitle === undefined &&
      numericAmount === undefined;

    return NextResponse.json({
      success: true,
      data: updated,
      message: isStatusOnlyToggle
        ? updated.isActive
          ? "Class fee activated!"
          : "Class fee deactivated!"
        : "Class fee updated successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update class fee", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const { role } = getCallerContext(request, { role: searchParams.get("role") });

    if (!isFeeAdmin(role)) {
      return NextResponse.json(
        { success: false, message: "Only Admin / Super Admin is authorized to delete fees." },
        { status: 403 }
      );
    }

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Fee ID is required." },
        { status: 400 }
      );
    }

    const existingFee = await prisma.classFee.findUnique({
      where: { id },
      include: { gradeLevel: { select: { name: true } } },
    });

    if (!existingFee) {
      return NextResponse.json(
        { success: false, message: "Class fee not found." },
        { status: 404 }
      );
    }

    const actor = await resolveAuditActor(request);

    await prisma.$transaction(async (tx) => {
      // Clean up auto-generated unpaid invoices tied solely to this fee
      const deletedInvoices = await tx.studentInvoice.deleteMany({
        where: {
          status: "UNPAID",
          paidAmount: 0,
          items: {
            some: { classFeeId: id },
          },
        },
      });

      await tx.classFee.delete({ where: { id } });

      await createAuditLog(
        {
          tenantId: existingFee.tenantId,
          actorId: actor.actorId,
          actorName: actor.actorName,
          actorRole: actor.actorRole,
          action: "DELETE",
          module: "FEES",
          entityType: "ClassFee",
          entityId: existingFee.id,
          severity: "CRITICAL",
          summary: `Deleted class fee "${existingFee.title}" (${existingFee.gradeLevel?.name || "Class"}) & voided ${deletedInvoices.count} unpaid invoice(s)`,
          oldValues: {
            title: existingFee.title,
            amount: Number(existingFee.amount),
            frequency: existingFee.frequency,
            gradeLevel: existingFee.gradeLevel?.name || null,
            voidedUnpaidInvoices: deletedInvoices.count,
          },
          request,
        },
        tx
      );
    });

    return NextResponse.json({
      success: true,
      message: "Class fee deleted successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete class fee", error: String(error) },
      { status: 500 }
    );
  }
}
