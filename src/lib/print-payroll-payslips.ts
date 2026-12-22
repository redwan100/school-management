import { currencyFormatter } from "@/utils/currencyFormatter";
import { convertAmountToWords } from "@/lib/print-expense-reports";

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
  if (!clean) return "FM";
  return clean
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatMonthYear(month: number, year: number): string {
  const safeMonth = Math.min(12, Math.max(1, Number(month) || 1));
  const safeYear = Number(year) || new Date().getFullYear();
  const label = new Date(safeYear, safeMonth - 1, 1).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });
  return `${label} (${String(safeMonth).padStart(2, "0")}/${safeYear})`;
}

export interface PrintablePayrollRecord {
  id: string;
  payrollMonth: number;
  payrollYear: number;
  baseSalary: number | string;
  allowances: number | string;
  deductions: number | string;
  netSalary: number | string;
  status: string;
  paymentMethod?: string | null;
  paidAt?: string | Date | null;
  staff?: {
    employeeId?: string | null;
    designation?: string | null;
    department?: { name?: string | null } | null;
    user?: { name?: string | null; email?: string | null; phone?: string | null } | null;
  } | null;
}

export function printPayrollPayslips(
  records: PrintablePayrollRecord[],
  schoolName = "Ideal International School"
) {
  if (!records || records.length === 0) return;
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const printedOn = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const pagesHtml = records
    .map((rec, index) => {
      const empName = rec.staff?.user?.name || "Faculty Member";
      const empId = rec.staff?.employeeId || `EMP-${String(index + 1).padStart(3, "0")}`;
      const empEmail = rec.staff?.user?.email || "";
      const designation = rec.staff?.designation || "Faculty & Staff Member";
      const department = rec.staff?.department?.name || "Academic Department";
      const periodText = formatMonthYear(rec.payrollMonth, rec.payrollYear);
      const isPaid = String(rec.status || "").toUpperCase() === "PAID";
      const slipRef = `SLP-${rec.payrollYear}${String(rec.payrollMonth).padStart(2, "0")}-${empId}`;

      const base = Number(rec.baseSalary || 0);
      const allow = Number(rec.allowances || 0);
      const ded = Number(rec.deductions || 0);
      const net = Number(rec.netSalary || 0);
      const netWords = convertAmountToWords(net, "BDT");
      const grossEarnings = base + allow;

      const paidDateText = rec.paidAt
        ? new Date(rec.paidAt).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })
        : isPaid
        ? printedOn
        : "Pending Clearance";

      return `
      <section class="payslip-page">
        <div class="payslip-card">
          <div class="accent-bar"></div>

          <header class="letterhead">
            <div class="brand">
              <div class="brand-tag">Institutional HR &amp; Payroll Division</div>
              <h1>${escapeHtml(schoolName)}</h1>
              <p class="subtitle">Official Monthly Compensation &amp; Tax Deduction Statement</p>
            </div>
            <div class="doc-meta">
              <div class="doc-pill">OFFICIAL SALARY SLIP</div>
              <div class="doc-ref">Ref: ${escapeHtml(slipRef)}</div>
              <div class="status-row">
                <span class="status-badge ${isPaid ? "status-paid" : "status-draft"}">
                  ${isPaid ? "PAID &bull; DISBURSED" : escapeHtml(rec.status || "DRAFT")}
                </span>
                ${
                  records.length > 1
                    ? `<span class="page-counter">Slip ${index + 1} of ${records.length}</span>`
                    : ""
                }
              </div>
            </div>
          </header>

          <div class="employee-banner">
            <div class="emp-identity">
              <div class="avatar">${escapeHtml(getInitials(empName))}</div>
              <div>
                <div class="emp-name">${escapeHtml(empName)}</div>
                <div class="emp-sub">${escapeHtml(designation)}${
        empEmail ? ` &bull; ${escapeHtml(empEmail)}` : ""
      }</div>
              </div>
            </div>
            <div class="emp-id-chip">
              <span class="chip-lbl">Employee ID</span>
              <span class="chip-val">${escapeHtml(empId)}</span>
            </div>
          </div>

          <div class="meta-grid">
            <div class="meta-box">
              <div class="meta-lbl">Department</div>
              <div class="meta-val">${escapeHtml(department)}</div>
            </div>
            <div class="meta-box">
              <div class="meta-lbl">Pay Period</div>
              <div class="meta-val">${escapeHtml(periodText)}</div>
            </div>
            <div class="meta-box">
              <div class="meta-lbl">Payment Method</div>
              <div class="meta-val">${escapeHtml(
                (rec.paymentMethod || (isPaid ? "BANK TRANSFER / EFT" : "Scheduled Payroll")).replace(
                  /_/g,
                  " "
                )
              )}</div>
            </div>
            <div class="meta-box">
              <div class="meta-lbl">${isPaid ? "Disbursement Date" : "Issued Date"}</div>
              <div class="meta-val">${escapeHtml(paidDateText)}</div>
            </div>
          </div>

          <div class="ledger-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width: 48%;">Compensation Component</th>
                  <th style="width: 24%;">Category</th>
                  <th style="width: 28%; text-align: right;">Amount (BDT)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <div class="row-title">Basic Monthly Salary</div>
                    <div class="row-sub">Standard contractual base pay for pay cycle</div>
                  </td>
                  <td><span class="cat cat-earn">Earning</span></td>
                  <td class="amt">${escapeHtml(currencyFormatter(base))}</td>
                </tr>
                <tr>
                  <td>
                    <div class="row-title">Allowances &amp; Benefits</div>
                    <div class="row-sub">Medical, house rent, conveyance &amp; duty incentives</div>
                  </td>
                  <td><span class="cat cat-earn">Earning</span></td>
                  <td class="amt amt-plus">+${escapeHtml(currencyFormatter(allow))}</td>
                </tr>
                <tr class="subtotal-row">
                  <td colspan="2">Gross Monthly Earnings</td>
                  <td class="amt">${escapeHtml(currencyFormatter(grossEarnings))}</td>
                </tr>
                <tr>
                  <td>
                    <div class="row-title">Statutory Deductions</div>
                    <div class="row-sub">Income tax, provident fund &amp; salary adjustments</div>
                  </td>
                  <td><span class="cat cat-ded">Deduction</span></td>
                  <td class="amt amt-minus">&minus;${escapeHtml(currencyFormatter(ded))}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="net-callout">
            <div class="net-left">
              <div class="net-lbl">Net Salary Payable</div>
              <div class="net-words">In Words: <strong>${escapeHtml(netWords)}</strong></div>
            </div>
            <div class="net-amount">${escapeHtml(currencyFormatter(net))}</div>
          </div>

          <div class="signatures">
            <div class="sig-box">
              <div class="sig-line">Prepared By</div>
              <div class="sig-sub">HR &amp; Accounts Office</div>
            </div>
            <div class="sig-box">
              <div class="sig-line">Employee Signature</div>
              <div class="sig-sub">${escapeHtml(empName)}</div>
            </div>
            <div class="sig-box">
              <div class="sig-line">Authorized Signatory</div>
              <div class="sig-sub">${escapeHtml(schoolName)}</div>
            </div>
          </div>

          <footer class="slip-footer">
            <span>Printed on ${escapeHtml(printedOn)} &bull; Ref: ${escapeHtml(slipRef)}</span>
            <span>Computer-generated electronic payroll document. Valid without physical stamp.</span>
          </footer>
        </div>
      </section>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Official Payslips - ${escapeHtml(schoolName)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm;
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
    .payslip-page {
      page-break-after: always;
      break-after: page;
      padding: 2px 0;
    }
    .payslip-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .payslip-card {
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
      padding: 4px 11px;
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
    .status-row {
      margin-top: 6px;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
    }
    .status-badge {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 6px;
      font-size: 9.5px;
      font-weight: 800;
      letter-spacing: 0.04em;
    }
    .status-paid {
      background: #dcfce7;
      color: #15803d;
      border: 1px solid #86efac;
    }
    .status-draft {
      background: #fef3c7;
      color: #b45309;
      border: 1px solid #fde68a;
    }
    .page-counter {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 6px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      color: #475569;
      font-size: 9.5px;
      font-weight: 700;
    }
    .employee-banner {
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
    .ledger-wrap {
      margin: 16px 24px 0;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      overflow: hidden;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    thead th {
      background: #f1f5f9;
      padding: 10px 14px;
      text-align: left;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #334155;
      border-bottom: 1.5px solid #cbd5e1;
    }
    tbody td {
      padding: 11px 14px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: middle;
    }
    tbody tr:last-child td {
      border-bottom: none;
    }
    .row-title {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
    }
    .row-sub {
      font-size: 10px;
      color: #64748b;
      margin-top: 1px;
    }
    .cat {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .cat-earn {
      background: #dcfce7;
      color: #166534;
      border: 1px solid #bbf7d0;
    }
    .cat-ded {
      background: #fee2e2;
      color: #b91c1c;
      border: 1px solid #fecaca;
    }
    .amt {
      text-align: right;
      font-size: 12.5px;
      font-weight: 700;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }
    .amt-plus { color: #15803d; }
    .amt-minus { color: #dc2626; }
    .subtotal-row td {
      background: #f8fafc;
      font-size: 11.5px;
      font-weight: 800;
      color: #1e293b;
      padding-top: 9px;
      padding-bottom: 9px;
    }
    .net-callout {
      margin: 16px 24px 0;
      padding: 14px 18px;
      border-radius: 10px;
      border: 1.5px solid #c7d2fe;
      border-left: 5px solid #1d4ed8;
      background: linear-gradient(135deg, #eef2ff 0%, #f8fafc 100%);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .net-lbl {
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: #3730a3;
    }
    .net-words {
      margin-top: 3px;
      font-size: 11px;
      color: #334155;
    }
    .net-amount {
      font-size: 20px;
      font-weight: 900;
      color: #1e3a8a;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .signatures {
      margin: 46px 24px 0;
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
  ${pagesHtml}
</body>
</html>`;

  const frameId = "payroll-payslips-print-frame";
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
