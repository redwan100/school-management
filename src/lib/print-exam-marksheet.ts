export interface MarksheetSubjectRow {
  id: string;
  marksObtained: number | string;
  gradeLetter?: string | null;
  gradePoint?: number | string | null;
  examGroupName?: string | null;
  schedule?: {
    totalMarks?: number | string | null;
    passMarks?: number | string | null;
    subject?: {
      name?: string | null;
      code?: string | null;
    } | null;
  } | null;
}

export interface PrintableMarksheetEntry {
  studentId: string;
  student?: {
    rollNumber?: string | null;
    admissionNumber?: string | null;
    user?: { name?: string | null; email?: string | null } | null;
    gradeLevel?: { name?: string | null } | null;
    section?: { name?: string | null } | null;
  } | null;
  marks: MarksheetSubjectRow[];
  examNames: string[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  gpa: number;
  letterGrade: string;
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

export function buildStudentMarksheetsHtml(
  entries: PrintableMarksheetEntry[],
  schoolName = "Ideal International School"
): string {
  const printedOn = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const pagesHtml = entries
    .map((entry, idx) => {
      const sName = entry.student?.user?.name || "Student";
      const className = entry.student?.gradeLevel?.name || "Academic Class";
      const sectionName = entry.student?.section?.name || "Section A";
      const rollNo = entry.student?.rollNumber || "-";
      const admNo = entry.student?.admissionNumber || `ID-${entry.studentId.slice(-6).toUpperCase()}`;
      const examTitle = entry.examNames.join(" • ") || "Institutional Examination";
      const isPassed = entry.letterGrade !== "F" && entry.gpa > 0;

      const rowsHtml = entry.marks
        .map((m, mIdx) => {
          const maxMarks = Number(m.schedule?.totalMarks || 100);
          const passMarks = Number(m.schedule?.passMarks || Math.round(maxMarks * 0.33));
          const obtained = Number(m.marksObtained || 0);
          const pct = maxMarks > 0 ? Math.min(100, Math.round((obtained / maxMarks) * 100)) : 0;
          const gLetter = m.gradeLetter || "-";
          const gp = m.gradePoint !== undefined && m.gradePoint !== null ? Number(m.gradePoint).toFixed(2) : "0.00";
          const isSubjectFail = gLetter === "F" || obtained < passMarks;

          return `
          <tr>
            <td class="col-sl">${String(mIdx + 1).padStart(2, "0")}</td>
            <td>
              <div class="sub-name">${escapeHtml(m.schedule?.subject?.name || "Subject")}</div>
              <div class="sub-meta">
                <span class="code-chip">${escapeHtml(m.schedule?.subject?.code || "SUB")}</span>
                <span class="term-txt">${escapeHtml(m.examGroupName || "Exam Term")}</span>
              </div>
            </td>
            <td class="num">${maxMarks}</td>
            <td class="num">${passMarks}</td>
            <td class="num strong">${obtained}</td>
            <td class="num">${pct}%</td>
            <td class="center">
              <span class="grade-pill ${isSubjectFail ? "grade-fail" : "grade-pass"}">${escapeHtml(gLetter)}</span>
            </td>
            <td class="num strong">${gp}</td>
          </tr>`;
        })
        .join("");

      return `
      <section class="marksheet-page">
        <div class="marksheet-card">
          <div class="accent-bar"></div>

          <header class="letterhead">
            <div class="brand">
              <div class="brand-tag">Academic Evaluation &amp; Controller of Examinations</div>
              <h1>${escapeHtml(schoolName)}</h1>
              <p class="subtitle">Official Student Academic Transcript &amp; Marksheet</p>
            </div>
            <div class="doc-meta">
              <div class="doc-pill">OFFICIAL MARKSHEET</div>
              <div class="exam-label">${escapeHtml(examTitle)}</div>
              <div class="status-row">
                <span class="res-badge ${isPassed ? "res-pass" : "res-fail"}">
                  ${isPassed ? "PASSED &bull; MERIT RECORDED" : "NEEDS IMPROVEMENT"}
                </span>
                ${
                  entries.length > 1
                    ? `<span class="page-pill">Sheet ${idx + 1} of ${entries.length}</span>`
                    : ""
                }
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
            <div class="adm-box">
              <span class="adm-lbl">Admission No</span>
              <span class="adm-val">${escapeHtml(admNo)}</span>
            </div>
          </div>

          <div class="summary-strip">
            <div class="sum-box">
              <span class="sum-lbl">Subjects Evaluated</span>
              <span class="sum-val">${entry.marks.length}</span>
            </div>
            <div class="sum-box">
              <span class="sum-lbl">Total Score</span>
              <span class="sum-val">${entry.totalObtained} <small>/ ${entry.totalMax}</small></span>
            </div>
            <div class="sum-box">
              <span class="sum-lbl">Percentage</span>
              <span class="sum-val">${entry.percentage}%</span>
            </div>
            <div class="sum-box sum-highlight">
              <span class="sum-lbl">Cumulative GPA / Grade</span>
              <span class="sum-val">${entry.gpa.toFixed(2)} (${escapeHtml(entry.letterGrade)})</span>
            </div>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width: 44px; text-align: center;">SL</th>
                  <th>Subject &amp; Examination Term</th>
                  <th style="width: 66px; text-align: right;">Full</th>
                  <th style="width: 66px; text-align: right;">Pass</th>
                  <th style="width: 82px; text-align: right;">Obtained</th>
                  <th style="width: 72px; text-align: right;">Percent</th>
                  <th style="width: 74px; text-align: center;">Grade</th>
                  <th style="width: 66px; text-align: right;">GP</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
                <tr class="total-row">
                  <td colspan="2">Grand Total &amp; Overall Standing</td>
                  <td class="num">${entry.totalMax}</td>
                  <td class="num">&mdash;</td>
                  <td class="num strong">${entry.totalObtained}</td>
                  <td class="num strong">${entry.percentage}%</td>
                  <td class="center">
                    <span class="grade-pill ${isPassed ? "grade-pass" : "grade-fail"}">${escapeHtml(
        entry.letterGrade
      )}</span>
                  </td>
                  <td class="num strong">${entry.gpa.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>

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
            <span>Issued on ${escapeHtml(printedOn)} &bull; ${escapeHtml(sName)} (Roll #${escapeHtml(rollNo)})</span>
            <span>Computer-generated academic transcript &bull; ${escapeHtml(schoolName)}</span>
          </footer>
        </div>
      </section>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Official Academic Marksheet - ${escapeHtml(schoolName)}</title>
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
    .no-print { display: none !important; }
    .marksheet-page { page-break-after: always; break-after: page; }
    .marksheet-page:last-child { page-break-after: auto; break-after: auto; }
    .marksheet-card {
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
      padding: 18px 22px 16px;
      background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 60%, #ecfdf5 100%);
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
    .exam-label { margin-top: 6px; font-size: 11px; font-weight: 700; color: #334155; }
    .status-row { margin-top: 6px; display: flex; justify-content: flex-end; gap: 6px; }
    .res-badge {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 6px;
      font-size: 9.5px;
      font-weight: 800;
    }
    .res-pass { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
    .res-fail { background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; }
    .page-pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 6px;
      background: #ffffff;
      color: #475569;
      border: 1px solid #cbd5e1;
      font-size: 9.5px;
      font-weight: 700;
    }
    .student-banner {
      margin: 16px 22px 0;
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
    .adm-box {
      text-align: right;
      padding: 6px 12px;
      border-radius: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
    }
    .adm-lbl { display: block; font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .adm-val { display: block; font-size: 12px; font-weight: 800; color: #1d4ed8; margin-top: 1px; }
    .summary-strip {
      margin: 12px 22px 0;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .sum-box {
      padding: 10px 12px;
      border-radius: 9px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
    }
    .sum-highlight {
      border-color: #c7d2fe;
      background: #eef2ff;
    }
    .sum-lbl { display: block; font-size: 9.5px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .sum-val { display: block; margin-top: 3px; font-size: 15px; font-weight: 800; color: #0f172a; }
    .sum-val small { font-size: 11px; font-weight: 600; color: #64748b; }
    .sum-highlight .sum-val { color: #1e40af; }
    .table-wrap {
      margin: 14px 22px 0;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      overflow: hidden;
    }
    table { width: 100%; border-collapse: collapse; }
    thead th {
      background: #f1f5f9;
      padding: 9px 10px;
      text-align: left;
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #334155;
      border-bottom: 1.5px solid #cbd5e1;
    }
    tbody tr:nth-child(even) { background: #fafbfd; }
    tbody td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
    .col-sl { text-align: center; font-weight: 700; color: #64748b; font-size: 11px; }
    .sub-name { font-size: 12px; font-weight: 700; color: #0f172a; }
    .sub-meta { margin-top: 2px; display: flex; align-items: center; gap: 6px; }
    .code-chip {
      padding: 1px 6px;
      border-radius: 5px;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      font-size: 9.5px;
      font-weight: 700;
    }
    .term-txt { font-size: 9.5px; color: #64748b; }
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
    .scale-bar {
      margin: 12px 22px 0;
      padding: 8px 12px;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      font-size: 9.5px;
      color: #475569;
    }
    .scale-bar strong { color: #0f172a; margin-right: 4px; }
    .signatures {
      margin: 42px 22px 0;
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
      padding: 10px 22px;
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
  ${pagesHtml}
</body>
</html>`;
}

export function printStudentMarksheets(
  entries: PrintableMarksheetEntry[],
  schoolName = "Ideal International School"
) {
  if (!entries || entries.length === 0) return;
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const html = buildStudentMarksheetsHtml(entries, schoolName);
  const frameId = "exam-marksheet-print-frame";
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

export function downloadStudentMarksheetHtml(
  entry: PrintableMarksheetEntry,
  schoolName = "Ideal International School"
) {
  if (!entry || typeof window === "undefined" || typeof document === "undefined") return;
  const html = buildStudentMarksheetsHtml([entry], schoolName);
  const sNameSlug = (entry.student?.user?.name || "student")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const roll = (entry.student?.rollNumber || "0").replace(/[^a-z0-9_-]+/gi, "");
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `marksheet-${sNameSlug}-roll-${roll}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
