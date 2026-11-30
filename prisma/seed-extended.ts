import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function main() {
  console.log("🌱 Seeding extended operational data...");

  const tenant = await prisma.tenant.findFirst({
    where: { slug: "ideal-school" },
  });

  if (!tenant) {
    console.error("Tenant not found");
    return;
  }

  const academicYear = await prisma.academicYear.findFirst({
    where: { tenantId: tenant.id },
  });

  const students = await prisma.studentProfile.findMany({
    where: { tenantId: tenant.id },
    include: { user: true },
  });

  const staff = await prisma.staffProfile.findMany({
    where: { tenantId: tenant.id },
    include: { user: true },
  });

  const gradeLevel = await prisma.gradeLevel.findFirst({
    where: { tenantId: tenant.id },
    include: { sections: true, subjects: true },
  });

  if (!academicYear || students.length === 0 || staff.length === 0 || !gradeLevel) {
    console.log("Dependencies missing for seed-extended");
    return;
  }

  const student1 = students[0];
  const teacher = staff.find((s) => s.user.role === "TEACHER") || staff[0];
  const section = gradeLevel.sections[0];
  const subject = gradeLevel.subjects[0];

  // 1. Invoices
  await prisma.studentInvoice.upsert({
    where: {
      invoiceNumber_tenantId: {
        invoiceNumber: "INV-2026-0001",
        tenantId: tenant.id,
      },
    },
    update: {},
    create: {
      invoiceNumber: "INV-2026-0001",
      studentId: student1.id,
      academicYearId: academicYear.id,
      dueDate: new Date("2026-11-25"),
      subTotal: 4500,
      totalAmount: 4500,
      paidAmount: 0,
      status: "UNPAID",
      tenantId: tenant.id,
    },
  });

  if (students.length > 1) {
    const student2 = students[1];
    const paidInv = await prisma.studentInvoice.upsert({
      where: {
        invoiceNumber_tenantId: {
          invoiceNumber: "INV-2026-0002",
          tenantId: tenant.id,
        },
      },
      update: {},
      create: {
        invoiceNumber: "INV-2026-0002",
        studentId: student2.id,
        academicYearId: academicYear.id,
        dueDate: new Date("2026-11-20"),
        subTotal: 4500,
        totalAmount: 4500,
        paidAmount: 4500,
        status: "PAID",
        tenantId: tenant.id,
      },
    });

    await prisma.paymentTransaction.create({
      data: {
        invoiceId: paidInv.id,
        amount: 4500,
        paymentMethod: "BKASH",
        transactionRef: "TXN-BKASH-882341",
        tenantId: tenant.id,
      },
    }).catch(() => null);
  }

  // 2. Homework
  if (section && subject && teacher) {
    await prisma.homework.create({
      data: {
        title: "Chapter 4: Quadratic Equations Problem Set",
        description: "Solve problems 14 through 28 from the board textbook. Provide detailed steps for discriminant and root calculations.",
        dueDate: new Date(Date.now() + 3 * 86400000),
        sectionId: section.id,
        subjectId: subject.id,
        teacherId: teacher.id,
        tenantId: tenant.id,
      },
    }).catch(() => null);
  }

  // 3. Time Slot & Routine
  const slot1 = await prisma.timeSlot.create({
    data: {
      periodNumber: 1,
      dayOfWeek: 0, // Sunday
      startTime: "09:00",
      endTime: "09:45",
      tenantId: tenant.id,
    },
  }).catch(() => null);

  if (slot1 && section && subject && teacher) {
    await prisma.classRoutine.create({
      data: {
        sectionId: section.id,
        subjectId: subject.id,
        teacherId: teacher.id,
        timeSlotId: slot1.id,
        roomNumber: "Room 201",
        tenantId: tenant.id,
      },
    }).catch(() => null);
  }

  // 4. Exam Group & Schedule
  const examGroup = await prisma.examGroup.create({
    data: {
      name: "First Term Mid-Term Examination 2026",
      academicYearId: academicYear.id,
      startDate: new Date("2026-04-10"),
      endDate: new Date("2026-04-20"),
      tenantId: tenant.id,
    },
  }).catch(() => null);

  if (examGroup && subject && gradeLevel) {
    const sch = await prisma.examSchedule.create({
      data: {
        examGroupId: examGroup.id,
        gradeLevelId: gradeLevel.id,
        subjectId: subject.id,
        examDate: new Date("2026-04-12"),
        startTime: "10:00",
        durationMinutes: 120,
        totalMarks: 100,
        passMarks: 40,
        tenantId: tenant.id,
      },
    }).catch(() => null);

    if (sch) {
      await prisma.examMark.create({
        data: {
          examScheduleId: sch.id,
          studentId: student1.id,
          marksObtained: 92,
          gradeLetter: "A+",
          gradePoint: 5.0,
          tenantId: tenant.id,
        },
      }).catch(() => null);
    }
  }

  // 5. Library Books
  await prisma.book.createMany({
    data: [
      {
        title: "Higher Secondary Physics: Mechanics & Waves",
        author: "Dr. Shahjahan Tapan",
        isbn: "978-984-33-1022-1",
        publisher: "Hasan Book House",
        category: "Science",
        totalCopies: 10,
        availableCopies: 8,
        tenantId: tenant.id,
      },
      {
        title: "Advanced General Mathematics for SSC",
        author: "Prof. Md. Shamsul Haque",
        isbn: "978-984-33-2144-8",
        publisher: "Standard Publications",
        category: "Mathematics",
        totalCopies: 12,
        availableCopies: 12,
        tenantId: tenant.id,
      },
      {
        title: "English Grammar & Composition in Practice",
        author: "P. C. Das",
        isbn: "978-0-19-562911-3",
        publisher: "Oxford University Press",
        category: "Language",
        totalCopies: 15,
        availableCopies: 14,
        tenantId: tenant.id,
      },
    ],
    skipDuplicates: true,
  });

  // 6. Payroll Record
  if (teacher) {
    await prisma.payroll.create({
      data: {
        staffId: teacher.id,
        payrollMonth: 11,
        payrollYear: 2026,
        baseSalary: 65000,
        allowances: 6000,
        deductions: 3000,
        netSalary: 68000,
        status: "PAID",
        paymentDate: new Date(),
        paymentMethod: "BANK_TRANSFER",
        tenantId: tenant.id,
      },
    }).catch(() => null);
  }

  // 7. Conversation & Messages
  const adminUser = staff[0].user;
  const conv = await prisma.conversation.create({
    data: {
      title: "Academic Counseling & Performance Review",
      tenantId: tenant.id,
      members: {
        create: [
          { userId: adminUser.id },
          { userId: student1.user.id },
        ],
      },
    },
  }).catch(() => null);

  if (conv) {
    await prisma.chatMessage.createMany({
      data: [
        {
          conversationId: conv.id,
          senderId: adminUser.id,
          content: "Welcome to the term consultation channel. Please let us know if you need any assistance regarding course schedules.",
        },
        {
          conversationId: conv.id,
          senderId: student1.user.id,
          content: "Thank you, sir! I am preparing for the upcoming Mathematics mid-term.",
        },
      ],
    }).catch(() => null);
  }

  // 8. Campus Expense
  const cat = await prisma.expenseCategory.create({
    data: {
      name: "Laboratory Equipment & Consumables",
      tenantId: tenant.id,
    },
  }).catch(() => null);

  if (cat) {
    await prisma.expense.create({
      data: {
        title: "Microscope Slides and Science Kit Restock",
        amount: 14500,
        date: new Date(),
        description: "Procurement of science kits for secondary physics and biology labs.",
        categoryId: cat.id,
        tenantId: tenant.id,
      },
    }).catch(() => null);
  }

  console.log("✅ Extended seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
