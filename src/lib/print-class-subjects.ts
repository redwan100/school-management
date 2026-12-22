function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface PrintableSubjectItem {
  id: string;
  name: string;
  code: string;
  isOptional?: boolean | null;
}

export interface PrintableSectionItem {
  id: string;
  name: string;
  capacity?: number | null;
  classTeacher?: {
    user?: { name?: string | null } | null;
  } | null;
}

export interface PrintableClassRecord {
  id: string;
  name: string;
  orderIndex?: number | null;
  subjects?: PrintableSubjectItem[] | null;
  sections?: PrintableSectionItem[] | null;
  _count?: {
    students?: number | null;
  } | null;
}

export interface PrintClassSubjectsOptions {
  schoolName?: string;
  filterLabel?: string;
}

export function printClassWiseSubjects(
  classRecords: PrintableClassRecord[],
  options: PrintClassSubjectsOptions = {}
) {
  if (!classRecords || classRecords.length === 0) return;
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const schoolName = options.schoolName || "Ideal International School";
  const filterLabel = options.filterLabel || "All Assigned Subjects";
  const printedOn = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const sortedClasses = [...classRecords].sort(
    (a, b) => (a.orderIndex || 0) - (b.orderIndex || 0)
  );

  const pagesHtml = sortedClasses
    .map((cls, classIndex) => {
      const subjects = cls.subjects || [];
      const coreCount = subjects.filter((s) => !s.isOptional).length;
      const optionalCount = subjects.filter((s) => Boolean(s.isOptional)).length;
      const levelBadge = `Level ${String(cls.orderIndex || classIndex + 1).padStart(2, "0")}`;

      const rowsHtml =
        subjects.length > 0
          ? subjects
              .map((sub, idx) => {
                const isOpt = Boolean(sub.isOptional);
                const monogram = escapeHtml((sub.name || "SB").slice(0, 2).toUpperCase());
                return `
                <tr>
                  <td class="col-sl">
                    <span class="sl-badge">${String(idx + 1).padStart(2, "0")}</span>
                  </td>
                  <td>
                    <div class="sub-cell">
                      <span class="sub-icon ${isOpt ? "sub-icon-opt" : "sub-icon-core"}">${monogram}</span>
                      <div>
                        <div class="sub-name">${escapeHtml(sub.name)}</div>
                        <div class="sub-track">${
                          isOpt ? "Elective / Optional Track" : "Mandatory Core Curriculum"
                        }</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span class="code-pill">${escapeHtml(sub.code || "SUB")}</span>
                  </td>
                  <td class="col-type">
                    <span class="type-pill ${isOpt ? "type-opt" : "type-core"}">
                      <span class="dot ${isOpt ? "dot-opt" : "dot-core"}"></span>
                      ${isOpt ? "Optional" : "Core"}
                    </span>
                  </td>
                </tr>`;
              })
              .join("")
          : `
            <tr>
              <td colspan="4" class="empty-row">
                No subjects have been assigned to ${escapeHtml(cls.name)} yet.
              </td>
            </tr>`;

      return `
      <section class="curriculum-page">
        <div class="curriculum-card">
          <div class="accent-bar"></div>

          <header class="letterhead">
            <div class="brand">
              <div class="brand-tag">Academic Curriculum &amp; Subject Schedule</div>
              <h1>${escapeHtml(schoolName)}</h1>
              <div class="class-headline">
                <span class="class-title">${escapeHtml(cls.name)} &mdash; Subject List</span>
                <span class="headline-dot">&bull;</span>
                <span class="filter-tag">${escapeHtml(filterLabel)}</span>
              </div>
            </div>

            <div class="doc-meta">
              <div class="doc-pill">${escapeHtml(levelBadge)}</div>
              <div class="summary-line">
                <span><strong>${subjects.length}</strong> Subjects</span>
                <span class="sep">&middot;</span>
                <span class="core-txt">${coreCount} Core</span>
                <span class="sep">&middot;</span>
                <span class="opt-txt">${optionalCount} Optional</span>
              </div>
              ${
                sortedClasses.length > 1
                  ? `<div class="page-pill">Class ${classIndex + 1} of ${sortedClasses.length}</div>`
                  : ""
              }
            </div>
          </header>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width: 58px; text-align: center;">SL</th>
                  <th>Subject Title &amp; Track</th>
                  <th style="width: 145px;">Subject Code</th>
                  <th style="width: 150px; text-align: right;">Classification</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>

          <div class="signatures">
            <div class="sig-box">
              <div class="sig-line">Academic Coordinator</div>
              <div class="sig-sub">Curriculum &amp; Syllabus Office</div>
            </div>
            <div class="sig-box">
              <div class="sig-line">Principal / Head of Institution</div>
              <div class="sig-sub">${escapeHtml(schoolName)}</div>
            </div>
          </div>

          <footer class="doc-footer">
            <span>Printed on ${escapeHtml(printedOn)} &bull; ${escapeHtml(cls.name)}</span>
            <span>Official curriculum schedule &bull; ${escapeHtml(schoolName)}</span>
          </footer>
        </div>
      </section>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Class-Wise Subject Curriculum - ${escapeHtml(schoolName)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 13mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.45;
    }
    .no-print, button {
      display: none !important;
    }
    .curriculum-page {
      page-break-after: always;
      break-after: page;
    }
    .curriculum-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .curriculum-card {
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      overflow: hidden;
      background: #ffffff;
    }
    .accent-bar {
      height: 5px;
      background: linear-gradient(90deg, #1d4ed8 0%, #4f46e5 55%, #10b981 100%);
    }
    .letterhead {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      padding: 22px 26px 20px;
      background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 58%, #f0fdf4 100%);
      border-bottom: 1px solid #e2e8f0;
    }
    .brand-tag {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #4338ca;
      margin-bottom: 5px;
    }
    .brand h1 {
      margin: 0;
      font-size: 21px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
    }
    .class-headline {
      margin-top: 8px;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .class-title {
      display: inline-block;
      padding: 3px 11px;
      border-radius: 8px;
      background: #ffffff;
      border: 1px solid #c7d2fe;
      color: #1e3a8a;
      font-size: 12px;
      font-weight: 800;
    }
    .headline-dot {
      color: #94a3b8;
      font-weight: 700;
    }
    .filter-tag {
      font-size: 11px;
      font-weight: 600;
      color: #475569;
    }
    .doc-meta {
      text-align: right;
      flex-shrink: 0;
    }
    .doc-pill {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      background: #1e40af;
      color: #ffffff;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .summary-line {
      margin-top: 8px;
      font-size: 11px;
      color: #334155;
      font-weight: 600;
    }
    .summary-line .sep {
      margin: 0 4px;
      color: #94a3b8;
    }
    .core-txt { color: #15803d; }
    .opt-txt { color: #b45309; }
    .page-pill {
      display: inline-block;
      margin-top: 6px;
      padding: 2px 8px;
      border-radius: 6px;
      background: #ffffff;
      color: #475569;
      border: 1px solid #cbd5e1;
      font-size: 9.5px;
      font-weight: 700;
    }
    .table-wrap {
      margin: 22px 26px 0;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      overflow: hidden;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    thead th {
      background: #f8fafc;
      padding: 11px 14px;
      text-align: left;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #475569;
      border-bottom: 1.5px solid #e2e8f0;
    }
    tbody tr:nth-child(even) {
      background: #fafbfd;
    }
    tbody td {
      padding: 12px 14px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }
    tbody tr:last-child td {
      border-bottom: none;
    }
    .col-sl {
      text-align: center;
    }
    .sl-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 26px;
      height: 24px;
      padding: 0 6px;
      border-radius: 7px;
      background: #f1f5f9;
      color: #475569;
      font-size: 10.5px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .sub-cell {
      display: flex;
      align-items: center;
      gap: 11px;
    }
    .sub-icon {
      width: 32px;
      height: 32px;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 10.5px;
      font-weight: 800;
      flex-shrink: 0;
    }
    .sub-icon-core {
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
    }
    .sub-icon-opt {
      background: #fffbeb;
      color: #b45309;
      border: 1px solid #fde68a;
    }
    .sub-name {
      font-size: 12.5px;
      font-weight: 700;
      color: #0f172a;
      letter-spacing: -0.01em;
    }
    .sub-track {
      font-size: 10px;
      color: #64748b;
      margin-top: 1px;
    }
    .code-pill {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 8px;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.03em;
    }
    .col-type {
      text-align: right;
    }
    .type-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 11px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
    }
    .type-core {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }
    .type-opt {
      background: #fffbeb;
      color: #92400e;
      border: 1px solid #fde68a;
    }
    .dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      display: inline-block;
    }
    .dot-core { background: #10b981; }
    .dot-opt { background: #f59e0b; }
    .empty-row {
      text-align: center;
      padding: 28px 14px !important;
      color: #64748b;
      font-size: 11.5px;
      font-style: italic;
    }
    .signatures {
      margin: 48px 26px 0;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
    }
    .sig-box {
      width: 220px;
      text-align: center;
    }
    .sig-line {
      border-top: 1.5px solid #475569;
      padding-top: 7px;
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
    }
    .sig-sub {
      font-size: 9.5px;
      color: #64748b;
      margin-top: 2px;
    }
    .doc-footer {
      margin-top: 20px;
      padding: 11px 26px;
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

  const frameId = "class-subjects-print-frame";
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
