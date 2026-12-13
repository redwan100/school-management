import { prisma } from "@/lib/prisma";

export interface StudentScope {
  isScoped: boolean;
  role: string;
  userId: string;
  email: string;
  studentIds: string[];
  gradeLevelIds: string[];
  sectionIds: string[];
}

/**
 * Resolves strict student/parent data boundaries from caller headers or query params.
 * Non-student/parent roles return `isScoped: false`.
 */
export async function getCallerStudentScope(
  request: Request,
  tenantId: string
): Promise<StudentScope> {
  const { searchParams } = new URL(request.url);
  const role = String(
    request.headers.get("x-user-role") || searchParams.get("role") || ""
  )
    .trim()
    .toUpperCase();
  const userId = String(
    request.headers.get("x-user-id") || searchParams.get("userId") || ""
  ).trim();
  const email = String(
    request.headers.get("x-user-email") || searchParams.get("email") || ""
  )
    .trim()
    .toLowerCase();

  const isScoped = role === "STUDENT" || role === "PARENT";
  if (!isScoped) {
    return {
      isScoped: false,
      role,
      userId,
      email,
      studentIds: [],
      gradeLevelIds: [],
      sectionIds: [],
    };
  }

  const user =
    userId || email
      ? await prisma.user.findFirst({
          where: {
            ...(userId ? { id: userId } : { email }),
            ...(tenantId ? { tenantId } : {}),
          },
          include: {
            studentProfile: {
              select: { id: true, gradeLevelId: true, sectionId: true },
            },
            parentProfile: {
              include: {
                children: {
                  select: { id: true, gradeLevelId: true, sectionId: true },
                },
              },
            },
          },
        })
      : null;

  const studentProfiles =
    role === "STUDENT" && user?.studentProfile
      ? [user.studentProfile]
      : role === "PARENT" && user?.parentProfile?.children
      ? user.parentProfile.children
      : [];

  return {
    isScoped: true,
    role,
    userId,
    email,
    studentIds: studentProfiles.map((s) => s.id),
    gradeLevelIds: Array.from(new Set(studentProfiles.map((s) => s.gradeLevelId))),
    sectionIds: Array.from(new Set(studentProfiles.map((s) => s.sectionId))),
  };
}
