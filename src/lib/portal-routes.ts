export const PORTAL_TAB_ROUTES = {
  overview: "/dashboard",
  students: "/dashboard/students",
  staff: "/dashboard/staff",
  attendance: "/dashboard/attendance",
  payroll: "/dashboard/payroll",
  leaves: "/dashboard/leaves",
  academics: "/dashboard/academics",
  subjects: "/dashboard/subjects",
  routine: "/dashboard/routine",
  lessons: "/dashboard/lessons",
  "question-builder": "/dashboard/question-builder",
  "question-papers": "/dashboard/question-papers",
  homework: "/dashboard/homework",
  exams: "/dashboard/exams",
  "exam-routine": "/dashboard/exam-routine",
  marks: "/dashboard/exams",
  results: "/dashboard/results",
  finance: "/dashboard/finance",
  fees: "/dashboard/fees",
  expenses: "/dashboard/expenses",
  library: "/dashboard/library",
  transport: "/dashboard/library",
  notices: "/dashboard/notices",
  blogs: "/dashboard/blogs",
  messages: "/dashboard/messages",
  profile: "/dashboard/profile",
  settings: "/dashboard/settings",
  security: "/dashboard/security",
} as const;

export type PortalTab = keyof typeof PORTAL_TAB_ROUTES;

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  STUDENT: [
    "overview",
    "profile",
    "routine",
    "attendance",
    "homework",
    "exams",
    "exam-routine",
    "results",
    "finance",
    "fees",
    "notices",
    "blogs",
    "library",
  ],
  PARENT: [
    "overview",
    "profile",
    "routine",
    "attendance",
    "homework",
    "exams",
    "exam-routine",
    "results",
    "finance",
    "fees",
    "messages",
    "notices",
    "blogs",
    "library",
  ],
  TEACHER: [
    "overview",
    "profile",
    "routine",
    "attendance",
    "homework",
    "exams",
    "exam-routine",
    "marks",
    "results",
    "leaves",
    "payroll",
    "expenses",
    "lessons",
    "question-builder",
    "question-papers",
    "messages",
    "notices",
    "blogs",
    "library",
  ],
  SCHOOL_ADMIN: [
    "overview",
    "profile",
    "students",
    "staff",
    "attendance",
    "payroll",
    "leaves",
    "academics",
    "subjects",
    "routine",
    "exams",
    "exam-routine",
    "marks",
    "results",
    "finance",
    "fees",
    "expenses",
    "library",
    "transport",
    "notices",
    "blogs",
    "messages",
    "lessons",
    "question-builder",
    "question-papers",
    "settings",
    "security",
  ],
  ACCOUNTANT: [
    "overview",
    "profile",
    "finance",
    "fees",
    "expenses",
    "payroll",
    "notices",
    "blogs",
    "messages",
  ],
  LIBRARIAN: [
    "overview",
    "profile",
    "library",
    "transport",
    "notices",
    "blogs",
    "messages",
  ],
  SUPER_ADMIN: [
    "overview",
    "profile",
    "students",
    "staff",
    "attendance",
    "payroll",
    "leaves",
    "academics",
    "subjects",
    "routine",
    "exams",
    "exam-routine",
    "marks",
    "results",
    "finance",
    "fees",
    "expenses",
    "library",
    "transport",
    "notices",
    "blogs",
    "messages",
    "lessons",
    "question-builder",
    "question-papers",
    "settings",
    "security",
  ],
};

export function isKnownPortalTab(tab: string): tab is PortalTab {
  return tab in PORTAL_TAB_ROUTES;
}

export function getRouteForTab(tab: string): string {
  if (isKnownPortalTab(tab)) {
    return PORTAL_TAB_ROUTES[tab];
  }
  return "/dashboard";
}

export function getTabFromPathname(pathname: string | null): string {
  if (!pathname || pathname === "/dashboard" || pathname === "/dashboard/") {
    return "overview";
  }
  if (pathname.startsWith("/dashboard/")) {
    const segment = pathname.slice("/dashboard/".length).split("/")[0];
    return segment || "overview";
  }
  return "overview";
}

export function isRoleAuthorizedForTab(role: string, tab: string): boolean {
  const allowedTabs = ROLE_PERMISSIONS[role] || ["overview", "profile"];
  return allowedTabs.includes(tab);
}
