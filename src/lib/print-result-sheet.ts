export interface PrintableResultSubjectRow {
  id: string;
  marksObtained: number | string;
  gradeLetter?: string | null;
  gradePoint?: number | string | null;
  examSchedule?: {
    totalMarks?: number | string | null;
    subject?: {
      name?: string | null;
      code?: string | null;
    } | null;
  } | null;
}

export interface PrintableResultRecord {
  id: string;
  totalMarks: number | string;
  gpa: number | string;
  letterGrade: string;
  meritRank?: number | string | null;
  attendanceRatio?: string | null;
  remarks?: string | null;
  isFinalized?: boolean;
  examGroup?: {
    name?: string | null;
  } | null;
  student?: {
    rollNumber?: string | null;
    admissionNumber?: string | null;
    user?: { name?: string | null; email?: string | null } | null;
    gradeLevel?: { name?: string | null } | null;
    section?: { name?: string | null } | null;
  } | null;
}

function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getInitials(name?: string | null): string {
  const clean = (name || "").trim();
  if (!clean) return "ST";
  return clean
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function printResultSheet(
  record: PrintableResultRecord,
  subjectRows: PrintableResultSubjectRow[],
  schoolName = "Ideal International School"
) {
  if (!record) return;
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const sName = record.student?.user?.name || "Student";
  const className = record.student?.gradeLevel?.name || "Class";
  const sectionName = record.student?.section?.name || "Section A";
  const rollNo = record.student?.rollNumber || "-";
  const admNo = record.student?.admissionNumber || "-";
  const examName = record.examGroup?.name || "Academic Examination";
  const isPublished = Boolean(record.isFinalized);
  const isPassed = record.letterGrade !== "F" && Number(record.gpa) > 0;
  const printedOn = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const fullMarksSum = subjectRows.reduce(
    (acc, m) => acc + Number(m.examSchedule?.totalMarks || 100),
    0
  );
  const totalObtained = Number(record.totalMarks || 0);
  const pctText =
    fullMarksSum > 0 ? `${Math.round((totalObtained / fullMarksSum) * 1000) / 10}%` : "N/A";

  const rowsHtml =
    subjectRows.length > 0
      ? subjectRows
          .map((m, idx) => {
            const full = Number(m.examSchedule?.totalMarks || 100);
            const obtained = Number(m.marksObtained || 0);
            const gLetter = m.gradeLetter || "-";
            const gp =
              m.gradePoint !== null && m.gradePoint !== undefined
                ? Number(m.gradePoint).toFixed(2)
                : "-";
            const isFail = gLetter === "F";

            return `
            <tr>
              <td class="col-sl">${String(idx + 1).padStart(2, "0")}</td>
              <td>
                <div class="sub-name">${escapeHtml(m.examSchedule?.subject?.name || "Subject")}</div>
              </td>
              <td>
                <span class="code-chip">${escapeHtml(m.examSchedule?.subject?.code || "SUB")}</span>
              </td>
              <td class="num">${full}</td>
              <td class="num strong">${obtained}</td>
              <td class="center">
                <span class="grade-pill ${isFail ? "grade-fail" : "grade-pass"}">${escapeHtml(gLetter)}</span>
              </td>
              <td class="num strong">${gp}</td>
            </tr>`;
          })
          .join("")
      : `
        <tr>
          <td colspan="7" class="empty-row">
            Consolidated summary transcript (${escapeHtml(record.letterGrade)} &bull; GPA ${Number(
          record.gpa
        ).toFixed(2)}).
          </td>
        </tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Result Sheet - ${escapeHtml(sName)} (${escapeHtml(examName)})</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.45;
    }
    .no-print, button { display: none !important; }
    .sheet {
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      overflow: hidden;
      background: #ffffff;
    }
    .accent-bar {
      height: 6px;
      background: linear-gradient(90deg, #1d4ed8 0%, #4f46e5 52%, #10b981 100%);
    }
    .letterhead {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding: 20px 24px 16px;
      background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 58%, #ecfdf5 100%);
      border-bottom: 1px solid #e2e8f0;
    }
    .brand-tag {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #4338ca;
      margin-bottom: 3px;
    }
    .brand h1 { margin: 0; font-size: 20px; font-weight: 800; color: #0f172a; }
    .subtitle { margin: 3px 0 0; font-size: 11px; color: #64748b; }
    .doc-meta { text-align: right; flex-shrink: 0; }
    .doc-pill {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      background: #1e40af;
      color: #ffffff;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
    }
    .exam-title { margin-top: 6px; font-size: 11.5px; font-weight: 700; color: #334155; }
    .badge-row { margin-top: 6px; display: flex; justify-content: flex-end; gap: 6px; }
    .status-badge {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 6px;
      font-size: 9.5px;
      font-weight: 800;
    }
    .status-pub { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
    .status-draft { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
    .status-fail { background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; }
    .student-banner {
      margin: 16px 24px 0;
      padding: 13px 16px;
      border-radius: 10px;
      border: 1px solid #dbeafe;
      background: #f8fafc;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .stu-left { display: flex; align-items: center; gap: 12px; }
    .avatar {
      width: 40px;
      height: 40px;
      border-radius: 999px;
      background: #e0e7ff;
      border: 1.5px solid #a5b4fc;
      color: #3730a3;
      font-weight: 800;
      font-size: 13px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .stu-name { font-size: 15px; font-weight: 800; color: #0f172a; }
    .stu-sub { font-size: 11px; color: #64748b; margin-top: 2px; }
    .stu-right { display: flex; gap: 8px; }
    .mini-chip {
      padding: 6px 11px;
      border-radius: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      text-align: right;
    }
    .chip-lbl { display: block; font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .chip-val { display: block; font-size: 12px; font-weight: 800; color: #1d4ed8; margin-top: 1px; }
    .kpi-grid {
      margin: 12px 24px 0;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .kpi-box {
      padding: 10px 12px;
      border-radius: 9px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
    }
    .kpi-highlight { border-color: #c7d2fe; background: #eef2ff; }
    .kpi-lbl { display: block; font-size: 9.5px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .kpi-val { display: block; margin-top: 3px; font-size: 15px; font-weight: 800; color: #0f172a; }
    .kpi-val small { font-size: 11px; font-weight: 600; color: #64748b; }
    .kpi-highlight .kpi-val { color: #1e40af; }
    .table-wrap {
      margin: 14px 24px 0;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      overflow: hidden;
    }
    table { width: 100%; border-collapse: collapse; }
    thead th {
      background: #f1f5f9;
      padding: 9px 12px;
      text-align: left;
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #334155;
      border-bottom: 1.5px solid #cbd5e1;
    }
    tbody tr:nth-child(even) { background: #fafbfd; }
    tbody td { padding: 9px 12px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
    .col-sl { text-align: center; font-weight: 700; color: #64748b; font-size: 11px; }
    .sub-name { font-size: 12px; font-weight: 700; color: #0f172a; }
    .code-chip {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 6px;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      font-size: 10px;
      font-weight: 700;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; font-size: 11.5px; }
    .strong { font-weight: 800; color: #0f172a; }
    .center { text-align: center; }
    .grade-pill {
      display: inline-block;
      min-width: 30px;
      padding: 2px 7px;
      border-radius: 6px;
      font-size: 10px;
      font-weight: 800;
      text-align: center;
    }
    .grade-pass { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
    .grade-fail { background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; }
    .total-row td {
      background: #f1f5f9 !important;
      border-top: 1.5px solid #cbd5e1;
      border-bottom: none;
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
      padding-top: 10px;
      padding-bottom: 10px;
    }
    .empty-row { text-align: center; padding: 22px 12px !important; color: #64748b; font-style: italic; }
    .remarks-box {
      margin: 12px 24px 0;
      padding: 10px 14px;
      border-radius: 8px;
      border-left: 4px solid #4338ca;
      background: #f8fafc;
      font-size: 11.5px;
      color: #334155;
    }
    .remarks-box strong { color: #0f172a; }
    .scale-bar {
      margin: 10px 24px 0;
      padding: 8px 12px;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      font-size: 9.5px;
      color: #475569;
    }
    .scale-bar strong { color: #0f172a; margin-right: 4px; }
    .signatures {
      margin: 44px 24px 0;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
    }
    .sig-box { text-align: center; }
    .sig-line {
      border-top: 1.5px solid #475569;
      padding-top: 6px;
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
    }
    .sig-sub { font-size: 9.5px; color: #64748b; margin-top: 2px; }
    .doc-footer {
      margin-top: 16px;
      padding: 10px 24px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9.5px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <article class="sheet">
    <div class="accent-bar"></div>

    <header class="letterhead">
      <div class="brand">
        <div class="brand-tag">Academic Transcript &amp; Examination Division</div>
        <h1>${escapeHtml(schoolName)}</h1>
        <p class="subtitle">Official Student Academic Result Sheet</p>
      </div>
      <div class="doc-meta">
        <div class="doc-pill">RESULT SHEET</div>
        <div class="exam-title">${escapeHtml(examName)}</div>
        <div class="badge-row">
          <span class="status-badge ${isPublished ? "status-pub" : "status-draft"}">
            ${isPublished ? "PUBLISHED" : "DRAFT"}
          </span>
          <span class="status-badge ${isPassed ? "status-pub" : "status-fail"}">
            ${isPassed ? "PASSED" : "NEEDS IMPROVEMENT"}
          </span>
        </div>
      </div>
    </header>

    <div class="student-banner">
      <div class="stu-left">
        <div class="avatar">${escapeHtml(getInitials(sName))}</div>
        <div>
          <div class="stu-name">${escapeHtml(sName)}</div>
          <div class="stu-sub">
            ${escapeHtml(className)} &bull; ${escapeHtml(sectionName)} &bull; Roll #${escapeHtml(rollNo)}
          </div>
        </div>
      </div>
      <div class="stu-right">
        ${
          record.meritRank
            ? `<div class="mini-chip">
                <span class="chip-lbl">Merit Rank</span>
                <span class="chip-val">#${escapeHtml(record.meritRank)}</span>
              </div>`
            : ""
        }
        <div class="mini-chip">
          <span class="chip-lbl">Admission ID</span>
          <span class="chip-val">${escapeHtml(admNo)}</span>
        </div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box">
        <span class="kpi-lbl">Total Marks</span>
        <span class="kpi-val">${totalObtained.toFixed(0)}${
    fullMarksSum > 0 ? ` <small>/ ${fullMarksSum}</small>` : ""
  }</span>
      </div>
      <div class="kpi-box">
        <span class="kpi-lbl">Overall Percentage</span>
        <span class="kpi-val">${escapeHtml(pctText)}</span>
      </div>
      <div class="kpi-box">
        <span class="kpi-lbl">Attendance</span>
        <span class="kpi-val">${escapeHtml(record.attendanceRatio || "N/A")}</span>
      </div>
      <div class="kpi-box kpi-highlight">
        <span class="kpi-lbl">Cumulative GPA &amp; Grade</span>
        <span class="kpi-val">${Number(record.gpa).toFixed(2)} (${escapeHtml(record.letterGrade)})</span>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th style="width: 48px; text-align: center;">SL</th>
            <th>Subject Title</th>
            <th style="width: 110px;">Code</th>
            <th style="width: 72px; text-align: right;">Full</th>
            <th style="width: 84px; text-align: right;">Obtained</th>
            <th style="width: 74px; text-align: center;">Grade</th>
            <th style="width: 68px; text-align: right;">GP</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          ${
            subjectRows.length > 0
              ? `<tr class="total-row">
                  <td colspan="3">Grand Total &amp; Academic Standing</td>
                  <td class="num">${fullMarksSum}</td>
                  <td class="num strong">${totalObtained.toFixed(0)}</td>
                  <td class="center">
                    <span class="grade-pill ${isPassed ? "grade-pass" : "grade-fail"}">${escapeHtml(
                  record.letterGrade
                )}</span>
                  </td>
                  <td class="num strong">${Number(record.gpa).toFixed(2)}</td>
                </tr>`
              : ""
          }
        </tbody>
      </table>
    </div>

    ${
      record.remarks
        ? `<div class="remarks-box"><strong>Teacher / Principal Remarks:</strong> ${escapeHtml(
            record.remarks
          )}</div>`
        : ""
    }

    <div class="scale-bar">
      <strong>Grading Scale:</strong>
      <span>A+ (80–100% | 5.00)</span> &bull;
      <span>A (70–79% | 4.00)</span> &bull;
      <span>A- (60–69% | 3.50)</span> &bull;
      <span>B (50–59% | 3.00)</span> &bull;
      <span>C (40–49% | 2.00)</span> &bull;
      <span>D (33–39% | 1.00)</span> &bull;
      <span>F (&lt;33% | 0.00)</span>
    </div>

    <div class="signatures">
      <div class="sig-box">
        <div class="sig-line">Class Teacher</div>
        <div class="sig-sub">${escapeHtml(className)}</div>
      </div>
      <div class="sig-box">
        <div class="sig-line">Controller of Examinations</div>
        <div class="sig-sub">${escapeHtml(schoolName)}</div>
      </div>
      <div class="sig-box">
        <div class="sig-line">Principal / Head of Institution</div>
        <div class="sig-sub">Official Seal &amp; Signature</div>
      </div>
    </div>

    <footer class="doc-footer">
      <span>Printed on ${escapeHtml(printedOn)} &bull; ${escapeHtml(sName)} (Roll #${escapeHtml(rollNo)})</span>
      <span>Computer-generated official academic result sheet &bull; ${escapeHtml(schoolName)}</span>
    </footer>
  </article>
</body>
</html>`;

  const frameId = "result-sheet-print-frame";
  const old = document.getElementById(frameId);
  if (old) old.remove();

  const iframe = document.createElement("iframe");
  iframe.id = frameId;
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => iframe.remove(), 1800);
    }
  }, 240);
}
