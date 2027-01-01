import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type {
  BuilderPaperRecord,
  QuestionPaperDocument,
} from "@/features/question-paper-builder/types/paper.types";

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({
    baseUrl: "/api",
    prepareHeaders: (headers, { getState }: any) => {
      const authState = getState()?.auth;
      if (authState?.activeTenantId) {
        headers.set("x-tenant-id", authState.activeTenantId);
      }
      if (authState?.activeRole) {
        headers.set("x-user-role", authState.activeRole);
      }
      if (authState?.user?.id) {
        headers.set("x-user-id", authState.user.id);
      }
      if (authState?.user?.email) {
        headers.set("x-user-email", authState.user.email);
      }
      return headers;
    },
  }),
  tagTypes: [
    "Tenant",
    "Student",
    "Staff",
    "StaffRole",
    "Class",
    "Routine",
    "Exam",
    "Result",
    "Fee",
    "Finance",
    "Attendance",
    "Homework",
    "Library",
    "Transport",
    "Notice",
    "Blog",
    "BlogCategory",
    "Stats",
    "User",
    "Document",
    "Payroll",
    "Leave",
    "Expense",
    "ExpenseTracker",
    "AuditLog",
    "BackupJob",
    "Message",
    "QuestionPaper",
    "AiUsage",
    "InstitutionSettings",
  ],
  endpoints: (builder) => ({
    // Auth endpoints
    login: builder.mutation<any, { email?: string; password?: string; roleQuickLogin?: string; tenantSlug?: string }>({
      query: (credentials) => ({
        url: "/auth/login",
        method: "POST",
        body: credentials,
      }),
      invalidatesTags: ["Stats", "User"],
    }),

    // User Profile (Teacher Self-Update / Student Info View)
    getProfile: builder.query<any, { userId?: string; email?: string }>({
      query: ({ userId, email }) => {
        const params = new URLSearchParams();
        if (userId) params.append("userId", userId);
        if (email) params.append("email", email);
        return `/profile?${params.toString()}`;
      },
      providesTags: ["User"],
    }),
    updateProfile: builder.mutation<any, any>({
      query: (data) => ({
        url: "/profile",
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["User", "Staff", "Stats"],
    }),
    getDocuments: builder.query<any, { userId?: string }>({
      query: ({ userId }) => {
        const params = new URLSearchParams();
        if (userId) params.append("userId", userId);
        return `/documents?${params.toString()}`;
      },
      providesTags: ["Document"],
    }),
    addDocuments: builder.mutation<any, any>({
      query: (payload) => ({
        url: "/documents",
        method: "POST",
        body: payload,
      }),
      invalidatesTags: ["Document", "User", "Student", "Staff"],
    }),
    deleteDocument: builder.mutation<any, { id: string }>({
      query: ({ id }) => ({
        url: `/documents?id=${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Document", "User", "Student", "Staff"],
    }),

    // Public Institute Overview (No Auth Required)
    getPublicOverview: builder.query<any, void>({
      query: () => "/public/overview",
      providesTags: ["Notice", "Blog", "Stats", "Class", "Staff", "Student", "InstitutionSettings"],
    }),

    // Institution Settings & Dynamic Branding
    getInstitutionSettings: builder.query<any, string | null | undefined | void>({
      query: (tenantId) =>
        tenantId
          ? `/institution/settings?tenantId=${encodeURIComponent(tenantId)}`
          : "/institution/settings",
      providesTags: ["InstitutionSettings", "Tenant"],
    }),
    updateInstitutionSettings: builder.mutation<any, Record<string, unknown>>({
      query: (payload) => ({
        url: "/institution/settings",
        method: "PATCH",
        body: payload,
      }),
      invalidatesTags: ["InstitutionSettings", "Tenant", "Stats", "Notice", "Blog", "AuditLog"],
    }),

    // Dashboard Stats
    getDashboardStats: builder.query<any, { tenantId?: string | null; role?: string }>({
      query: ({ tenantId, role }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (role) params.append("role", role);
        return `/dashboard/stats?${params.toString()}`;
      },
      providesTags: ["Stats"],
    }),

    // Tenants
    getTenants: builder.query<any, void>({
      query: () => "/tenants",
      providesTags: ["Tenant"],
    }),
    createTenant: builder.mutation<any, Partial<any>>({
      query: (newTenant) => ({
        url: "/tenants",
        method: "POST",
        body: newTenant,
      }),
      invalidatesTags: ["Tenant", "Stats"],
    }),

    // Students
    getStudents: builder.query<
      any,
      {
        tenantId?: string | null;
        search?: string;
        gradeLevelId?: string;
        name?: string;
        page?: number;
        limit?: number;
      }
    >({
      query: ({ tenantId, search, gradeLevelId, name, page, limit }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (search) params.append("search", search);
        if (gradeLevelId && gradeLevelId !== "ALL") params.append("gradeLevelId", gradeLevelId);
        if (name) params.append("name", name);
        if (page !== undefined) params.append("page", String(page));
        if (limit !== undefined) params.append("limit", String(limit));
        return `/students?${params.toString()}`;
      },
      providesTags: ["Student"],
    }),
    getStudentById: builder.query<any, string>({
      query: (id) => `/students/${id}`,
      providesTags: (result, error, id) => [{ type: "Student", id }],
    }),
    createStudent: builder.mutation<any, any>({
      query: (newStudent) => ({
        url: "/students",
        method: "POST",
        body: newStudent,
      }),
      invalidatesTags: ["Student", "Stats"],
    }),
    updateStudent: builder.mutation<any, { id: string; [key: string]: any }>({
      query: ({ id, ...body }) => ({
        url: `/students/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Student", "Stats"],
    }),
    deleteStudent: builder.mutation<any, string>({
      query: (id) => ({
        url: `/students/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Student", "Stats"],
    }),
    resetStudentPassword: builder.mutation<
      any,
      {
        studentId: string;
        mode: "DEFAULT" | "CUSTOM";
        customPassword?: string;
        allowOneTimeChange?: boolean;
        tenantId?: string | null;
      }
    >({
      query: (body) => ({
        url: "/students/reset-password",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Student", "User"],
    }),
    importStudentsCsv: builder.mutation<
      {
        success: boolean;
        data?: {
          totalRows: number;
          createdCount: number;
          updatedCount: number;
          skippedCount: number;
          errors: Array<{ row: number; email?: string; reason: string }>;
        };
        message: string;
      },
      FormData
    >({
      query: (formData) => ({
        url: "/students/import",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["Student", "Stats", "AuditLog"],
    }),

    // Staff & Faculty
    getStaff: builder.query<any, { tenantId?: string | null; departmentId?: string }>({
      query: ({ tenantId, departmentId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (departmentId) params.append("departmentId", departmentId);
        return `/staff?${params.toString()}`;
      },
      providesTags: ["Staff"],
    }),
    createStaff: builder.mutation<any, any>({
      query: (newStaff) => ({
        url: "/staff",
        method: "POST",
        body: newStaff,
      }),
      invalidatesTags: ["Staff", "Stats"],
    }),
    updateStaff: builder.mutation<any, any>({
      query: (staffData) => ({
        url: "/staff",
        method: "PUT",
        body: staffData,
      }),
      invalidatesTags: ["Staff", "Stats"],
    }),
    deleteStaff: builder.mutation<any, { id: string }>({
      query: ({ id }) => ({
        url: `/staff?id=${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Staff", "Stats"],
    }),
    getStaffRoles: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/staff/roles?${params.toString()}`;
      },
      providesTags: ["StaffRole"],
    }),
    createStaffRole: builder.mutation<any, { label: string; baseRole: string; tenantId?: string | null }>({
      query: (body) => ({
        url: "/staff/roles",
        method: "POST",
        body,
      }),
      invalidatesTags: ["StaffRole"],
    }),
    deleteStaffRole: builder.mutation<any, { id: string; tenantId?: string | null }>({
      query: ({ id, tenantId }) => {
        const params = new URLSearchParams({ id });
        if (tenantId) params.append("tenantId", tenantId);
        return {
          url: `/staff/roles?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["StaffRole"],
    }),
    resetStaffPassword: builder.mutation<
      any,
      { staffId: string; mode: "DEFAULT" | "CUSTOM"; customPassword?: string; tenantId?: string | null }
    >({
      query: (body) => ({
        url: "/staff/reset-password",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Staff", "User"],
    }),
    importStaffCsv: builder.mutation<
      {
        success: boolean;
        data?: {
          totalRows: number;
          createdCount: number;
          updatedCount: number;
          skippedCount: number;
          errors: Array<{ row: number; email?: string; reason: string }>;
        };
        message: string;
      },
      FormData
    >({
      query: (formData) => ({
        url: "/staff/import",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["Staff", "Stats", "AuditLog"],
    }),

    // Academics: Classes, Sections, Subjects
    getClasses: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/academics/classes?${params.toString()}`;
      },
      providesTags: ["Class"],
    }),
    createAcademicEntity: builder.mutation<any, any>({
      query: (entity) => ({
        url: "/academics/classes",
        method: "POST",
        body: entity,
      }),
      invalidatesTags: ["Class", "Result", "Exam", "Routine", "Stats"],
    }),
    updateAcademicEntity: builder.mutation<any, any>({
      query: (entity) => ({
        url: "/academics/classes",
        method: "PATCH",
        body: entity,
      }),
      invalidatesTags: ["Class", "Result", "Exam", "Routine", "Stats"],
    }),
    deleteAcademicEntity: builder.mutation<any, { type: "SUBJECT" | "SECTION" | "GRADE_LEVEL"; id: string }>({
      query: ({ type, id }) => ({
        url: `/academics/classes?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Class", "Result", "Exam", "Routine", "Stats"],
    }),

    // Class Routines & Timetables
    getRoutines: builder.query<any, { tenantId?: string | null; sectionId?: string; teacherId?: string }>({
      query: ({ tenantId, sectionId, teacherId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (sectionId) params.append("sectionId", sectionId);
        if (teacherId) params.append("teacherId", teacherId);
        return `/academics/routines?${params.toString()}`;
      },
      providesTags: ["Routine"],
    }),
    createRoutineSlot: builder.mutation<any, any>({
      query: (slot) => ({
        url: "/academics/routines",
        method: "POST",
        body: slot,
      }),
      invalidatesTags: ["Routine"],
    }),
    deleteRoutineSlot: builder.mutation<any, { id: string }>({
      query: ({ id }) => ({
        url: `/academics/routines?id=${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Routine"],
    }),

    // Examinations
    getExams: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/exams?${params.toString()}`;
      },
      providesTags: ["Exam"],
    }),
    generateReportCard: builder.mutation<any, any>({
      query: (reportData) => ({
        url: "/exams",
        method: "POST",
        body: { type: "GENERATE_REPORT_CARD", ...reportData },
      }),
      invalidatesTags: ["Exam", "Result"],
    }),
    createExamGroup: builder.mutation<any, any>({
      query: (examData) => ({
        url: "/exams",
        method: "POST",
        body: examData,
      }),
      invalidatesTags: ["Exam", "Result", "Stats"],
    }),
    createExamSchedule: builder.mutation<any, any>({
      query: (scheduleData) => ({
        url: "/exams",
        method: "POST",
        body: { type: "CREATE_SCHEDULE", ...scheduleData },
      }),
      invalidatesTags: ["Exam", "Result", "Stats"],
    }),
    saveClassExamRoutine: builder.mutation<any, any>({
      query: (routineData) => ({
        url: "/exams",
        method: "POST",
        body: { type: "CREATE_CLASS_ROUTINE", ...routineData },
      }),
      invalidatesTags: ["Exam", "Result", "Stats"],
    }),
    updateExamSchedule: builder.mutation<any, any>({
      query: (scheduleData) => ({
        url: "/exams",
        method: "PATCH",
        body: { type: "UPDATE_SCHEDULE", ...scheduleData },
      }),
      invalidatesTags: ["Exam", "Result", "Stats"],
    }),
    deleteExamEntity: builder.mutation<
      any,
      {
        id?: string;
        type: "schedule" | "group" | "class_routine";
        examGroupId?: string;
        gradeLevelId?: string;
      }
    >({
      query: ({ id, type, examGroupId, gradeLevelId }) => {
        const params = new URLSearchParams({ type });
        if (id) params.append("id", id);
        if (examGroupId) params.append("examGroupId", examGroupId);
        if (gradeLevelId) params.append("gradeLevelId", gradeLevelId);
        return {
          url: `/exams?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["Exam", "Result", "Stats"],
    }),
    importExamMarksCsv: builder.mutation<any, FormData | { csvText: string; tenantId?: string; examGroupId?: string }>({
      query: (payload) => ({
        url: "/exams/import",
        method: "POST",
        body: payload,
      }),
      invalidatesTags: ["Exam", "Result", "Stats"],
    }),

    // Result Sheets (Report Cards CRUD)
    getResults: builder.query<any, { tenantId?: string | null; examGroupId?: string; studentId?: string; email?: string }>({
      query: ({ tenantId, examGroupId, studentId, email }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (examGroupId) params.append("examGroupId", examGroupId);
        if (studentId) params.append("studentId", studentId);
        if (email) params.append("email", email);
        return `/results?${params.toString()}`;
      },
      providesTags: ["Result", "Exam"],
    }),
    createResultSheet: builder.mutation<any, any>({
      query: (resultData) => ({
        url: "/results",
        method: "POST",
        body: resultData,
      }),
      invalidatesTags: ["Result", "Exam", "Stats"],
    }),
    updateResultSheet: builder.mutation<any, any>({
      query: (resultData) => ({
        url: "/results",
        method: "PATCH",
        body: resultData,
      }),
      invalidatesTags: ["Result", "Exam", "Stats"],
    }),
    deleteResultSheet: builder.mutation<any, { id: string }>({
      query: ({ id }) => ({
        url: `/results?id=${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Result", "Exam", "Stats"],
    }),

    // Class Fees (Class-targeted Fee Schedules with Description & Optional Image)
    getClassFees: builder.query<
      any,
      {
        tenantId?: string | null;
        gradeLevelId?: string;
        activeOnly?: boolean;
        search?: string;
        frequency?: string;
        status?: string;
        page?: number;
        limit?: number;
        userId?: string;
        email?: string;
        role?: string;
      }
    >({
      query: ({
        tenantId,
        gradeLevelId,
        activeOnly,
        search,
        frequency,
        status,
        page,
        limit,
        userId,
        email,
        role,
      }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (gradeLevelId) params.append("gradeLevelId", gradeLevelId);
        if (activeOnly) params.append("activeOnly", "true");
        if (search) params.append("search", search);
        if (frequency) params.append("frequency", frequency);
        if (status) params.append("status", status);
        if (typeof page === "number") params.append("page", String(page));
        if (typeof limit === "number") params.append("limit", String(limit));
        if (userId) params.append("userId", userId);
        if (email) params.append("email", email);
        if (role) params.append("role", role);
        return `/fees?${params.toString()}`;
      },
      providesTags: ["Fee"],
    }),
    getPendingClassFeeStudents: builder.query<
      any,
      {
        tenantId?: string | null;
        role?: string;
        gradeLevelId?: string;
        feeId?: string;
        search?: string;
        roll?: string;
        page?: number;
        limit?: number;
      }
    >({
      query: ({
        tenantId,
        role,
        gradeLevelId,
        feeId,
        search,
        roll,
        page,
        limit,
      }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (role) params.append("role", role);
        if (gradeLevelId) params.append("gradeLevelId", gradeLevelId);
        if (feeId) params.append("feeId", feeId);
        if (search) params.append("search", search);
        if (roll) params.append("roll", roll);
        if (typeof page === "number") params.append("page", String(page));
        if (typeof limit === "number") params.append("limit", String(limit));
        return `/fees/pending-students?${params.toString()}`;
      },
      providesTags: ["Fee", "Finance", "Student"],
    }),
    createClassFee: builder.mutation<any, any>({
      query: (feeData) => ({
        url: "/fees",
        method: "POST",
        body: feeData,
      }),
      invalidatesTags: ["Fee", "Finance", "User", "Student", "Stats"],
    }),
    updateClassFee: builder.mutation<any, any>({
      query: (feeData) => ({
        url: "/fees",
        method: "PUT",
        body: feeData,
      }),
      invalidatesTags: ["Fee", "Finance", "User", "Student", "Stats"],
    }),
    deleteClassFee: builder.mutation<any, { id: string }>({
      query: ({ id }) => ({
        url: `/fees?id=${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Fee", "Finance", "User", "Student", "Stats"],
    }),

    // Finance & Invoices
    getInvoices: builder.query<
      any,
      {
        tenantId?: string | null;
        studentId?: string;
        status?: string;
        userId?: string;
        email?: string;
        role?: string;
      }
    >({
      query: ({ tenantId, studentId, status, userId, email, role }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (studentId) params.append("studentId", studentId);
        if (status) params.append("status", status);
        if (userId) params.append("userId", userId);
        if (email) params.append("email", email);
        if (role) params.append("role", role);
        return `/finance/invoices?${params.toString()}`;
      },
      providesTags: ["Finance"],
    }),
    payInvoice: builder.mutation<any, { invoiceId: string; amount: number; paymentMethod?: string; tenantId: string }>({
      query: (payData) => ({
        url: "/finance/invoices",
        method: "POST",
        body: { type: "PAYMENT", ...payData },
      }),
      invalidatesTags: ["Finance", "Fee", "User", "Student", "Stats"],
    }),
    createInvoice: builder.mutation<any, any>({
      query: (invoiceData) => ({
        url: "/finance/invoices",
        method: "POST",
        body: invoiceData,
      }),
      invalidatesTags: ["Finance", "Fee", "User", "Student", "Stats"],
    }),

    // Institutional Expense Tracker & Financial Management
    getExpenseTracker: builder.query<
      any,
      {
        tenantId?: string | null;
        status?: string;
        fundId?: string;
        categoryId?: string;
        departmentId?: string;
        eventTag?: string;
        search?: string;
      }
    >({
      query: ({ tenantId, status, fundId, categoryId, departmentId, eventTag, search }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (status && status !== "ALL") params.append("status", status);
        if (fundId && fundId !== "ALL") params.append("fundId", fundId);
        if (categoryId && categoryId !== "ALL") params.append("categoryId", categoryId);
        if (departmentId && departmentId !== "ALL") params.append("departmentId", departmentId);
        if (eventTag && eventTag !== "ALL") params.append("eventTag", eventTag);
        if (search) params.append("search", search);
        return `/expenses?${params.toString()}`;
      },
      providesTags: ["ExpenseTracker", "Expense"],
    }),
    createExpenseTrackerItem: builder.mutation<any, any>({
      query: (body) => ({
        url: "/expenses",
        method: "POST",
        body,
      }),
      invalidatesTags: ["ExpenseTracker", "Expense", "Finance", "Stats"],
    }),
    updateExpenseTrackerAction: builder.mutation<any, any>({
      query: (body) => ({
        url: "/expenses",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["ExpenseTracker", "Expense", "Finance", "Stats"],
    }),
    deleteExpenseTrackerDraft: builder.mutation<any, { id: string }>({
      query: ({ id }) => ({
        url: `/expenses?id=${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["ExpenseTracker", "Expense", "Stats"],
    }),
    getExpenseOperations: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/expenses/operations?${params.toString()}`;
      },
      providesTags: ["ExpenseTracker"],
    }),
    postExpenseOperation: builder.mutation<any, any>({
      query: (body) => ({
        url: "/expenses/operations",
        method: "POST",
        body,
      }),
      invalidatesTags: ["ExpenseTracker", "Expense", "Finance", "Stats"],
    }),

    // Payroll & HR
    getPayroll: builder.query<any, { tenantId?: string | null; staffId?: string; month?: number; year?: number }>({
      query: ({ tenantId, staffId, month, year }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (staffId) params.append("staffId", staffId);
        if (month) params.append("month", month.toString());
        if (year) params.append("year", year.toString());
        return `/payroll?${params.toString()}`;
      },
      providesTags: ["Payroll"],
    }),
    generatePayroll: builder.mutation<any, any>({
      query: (payrollData) => ({
        url: "/payroll",
        method: "POST",
        body: payrollData,
      }),
      invalidatesTags: ["Payroll", "Stats"],
    }),
    disbursePayroll: builder.mutation<any, { payrollId: string; paymentMethod?: string; tenantId: string }>({
      query: (disburseData) => ({
        url: "/payroll",
        method: "POST",
        body: { type: "DISBURSE", ...disburseData },
      }),
      invalidatesTags: ["Payroll", "Stats"],
    }),
    updatePayroll: builder.mutation<
      any,
      {
        payrollId: string;
        baseSalary: number;
        allowances: number;
        deductions: number;
        syncStaffBaseSalary?: boolean;
      }
    >({
      query: (body) => ({
        url: "/payroll",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Payroll", "Staff", "Stats"],
    }),

    // Leave Management
    getLeaves: builder.query<
      any,
      {
        tenantId?: string | null;
        staffId?: string;
        status?: string;
        userId?: string;
        email?: string;
        role?: string;
      }
    >({
      query: ({ tenantId, staffId, status, userId, email, role }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (staffId) params.append("staffId", staffId);
        if (status) params.append("status", status);
        if (userId) params.append("userId", userId);
        if (email) params.append("email", email);
        if (role) params.append("role", role);
        return `/leaves?${params.toString()}`;
      },
      providesTags: ["Leave"],
    }),
    applyLeave: builder.mutation<any, any>({
      query: (leaveData) => ({
        url: "/leaves",
        method: "POST",
        body: leaveData,
      }),
      invalidatesTags: ["Leave"],
    }),
    reviewLeave: builder.mutation<any, { leaveId: string; status: "APPROVED" | "REJECTED"; reviewNotes?: string; tenantId: string }>({
      query: (reviewData) => ({
        url: "/leaves",
        method: "POST",
        body: { type: "REVIEW", ...reviewData },
      }),
      invalidatesTags: ["Leave"],
    }),
    updateLeave: builder.mutation<
      any,
      {
        leaveId: string;
        startDate?: string;
        endDate?: string;
        reason?: string;
        status?: "PENDING" | "APPROVED" | "REJECTED";
        reviewNotes?: string;
      }
    >({
      query: (body) => ({
        url: "/leaves",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Leave", "Stats"],
    }),
    deleteLeave: builder.mutation<any, { id: string }>({
      query: ({ id }) => ({
        url: `/leaves?id=${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Leave", "Stats"],
    }),

    // Attendance
    getAttendance: builder.query<
      any,
      {
        tenantId?: string | null;
        sectionId?: string;
        date?: string;
        month?: string;
        studentId?: string;
        staffId?: string;
        target?: string;
        page?: number;
        limit?: number;
        search?: string;
      }
    >({
      query: ({ tenantId, sectionId, date, month, studentId, staffId, target, page, limit, search }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (sectionId) params.append("sectionId", sectionId);
        if (date) params.append("date", date);
        if (month) params.append("month", month);
        if (studentId) params.append("studentId", studentId);
        if (staffId) params.append("staffId", staffId);
        if (target) params.append("target", target);
        if (page !== undefined) params.append("page", String(page));
        if (limit !== undefined) params.append("limit", String(limit));
        if (search) params.append("search", search);
        return `/attendance?${params.toString()}`;
      },
      providesTags: ["Attendance"],
    }),
    submitAttendance: builder.mutation<any, any>({
      query: (attData) => ({
        url: "/attendance",
        method: "POST",
        body: attData,
      }),
      invalidatesTags: ["Attendance", "Stats"],
    }),
    updateAttendance: builder.mutation<any, { id: string; type?: "STUDENT" | "STAFF"; status?: string; remarks?: string; checkIn?: string; checkOut?: string }>({
      query: (updateData) => ({
        url: "/attendance",
        method: "PUT",
        body: updateData,
      }),
      invalidatesTags: ["Attendance", "Stats"],
    }),
    deleteAttendance: builder.mutation<any, { id: string; type?: "STUDENT" | "STAFF" }>({
      query: ({ id, type = "STUDENT" }) => ({
        url: `/attendance?id=${id}&type=${type}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Attendance", "Stats"],
    }),
    getAttendanceAnalytics: builder.query<
      any,
      {
        tenantId?: string | null;
        period?: string;
        gradeLevelId?: string;
        threshold?: number;
        search?: string;
      }
    >({
      query: ({ tenantId, period, gradeLevelId, threshold, search }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (period) params.append("period", period);
        if (gradeLevelId && gradeLevelId !== "ALL") params.append("gradeLevelId", gradeLevelId);
        if (threshold !== undefined) params.append("threshold", String(threshold));
        if (search) params.append("search", search);
        return `/attendance/analytics?${params.toString()}`;
      },
      providesTags: ["Attendance"],
    }),
    notifyAttendanceAlert: builder.mutation<any, any>({
      query: (payload) => ({
        url: "/attendance/notify",
        method: "POST",
        body: payload,
      }),
    }),

    // Homework
    getHomework: builder.query<any, { tenantId?: string | null; sectionId?: string; teacherId?: string }>({
      query: ({ tenantId, sectionId, teacherId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (sectionId) params.append("sectionId", sectionId);
        if (teacherId) params.append("teacherId", teacherId);
        return `/homework?${params.toString()}`;
      },
      providesTags: ["Homework"],
    }),
    assignHomework: builder.mutation<any, any>({
      query: (hw) => ({
        url: "/homework",
        method: "POST",
        body: hw,
      }),
      invalidatesTags: ["Homework"],
    }),
    submitHomework: builder.mutation<any, { homeworkId: string; studentId?: string; content: string; tenantId: string }>({
      query: (subData) => ({
        url: "/homework",
        method: "POST",
        body: { type: "SUBMIT", ...subData },
      }),
      invalidatesTags: ["Homework"],
    }),

    // Library
    getLibraryBooks: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/library?${params.toString()}`;
      },
      providesTags: ["Library"],
    }),
    addBook: builder.mutation<any, any>({
      query: (book) => ({
        url: "/library",
        method: "POST",
        body: book,
      }),
      invalidatesTags: ["Library"],
    }),
    issueBook: builder.mutation<any, { bookId: string; studentId?: string; dueDate?: string; tenantId: string }>({
      query: (issueData) => ({
        url: "/library",
        method: "POST",
        body: { type: "ISSUE", ...issueData },
      }),
      invalidatesTags: ["Library"],
    }),
    returnBook: builder.mutation<any, { issueId: string; tenantId: string }>({
      query: (returnData) => ({
        url: "/library",
        method: "POST",
        body: { type: "RETURN", ...returnData },
      }),
      invalidatesTags: ["Library"],
    }),

    // Lesson Plans
    getLessonPlans: builder.query<any, { tenantId?: string | null; subjectId?: string; teacherId?: string }>({
      query: ({ tenantId, subjectId, teacherId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (subjectId) params.append("subjectId", subjectId);
        if (teacherId) params.append("teacherId", teacherId);
        return `/academics/lessons?${params.toString()}`;
      },
      providesTags: ["Class"],
    }),
    createLessonPlan: builder.mutation<any, any>({
      query: (lesson) => ({
        url: "/academics/lessons",
        method: "POST",
        body: lesson,
      }),
      invalidatesTags: ["Class"],
    }),
    toggleLessonComplete: builder.mutation<any, { lessonId: string; isCompleted: boolean; tenantId: string }>({
      query: (toggleData) => ({
        url: "/academics/lessons",
        method: "POST",
        body: { type: "TOGGLE_COMPLETE", ...toggleData },
      }),
      invalidatesTags: ["Class"],
    }),

    // Transport
    getTransportRoutes: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/transport?${params.toString()}`;
      },
      providesTags: ["Transport"],
    }),
    createTransportRoute: builder.mutation<any, any>({
      query: (route) => ({
        url: "/transport",
        method: "POST",
        body: route,
      }),
      invalidatesTags: ["Transport"],
    }),

    // Notices
    getNotices: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/notices?${params.toString()}`;
      },
      providesTags: ["Notice"],
    }),
    createNotice: builder.mutation<any, any>({
      query: (notice) => ({
        url: "/notices",
        method: "POST",
        body: notice,
      }),
      invalidatesTags: ["Notice", "Stats"],
    }),
    updateNotice: builder.mutation<any, any>({
      query: (notice) => ({
        url: "/notices",
        method: "PUT",
        body: notice,
      }),
      invalidatesTags: ["Notice", "Stats"],
    }),
    deleteNotice: builder.mutation<any, { id: string }>({
      query: ({ id }) => ({
        url: `/notices?id=${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Notice", "Stats"],
    }),

    // Institutional Blogs (Rich Text + Approval Workflow)
    getBlogs: builder.query<
      any,
      { tenantId?: string | null; status?: string; category?: string; search?: string }
    >({
      query: ({ tenantId, status, category, search }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (status && status !== "ALL") params.append("status", status);
        if (category && category !== "ALL") params.append("category", category);
        if (search) params.append("search", search);
        return `/blogs?${params.toString()}`;
      },
      providesTags: ["Blog"],
    }),
    createBlog: builder.mutation<any, any>({
      query: (blog) => ({
        url: "/blogs",
        method: "POST",
        body: blog,
      }),
      invalidatesTags: ["Blog", "Stats"],
    }),
    updateBlog: builder.mutation<any, any>({
      query: (blog) => ({
        url: "/blogs",
        method: "PUT",
        body: blog,
      }),
      invalidatesTags: ["Blog", "Stats"],
    }),
    deleteBlog: builder.mutation<any, { id: string; tenantId?: string | null }>({
      query: ({ id, tenantId }) => {
        const params = new URLSearchParams({ id });
        if (tenantId) params.append("tenantId", tenantId);
        return {
          url: `/blogs?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["Blog", "Stats"],
    }),
    getBlogById: builder.query<
      any,
      { id: string; tenantId?: string | null; publicOnly?: boolean }
    >({
      query: ({ id, tenantId, publicOnly }) => {
        const params = new URLSearchParams({ id });
        if (tenantId) params.append("tenantId", tenantId);
        if (publicOnly) params.append("publicOnly", "true");
        return `/blogs?${params.toString()}`;
      },
      providesTags: ["Blog"],
    }),
    getBlogCategories: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/blogs/categories?${params.toString()}`;
      },
      providesTags: ["BlogCategory"],
    }),
    createBlogCategory: builder.mutation<
      any,
      { name: string; tenantId?: string | null; role?: string; userId?: string; email?: string }
    >({
      query: (body) => ({
        url: "/blogs/categories",
        method: "POST",
        body,
      }),
      invalidatesTags: ["BlogCategory"],
    }),
    deleteBlogCategory: builder.mutation<
      any,
      { id?: string; name?: string; tenantId?: string | null }
    >({
      query: ({ id, name, tenantId }) => {
        const params = new URLSearchParams();
        if (id) params.append("id", id);
        if (name) params.append("name", name);
        if (tenantId) params.append("tenantId", tenantId);
        return {
          url: `/blogs/categories?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["BlogCategory", "Blog"],
    }),

    // Communication / Messages
    getConversations: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/communication/messages?${params.toString()}`;
      },
      providesTags: ["Message"],
    }),
    sendMessage: builder.mutation<any, any>({
      query: (msg) => ({
        url: "/communication/messages",
        method: "POST",
        body: msg,
      }),
      invalidatesTags: ["Message"],
    }),
    deleteConversation: builder.mutation<any, { id: string }>({
      query: ({ id }) => ({
        url: `/communication/messages?id=${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Message"],
    }),

    // Enterprise Audit Logs (Append-Only / Read-Only)
    getAuditLogs: builder.query<
      any,
      {
        tenantId?: string | null;
        page?: number;
        limit?: number;
        search?: string;
        module?: string;
        action?: string;
        severity?: string;
        actorId?: string;
        fromDate?: string;
        toDate?: string;
      }
    >({
      query: ({
        tenantId,
        page = 1,
        limit = 15,
        search,
        module,
        action,
        severity,
        actorId,
        fromDate,
        toDate,
      }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        params.append("page", String(page));
        params.append("limit", String(limit));
        if (search) params.append("search", search);
        if (module && module !== "ALL") params.append("module", module);
        if (action && action !== "ALL") params.append("action", action);
        if (severity && severity !== "ALL") params.append("severity", severity);
        if (actorId) params.append("actorId", actorId);
        if (fromDate) params.append("fromDate", fromDate);
        if (toDate) params.append("toDate", toDate);
        return `/audit-logs?${params.toString()}`;
      },
      providesTags: ["AuditLog"],
    }),
    deleteAuditLogs: builder.mutation<
      { success: boolean; deletedCount: number; message: string },
      { ids: string[]; tenantId?: string | null }
    >({
      query: ({ ids, tenantId }) => ({
        url: "/audit-logs",
        method: "DELETE",
        body: { ids, tenantId },
      }),
      invalidatesTags: ["AuditLog"],
    }),

    // Automated Weekly Backups & 1-Click School Data Exports
    getBackups: builder.query<
      {
        success: boolean;
        data: {
          schemaReady?: boolean;
          jobs: Array<{
            id: string;
            type: "AUTOMATED_WEEKLY" | "MANUAL_EXPORT";
            academicYear: string;
            status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
            fileName: string | null;
            storageProvider: string;
            fileSizeBytes: number | null;
            recordCounts: Record<string, number> | null;
            errorMessage: string | null;
            expiresAt: string;
            createdAt: string;
            completedAt: string | null;
            isExpired: boolean;
            canDownload: boolean;
            requestedBy: { id: string; name: string; email: string; role: string } | null;
          }>;
          academicYearOptions: Array<{ value: string; label: string; isCurrent?: boolean }>;
          schedule: {
            cronExpression: string;
            cronDescription: string;
            nextRunAt: string;
            retentionDays: number;
            storageProvider: string;
            lastSuccessfulBackup: {
              id: string;
              fileName: string | null;
              fileSizeBytes: number | null;
              completedAt: string | null;
              createdAt: string;
              expiresAt: string;
            } | null;
          };
          stats: {
            totalBackups: number;
            completedCount: number;
            activeStorageBytes: number;
          };
        };
      },
      { tenantId?: string | null; limit?: number }
    >({
      query: ({ tenantId, limit = 25 }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        params.append("limit", String(limit));
        return `/backups?${params.toString()}`;
      },
      providesTags: ["BackupJob"],
    }),
    triggerManualBackupExport: builder.mutation<
      {
        success: boolean;
        message: string;
        data?: {
          id: string;
          fileName: string | null;
          downloadUrl: string;
        };
      },
      { tenantId?: string | null; academicYear?: string | null }
    >({
      query: (body) => ({
        url: "/backups/export",
        method: "POST",
        body,
      }),
      invalidatesTags: ["BackupJob", "AuditLog"],
    }),

    // AI Teaching Assistant & Question Papers
    getAiUsage: builder.query<any, { tenantId?: string | null }>({
      query: ({ tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/ai/usage?${params.toString()}`;
      },
      providesTags: ["AiUsage"],
    }),
    generateAiLessonPlan: builder.mutation<any, Record<string, unknown>>({
      query: (body) => ({
        url: "/ai/lesson-plan/generate",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AiUsage"],
    }),
    generateAiQuestionPaper: builder.mutation<any, Record<string, unknown>>({
      query: (body) => ({
        url: "/ai/question-paper/generate",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AiUsage"],
    }),
    getQuestionPapers: builder.query<
      any,
      {
        tenantId?: string | null;
        classId?: string;
        subjectId?: string;
        status?: string;
        search?: string;
      }
    >({
      query: ({ tenantId, classId, subjectId, status, search }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (classId && classId !== "ALL") params.append("classId", classId);
        if (subjectId && subjectId !== "ALL") params.append("subjectId", subjectId);
        if (status && status !== "ALL") params.append("status", status);
        if (search) params.append("search", search);
        return `/question-papers?${params.toString()}`;
      },
      providesTags: ["QuestionPaper"],
    }),
    saveQuestionPaper: builder.mutation<any, Record<string, unknown>>({
      query: (body) => ({
        url: "/question-papers",
        method: "POST",
        body,
      }),
      invalidatesTags: ["QuestionPaper", "AuditLog"],
    }),
    updateQuestionPaper: builder.mutation<any, Record<string, unknown>>({
      query: (body) => ({
        url: "/question-papers",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["QuestionPaper", "AuditLog"],
    }),
    deleteQuestionPaper: builder.mutation<
      any,
      { id: string; tenantId?: string | null }
    >({
      query: ({ id, tenantId }) => {
        const params = new URLSearchParams();
        params.append("id", id);
        if (tenantId) params.append("tenantId", tenantId);
        return {
          url: `/question-papers?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["QuestionPaper", "AuditLog"],
    }),
    getBuilderPapers: builder.query<
      { success: boolean; data: BuilderPaperRecord[] },
      {
        tenantId?: string | null;
        classId?: string;
        subjectId?: string;
        status?: string;
        search?: string;
      }
    >({
      query: ({ tenantId, classId, subjectId, status, search }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        if (classId && classId !== "ALL") params.append("classId", classId);
        if (subjectId && subjectId !== "ALL") params.append("subjectId", subjectId);
        if (status && status !== "ALL") params.append("status", status);
        if (search) params.append("search", search);
        return `/question-builder/papers?${params.toString()}`;
      },
      providesTags: ["QuestionPaper"],
    }),
    getBuilderPaperById: builder.query<
      { success: boolean; data: BuilderPaperRecord },
      { id: string; tenantId?: string | null }
    >({
      query: ({ id, tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return `/question-builder/papers/${encodeURIComponent(id)}?${params.toString()}`;
      },
      providesTags: ["QuestionPaper"],
    }),
    createBuilderPaper: builder.mutation<
      { success: boolean; message: string; data: BuilderPaperRecord },
      { tenantId?: string | null; document: QuestionPaperDocument }
    >({
      query: (body) => ({
        url: "/question-builder/papers",
        method: "POST",
        body,
      }),
      invalidatesTags: ["QuestionPaper", "AuditLog"],
    }),
    saveBuilderPaper: builder.mutation<
      { success: boolean; message: string; savedAt: string; data: BuilderPaperRecord },
      {
        id: string;
        tenantId?: string | null;
        document: QuestionPaperDocument;
        status?: "DRAFT" | "FINALIZED";
      }
    >({
      query: ({ id, tenantId, document, status }) => ({
        url: `/question-builder/papers/${encodeURIComponent(id)}`,
        method: "PATCH",
        body: { tenantId, document, status },
      }),
      invalidatesTags: ["QuestionPaper"],
    }),
    deleteBuilderPaper: builder.mutation<
      { success: boolean; message: string },
      { id: string; tenantId?: string | null }
    >({
      query: ({ id, tenantId }) => {
        const params = new URLSearchParams();
        if (tenantId) params.append("tenantId", tenantId);
        return {
          url: `/question-builder/papers/${encodeURIComponent(id)}?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["QuestionPaper", "AuditLog"],
    }),
  }),
});

export const {
  useLoginMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useGetDocumentsQuery,
  useAddDocumentsMutation,
  useDeleteDocumentMutation,
  useGetPublicOverviewQuery,
  useGetDashboardStatsQuery,
  useGetTenantsQuery,
  useCreateTenantMutation,
  useGetStudentsQuery,
  useGetStudentByIdQuery,
  useCreateStudentMutation,
  useUpdateStudentMutation,
  useDeleteStudentMutation,
  useResetStudentPasswordMutation,
  useImportStudentsCsvMutation,
  useGetStaffQuery,
  useCreateStaffMutation,
  useUpdateStaffMutation,
  useDeleteStaffMutation,
  useGetStaffRolesQuery,
  useCreateStaffRoleMutation,
  useDeleteStaffRoleMutation,
  useResetStaffPasswordMutation,
  useImportStaffCsvMutation,
  useGetClassesQuery,
  useCreateAcademicEntityMutation,
  useUpdateAcademicEntityMutation,
  useDeleteAcademicEntityMutation,
  useGetRoutinesQuery,
  useCreateRoutineSlotMutation,
  useDeleteRoutineSlotMutation,
  useGetExamsQuery,
  useGenerateReportCardMutation,
  useCreateExamGroupMutation,
  useCreateExamScheduleMutation,
  useSaveClassExamRoutineMutation,
  useUpdateExamScheduleMutation,
  useDeleteExamEntityMutation,
  useImportExamMarksCsvMutation,
  useGetResultsQuery,
  useCreateResultSheetMutation,
  useUpdateResultSheetMutation,
  useDeleteResultSheetMutation,
  useGetClassFeesQuery,
  useGetPendingClassFeeStudentsQuery,
  useCreateClassFeeMutation,
  useUpdateClassFeeMutation,
  useDeleteClassFeeMutation,
  useGetInvoicesQuery,
  usePayInvoiceMutation,
  useCreateInvoiceMutation,
  useGetExpenseTrackerQuery,
  useCreateExpenseTrackerItemMutation,
  useUpdateExpenseTrackerActionMutation,
  useDeleteExpenseTrackerDraftMutation,
  useGetExpenseOperationsQuery,
  usePostExpenseOperationMutation,
  useGetPayrollQuery,
  useGeneratePayrollMutation,
  useDisbursePayrollMutation,
  useUpdatePayrollMutation,
  useGetLeavesQuery,
  useApplyLeaveMutation,
  useReviewLeaveMutation,
  useUpdateLeaveMutation,
  useDeleteLeaveMutation,
  useGetAttendanceQuery,
  useSubmitAttendanceMutation,
  useUpdateAttendanceMutation,
  useDeleteAttendanceMutation,
  useGetAttendanceAnalyticsQuery,
  useNotifyAttendanceAlertMutation,
  useGetHomeworkQuery,
  useAssignHomeworkMutation,
  useSubmitHomeworkMutation,
  useGetLibraryBooksQuery,
  useAddBookMutation,
  useIssueBookMutation,
  useReturnBookMutation,
  useGetLessonPlansQuery,
  useCreateLessonPlanMutation,
  useToggleLessonCompleteMutation,
  useGetTransportRoutesQuery,
  useCreateTransportRouteMutation,
  useGetNoticesQuery,
  useCreateNoticeMutation,
  useUpdateNoticeMutation,
  useDeleteNoticeMutation,
  useGetBlogsQuery,
  useGetBlogByIdQuery,
  useGetBlogCategoriesQuery,
  useCreateBlogCategoryMutation,
  useDeleteBlogCategoryMutation,
  useCreateBlogMutation,
  useUpdateBlogMutation,
  useDeleteBlogMutation,
  useGetConversationsQuery,
  useSendMessageMutation,
  useDeleteConversationMutation,
  useGetAuditLogsQuery,
  useDeleteAuditLogsMutation,
  useGetBackupsQuery,
  useTriggerManualBackupExportMutation,
  useGetInstitutionSettingsQuery,
  useUpdateInstitutionSettingsMutation,
  useGetAiUsageQuery,
  useGenerateAiLessonPlanMutation,
  useGenerateAiQuestionPaperMutation,
  useGetQuestionPapersQuery,
  useSaveQuestionPaperMutation,
  useUpdateQuestionPaperMutation,
  useDeleteQuestionPaperMutation,
  useGetBuilderPapersQuery,
  useGetBuilderPaperByIdQuery,
  useCreateBuilderPaperMutation,
  useSaveBuilderPaperMutation,
  useDeleteBuilderPaperMutation,
} = baseApi;
