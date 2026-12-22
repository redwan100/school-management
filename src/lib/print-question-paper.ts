import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { StructuredQuestionPaper } from "@/lib/ai/education-assistant";

export interface PrintableQuestionPaperMeta {
  schoolName: string;
  className: string;
  subjectName: string;
  subjectCode?: string | null;
  topic: string;
  language: "EN" | "BN";
  difficulty: string;
  totalMarks: number;
  durationMinutes: number;
}

function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildQuestionPaperHtml(
  paper: StructuredQuestionPaper,
  meta: PrintableQuestionPaperMeta,
  includeAnswerKey: boolean
): string {
  const printedOn = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const sectionsHtml = (paper.sections || [])
    .map((sec, sIdx) => {
      const sectionTotal = (sec.questions || []).reduce(
        (sum, q) => sum + Number(q.marks || sec.marksPerQuestion || 0),
        0
      );

      const questionsHtml = (sec.questions || [])
        .map((q, qIdx) => {
          const optionsHtml =
            sec.questionType === "MCQ" && Array.isArray(q.options) && q.options.length > 0
              ? `<div class="mcq-grid">
                  ${q.options
                    .map((opt, oIdx) => {
                      const label = String.fromCharCode(65 + oIdx);
                      const isCorrect =
                        includeAnswerKey &&
                        q.correctAnswer?.trim().toLowerCase() === opt.trim().toLowerCase();
                      return `<div class="mcq-opt ${isCorrect ? "mcq-correct" : ""}">
                        <span class="opt-key">(${label})</span> ${escapeHtml(opt)}
                      </div>`;
                    })
                    .join("")}
                </div>`
              : "";

          const subQuestionsHtml =
            Array.isArray(q.subQuestions) && q.subQuestions.length > 0
              ? `<div class="sub-list">
                  ${q.subQuestions
                    .map(
                      (sub) => `
                    <div class="sub-item">
                      <div class="sub-row">
                        <span><strong>${escapeHtml(sub.label)})</strong> ${escapeHtml(sub.prompt)}</span>
                        <span class="sub-marks">[${sub.marks}]</span>
                      </div>
                      ${
                        includeAnswerKey
                          ? `<div class="sub-ans"><strong>Ans:</strong> ${escapeHtml(sub.answer)}</div>`
                          : ""
                      }
                    </div>`
                    )
                    .join("")}
                </div>`
              : "";

          const answerKeyHtml = includeAnswerKey
            ? `<div class="ans-box">
                <div><strong>Answer Key:</strong> ${escapeHtml(q.correctAnswer)}</div>
                ${
                  q.explanation
                    ? `<div class="ans-meta"><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</div>`
                    : ""
                }
                ${
                  q.markingRubric
                    ? `<div class="ans-meta"><strong>Marking Rubric:</strong> ${escapeHtml(q.markingRubric)}</div>`
                    : ""
                }
              </div>`
            : "";

          return `<div class="q-item">
            <div class="q-head">
              <div class="q-text">
                <span class="q-num">${qIdx + 1}.</span> ${escapeHtml(q.questionText)}
              </div>
              <span class="q-marks">[${q.marks}]</span>
            </div>
            ${optionsHtml}
            ${subQuestionsHtml}
            ${answerKeyHtml}
          </div>`;
        })
        .join("");

      return `<section class="sec-block">
        <div class="sec-head">
          <div>
            <span class="sec-tag">Section ${sIdx + 1}</span>
            <h3>${escapeHtml(sec.sectionTitle)}</h3>
          </div>
          <span class="sec-total">Total: ${sectionTotal} Marks</span>
        </div>
        <div class="q-list">${questionsHtml}</div>
      </section>`;
    })
    .join("");

  const instructionsHtml =
    Array.isArray(paper.instructions) && paper.instructions.length > 0
      ? `<div class="inst-box">
          <strong>${meta.language === "BN" ? "বিশেষ নির্দেশাবলি:" : "General Instructions:"}</strong>
          <ul>
            ${paper.instructions.map((ins) => `<li>${escapeHtml(ins)}</li>`).join("")}
          </ul>
        </div>`
      : "";

  return `<!doctype html>
<html lang="${meta.language === "BN" ? "bn" : "en"}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(paper.title)}${includeAnswerKey ? " (Answer Key)" : ""}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: "Noto Sans Bengali", "Hind Siliguri", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.5;
    }
    .no-print, button { display: none !important; }
    .paper-header {
      border-bottom: 2px solid #1e293b;
      padding-bottom: 12px;
      margin-bottom: 12px;
      text-align: center;
    }
    .copy-badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 6px;
      background: ${includeAnswerKey ? "#fef3c7" : "#eef2ff"};
      color: ${includeAnswerKey ? "#92400e" : "#1d4ed8"};
      border: 1px solid ${includeAnswerKey ? "#f59e0b" : "#93c5fd"};
    }
    .paper-header h1 {
      margin: 0;
      font-size: 19px;
      font-weight: 800;
      color: #0f172a;
    }
    .paper-header h2 {
      margin: 3px 0 8px;
      font-size: 14px;
      font-weight: 700;
      color: #334155;
    }
    .meta-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 7px 12px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
    }
    .inst-box {
      background: #f8fafc;
      border-left: 3px solid #1d4ed8;
      padding: 8px 12px;
      margin-bottom: 14px;
      border-radius: 4px;
      font-size: 11px;
    }
    .inst-box ul {
      margin: 4px 0 0;
      padding-left: 18px;
    }
    .sec-block {
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    .sec-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1.5px solid #cbd5e1;
      padding-bottom: 4px;
      margin-bottom: 10px;
    }
    .sec-tag {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      color: #4f46e5;
      letter-spacing: 0.06em;
    }
    .sec-head h3 {
      margin: 0;
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
    }
    .sec-total {
      font-size: 11px;
      font-weight: 700;
      color: #334155;
    }
    .q-list { display: flex; flex-direction: column; gap: 10px; }
    .q-item { page-break-inside: avoid; }
    .q-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .q-text { flex: 1; font-size: 12px; color: #0f172a; }
    .q-num { font-weight: 700; margin-right: 4px; }
    .q-marks { font-weight: 700; font-size: 11px; color: #475569; white-space: nowrap; }
    .mcq-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 4px 16px;
      margin: 5px 0 0 18px;
      font-size: 11.5px;
    }
    .mcq-opt { padding: 2px 6px; border-radius: 4px; }
    .mcq-correct { background: #dcfce7; font-weight: 700; color: #166534; }
    .opt-key { font-weight: 700; margin-right: 4px; }
    .sub-list { margin: 6px 0 0 18px; display: flex; flex-direction: column; gap: 4px; }
    .sub-row { display: flex; justify-content: space-between; gap: 10px; font-size: 11.5px; }
    .sub-marks { font-weight: 600; color: #475569; white-space: nowrap; }
    .sub-ans {
      margin: 2px 0 4px 14px;
      font-size: 11px;
      color: #047857;
      background: #ecfdf5;
      padding: 3px 8px;
      border-radius: 4px;
    }
    .ans-box {
      margin: 6px 0 0 18px;
      padding: 6px 10px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 5px;
      font-size: 11px;
      color: #166534;
    }
    .ans-meta { margin-top: 2px; color: #334155; }
    .paper-footer {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <header class="paper-header">
    <div class="copy-badge">
      ${includeAnswerKey ? "TEACHER COPY • ANSWER KEY & MARKING SCHEME" : "OFFICIAL EXAMINATION QUESTION PAPER"}
    </div>
    <h1>${escapeHtml(meta.schoolName)}</h1>
    <h2>${escapeHtml(paper.title)}</h2>
    <div class="meta-bar">
      <span>Class: ${escapeHtml(meta.className)}</span>
      <span>Subject: ${escapeHtml(meta.subjectName)}${meta.subjectCode ? ` (${escapeHtml(meta.subjectCode)})` : ""}</span>
      <span>Topic: ${escapeHtml(meta.topic)}</span>
      <span>Time: ${meta.durationMinutes} mins</span>
      <span>Full Marks: ${meta.totalMarks}</span>
    </div>
  </header>

  ${instructionsHtml}
  ${sectionsHtml}

  <footer class="paper-footer">
    <span>Generated on ${escapeHtml(printedOn)} &bull; Difficulty: ${escapeHtml(meta.difficulty)}</span>
    <span>${escapeHtml(meta.schoolName)} &bull; ${includeAnswerKey ? "Confidential Marking Scheme" : "Best of Luck"}</span>
  </footer>
</body>
</html>`;
}

export function printQuestionPaper(
  paper: StructuredQuestionPaper,
  meta: PrintableQuestionPaperMeta,
  includeAnswerKey = false
) {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const html = buildQuestionPaperHtml(paper, meta, includeAnswerKey);
  const frameId = "question-paper-print-frame";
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
  }, 260);
}

export function downloadQuestionPaperPdf(
  paper: StructuredQuestionPaper,
  meta: PrintableQuestionPaperMeta,
  includeAnswerKey = false
) {
  if (typeof window === "undefined") return;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(includeAnswerKey ? 146 : 29, includeAnswerKey ? 64 : 78, includeAnswerKey ? 14 : 216);
  doc.text(
    includeAnswerKey
      ? "TEACHER COPY • ANSWER KEY & MARKING SCHEME"
      : "OFFICIAL EXAMINATION QUESTION PAPER",
    pageWidth / 2,
    15,
    { align: "center" }
  );

  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(meta.schoolName, pageWidth / 2, 22, { align: "center" });

  doc.setFontSize(11);
  doc.text(paper.title, pageWidth / 2, 28, { align: "center", maxWidth: contentWidth });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Class: ${meta.className}  |  Subject: ${meta.subjectName}  |  Time: ${meta.durationMinutes}m  |  Full Marks: ${meta.totalMarks}`,
    pageWidth / 2,
    34,
    { align: "center" }
  );

  const tableRows: Array<Array<string>> = [];
  (paper.sections || []).forEach((sec, sIdx) => {
    tableRows.push([
      `S${sIdx + 1}`,
      `${sec.sectionTitle} (${sec.questionType})`,
      `${(sec.questions || []).reduce((acc, q) => acc + Number(q.marks || 0), 0)} Marks`,
      includeAnswerKey ? "Answer Key / Rubric" : "",
    ]);

    (sec.questions || []).forEach((q, qIdx) => {
      let bodyText = q.questionText;
      if (Array.isArray(q.options) && q.options.length > 0) {
        bodyText +=
          "\n" + q.options.map((opt, oIdx) => `(${String.fromCharCode(65 + oIdx)}) ${opt}`).join("   ");
      }
      if (Array.isArray(q.subQuestions) && q.subQuestions.length > 0) {
        bodyText +=
          "\n" +
          q.subQuestions.map((sub) => `${sub.label}) ${sub.prompt} [${sub.marks}]`).join("\n");
      }

      const answerCell = includeAnswerKey
        ? [
            `Ans: ${q.correctAnswer}`,
            q.markingRubric ? `Rubric: ${q.markingRubric}` : "",
            q.explanation ? `Note: ${q.explanation}` : "",
          ]
            .filter(Boolean)
            .join("\n")
        : "";

      tableRows.push([`${qIdx + 1}.`, bodyText, `[${q.marks}]`, answerCell]);
    });
  });

  autoTable(doc, {
    startY: 39,
    margin: { left: marginX, right: marginX },
    head: [includeAnswerKey ? ["#", "Question", "Marks", "Answer Key"] : ["#", "Question", "Marks", "Notes"]],
    body: tableRows,
    styles: { fontSize: 8.5, cellPadding: 2.5, overflow: "linebreak" },
    headStyles: { fillColor: [238, 242, 255], textColor: [30, 58, 138] },
    columnStyles: {
      0: { cellWidth: 11, halign: "center" },
      2: { cellWidth: 18, halign: "right" },
      3: { cellWidth: includeAnswerKey ? 46 : 16 },
    },
  });

  const cleanSlug = meta.subjectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  doc.save(
    `${includeAnswerKey ? "answer-key" : "question-paper"}-${cleanSlug || "exam"}.pdf`
  );
}
