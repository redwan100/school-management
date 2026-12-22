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
  if (!clean) return "LM";
  return clean
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatReadableDate(val?: string | Date | null): string {
  if (!val) return "—";
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function calculateDays(start?: string | Date, end?: string | Date): number | null {
  if (!start || !end) return null;
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return null;
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export interface PrintableLeaveRecord {
  id: string;
  startDate: string | Date;
  endDate: string | Date;
  reason: string;
  status: string;
  reviewNotes?: string | null;
  reviewedAt?: string | Date | null;
  createdAt?: string | Date | null;
  staff?: {
    employeeId?: string | null;
    designation?: string | null;
    department?: { name?: string | null } | null;
    user?: { name?: string | null; email?: string | null } | null;
  } | null;
}

export function printLeaveApplication(
  leave: PrintableLeaveRecord,
  schoolName = "Ideal International School"
) {
  if (!leave) return;
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const applicantName = leave.staff?.user?.name || "Faculty / Staff Member";
  const applicantEmail = leave.staff?.user?.email || "";
  const employeeId = leave.staff?.employeeId || "EMP-STAFF";
  const designation = leave.staff?.designation || "Faculty & Staff Member";
  const department = leave.staff?.department?.name || "Academic Department";
  const startText = formatReadableDate(leave.startDate);
  const endText = formatReadableDate(leave.endDate);
  const totalDays = calculateDays(leave.startDate, leave.endDate);
  const submittedText = formatReadableDate(leave.createdAt);
  const reviewedText = leave.reviewedAt ? formatReadableDate(leave.reviewedAt) : null;
  const printedOn = formatReadableDate(new Date());
  const refNo = `LVR-${String(leave.id || "").slice(-8).toUpperCase() || "APP001"}`;

  const statusUpper = String(leave.status || "PENDING").toUpperCase();
  const statusClass =
    statusUpper === "APPROVED"
      ? "status-approved"
      : statusUpper === "REJECTED"
      ? "status-rejected"
      : "status-pending";

  const statusLabel =
    statusUpper === "APPROVED"
      ? "APPROVED &bull; SANCTIONED"
      : statusUpper === "REJECTED"
      ? "REJECTED &bull; DECLINED"
      : "PENDING REVIEW";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Leave Application - ${escapeHtml(applicantName)} (${escapeHtml(refNo)})</title>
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
      line-height: 1.5;
    }
    .no-print, button {
      display: none !important;
    }
    .sheet {
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      overflow: hidden;
      background: #ffffff;
    }
    .accent-bar {
      height: 6px;
      background: linear-gradient(90deg, #1d4ed8 0%, #4f46e5 55%, #0ea5e9 100%);
    }
    .letterhead {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding: 20px 24px 16px;
      background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%);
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
    .brand h1 {
      margin: 0;
      font-size: 20px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.01em;
    }
    .subtitle {
      margin: 3px 0 0;
      font-size: 11px;
      color: #64748b;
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
      letter-spacing: 0.08em;
    }
    .doc-ref {
      margin-top: 6px;
      font-size: 11px;
      font-weight: 700;
      color: #334155;
    }
    .status-badge {
      display: inline-block;
      margin-top: 6px;
      padding: 2.5px 10px;
      border-radius: 6px;
      font-size: 9.5px;
      font-weight: 800;
      letter-spacing: 0.04em;
    }
    .status-approved {
      background: #dcfce7;
      color: #15803d;
      border: 1px solid #86efac;
    }
    .status-rejected {
      background: #fee2e2;
      color: #b91c1c;
      border: 1px solid #fecaca;
    }
    .status-pending {
      background: #fef3c7;
      color: #b45309;
      border: 1px solid #fde68a;
    }
    .applicant-banner {
      margin: 18px 24px 0;
      padding: 14px 16px;
      border-radius: 10px;
      border: 1px solid #dbeafe;
      background: #f8fafc;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .emp-identity {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .avatar {
      width: 42px;
      height: 42px;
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
    .emp-name {
      font-size: 15px;
      font-weight: 800;
      color: #0f172a;
    }
    .emp-sub {
      font-size: 11px;
      color: #64748b;
      margin-top: 2px;
    }
    .emp-id-chip {
      text-align: right;
      padding: 6px 12px;
      border-radius: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
    }
    .chip-lbl {
      display: block;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      letter-spacing: 0.06em;
    }
    .chip-val {
      display: block;
      font-size: 12px;
      font-weight: 800;
      color: #1d4ed8;
      margin-top: 1px;
    }
    .meta-grid {
      margin: 12px 24px 0;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .meta-box {
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
    }
    .meta-lbl {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      letter-spacing: 0.05em;
    }
    .meta-val {
      margin-top: 3px;
      font-size: 11.5px;
      font-weight: 700;
      color: #0f172a;
    }
    .letter-card {
      margin: 16px 24px 0;
      padding: 18px 20px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #ffffff;
    }
    .letter-to {
      font-size: 11.5px;
      color: #334155;
      margin-bottom: 10px;
    }
    .letter-subject {
      padding: 8px 12px;
      border-left: 4px solid #1d4ed8;
      background: #f1f5f9;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 14px;
    }
    .letter-body {
      font-size: 12px;
      color: #1e293b;
      white-space: pre-wrap;
      line-height: 1.65;
    }
    .reason-box {
      margin: 10px 0 14px;
      padding: 12px 14px;
      border: 1px dashed #cbd5e1;
      border-radius: 8px;
      background: #f8fafc;
      font-size: 12px;
      color: #0f172a;
      white-space: pre-wrap;
      line-height: 1.6;
    }
    .review-box {
      margin: 14px 24px 0;
      padding: 12px 16px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
    }
    .review-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
    }
    .review-title {
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #334155;
    }
    .review-date {
      font-size: 10px;
      color: #64748b;
    }
    .review-note {
      font-size: 11.5px;
      color: #1e293b;
    }
    .signatures {
      margin: 50px 24px 0;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
    }
    .sig-box {
      text-align: center;
    }
    .sig-line {
      border-top: 1.5px solid #475569;
      padding-top: 6px;
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
    }
    .sig-sub {
      font-size: 9.5px;
      color: #64748b;
      margin-top: 2px;
    }
    .slip-footer {
      margin-top: 18px;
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
        <div class="brand-tag">Human Resources &amp; Absence Management</div>
        <h1>${escapeHtml(schoolName)}</h1>
        <p class="subtitle">Official Faculty &amp; Staff Leave Application Form</p>
      </div>
      <div class="doc-meta">
        <div class="doc-pill">LEAVE APPLICATION</div>
        <div class="doc-ref">Ref: ${escapeHtml(refNo)}</div>
        <div>
          <span class="status-badge ${statusClass}">${statusLabel}</span>
        </div>
      </div>
    </header>

    <div class="applicant-banner">
      <div class="emp-identity">
        <div class="avatar">${escapeHtml(getInitials(applicantName))}</div>
        <div>
          <div class="emp-name">${escapeHtml(applicantName)}</div>
          <div class="emp-sub">${escapeHtml(designation)}${
    applicantEmail ? ` &bull; ${escapeHtml(applicantEmail)}` : ""
  }</div>
        </div>
      </div>
      <div class="emp-id-chip">
        <span class="chip-lbl">Employee ID</span>
        <span class="chip-val">${escapeHtml(employeeId)}</span>
      </div>
    </div>

    <div class="meta-grid">
      <div class="meta-box">
        <div class="meta-lbl">Department</div>
        <div class="meta-val">${escapeHtml(department)}</div>
      </div>
      <div class="meta-box">
        <div class="meta-lbl">Leave From</div>
        <div class="meta-val">${escapeHtml(startText)}</div>
      </div>
      <div class="meta-box">
        <div class="meta-lbl">Leave To</div>
        <div class="meta-val">${escapeHtml(endText)}</div>
      </div>
      <div class="meta-box">
        <div class="meta-lbl">Duration &amp; Filed</div>
        <div class="meta-val">${
          totalDays !== null ? `${totalDays} Day${totalDays === 1 ? "" : "s"}` : "—"
        } &bull; ${escapeHtml(submittedText)}</div>
      </div>
    </div>

    <section class="letter-card">
      <div class="letter-to">
        <strong>To:</strong><br />
        The Principal / Head of Administration<br />
        ${escapeHtml(schoolName)}
      </div>

      <div class="letter-subject">
        Subject: Formal Application for Leave of Absence (${escapeHtml(startText)} to ${escapeHtml(
    endText
  )}${totalDays !== null ? ` — ${totalDays} Day${totalDays === 1 ? "" : "s"}` : ""})
      </div>

      <div class="letter-body">Dear Sir/Madam,

I respectfully submit this request for leave of absence from my regular institutional duties from <strong>${escapeHtml(
    startText
  )}</strong> through <strong>${escapeHtml(
    endText
  )}</strong>. Below is the stated reason for my leave application:</div>

      <div class="reason-box">${escapeHtml(leave.reason || "Personal / Medical Leave")}</div>

      <div class="letter-body">I will ensure my classes and academic responsibilities are coordinated appropriately during this period. Kindly review and approve this application at your earliest convenience.

Sincerely,
<strong>${escapeHtml(applicantName)}</strong>
${escapeHtml(designation)} (${escapeHtml(department)})</div>
    </section>

    <section class="review-box">
      <div class="review-head">
        <span class="review-title">Administrative Review &amp; Decision Note</span>
        <span class="review-date">${
          reviewedText ? `Reviewed: ${escapeHtml(reviewedText)}` : `Current Status: ${escapeHtml(statusUpper)}`
        }</span>
      </div>
      <div class="review-note">
        ${escapeHtml(
          leave.reviewNotes?.trim() ||
            (statusUpper === "APPROVED"
              ? "Reviewed and sanctioned by school administration."
              : statusUpper === "REJECTED"
              ? "Application declined by school administration."
              : "Awaiting administrative decision and approval.")
        )}
      </div>
    </section>

    <div class="signatures">
      <div class="sig-box">
        <div class="sig-line">Applicant Signature</div>
        <div class="sig-sub">${escapeHtml(applicantName)}</div>
      </div>
      <div class="sig-box">
        <div class="sig-line">Department / HR Check</div>
        <div class="sig-sub">${escapeHtml(department)}</div>
      </div>
      <div class="sig-box">
        <div class="sig-line">Principal / Approving Authority</div>
        <div class="sig-sub">${escapeHtml(schoolName)}</div>
      </div>
    </div>

    <footer class="slip-footer">
      <span>Printed on ${escapeHtml(printedOn)} &bull; Ref: ${escapeHtml(refNo)}</span>
      <span>Computer-generated institutional leave record.</span>
    </footer>
  </article>
</body>
</html>`;

  const frameId = "leave-application-print-frame";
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
