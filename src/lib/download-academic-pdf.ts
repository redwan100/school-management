import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { PrintableMarksheetEntry } from "@/lib/print-exam-marksheet";
import type { PrintableResultRecord, PrintableResultSubjectRow } from "@/lib/print-result-sheet";

interface PdfSubjectRow {
  sl: string;
  subjectName: string;
  code: string;
  termName?: string;
  fullMarks: number;
  passMarks?: number;
  obtained: number;
  percentageText: string;
  gradeLetter: string;
  gradePoint: string;
  isFail: boolean;
}

interface AcademicPdfInput {
  docKindLabel: string;
  subtitle: string;
  schoolName: string;
  examTitle: string;
  statusLabel: string;
  isPassed: boolean;
  studentName: string;
  className: string;
  sectionName: string;
  rollNo: string;
  admissionNo: string;
  totalObtained: number;
  totalMax: number;
  percentageText: string;
  gpaText: string;
  letterGrade: string;
  meritRank?: string | null;
  remarks?: string | null;
  rows: PdfSubjectRow[];
  includePassColumn: boolean;
  filename: string;
}

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: {
    finalY?: number;
  };
};

function slugifyFilePart(value: string, fallback: string): string {
  const clean = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return clean || fallback;
}

function buildAndSaveAcademicPdf(data: AcademicPdfInput) {
  if (typeof window === "undefined") return;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  }) as JsPdfWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  // Top Accent Bar
  doc.setFillColor(29, 78, 216);
  doc.rect(marginX, 12, contentWidth * 0.45, 2.2, "F");
  doc.setFillColor(79, 70, 229);
  doc.rect(marginX + contentWidth * 0.45, 12, contentWidth * 0.3, 2.2, "F");
  doc.setFillColor(16, 185, 129);
  doc.rect(marginX + contentWidth * 0.75, 12, contentWidth * 0.25, 2.2, "F");

  // Outer Frame Card Header
  doc.setFillColor(246, 248, 255);
  doc.setDrawColor(215, 223, 238);
  doc.roundedRect(marginX, 14.2, contentWidth, 30, 2, 2, "FD");

  // Left Header (School Info)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(29, 78, 216);
  doc.text("ACADEMIC EVALUATION & CONTROLLER OF EXAMINATIONS", marginX + 5, 20.5);

  doc.setFontSize(14.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.schoolName, marginX + 5, 28, { maxWidth: contentWidth * 0.58 });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(data.subtitle, marginX + 5, 34.5);

  // Right Header (Document Badge & Term)
  const rightX = pageWidth - marginX - 5;
  doc.setFillColor(224, 231, 255);
  doc.roundedRect(rightX - 38, 17, 38, 5.5, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(29, 78, 216);
  doc.text(data.docKindLabel, rightX - 19, 20.7, { align: "center" });

  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.examTitle, rightX, 28.5, { align: "right", maxWidth: contentWidth * 0.38 });

  doc.setFillColor(data.isPassed ? 209 : 254, data.isPassed ? 250 : 226, data.isPassed ? 229 : 226);
  const statusW = 46;
  doc.roundedRect(rightX - statusW, 32, statusW, 5.5, 1.5, 1.5, "F");
  doc.setFontSize(7);
  doc.setTextColor(data.isPassed ? 4 : 185, data.isPassed ? 120 : 28, data.isPassed ? 87 : 28);
  doc.text(data.statusLabel, rightX - statusW / 2, 35.7, { align: "center" });

  // Student Banner
  const studentY = 48;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(215, 223, 238);
  doc.roundedRect(marginX, studentY, contentWidth, 18, 2, 2, "FD");

  // Initials Circle
  const initials = data.studentName
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "ST";
  doc.setFillColor(79, 70, 229);
  doc.circle(marginX + 9, studentY + 9, 5.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(initials, marginX + 9, studentY + 10.3, { align: "center" });

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(data.studentName, marginX + 18, studentY + 7.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${data.className}  •  ${data.sectionName}  •  Roll #${data.rollNo}`,
    marginX + 18,
    studentY + 13
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text("ADMISSION NO", rightX, studentY + 6.8, { align: "right" });
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.admissionNo, rightX, studentY + 12.8, { align: "right" });

  // KPI Strip
  const kpiY = 69.5;
  const kpiItems = [
    { label: "SUBJECTS", val: String(data.rows.length) },
    {
      label: "TOTAL SCORE",
      val: data.totalMax > 0 ? `${data.totalObtained} / ${data.totalMax}` : `${data.totalObtained}`,
    },
    { label: "PERCENTAGE", val: data.percentageText },
    { label: "GPA", val: data.gpaText },
    { label: data.meritRank ? "MERIT RANK" : "FINAL GRADE", val: data.meritRank || data.letterGrade },
  ];
  const gap = 2.5;
  const boxW = (contentWidth - gap * (kpiItems.length - 1)) / kpiItems.length;

  kpiItems.forEach((box, idx) => {
    const bx = marginX + idx * (boxW + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, kpiY, boxW, 14.5, 1.5, 1.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text(box.label, bx + boxW / 2, kpiY + 5, { align: "center" });

    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(box.val, bx + boxW / 2, kpiY + 11.2, { align: "center" });
  });

  // Subject Breakdown Table
  const tableStartY = 88;
  const head = data.includePassColumn
    ? [["SL", "Subject Name", "Code", "Full", "Pass", "Obtained", "%", "Grade", "GPA"]]
    : [["SL", "Subject Name", "Code", "Full Marks", "Obtained", "%", "Grade", "Grade Point"]];

  const bodyRows =
    data.rows.length > 0
      ? data.rows.map((r) =>
          data.includePassColumn
            ? [
                r.sl,
                r.subjectName,
                r.code,
                String(r.fullMarks),
                String(r.passMarks ?? Math.round(r.fullMarks * 0.33)),
                String(r.obtained),
                r.percentageText,
                r.gradeLetter,
                r.gradePoint,
              ]
            : [
                r.sl,
                r.subjectName,
                r.code,
                String(r.fullMarks),
                String(r.obtained),
                r.percentageText,
                r.gradeLetter,
                r.gradePoint,
              ]
        )
      : [
          data.includePassColumn
            ? ["01", "Consolidated Term Summary", "-", String(data.totalMax || "-"), "-", String(data.totalObtained), data.percentageText, data.letterGrade, data.gpaText]
            : ["01", "Consolidated Term Summary", "-", String(data.totalMax || "-"), String(data.totalObtained), data.percentageText, data.letterGrade, data.gpaText],
        ];

  const footRow = data.includePassColumn
    ? [
        [
          { content: "Grand Total & Academic Standing", colSpan: 3, styles: { fontStyle: "bold" as const, halign: "left" as const } },
          String(data.totalMax || "-"),
          "-",
          String(data.totalObtained),
          data.percentageText,
          data.letterGrade,
          data.gpaText,
        ],
      ]
    : [
        [
          { content: "Grand Total & Academic Standing", colSpan: 3, styles: { fontStyle: "bold" as const, halign: "left" as const } },
          String(data.totalMax || "-"),
          String(data.totalObtained),
          data.percentageText,
          data.letterGrade,
          data.gpaText,
        ],
      ];

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: marginX, right: marginX },
    head,
    body: bodyRows,
    foot: footRow,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [238, 242, 255],
      textColor: [30, 58, 138],
      fontStyle: "bold",
      fontSize: 7.8,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    columnStyles: data.includePassColumn
      ? {
          0: { halign: "center", cellWidth: 10 },
          2: { halign: "center", cellWidth: 20 },
          3: { halign: "right", cellWidth: 14 },
          4: { halign: "right", cellWidth: 14 },
          5: { halign: "right", cellWidth: 18, fontStyle: "bold" },
          6: { halign: "right", cellWidth: 14 },
          7: { halign: "center", cellWidth: 15, fontStyle: "bold" },
          8: { halign: "right", cellWidth: 16, fontStyle: "bold" },
        }
      : {
          0: { halign: "center", cellWidth: 10 },
          2: { halign: "center", cellWidth: 22 },
          3: { halign: "right", cellWidth: 20 },
          4: { halign: "right", cellWidth: 20, fontStyle: "bold" },
          5: { halign: "right", cellWidth: 15 },
          6: { halign: "center", cellWidth: 16, fontStyle: "bold" },
          7: { halign: "right", cellWidth: 22, fontStyle: "bold" },
        },
  });

  let cursorY = (doc.lastAutoTable?.finalY ?? 150) + 6;

  if (data.remarks) {
    if (cursorY > pageHeight - 60) {
      doc.addPage();
      cursorY = 18;
    }
    doc.setFillColor(240, 249, 255);
    doc.setDrawColor(186, 230, 253);
    doc.roundedRect(marginX, cursorY, contentWidth, 12, 1.5, 1.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(3, 105, 161);
    doc.text("Teacher / Principal Remarks:", marginX + 4, cursorY + 4.8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(data.remarks, marginX + 4, cursorY + 9.4, { maxWidth: contentWidth - 8 });
    cursorY += 16;
  }

  // Grading Scale Legend
  if (cursorY > pageHeight - 50) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, cursorY, contentWidth, 9, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.4);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "Grading Scale: A+ (80-100% | 5.00)  •  A (70-79% | 4.00)  •  A- (60-69% | 3.50)  •  B (50-59% | 3.00)  •  C (40-49% | 2.00)  •  D (33-39% | 1.00)  •  F (<33% | 0.00)",
    marginX + contentWidth / 2,
    cursorY + 5.7,
    { align: "center" }
  );

  // Signature Lines & Footer anchored neatly
  const sigY = Math.max(cursorY + 26, pageHeight - 36);
  const sigColW = (contentWidth - 20) / 3;
  const sigLabels = [
    { title: "Class Teacher", sub: data.className },
    { title: "Controller of Examinations", sub: data.schoolName },
    { title: "Principal / Head of Institution", sub: "Official Seal & Signature" },
  ];

  sigLabels.forEach((sig, idx) => {
    const sx = marginX + idx * (sigColW + 10);
    doc.setDrawColor(100, 116, 139);
    doc.line(sx, sigY, sx + sigColW, sigY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(sig.title, sx + sigColW / 2, sigY + 4.5, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(sig.sub, sx + sigColW / 2, sigY + 8.5, { align: "center" });
  });

  const printedOn = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated on ${printedOn}  •  ${data.studentName} (Roll #${data.rollNo})`,
    marginX,
    pageHeight - 9
  );
  doc.text(
    `Computer-generated official document  •  ${data.schoolName}`,
    pageWidth - marginX,
    pageHeight - 9,
    { align: "right" }
  );

  doc.save(data.filename);
}

/**
 * Generates and downloads an official A4 PDF marksheet for a student from Exam Marks.
 */
export function downloadMarksheetPdf(
  entry: PrintableMarksheetEntry,
  schoolName = "Ideal International School"
) {
  if (!entry) return;
  const studentName = entry.student?.user?.name || "Student";
  const className = entry.student?.gradeLevel?.name || "Academic Class";
  const sectionName = entry.student?.section?.name || "Section A";
  const rollNo = entry.student?.rollNumber || "-";
  const admissionNo =
    entry.student?.admissionNumber || `ID-${entry.studentId.slice(-6).toUpperCase()}`;
  const isPassed = entry.letterGrade !== "F" && entry.gpa > 0;

  const rows: PdfSubjectRow[] = (entry.marks || []).map((m, idx) => {
    const fullMarks = Number(m.schedule?.totalMarks || 100);
    const passMarks = Number(m.schedule?.passMarks || Math.round(fullMarks * 0.33));
    const obtained = Number(m.marksObtained || 0);
    const pct = fullMarks > 0 ? Math.min(100, Math.round((obtained / fullMarks) * 100)) : 0;
    const gLetter = m.gradeLetter || "-";
    const gp =
      m.gradePoint !== undefined && m.gradePoint !== null ? Number(m.gradePoint).toFixed(2) : "0.00";

    return {
      sl: String(idx + 1).padStart(2, "0"),
      subjectName: m.schedule?.subject?.name || "Subject",
      code: m.schedule?.subject?.code || "SUB",
      termName: m.examGroupName || undefined,
      fullMarks,
      passMarks,
      obtained,
      percentageText: `${pct}%`,
      gradeLetter: gLetter,
      gradePoint: gp,
      isFail: gLetter === "F" || obtained < passMarks,
    };
  });

  const nameSlug = slugifyFilePart(studentName, "student");
  const rollSlug = slugifyFilePart(rollNo, "0");

  buildAndSaveAcademicPdf({
    docKindLabel: "OFFICIAL MARKSHEET",
    subtitle: "Official Student Academic Transcript & Marksheet",
    schoolName,
    examTitle: entry.examNames.join(" • ") || "Institutional Examination",
    statusLabel: isPassed ? "PASSED • MERIT RECORDED" : "NEEDS IMPROVEMENT",
    isPassed,
    studentName,
    className,
    sectionName,
    rollNo,
    admissionNo,
    totalObtained: entry.totalObtained,
    totalMax: entry.totalMax,
    percentageText: `${entry.percentage}%`,
    gpaText: entry.gpa.toFixed(2),
    letterGrade: entry.letterGrade,
    rows,
    includePassColumn: true,
    filename: `marksheet-${nameSlug}-roll-${rollSlug}.pdf`,
  });
}

/**
 * Generates and downloads an official A4 PDF result sheet from a published ReportCard record.
 */
export function downloadResultSheetPdf(
  record: PrintableResultRecord,
  subjectRows: PrintableResultSubjectRow[],
  schoolName = "Ideal International School"
) {
  if (!record) return;
  const studentName = record.student?.user?.name || "Student";
  const className = record.student?.gradeLevel?.name || "Class";
  const sectionName = record.student?.section?.name || "Section A";
  const rollNo = record.student?.rollNumber || "-";
  const admissionNo = record.student?.admissionNumber || "-";
  const isPassed = record.letterGrade !== "F" && Number(record.gpa) > 0;
  const totalObtained = Number(record.totalMarks || 0);
  const fullMarksSum = subjectRows.reduce(
    (acc, m) => acc + Number(m.examSchedule?.totalMarks || 100),
    0
  );
  const percentageText =
    fullMarksSum > 0 ? `${Math.round((totalObtained / fullMarksSum) * 1000) / 10}%` : "N/A";

  const rows: PdfSubjectRow[] = subjectRows.map((m, idx) => {
    const fullMarks = Number(m.examSchedule?.totalMarks || 100);
    const obtained = Number(m.marksObtained || 0);
    const pct = fullMarks > 0 ? Math.min(100, Math.round((obtained / fullMarks) * 100)) : 0;
    const gLetter = m.gradeLetter || "-";
    const gp =
      m.gradePoint !== null && m.gradePoint !== undefined
        ? Number(m.gradePoint).toFixed(2)
        : "-";

    return {
      sl: String(idx + 1).padStart(2, "0"),
      subjectName: m.examSchedule?.subject?.name || "Subject",
      code: m.examSchedule?.subject?.code || "SUB",
      fullMarks,
      obtained,
      percentageText: `${pct}%`,
      gradeLetter: gLetter,
      gradePoint: gp,
      isFail: gLetter === "F",
    };
  });

  const nameSlug = slugifyFilePart(studentName, "student");
  const rollSlug = slugifyFilePart(rollNo, "0");

  buildAndSaveAcademicPdf({
    docKindLabel: "OFFICIAL RESULT SHEET",
    subtitle: "Official Academic Transcript & Consolidated Result Sheet",
    schoolName,
    examTitle: record.examGroup?.name || "Academic Examination",
    statusLabel: record.isFinalized
      ? isPassed
        ? "PUBLISHED • PASSED"
        : "PUBLISHED • NEEDS REVIEW"
      : "DRAFT RESULT",
    isPassed,
    studentName,
    className,
    sectionName,
    rollNo,
    admissionNo,
    totalObtained,
    totalMax: fullMarksSum,
    percentageText,
    gpaText: Number(record.gpa || 0).toFixed(2),
    letterGrade: record.letterGrade || "-",
    meritRank: record.meritRank ? `#${record.meritRank}` : null,
    remarks: record.remarks,
    rows,
    includePassColumn: false,
    filename: `result-sheet-${nameSlug}-roll-${rollSlug}.pdf`,
  });
}
