export interface PrintableExamRoutineRow {
  sl: number;
  className: string;
  subjectName: string;
  subjectCode?: string;
  examDate: string;
  dayName: string;
  startTime: string;
  endTime: string;
  durationLabel: string;
  roomNumber?: string;
  totalMarks: number | string;
  passMarks: number | string;
  instructions?: string;
}

export interface PrintableExamRoutinePayload {
  schoolName: string;
  schoolAddress?: string;
  schoolContact?: string;
  examName: string;
  examDateRange?: string;
  classTitle: string;
  showClassColumn?: boolean;
  rows: PrintableExamRoutineRow[];
  generalInstructions?: string[];
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatExamDurationHours(minutesRaw?: number | string | null): string {
  const totalMins = Math.max(0, Math.round(Number(minutesRaw) || 0));
  if (totalMins === 0) return "0m";
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function computeExamEndTime(
  startTimeRaw?: string | null,
  durationMinsRaw?: number | string | null
): string {
  const raw = String(startTimeRaw || "10:00 AM").trim();
  const durationMins = Math.max(0, Math.round(Number(durationMinsRaw) || 120));
  const match = raw.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return "";

  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const meridiem = match[3]?.toUpperCase();

  if (meridiem) {
    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
  }

  const totalStartMins = hours * 60 + mins;
  const totalEndMins = (totalStartMins + durationMins) % (24 * 60);
  const endHour24 = Math.floor(totalEndMins / 60);
  const endMin = totalEndMins % 60;
  const endMeridiem = endHour24 >= 12 ? "PM" : "AM";
  const endHour12 = endHour24 % 12 === 0 ? 12 : endHour24 % 12;
  return `${String(endHour12).padStart(2, "0")}:${String(endMin).padStart(2, "0")} ${endMeridiem}`;
}

export function printClassExamRoutine(payload: PrintableExamRoutinePayload) {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const defaultInstructions = payload.generalInstructions?.length
    ? payload.generalInstructions
    : [
        "Examinees must enter the examination hall at least 15 minutes before the scheduled start time.",
        "Admit Card and institutional ID card are mandatory for sitting in every paper.",
        "Electronic gadgets, smartwatches, and programmable calculators (unless permitted) are strictly prohibited.",
        "No student will be allowed to leave the hall within the first hour of the examination.",
      ];

  const rowsHtml = payload.rows
    .map(
      (row) => `
      <tr>
        <td style="text-align:center;font-weight:700;color:#334155;">${row.sl}</td>
        <td>
          <div style="font-weight:700;color:#0f172a;">${escapeHtml(row.examDate)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(row.dayName)}</div>
        </td>
        ${
          payload.showClassColumn
            ? `<td><span class="pill pill-class">${escapeHtml(row.className)}</span></td>`
            : ""
        }
        <td>
          <div style="font-weight:700;color:#0f172a;">${escapeHtml(row.subjectName)}</div>
          ${
            row.subjectCode
              ? `<div style="font-size:11px;color:#4f46e5;font-weight:600;margin-top:2px;">Code: ${escapeHtml(
                  row.subjectCode
                )}</div>`
              : ""
          }
          ${
            row.instructions
              ? `<div style="font-size:10px;color:#64748b;margin-top:2px;">Note: ${escapeHtml(
                  row.instructions
                )}</div>`
              : ""
          }
        </td>
        <td>
          <div style="font-weight:600;color:#0f172a;">${escapeHtml(row.startTime)}${
        row.endTime ? ` – ${escapeHtml(row.endTime)}` : ""
      }</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">Duration: ${escapeHtml(
            row.durationLabel
          )}</div>
        </td>
        <td>${
          row.roomNumber
            ? `<span class="pill pill-room">${escapeHtml(row.roomNumber)}</span>`
            : `<span style="color:#94a3b8;">Main Hall</span>`
        }</td>
        <td style="text-align:right;">
          <span style="font-weight:700;color:#0f172a;">${escapeHtml(row.totalMarks)}</span>
          <span style="color:#64748b;font-size:11px;"> / ${escapeHtml(row.passMarks)}</span>
        </td>
      </tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(payload.examName)} - ${escapeHtml(payload.classTitle)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.45;
    }
    .sheet {
      width: 100%;
      max-width: 100%;
    }
    .header {
      border: 1.5px solid #cbd5e1;
      border-top: 5px solid #4338ca;
      border-radius: 10px;
      padding: 16px 20px;
      text-align: center;
      background: #f8fafc;
    }
    .school-name {
      margin: 0;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #0f172a;
    }
    .school-meta {
      margin: 4px 0 0;
      font-size: 11px;
      color: #475569;
    }
    .routine-badge {
      display: inline-block;
      margin-top: 10px;
      padding: 4px 12px;
      border-radius: 999px;
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      color: #3730a3;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .exam-title {
      margin: 8px 0 2px;
      font-size: 16px;
      font-weight: 700;
      color: #1e293b;
    }
    .meta-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin: 14px 0 12px;
      padding: 10px 14px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #ffffff;
    }
    .meta-item {
      font-size: 11.5px;
      color: #475569;
    }
    .meta-item strong {
      color: #0f172a;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      overflow: hidden;
    }
    thead tr {
      background: #f1f5f9;
      border-bottom: 1.5px solid #cbd5e1;
    }
    th {
      padding: 9px 10px;
      text-align: left;
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #334155;
    }
    td {
      padding: 9px 10px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
      font-size: 12px;
    }
    tbody tr:nth-child(even) {
      background: #f8fafc;
    }
    .pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 10.5px;
      font-weight: 700;
    }
    .pill-class {
      background: #e0f2fe;
      color: #0369a1;
      border: 1px solid #bae6fd;
    }
    .pill-room {
      background: #f3e8ff;
      color: #6b21a8;
      border: 1px solid #e9d5ff;
    }
    .instructions {
      margin-top: 14px;
      padding: 12px 16px;
      border: 1px solid #e2e8f0;
      border-left: 4px solid #4338ca;
      border-radius: 8px;
      background: #f8fafc;
    }
    .instructions h4 {
      margin: 0 0 6px;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #334155;
    }
    .instructions ul {
      margin: 0;
      padding-left: 18px;
      font-size: 11px;
      color: #475569;
    }
    .instructions li {
      margin-bottom: 3px;
    }
    .signatures {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 38px;
      padding-top: 8px;
    }
    .sig-box {
      width: 210px;
      text-align: center;
    }
    .sig-line {
      border-top: 1.5px solid #475569;
      padding-top: 6px;
      font-size: 11px;
      font-weight: 700;
      color: #1e293b;
    }
    .sig-sub {
      font-size: 10px;
      color: #64748b;
    }
    .footer-note {
      margin-top: 16px;
      text-align: center;
      font-size: 10px;
      color: #94a3b8;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <h1 class="school-name">${escapeHtml(payload.schoolName)}</h1>
      ${
        payload.schoolAddress || payload.schoolContact
          ? `<p class="school-meta">${[payload.schoolAddress, payload.schoolContact]
              .filter(Boolean)
              .map(escapeHtml)
              .join(" &bull; ")}</p>`
          : ""
      }
      <div class="routine-badge">Official Examination Routine</div>
      <div class="exam-title">${escapeHtml(payload.examName)}</div>
    </div>

    <div class="meta-bar">
      <div class="meta-item">Class / Cohort: <strong>${escapeHtml(payload.classTitle)}</strong></div>
      ${
        payload.examDateRange
          ? `<div class="meta-item">Exam Window: <strong>${escapeHtml(payload.examDateRange)}</strong></div>`
          : ""
      }
      <div class="meta-item">Total Papers: <strong>${payload.rows.length}</strong></div>
      <div class="meta-item">Printed: <strong>${escapeHtml(new Date().toLocaleDateString())}</strong></div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:42px;text-align:center;">SL</th>
          <th style="width:125px;">Date &amp; Day</th>
          ${payload.showClassColumn ? `<th style="width:95px;">Class</th>` : ""}
          <th>Subject &amp; Code</th>
          <th style="width:155px;">Exam Time</th>
          <th style="width:95px;">Room / Hall</th>
          <th style="width:90px;text-align:right;">Max / Pass</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="instructions">
      <h4>Important Instructions for Examinees</h4>
      <ul>
        ${defaultInstructions.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
      </ul>
    </div>

    <div class="signatures">
      <div class="sig-box">
        <div class="sig-line">Controller of Examinations</div>
        <div class="sig-sub">${escapeHtml(payload.schoolName)}</div>
      </div>
      <div class="sig-box">
        <div class="sig-line">Principal / Head of Institution</div>
        <div class="sig-sub">Official Seal &amp; Signature</div>
      </div>
    </div>

    <div class="footer-note">
      Generated from ${escapeHtml(payload.schoolName)} Institutional Portal
    </div>
  </div>
</body>
</html>`;

  const existingFrame = document.getElementById("exam-routine-print-frame");
  if (existingFrame) existingFrame.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "exam-routine-print-frame";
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

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        iframe.remove();
      }, 1500);
    }
  };

  setTimeout(triggerPrint, 200);
}
