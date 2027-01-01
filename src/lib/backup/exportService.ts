import { PassThrough, Writable } from "node:stream";
import { Archiver, ArchiverError, ZipArchive } from "archiver";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";

const BATCH_SIZE = 500;

export interface AcademicYearWindow {
  label: string;
  academicYearIds: string[];
  startDate: Date | null;
  endDate: Date | null;
  numericYear: number | null;
}

export interface BackupRecordCounts {
  students: number;
  guardians: number;
  staff: number;
  payrolls: number;
  invoices: number;
  transactions: number;
  expenses: number;
  attendanceSummaryRows: number;
  attendanceLogs: number;
  examMarks: number;
  reportCards: number;
}

export interface BackupExportMetadata {
  schemaVersion: "1.0";
  tenant: {
    id: string;
    name: string;
    slug: string;
    email: string;
    currency: string;
    timezone: string;
  };
  academicYear: string;
  generatedAt: string;
  archiveFileName: string;
  retentionDays: number;
  recordCounts: BackupRecordCounts;
}

export interface GenerateSchoolBackupOptions {
  tenantId: string;
  academicYear?: string | null;
  archiveFileName?: string;
}

export interface SchoolBackupBufferResult {
  buffer: Buffer;
  fileName: string;
  fileSizeBytes: number;
  metadata: BackupExportMetadata;
}

interface SheetColumnSpec {
  header: string;
  key: string;
  width: number;
}

function formatDateIso(value?: Date | string | null): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function toSafeNumber(value: unknown, fallback = 0): number {
  if (value === null || value === undefined) return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Resolves the date bounds and AcademicYear IDs for an optional `academicYear` filter
 * (e.g. `"2026"`, `"2026-2027"`, or `"ALL"`). Strictly scoped to `tenantId`.
 */
export async function resolveAcademicYearWindow(
  tenantId: string,
  academicYear?: string | null
): Promise<AcademicYearWindow> {
  const cleaned = String(academicYear || "").trim();
  if (!cleaned || cleaned.toUpperCase() === "ALL") {
    return {
      label: "ALL",
      academicYearIds: [],
      startDate: null,
      endDate: null,
      numericYear: null,
    };
  }

  const matchedYear = await prisma.academicYear.findFirst({
    where: {
      tenantId,
      OR: [
        { id: cleaned },
        { name: { equals: cleaned, mode: "insensitive" } },
        { name: { contains: cleaned, mode: "insensitive" } },
      ],
    },
    select: { id: true, name: true, startDate: true, endDate: true },
  });

  if (matchedYear) {
    const yearMatch = /\b(20\d{2})\b/.exec(matchedYear.name);
    return {
      label: matchedYear.name,
      academicYearIds: [matchedYear.id],
      startDate: matchedYear.startDate,
      endDate: matchedYear.endDate,
      numericYear: yearMatch
        ? Number(yearMatch[1])
        : matchedYear.startDate.getUTCFullYear(),
    };
  }

  const yearMatch = /^(19|20)\d{2}$/.exec(cleaned);
  if (yearMatch) {
    const yearNum = Number(cleaned);
    return {
      label: cleaned,
      academicYearIds: [],
      startDate: new Date(Date.UTC(yearNum, 0, 1, 0, 0, 0, 0)),
      endDate: new Date(Date.UTC(yearNum, 11, 31, 23, 59, 59, 999)),
      numericYear: yearNum,
    };
  }

  return {
    label: cleaned,
    academicYearIds: [],
    startDate: null,
    endDate: null,
    numericYear: null,
  };
}

function createStreamingWorkbook(targetStream: PassThrough): ExcelJS.stream.xlsx.WorkbookWriter {
  return new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: targetStream,
    useStyles: true,
    useSharedStrings: false,
  });
}

function configureStreamingSheet(
  workbook: ExcelJS.stream.xlsx.WorkbookWriter,
  name: string,
  columns: SheetColumnSpec[]
): ExcelJS.Worksheet {
  const sheet = workbook.addWorksheet(name, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = columns;
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "left" };
  headerRow.height = 22;
  headerRow.commit();
  return sheet;
}

async function forEachCursorBatch<T extends { id: string }>(
  fetchBatch: (pagination: { cursor: { id: string }; skip: number } | undefined) => Promise<T[]>,
  onBatch: (batch: T[]) => void
): Promise<void> {
  let cursorId: string | undefined;
  while (true) {
    const batch = await fetchBatch(
      cursorId ? { cursor: { id: cursorId }, skip: 1 } : undefined
    );
    if (batch.length === 0) break;
    onBatch(batch);
    cursorId = batch[batch.length - 1].id;
    if (batch.length < BATCH_SIZE) break;
  }
}

async function appendWorkbookEntryToArchive(
  archive: Archiver,
  entryName: string,
  writerFn: (workbook: ExcelJS.stream.xlsx.WorkbookWriter) => Promise<void>
): Promise<void> {
  const pass = new PassThrough();
  archive.append(pass, { name: entryName });
  const workbook = createStreamingWorkbook(pass);
  await writerFn(workbook);
  await workbook.commit();
}

async function streamStudentsWorkbook(
  archive: Archiver,
  tenantId: string,
  counts: BackupRecordCounts
): Promise<void> {
  await appendWorkbookEntryToArchive(
    archive,
    "Students_and_Admissions.xlsx",
    async (workbook) => {
      const studentSheet = configureStreamingSheet(workbook, "Students & Admissions", [
        { header: "Admission No", key: "admissionNumber", width: 18 },
        { header: "Roll No", key: "rollNumber", width: 10 },
        { header: "Full Name", key: "fullName", width: 26 },
        { header: "Email", key: "email", width: 28 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "Gender", key: "gender", width: 10 },
        { header: "Date of Birth", key: "dateOfBirth", width: 14 },
        { header: "Blood Group", key: "bloodGroup", width: 14 },
        { header: "Religion", key: "religion", width: 14 },
        { header: "Class", key: "gradeLevel", width: 16 },
        { header: "Section", key: "section", width: 14 },
        { header: "Admission Date", key: "admissionDate", width: 15 },
        { header: "Address", key: "address", width: 32 },
        { header: "Account Active", key: "isActive", width: 14 },
      ]);

      await forEachCursorBatch(
        (pagination) =>
          prisma.studentProfile.findMany({
            where: { tenantId },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              admissionNumber: true,
              rollNumber: true,
              gender: true,
              dateOfBirth: true,
              bloodGroup: true,
              religion: true,
              address: true,
              admissionDate: true,
              user: {
                select: { name: true, email: true, phone: true, isActive: true },
              },
              gradeLevel: { select: { name: true } },
              section: { select: { name: true } },
            },
          }),
        (batch) => {
          for (const s of batch) {
            studentSheet
              .addRow({
                admissionNumber: s.admissionNumber,
                rollNumber: s.rollNumber,
                fullName: s.user.name,
                email: s.user.email,
                phone: s.user.phone || "",
                gender: s.gender,
                dateOfBirth: formatDateIso(s.dateOfBirth),
                bloodGroup: s.bloodGroup || "",
                religion: s.religion || "",
                gradeLevel: s.gradeLevel.name,
                section: s.section.name,
                admissionDate: formatDateIso(s.admissionDate),
                address: s.address || "",
                isActive: s.user.isActive ? "Yes" : "No",
              })
              .commit();
            counts.students += 1;
          }
        }
      );
      await studentSheet.commit();

      const guardianSheet = configureStreamingSheet(workbook, "Parents & Guardians", [
        { header: "Student Admission No", key: "admissionNumber", width: 20 },
        { header: "Student Name", key: "studentName", width: 24 },
        { header: "Parent Account Email", key: "parentEmail", width: 26 },
        { header: "Parent Account Phone", key: "parentPhone", width: 18 },
        { header: "Father Name", key: "fatherName", width: 22 },
        { header: "Father Phone", key: "fatherPhone", width: 16 },
        { header: "Father Occupation", key: "fatherOccupation", width: 20 },
        { header: "Mother Name", key: "motherName", width: 22 },
        { header: "Mother Phone", key: "motherPhone", width: 16 },
        { header: "Mother Occupation", key: "motherOccupation", width: 20 },
        { header: "Guardian Name", key: "guardianName", width: 22 },
        { header: "Guardian Phone", key: "guardianPhone", width: 16 },
        { header: "Relation", key: "guardianRelation", width: 14 },
        { header: "Residential Address", key: "residentialAddress", width: 32 },
      ]);

      await forEachCursorBatch(
        (pagination) =>
          prisma.studentProfile.findMany({
            where: { tenantId, parentId: { not: null } },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              admissionNumber: true,
              user: { select: { name: true } },
              parent: {
                select: {
                  fatherName: true,
                  fatherPhone: true,
                  fatherOccupation: true,
                  motherName: true,
                  motherPhone: true,
                  motherOccupation: true,
                  guardianName: true,
                  guardianPhone: true,
                  guardianRelation: true,
                  residentialAddress: true,
                  user: { select: { email: true, phone: true } },
                },
              },
            },
          }),
        (batch) => {
          for (const s of batch) {
            if (!s.parent) continue;
            guardianSheet
              .addRow({
                admissionNumber: s.admissionNumber,
                studentName: s.user.name,
                parentEmail: s.parent.user.email,
                parentPhone: s.parent.user.phone || "",
                fatherName: s.parent.fatherName || "",
                fatherPhone: s.parent.fatherPhone || "",
                fatherOccupation: s.parent.fatherOccupation || "",
                motherName: s.parent.motherName || "",
                motherPhone: s.parent.motherPhone || "",
                motherOccupation: s.parent.motherOccupation || "",
                guardianName: s.parent.guardianName || "",
                guardianPhone: s.parent.guardianPhone || "",
                guardianRelation: s.parent.guardianRelation || "",
                residentialAddress: s.parent.residentialAddress || "",
              })
              .commit();
            counts.guardians += 1;
          }
        }
      );
      await guardianSheet.commit();
    }
  );
}

async function streamStaffPayrollWorkbook(
  archive: Archiver,
  tenantId: string,
  yearWindow: AcademicYearWindow,
  counts: BackupRecordCounts
): Promise<void> {
  await appendWorkbookEntryToArchive(
    archive,
    "Staff_and_Payroll.xlsx",
    async (workbook) => {
      const staffSheet = configureStreamingSheet(workbook, "Staff & Faculty", [
        { header: "Employee ID", key: "employeeId", width: 16 },
        { header: "Full Name", key: "fullName", width: 26 },
        { header: "Email", key: "email", width: 28 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "System Role", key: "role", width: 15 },
        { header: "Custom Label", key: "roleLabel", width: 18 },
        { header: "Department", key: "department", width: 18 },
        { header: "Designation", key: "designation", width: 22 },
        { header: "Qualification", key: "qualification", width: 22 },
        { header: "Base Salary", key: "baseSalary", width: 14 },
        { header: "Joining Date", key: "joiningDate", width: 14 },
        { header: "Resignation Date", key: "resignationDate", width: 16 },
        { header: "Emergency Contact", key: "emergencyContact", width: 22 },
        { header: "Active", key: "isActive", width: 10 },
      ]);

      await forEachCursorBatch(
        (pagination) =>
          prisma.staffProfile.findMany({
            where: { tenantId },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              employeeId: true,
              designation: true,
              roleLabel: true,
              qualification: true,
              baseSalary: true,
              joiningDate: true,
              resignationDate: true,
              emergencyContact: true,
              department: { select: { name: true } },
              user: {
                select: { name: true, email: true, phone: true, role: true, isActive: true },
              },
            },
          }),
        (batch) => {
          for (const st of batch) {
            staffSheet
              .addRow({
                employeeId: st.employeeId,
                fullName: st.user.name,
                email: st.user.email,
                phone: st.user.phone || "",
                role: st.user.role,
                roleLabel: st.roleLabel || "",
                department: st.department?.name || "",
                designation: st.designation,
                qualification: st.qualification || "",
                baseSalary: toSafeNumber(st.baseSalary),
                joiningDate: formatDateIso(st.joiningDate),
                resignationDate: formatDateIso(st.resignationDate),
                emergencyContact: st.emergencyContact || "",
                isActive: st.user.isActive ? "Yes" : "No",
              })
              .commit();
            counts.staff += 1;
          }
        }
      );
      await staffSheet.commit();

      const payrollSheet = configureStreamingSheet(workbook, "Payroll Records", [
        { header: "Payslip Ref", key: "payslipRef", width: 20 },
        { header: "Employee ID", key: "employeeId", width: 16 },
        { header: "Staff Name", key: "staffName", width: 24 },
        { header: "Department", key: "department", width: 18 },
        { header: "Year", key: "payrollYear", width: 10 },
        { header: "Month", key: "payrollMonth", width: 10 },
        { header: "Base Salary", key: "baseSalary", width: 14 },
        { header: "Allowances", key: "allowances", width: 14 },
        { header: "Deductions", key: "deductions", width: 14 },
        { header: "Net Salary", key: "netSalary", width: 14 },
        { header: "Status", key: "status", width: 14 },
        { header: "Payment Method", key: "paymentMethod", width: 16 },
        { header: "Payment Date", key: "paymentDate", width: 14 },
        { header: "Notes", key: "notes", width: 28 },
      ]);

      await forEachCursorBatch(
        (pagination) =>
          prisma.payroll.findMany({
            where: {
              tenantId,
              ...(yearWindow.numericYear ? { payrollYear: yearWindow.numericYear } : {}),
            },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              payslipRef: true,
              payrollYear: true,
              payrollMonth: true,
              baseSalary: true,
              allowances: true,
              deductions: true,
              netSalary: true,
              status: true,
              paymentMethod: true,
              paymentDate: true,
              notes: true,
              staff: {
                select: {
                  employeeId: true,
                  department: { select: { name: true } },
                  user: { select: { name: true } },
                },
              },
            },
          }),
        (batch) => {
          for (const pay of batch) {
            payrollSheet
              .addRow({
                payslipRef: pay.payslipRef || pay.id,
                employeeId: pay.staff.employeeId,
                staffName: pay.staff.user.name,
                department: pay.staff.department?.name || "",
                payrollYear: pay.payrollYear,
                payrollMonth: pay.payrollMonth,
                baseSalary: toSafeNumber(pay.baseSalary),
                allowances: toSafeNumber(pay.allowances),
                deductions: toSafeNumber(pay.deductions),
                netSalary: toSafeNumber(pay.netSalary),
                status: pay.status,
                paymentMethod: pay.paymentMethod || "",
                paymentDate: formatDateIso(pay.paymentDate),
                notes: pay.notes || "",
              })
              .commit();
            counts.payrolls += 1;
          }
        }
      );
      await payrollSheet.commit();
    }
  );
}

async function streamFinanceWorkbook(
  archive: Archiver,
  tenantId: string,
  yearWindow: AcademicYearWindow,
  counts: BackupRecordCounts
): Promise<void> {
  const invoiceDateOrYearFilter =
    yearWindow.academicYearIds.length > 0
      ? { academicYearId: { in: yearWindow.academicYearIds } }
      : yearWindow.startDate && yearWindow.endDate
      ? { dueDate: { gte: yearWindow.startDate, lte: yearWindow.endDate } }
      : {};

  await appendWorkbookEntryToArchive(
    archive,
    "Finance_Fees_and_Expenses.xlsx",
    async (workbook) => {
      const invoiceSheet = configureStreamingSheet(workbook, "Fee Invoices", [
        { header: "Invoice No", key: "invoiceNumber", width: 20 },
        { header: "Admission No", key: "admissionNumber", width: 18 },
        { header: "Student Name", key: "studentName", width: 24 },
        { header: "Class", key: "gradeLevel", width: 14 },
        { header: "Academic Year", key: "academicYear", width: 16 },
        { header: "Sub Total", key: "subTotal", width: 13 },
        { header: "Discount", key: "discount", width: 12 },
        { header: "Fine", key: "fine", width: 12 },
        { header: "Total Amount", key: "totalAmount", width: 14 },
        { header: "Paid Amount", key: "paidAmount", width: 14 },
        { header: "Balance Due", key: "balanceDue", width: 14 },
        { header: "Status", key: "status", width: 15 },
        { header: "Due Date", key: "dueDate", width: 14 },
        { header: "Line Items", key: "itemsSummary", width: 36 },
      ]);

      await forEachCursorBatch(
        (pagination) =>
          prisma.studentInvoice.findMany({
            where: { tenantId, ...invoiceDateOrYearFilter },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              invoiceNumber: true,
              dueDate: true,
              subTotal: true,
              discount: true,
              fine: true,
              totalAmount: true,
              paidAmount: true,
              status: true,
              academicYear: { select: { name: true } },
              student: {
                select: {
                  admissionNumber: true,
                  gradeLevel: { select: { name: true } },
                  user: { select: { name: true } },
                },
              },
              items: { select: { description: true, amount: true } },
            },
          }),
        (batch) => {
          for (const inv of batch) {
            const totalAmount = toSafeNumber(inv.totalAmount);
            const paidAmount = toSafeNumber(inv.paidAmount);
            invoiceSheet
              .addRow({
                invoiceNumber: inv.invoiceNumber,
                admissionNumber: inv.student.admissionNumber,
                studentName: inv.student.user.name,
                gradeLevel: inv.student.gradeLevel.name,
                academicYear: inv.academicYear.name,
                subTotal: toSafeNumber(inv.subTotal),
                discount: toSafeNumber(inv.discount),
                fine: toSafeNumber(inv.fine),
                totalAmount,
                paidAmount,
                balanceDue: Math.max(0, totalAmount - paidAmount),
                status: inv.status,
                dueDate: formatDateIso(inv.dueDate),
                itemsSummary: inv.items
                  .map((it) => `${it.description} (${toSafeNumber(it.amount)})`)
                  .join("; "),
              })
              .commit();
            counts.invoices += 1;
          }
        }
      );
      await invoiceSheet.commit();

      const txSheet = configureStreamingSheet(workbook, "Payment Transactions", [
        { header: "Transaction Ref", key: "transactionRef", width: 22 },
        { header: "Invoice No", key: "invoiceNumber", width: 20 },
        { header: "Admission No", key: "admissionNumber", width: 18 },
        { header: "Student Name", key: "studentName", width: 24 },
        { header: "Amount", key: "amount", width: 14 },
        { header: "Payment Method", key: "paymentMethod", width: 16 },
        { header: "Payment Date", key: "paymentDate", width: 14 },
        { header: "Remarks", key: "remarks", width: 28 },
      ]);

      const txDateFilter =
        yearWindow.startDate && yearWindow.endDate
          ? { paymentDate: { gte: yearWindow.startDate, lte: yearWindow.endDate } }
          : {};

      await forEachCursorBatch(
        (pagination) =>
          prisma.paymentTransaction.findMany({
            where: { tenantId, ...txDateFilter },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              transactionRef: true,
              amount: true,
              paymentMethod: true,
              paymentDate: true,
              remarks: true,
              invoice: {
                select: {
                  invoiceNumber: true,
                  student: {
                    select: {
                      admissionNumber: true,
                      user: { select: { name: true } },
                    },
                  },
                },
              },
            },
          }),
        (batch) => {
          for (const tx of batch) {
            txSheet
              .addRow({
                transactionRef: tx.transactionRef,
                invoiceNumber: tx.invoice.invoiceNumber,
                admissionNumber: tx.invoice.student.admissionNumber,
                studentName: tx.invoice.student.user.name,
                amount: toSafeNumber(tx.amount),
                paymentMethod: tx.paymentMethod,
                paymentDate: formatDateIso(tx.paymentDate),
                remarks: tx.remarks || "",
              })
              .commit();
            counts.transactions += 1;
          }
        }
      );
      await txSheet.commit();

      const expenseSheet = configureStreamingSheet(workbook, "Expense Vouchers", [
        { header: "Voucher No", key: "voucherNumber", width: 18 },
        { header: "Voucher Type", key: "voucherType", width: 18 },
        { header: "Title", key: "title", width: 26 },
        { header: "Category", key: "category", width: 18 },
        { header: "Department", key: "department", width: 18 },
        { header: "Fund", key: "fund", width: 16 },
        { header: "Payee Name", key: "payeeName", width: 22 },
        { header: "Payment Method", key: "paymentMethod", width: 16 },
        { header: "Amount", key: "amount", width: 14 },
        { header: "Date", key: "date", width: 14 },
        { header: "Status", key: "status", width: 16 },
        { header: "Session", key: "academicSession", width: 14 },
        { header: "Petty Cash", key: "isPettyCash", width: 12 },
        { header: "Submitted By", key: "submittedByName", width: 20 },
        { header: "Approved By", key: "approvedByName", width: 20 },
        { header: "Description", key: "description", width: 32 },
      ]);

      const expenseYearFilter =
        yearWindow.startDate && yearWindow.endDate
          ? {
              OR: [
                { date: { gte: yearWindow.startDate, lte: yearWindow.endDate } },
                ...(yearWindow.label !== "ALL"
                  ? [{ academicSession: { contains: yearWindow.label, mode: "insensitive" as const } }]
                  : []),
              ],
            }
          : {};

      await forEachCursorBatch(
        (pagination) =>
          prisma.expense.findMany({
            where: { tenantId, ...expenseYearFilter },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              voucherNumber: true,
              voucherType: true,
              title: true,
              amount: true,
              date: true,
              description: true,
              status: true,
              payeeName: true,
              paymentMethod: true,
              isPettyCash: true,
              academicSession: true,
              submittedByName: true,
              approvedByName: true,
              category: { select: { name: true } },
              department: { select: { name: true } },
              fund: { select: { name: true } },
            },
          }),
        (batch) => {
          for (const exp of batch) {
            expenseSheet
              .addRow({
                voucherNumber: exp.voucherNumber || exp.id,
                voucherType: exp.voucherType,
                title: exp.title,
                category: exp.category.name,
                department: exp.department?.name || "",
                fund: exp.fund?.name || "",
                payeeName: exp.payeeName || "",
                paymentMethod: exp.paymentMethod || "",
                amount: toSafeNumber(exp.amount),
                date: formatDateIso(exp.date),
                status: exp.status,
                academicSession: exp.academicSession || "",
                isPettyCash: exp.isPettyCash ? "Yes" : "No",
                submittedByName: exp.submittedByName || "",
                approvedByName: exp.approvedByName || "",
                description: exp.description || "",
              })
              .commit();
            counts.expenses += 1;
          }
        }
      );
      await expenseSheet.commit();
    }
  );
}

async function streamAcademicsWorkbook(
  archive: Archiver,
  tenantId: string,
  yearWindow: AcademicYearWindow,
  counts: BackupRecordCounts
): Promise<void> {
  const attendanceDateFilter =
    yearWindow.startDate && yearWindow.endDate
      ? { date: { gte: yearWindow.startDate, lte: yearWindow.endDate } }
      : {};

  const examGroupFilter =
    yearWindow.academicYearIds.length > 0
      ? { academicYearId: { in: yearWindow.academicYearIds } }
      : yearWindow.startDate && yearWindow.endDate
      ? { startDate: { gte: yearWindow.startDate, lte: yearWindow.endDate } }
      : {};

  await appendWorkbookEntryToArchive(
    archive,
    "Academics_Attendance_and_Results.xlsx",
    async (workbook) => {
      // Sheet 1: Per-Student Attendance Summary
      const summarySheet = configureStreamingSheet(workbook, "Attendance Summary", [
        { header: "Admission No", key: "admissionNumber", width: 18 },
        { header: "Student Name", key: "studentName", width: 24 },
        { header: "Class", key: "gradeLevel", width: 14 },
        { header: "Section", key: "section", width: 14 },
        { header: "Total Days", key: "total", width: 12 },
        { header: "Present", key: "present", width: 12 },
        { header: "Late", key: "late", width: 10 },
        { header: "Absent", key: "absent", width: 10 },
        { header: "Excused", key: "excused", width: 10 },
        { header: "Attendance Rate %", key: "rate", width: 18 },
      ]);

      const groupedStats = await prisma.studentAttendance.groupBy({
        by: ["studentId", "status"],
        where: { tenantId, ...attendanceDateFilter },
        _count: { _all: true },
      });

      const statsByStudent = new Map<
        string,
        { present: number; late: number; absent: number; excused: number; total: number }
      >();
      for (const row of groupedStats) {
        const entry = statsByStudent.get(row.studentId) || {
          present: 0,
          late: 0,
          absent: 0,
          excused: 0,
          total: 0,
        };
        const n = row._count._all;
        entry.total += n;
        if (row.status === "PRESENT") entry.present += n;
        else if (row.status === "LATE") entry.late += n;
        else if (row.status === "ABSENT") entry.absent += n;
        else if (row.status === "EXCUSED") entry.excused += n;
        statsByStudent.set(row.studentId, entry);
      }

      await forEachCursorBatch(
        (pagination) =>
          prisma.studentProfile.findMany({
            where: { tenantId },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              admissionNumber: true,
              user: { select: { name: true } },
              gradeLevel: { select: { name: true } },
              section: { select: { name: true } },
            },
          }),
        (batch) => {
          for (const st of batch) {
            const stat = statsByStudent.get(st.id) || {
              present: 0,
              late: 0,
              absent: 0,
              excused: 0,
              total: 0,
            };
            const attended = stat.present + stat.late;
            const rate = stat.total > 0 ? Math.round((attended / stat.total) * 1000) / 10 : 0;
            summarySheet
              .addRow({
                admissionNumber: st.admissionNumber,
                studentName: st.user.name,
                gradeLevel: st.gradeLevel.name,
                section: st.section.name,
                total: stat.total,
                present: stat.present,
                late: stat.late,
                absent: stat.absent,
                excused: stat.excused,
                rate,
              })
              .commit();
            counts.attendanceSummaryRows += 1;
          }
        }
      );
      await summarySheet.commit();

      // Sheet 2: Detailed Attendance Logs
      const logSheet = configureStreamingSheet(workbook, "Attendance Logs", [
        { header: "Date", key: "date", width: 14 },
        { header: "Admission No", key: "admissionNumber", width: 18 },
        { header: "Student Name", key: "studentName", width: 24 },
        { header: "Class", key: "gradeLevel", width: 14 },
        { header: "Section", key: "section", width: 14 },
        { header: "Status", key: "status", width: 12 },
        { header: "Remarks", key: "remarks", width: 28 },
      ]);

      await forEachCursorBatch(
        (pagination) =>
          prisma.studentAttendance.findMany({
            where: { tenantId, ...attendanceDateFilter },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              date: true,
              status: true,
              remarks: true,
              student: {
                select: {
                  admissionNumber: true,
                  user: { select: { name: true } },
                },
              },
              section: {
                select: {
                  name: true,
                  gradeLevel: { select: { name: true } },
                },
              },
            },
          }),
        (batch) => {
          for (const log of batch) {
            logSheet
              .addRow({
                date: formatDateIso(log.date),
                admissionNumber: log.student.admissionNumber,
                studentName: log.student.user.name,
                gradeLevel: log.section.gradeLevel.name,
                section: log.section.name,
                status: log.status,
                remarks: log.remarks || "",
              })
              .commit();
            counts.attendanceLogs += 1;
          }
        }
      );
      await logSheet.commit();

      // Sheet 3: Exam Marksheets
      const marksSheet = configureStreamingSheet(workbook, "Exam Marksheets", [
        { header: "Exam Group", key: "examGroup", width: 24 },
        { header: "Subject Code", key: "subjectCode", width: 14 },
        { header: "Subject Name", key: "subjectName", width: 22 },
        { header: "Class", key: "gradeLevel", width: 14 },
        { header: "Admission No", key: "admissionNumber", width: 18 },
        { header: "Student Name", key: "studentName", width: 24 },
        { header: "Full Marks", key: "totalMarks", width: 12 },
        { header: "Pass Marks", key: "passMarks", width: 12 },
        { header: "Marks Obtained", key: "marksObtained", width: 15 },
        { header: "Absent", key: "isAbsent", width: 10 },
        { header: "Grade", key: "gradeLetter", width: 10 },
        { header: "Grade Point", key: "gradePoint", width: 12 },
        { header: "Remarks", key: "remarks", width: 24 },
      ]);

      await forEachCursorBatch(
        (pagination) =>
          prisma.examMark.findMany({
            where: {
              tenantId,
              ...(Object.keys(examGroupFilter).length > 0
                ? { examSchedule: { examGroup: examGroupFilter } }
                : {}),
            },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              marksObtained: true,
              gradeLetter: true,
              gradePoint: true,
              isAbsent: true,
              remarks: true,
              student: {
                select: {
                  admissionNumber: true,
                  user: { select: { name: true } },
                },
              },
              examSchedule: {
                select: {
                  totalMarks: true,
                  passMarks: true,
                  examGroup: { select: { name: true } },
                  gradeLevel: { select: { name: true } },
                  subject: { select: { code: true, name: true } },
                },
              },
            },
          }),
        (batch) => {
          for (const mk of batch) {
            marksSheet
              .addRow({
                examGroup: mk.examSchedule.examGroup.name,
                subjectCode: mk.examSchedule.subject.code,
                subjectName: mk.examSchedule.subject.name,
                gradeLevel: mk.examSchedule.gradeLevel.name,
                admissionNumber: mk.student.admissionNumber,
                studentName: mk.student.user.name,
                totalMarks: toSafeNumber(mk.examSchedule.totalMarks),
                passMarks: toSafeNumber(mk.examSchedule.passMarks),
                marksObtained: toSafeNumber(mk.marksObtained),
                isAbsent: mk.isAbsent ? "Yes" : "No",
                gradeLetter: mk.gradeLetter || "",
                gradePoint: mk.gradePoint !== null ? toSafeNumber(mk.gradePoint) : "",
                remarks: mk.remarks || "",
              })
              .commit();
            counts.examMarks += 1;
          }
        }
      );
      await marksSheet.commit();

      // Sheet 4: Published Report Cards
      const reportSheet = configureStreamingSheet(workbook, "Report Cards", [
        { header: "Exam Group", key: "examGroup", width: 24 },
        { header: "Admission No", key: "admissionNumber", width: 18 },
        { header: "Student Name", key: "studentName", width: 24 },
        { header: "Class", key: "gradeLevel", width: 14 },
        { header: "Total Marks", key: "totalMarks", width: 14 },
        { header: "GPA", key: "gpa", width: 10 },
        { header: "Letter Grade", key: "letterGrade", width: 13 },
        { header: "Merit Rank", key: "meritRank", width: 12 },
        { header: "Attendance Ratio", key: "attendanceRatio", width: 18 },
        { header: "Finalized", key: "isFinalized", width: 11 },
        { header: "Remarks", key: "remarks", width: 28 },
      ]);

      await forEachCursorBatch(
        (pagination) =>
          prisma.reportCard.findMany({
            where: {
              tenantId,
              ...(Object.keys(examGroupFilter).length > 0
                ? { examGroup: examGroupFilter }
                : {}),
            },
            ...pagination,
            take: BATCH_SIZE,
            orderBy: { id: "asc" },
            select: {
              id: true,
              totalMarks: true,
              gpa: true,
              letterGrade: true,
              meritRank: true,
              attendanceRatio: true,
              isFinalized: true,
              remarks: true,
              examGroup: { select: { name: true } },
              student: {
                select: {
                  admissionNumber: true,
                  gradeLevel: { select: { name: true } },
                  user: { select: { name: true } },
                },
              },
            },
          }),
        (batch) => {
          for (const rc of batch) {
            reportSheet
              .addRow({
                examGroup: rc.examGroup.name,
                admissionNumber: rc.student.admissionNumber,
                studentName: rc.student.user.name,
                gradeLevel: rc.student.gradeLevel.name,
                totalMarks: toSafeNumber(rc.totalMarks),
                gpa: toSafeNumber(rc.gpa),
                letterGrade: rc.letterGrade,
                meritRank: rc.meritRank ?? "",
                attendanceRatio: rc.attendanceRatio || "",
                isFinalized: rc.isFinalized ? "Yes" : "No",
                remarks: rc.remarks || "",
              })
              .commit();
            counts.reportCards += 1;
          }
        }
      );
      await reportSheet.commit();
    }
  );
}

/**
 * Streams a tenant-isolated full school backup `.zip` directly into `destination`
 * without buffering all database records or uncompressed Excel XMLs into memory.
 */
export async function streamSchoolBackupArchive(
  options: GenerateSchoolBackupOptions,
  destination: Writable
): Promise<{ fileName: string; metadata: BackupExportMetadata; compressedBytes: number }> {
  const { tenantId, academicYear, archiveFileName } = options;

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      id: true,
      name: true,
      slug: true,
      email: true,
      currency: true,
      timezone: true,
    },
  });

  if (!tenant) {
    throw new Error(`Tenant not found for backup export: ${tenantId}`);
  }

  const yearWindow = await resolveAcademicYearWindow(tenantId, academicYear);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = archiveFileName || `school-backup-${tenant.slug}-${dateStamp}.zip`;

  const counts: BackupRecordCounts = {
    students: 0,
    guardians: 0,
    staff: 0,
    payrolls: 0,
    invoices: 0,
    transactions: 0,
    expenses: 0,
    attendanceSummaryRows: 0,
    attendanceLogs: 0,
    examMarks: 0,
    reportCards: 0,
  };

  const archive = new ZipArchive({ zlib: { level: 6 } });

  const completionPromise = new Promise<number>((resolve, reject) => {
    const onError = (err: unknown) => reject(err);
    archive.on("warning", (err: ArchiverError) => {
      if (err.code !== "ENOENT") {
        reject(err);
      }
    });
    archive.on("error", onError);
    destination.on("error", onError);
    destination.on("finish", () => resolve(archive.pointer()));
    destination.on("close", () => resolve(archive.pointer()));
  });

  archive.pipe(destination);

  // Stream each multi-sheet workbook sequentially so memory stays flat across thousands of rows
  await streamStudentsWorkbook(archive, tenantId, counts);
  await streamStaffPayrollWorkbook(archive, tenantId, yearWindow, counts);
  await streamFinanceWorkbook(archive, tenantId, yearWindow, counts);
  await streamAcademicsWorkbook(archive, tenantId, yearWindow, counts);

  const metadata: BackupExportMetadata = {
    schemaVersion: "1.0",
    tenant,
    academicYear: yearWindow.label,
    generatedAt: new Date().toISOString(),
    archiveFileName: fileName,
    retentionDays: 30,
    recordCounts: counts,
  };

  archive.append(JSON.stringify(metadata, null, 2), { name: "metadata.json" });
  await archive.finalize();

  const compressedBytes = await completionPromise;

  return { fileName, metadata, compressedBytes };
}

/**
 * Generates the compressed `.zip` archive into a `Buffer` (useful for cloud storage uploads)
 * while still streaming row-by-row internally via ExcelJS WorkbookWriter and archiver.
 */
export async function generateSchoolBackupArchiveBuffer(
  options: GenerateSchoolBackupOptions
): Promise<SchoolBackupBufferResult> {
  const chunks: Buffer[] = [];
  const collector = new PassThrough();
  collector.on("data", (chunk: Buffer) => {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  });

  const { fileName, metadata } = await streamSchoolBackupArchive(options, collector);
  const buffer = Buffer.concat(chunks);

  return {
    buffer,
    fileName,
    fileSizeBytes: buffer.length,
    metadata,
  };
}
