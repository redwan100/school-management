import { prisma } from "../src/lib/prisma";

async function main() {
  console.log("🌱 Starting database seeding...");

  // 1. Create Super Admin (Global - no tenantId)
  const superAdmin = await prisma.user.upsert({
    where: {
      email_tenantId: {
        email: "superadmin@saas.com",
        tenantId: "", // Or handled via findFirst
      },
    },
    update: {},
    create: {
      email: "superadmin@saas.com",
      name: "SaaS Super Admin",
      role: "SUPER_ADMIN",
      passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W", // password: password123
      phone: "+8801700000001",
    },
  }).catch(async () => {
    // If composite unique constraint on null tenantId:
    const existing = await prisma.user.findFirst({ where: { email: "superadmin@saas.com" } });
    if (existing) return existing;
    return prisma.user.create({
      data: {
        email: "superadmin@saas.com",
        name: "SaaS Super Admin",
        role: "SUPER_ADMIN",
        passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
        phone: "+8801700000001",
      },
    });
  });

  console.log("✓ Super Admin ready:", superAdmin.email);

  // 2. Create Tenant 1 (Ideal International School)
  const tenant1 = await prisma.tenant.upsert({
    where: { slug: "ideal-school" },
    update: {},
    create: {
      name: "Ideal International School",
      slug: "ideal-school",
      email: "contact@idealschool.edu",
      phone: "+8801811223344",
      address: "12/A Dhanmondi, Dhaka",
      city: "Dhaka",
      country: "Bangladesh",
      currency: "BDT",
      subscriptionPlan: "ENTERPRISE",
      subscriptionStatus: "ACTIVE",
    },
  });

  // 3. Create Tenant 2 (Greenwood High School)
  const tenant2 = await prisma.tenant.upsert({
    where: { slug: "greenwood-high" },
    update: {},
    create: {
      name: "Greenwood High School",
      slug: "greenwood-high",
      email: "info@greenwood.edu",
      phone: "+8801922334455",
      address: "Plot 4, Sector 7, Uttara, Dhaka",
      city: "Dhaka",
      country: "Bangladesh",
      currency: "BDT",
      subscriptionPlan: "PRO",
      subscriptionStatus: "ACTIVE",
    },
  });

  console.log("✓ Tenants ready:", tenant1.name, "&", tenant2.name);

  // 4. Create Academic Year & Term for Tenant 1
  const academicYear = await prisma.academicYear.upsert({
    where: {
      name_tenantId: {
        name: "2026-2027",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      name: "2026-2027",
      startDate: new Date("2026-01-01"),
      endDate: new Date("2026-12-31"),
      isCurrent: true,
      tenantId: tenant1.id,
    },
  });

  const term1 = await prisma.academicTerm.create({
    data: {
      name: "First Term 2026",
      startDate: new Date("2026-01-01"),
      endDate: new Date("2026-06-30"),
      isCurrent: true,
      academicYearId: academicYear.id,
      tenantId: tenant1.id,
    },
  }).catch(() => null);

  // 5. Classes (GradeLevels) & Sections
  const class10 = await prisma.gradeLevel.upsert({
    where: {
      name_tenantId: {
        name: "Class 10",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      name: "Class 10",
      orderIndex: 10,
      tenantId: tenant1.id,
    },
  });

  const class9 = await prisma.gradeLevel.upsert({
    where: {
      name_tenantId: {
        name: "Class 9",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      name: "Class 9",
      orderIndex: 9,
      tenantId: tenant1.id,
    },
  });

  const sectionA = await prisma.section.upsert({
    where: {
      name_gradeLevelId_tenantId: {
        name: "Section A",
        gradeLevelId: class10.id,
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      name: "Section A",
      capacity: 45,
      gradeLevelId: class10.id,
      tenantId: tenant1.id,
    },
  });

  // 6. Department & School Admin User
  const adminDept = await prisma.department.upsert({
    where: {
      name_tenantId: {
        name: "Administration",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      name: "Administration",
      tenantId: tenant1.id,
    },
  });

  const scienceDept = await prisma.department.upsert({
    where: {
      name_tenantId: {
        name: "Science",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      name: "Science",
      tenantId: tenant1.id,
    },
  });

  // School Admin User
  const schoolAdminUser = await prisma.user.upsert({
    where: {
      email_tenantId: {
        email: "admin@ideal.edu",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      email: "admin@ideal.edu",
      name: "Dr. Farhan Chowdhury",
      role: "SCHOOL_ADMIN",
      passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
      phone: "+8801711002233",
      tenantId: tenant1.id,
    },
  });

  await prisma.staffProfile.upsert({
    where: {
      employeeId_tenantId: {
        employeeId: "ADM-001",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      employeeId: "ADM-001",
      userId: schoolAdminUser.id,
      designation: "Principal & Head Administrator",
      departmentId: adminDept.id,
      joiningDate: new Date("2020-01-01"),
      baseSalary: 120000.0,
      tenantId: tenant1.id,
    },
  });

  // 7. Teacher User
  const teacherUser = await prisma.user.upsert({
    where: {
      email_tenantId: {
        email: "teacher.rahim@ideal.edu",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      email: "teacher.rahim@ideal.edu",
      name: "Professor Abdur Rahim",
      role: "TEACHER",
      passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
      phone: "+8801722334455",
      tenantId: tenant1.id,
    },
  });

  const teacherProfile = await prisma.staffProfile.upsert({
    where: {
      employeeId_tenantId: {
        employeeId: "TCH-101",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      employeeId: "TCH-101",
      userId: teacherUser.id,
      designation: "Senior Mathematics Teacher",
      departmentId: scienceDept.id,
      joiningDate: new Date("2022-03-01"),
      baseSalary: 65000.0,
      tenantId: tenant1.id,
    },
  });

  // Assign Teacher as Section Teacher
  await prisma.section.update({
    where: { id: sectionA.id },
    data: { classTeacherId: teacherProfile.id },
  });

  // 8. Subjects
  const mathSubject = await prisma.subject.upsert({
    where: {
      code_gradeLevelId_tenantId: {
        code: "MATH-10",
        gradeLevelId: class10.id,
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      name: "General Mathematics",
      code: "MATH-10",
      gradeLevelId: class10.id,
      tenantId: tenant1.id,
    },
  });

  // 9. Parent User & Profile
  const parentUser = await prisma.user.upsert({
    where: {
      email_tenantId: {
        email: "parent.kamal@ideal.edu",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      email: "parent.kamal@ideal.edu",
      name: "Kamal Hossain",
      role: "PARENT",
      passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
      phone: "+8801833445566",
      tenantId: tenant1.id,
    },
  });

  const parentProfile = await prisma.parentProfile.upsert({
    where: { userId: parentUser.id },
    update: {},
    create: {
      userId: parentUser.id,
      fatherName: "Kamal Hossain",
      fatherPhone: "+8801833445566",
      fatherOccupation: "Senior Engineer",
      motherName: "Nasreen Sultana",
      residentialAddress: "House 24, Road 5, Dhanmondi, Dhaka",
      tenantId: tenant1.id,
    },
  });

  // 10. Student User & Profile
  const studentUser1 = await prisma.user.upsert({
    where: {
      email_tenantId: {
        email: "student.arif@ideal.edu",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      email: "student.arif@ideal.edu",
      name: "Arif Hossain",
      role: "STUDENT",
      passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
      phone: "+8801744556677",
      tenantId: tenant1.id,
    },
  });

  await prisma.studentProfile.upsert({
    where: {
      admissionNumber_tenantId: {
        admissionNumber: "ADM-2026-1001",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      admissionNumber: "ADM-2026-1001",
      rollNumber: "01",
      userId: studentUser1.id,
      gender: "MALE",
      dateOfBirth: new Date("2010-05-15"),
      bloodGroup: "O_POSITIVE",
      gradeLevelId: class10.id,
      sectionId: sectionA.id,
      parentId: parentProfile.id,
      tenantId: tenant1.id,
    },
  });

  const studentUser2 = await prisma.user.upsert({
    where: {
      email_tenantId: {
        email: "student.nila@ideal.edu",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      email: "student.nila@ideal.edu",
      name: "Nila Chowdhury",
      role: "STUDENT",
      passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
      phone: "+8801755667788",
      tenantId: tenant1.id,
    },
  });

  await prisma.studentProfile.upsert({
    where: {
      admissionNumber_tenantId: {
        admissionNumber: "ADM-2026-1002",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      admissionNumber: "ADM-2026-1002",
      rollNumber: "02",
      userId: studentUser2.id,
      gender: "FEMALE",
      dateOfBirth: new Date("2010-09-21"),
      bloodGroup: "A_POSITIVE",
      gradeLevelId: class10.id,
      sectionId: sectionA.id,
      tenantId: tenant1.id,
    },
  });

  // 11. Fee Category & Structures
  const tuitionFeeCat = await prisma.feeCategory.upsert({
    where: {
      name_tenantId: {
        name: "Monthly Tuition Fee",
        tenantId: tenant1.id,
      },
    },
    update: {},
    create: {
      name: "Monthly Tuition Fee",
      description: "Regular academic monthly tuition",
      tenantId: tenant1.id,
    },
  });

  await prisma.feeStructure.upsert({
    where: {
      feeCategoryId_gradeLevelId_academicYearId: {
        feeCategoryId: tuitionFeeCat.id,
        gradeLevelId: class10.id,
        academicYearId: academicYear.id,
      },
    },
    update: {},
    create: {
      feeCategoryId: tuitionFeeCat.id,
      gradeLevelId: class10.id,
      academicYearId: academicYear.id,
      amount: 4500.0,
      frequency: "MONTHLY",
      tenantId: tenant1.id,
    },
  });

  // 12. Notice Board Announcement
  await prisma.notice.create({
    data: {
      title: "Annual Sports Day & Cultural Fest 2026",
      content: "All students, teachers, and respected parents are warmly invited to the Annual Sports Meet scheduled for next Saturday.",
      targetAudience: "ALL",
      isPinned: true,
      createdById: schoolAdminUser.id,
      tenantId: tenant1.id,
    },
  }).catch(() => null);

  // 13. Transport Route
  const route1 = await prisma.transportRoute.create({
    data: {
      routeName: "Route 1 - Mirpur 10 to Dhanmondi Campus",
      startPoint: "Mirpur 10 Circle",
      endPoint: "Ideal Campus Dhanmondi",
      fareMonthly: 2500.0,
      tenantId: tenant1.id,
    },
  }).catch(() => null);

  console.log("✅ Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
