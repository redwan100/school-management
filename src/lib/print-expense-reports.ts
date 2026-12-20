import { currencyFormatter } from "@/utils/currencyFormatter";

function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`.trim();
}

function numberToEnglishWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rem = n % 100;

  if (crore > 0) parts.push(`${numberToEnglishWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rem > 0) parts.push(twoDigitsToWords(rem));

  return parts.join(" ").trim();
}

export function convertAmountToWords(amount: number, currencyUnit = "BDT"): string {
  const clean = Math.max(0, Number(amount) || 0);
  const whole = Math.floor(clean);
  const paisa = Math.round((clean - whole) * 100);
  const wholeWords = numberToEnglishWords(whole);
  if (paisa > 0) {
    return `${wholeWords} ${currencyUnit} and ${twoDigitsToWords(paisa)} Paisa Only`;
  }
  return `${wholeWords} ${currencyUnit} Only`;
}

function triggerIframePrint(html: string, frameId: string) {
  if (typeof window === "undefined" || typeof document === "undefined") return;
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
      setTimeout(() => iframe.remove(), 1500);
    }
  }, 220);
}

export function printExpenseVoucher(expense: any, schoolName = "Ideal International School") {
  const voucherNo = expense.voucherNumber || `PV-${new Date().getFullYear()}-0001`;
  const isPetty =
    expense.isPettyCash || expense.voucherType === "PETTY_CASH_VOUCHER";
  const voucherHeading = isPetty ? "PETTY CASH VOUCHER" : "PAYMENT VOUCHER";
  const amountNum = Number(expense.amount || 0);
  const amountWords = convertAmountToWords(amountNum, "BDT");
  const dateStr = expense.date
    ? new Date(expense.date).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : new Date().toLocaleDateString("en-GB");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(voucherNo)} - ${escapeHtml(voucherHeading)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; background: #fff; font-size: 12px; }
    .voucher { border: 1.5px solid #cbd5e1; border-top: 5px solid #4338ca; border-radius: 10px; padding: 20px 24px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 14px; }
    .school h1 { margin: 0; font-size: 19px; font-weight: 800; color: #0f172a; }
    .school p { margin: 3px 0 0; font-size: 11px; color: #64748b; }
    .v-badge { text-align: right; }
    .v-pill { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #eef2ff; border: 1px solid #c7d2fe; color: #3730a3; font-size: 10px; font-weight: 800; letter-spacing: 0.08em; }
    .v-num { margin-top: 6px; font-size: 14px; font-weight: 800; color: #0f172a; }
    .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 14px 0; padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
    .meta-label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .meta-val { font-size: 12px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; border: 1px solid #cbd5e1; }
    th { background: #f1f5f9; padding: 9px 12px; text-align: left; font-size: 10.5px; text-transform: uppercase; color: #334155; border-bottom: 1.5px solid #cbd5e1; }
    td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .words { margin: 12px 0; padding: 10px 14px; border-left: 4px solid #4338ca; background: #f8fafc; border-radius: 6px; font-size: 11.5px; }
    .sigs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-top: 52px; }
    .sig { text-align: center; }
    .sig-line { border-top: 1.5px solid #475569; padding-top: 6px; font-size: 11px; font-weight: 700; color: #1e293b; }
    .sig-sub { font-size: 10px; color: #64748b; margin-top: 2px; }
  </style>
</head>
<body>
  <div class="voucher">
    <div class="top">
      <div class="school">
        <h1>${escapeHtml(schoolName)}</h1>
        <p>Institutional Finance &amp; Accounts Division</p>
      </div>
      <div class="v-badge">
        <div class="v-pill">${escapeHtml(voucherHeading)}</div>
        <div class="v-num">${escapeHtml(voucherNo)}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="meta-label">Payee / Claimant</div>
        <div class="meta-val">${escapeHtml(expense.payeeName || expense.submittedByName || "Official Payee")}</div>
      </div>
      <div>
        <div class="meta-label">Voucher Date</div>
        <div class="meta-val">${escapeHtml(dateStr)}</div>
      </div>
      <div>
        <div class="meta-label">Approval Status</div>
        <div class="meta-val">${escapeHtml(expense.status || "PAID")}</div>
      </div>
      <div>
        <div class="meta-label">Fund Ledger</div>
        <div class="meta-val">${escapeHtml(expense.fund?.name || "General Fund")}</div>
      </div>
      <div>
        <div class="meta-label">Department / Event</div>
        <div class="meta-val">${escapeHtml(expense.department?.name || expense.eventTag || "Campus Administration")}</div>
      </div>
      <div>
        <div class="meta-label">Payment Mode &amp; Account</div>
        <div class="meta-val">${escapeHtml(expense.paymentMethod || "CASH")}${
          expense.account?.name ? ` • ${escapeHtml(expense.account.name)}` : ""
        }</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:45px;">SL</th>
          <th>Particulars / Description</th>
          <th style="width:150px;">Category</th>
          <th style="width:140px;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>1</td>
          <td>
            <strong>${escapeHtml(expense.title)}</strong>
            ${
              expense.description
                ? `<div style="margin-top:4px;color:#475569;font-size:11px;">${escapeHtml(
                    expense.description
                  )}</div>`
                : ""
            }
          </td>
          <td>${escapeHtml(expense.category?.name || "Expense")}</td>
          <td style="text-align:right;font-weight:800;font-size:13px;">${escapeHtml(
            currencyFormatter(amountNum)
          )}</td>
        </tr>
        <tr style="background:#f8fafc;">
          <td colspan="3" style="text-align:right;font-weight:800;">Total Net Disbursement</td>
          <td style="text-align:right;font-weight:800;font-size:14px;color:#3730a3;">${escapeHtml(
            currencyFormatter(amountNum)
          )}</td>
        </tr>
      </tbody>
    </table>

    <div class="words">
      <strong>Amount in Words:</strong> ${escapeHtml(amountWords)}
    </div>

    <div class="sigs">
      <div class="sig">
        <div class="sig-line">Prepared By</div>
        <div class="sig-sub">${escapeHtml(expense.submittedByName || "Accounts Desk")}</div>
      </div>
      <div class="sig">
        <div class="sig-line">Checked By</div>
        <div class="sig-sub">Accounts / Bursar</div>
      </div>
      <div class="sig">
        <div class="sig-line">Approved By</div>
        <div class="sig-sub">${escapeHtml(expense.approvedByName || "Principal / Admin")}</div>
      </div>
      <div class="sig">
        <div class="sig-line">Receiver Signature</div>
        <div class="sig-sub">${escapeHtml(expense.payeeName || "Payee")}</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  triggerIframePrint(html, "expense-voucher-print-frame");
}

export function printFinancialStatement(params: {
  schoolName: string;
  title: string;
  subtitle: string;
  periodLabel: string;
  summaryItems: { label: string; value: string }[];
  headers: string[];
  rows: (string | number)[][];
}) {
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; background: #fff; font-size: 11.5px; }
    .hdr { border: 1.5px solid #cbd5e1; border-top: 5px solid #4338ca; border-radius: 10px; padding: 14px 18px; text-align: center; background: #f8fafc; }
    .hdr h1 { margin: 0; font-size: 19px; font-weight: 800; }
    .hdr h2 { margin: 6px 0 2px; font-size: 14px; color: #3730a3; }
    .hdr p { margin: 2px 0 0; font-size: 11px; color: #64748b; }
    .kpis { display: grid; grid-template-columns: repeat(${Math.min(4, Math.max(1, params.summaryItems.length))}, 1fr); gap: 10px; margin: 14px 0; }
    .kpi { padding: 10px 12px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fff; }
    .kpi-l { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .kpi-v { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; margin-top: 8px; }
    th { background: #f1f5f9; padding: 8px 10px; text-align: left; font-size: 10px; text-transform: uppercase; color: #334155; border-bottom: 1.5px solid #cbd5e1; }
    td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .sigs { display: flex; justify-content: space-between; margin-top: 44px; }
    .sig { width: 200px; text-align: center; border-top: 1.5px solid #475569; padding-top: 6px; font-size: 11px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="hdr">
    <h1>${escapeHtml(params.schoolName)}</h1>
    <h2>${escapeHtml(params.title)}</h2>
    <p>${escapeHtml(params.subtitle)} &bull; Period: ${escapeHtml(params.periodLabel)} &bull; Generated: ${escapeHtml(
      new Date().toLocaleDateString("en-GB")
    )}</p>
  </div>
  <div class="kpis">
    ${params.summaryItems
      .map(
        (k) => `<div class="kpi"><div class="kpi-l">${escapeHtml(k.label)}</div><div class="kpi-v">${escapeHtml(
          k.value
        )}</div></div>`
      )
      .join("")}
  </div>
  <table>
    <thead>
      <tr>${params.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
    </thead>
    <tbody>
      ${params.rows
        .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`)
        .join("")}
    </tbody>
  </table>
  <div class="sigs">
    <div class="sig">Accounts Officer / Bursar</div>
    <div class="sig">Governing Body / Auditor</div>
    <div class="sig">Principal / Head of Institution</div>
  </div>
</body>
</html>`;

  triggerIframePrint(html, "financial-statement-print-frame");
}

export function exportExpensesCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const csvLines = [
    headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(","),
    ...rows.map((row) =>
      row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
    ),
  ];
  const blob = new Blob([`\uFEFF${csvLines.join("\n")}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
