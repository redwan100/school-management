import { Resend } from "resend";
import {
  buildEmailBrandPalette,
  resolvePublicEmailAssetUrl,
} from "@/lib/branding";

export interface EmailConfigStatus {
  provider: "Resend";
  configured: boolean;
  fromEmail: string;
  usingSandboxSender: boolean;
}

export interface StudentAbsenceEmailParams {
  studentName: string;
  date: string;
  className: string;
  schoolName?: string | null;
  supportPhone?: string | null;
  supportEmail?: string | null;
  brandColor?: string | null;
  logoUrl?: string | null;
  schoolAddress?: string | null;
  schoolWebsite?: string | null;
  schoolTagline?: string | null;
  statusLabel?: string;
  attendanceSummaryLine?: string | null;
}

export interface SendAttendanceAlertParams {
  to: string;
  studentName: string;
  institutionName: string;
  className: string;
  sectionName?: string | null;
  rollNumber?: string | null;
  admissionNumber?: string | null;
  periodLabel: string;
  latestAbsentDateLabel?: string | null;
  attendanceRate: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  excusedDays: number;
  recordedDays: number;
  thresholdPercent?: number;
  supportPhone?: string | null;
  supportEmail?: string | null;
  brandColor?: string | null;
  logoUrl?: string | null;
  schoolAddress?: string | null;
  schoolWebsite?: string | null;
  schoolTagline?: string | null;
  replyTo?: string | null;
}

export interface SendStudentAdmissionEmailParams {
  to: string;
  studentName: string;
  schoolName: string;
  className?: string | null;
  sectionName?: string | null;
  rollNumber?: string | null;
  admissionNumber?: string | null;
  email: string;
  defaultPassword?: string;
  supportPhone?: string | null;
  supportEmail?: string | null;
  brandColor?: string | null;
  logoUrl?: string | null;
  schoolAddress?: string | null;
  schoolWebsite?: string | null;
  schoolTagline?: string | null;
}

export interface SendStaffOnboardingEmailParams {
  to: string;
  name: string;
  schoolName: string;
  role?: string | null;
  roleLabel?: string | null;
  designation?: string | null;
  employeeId?: string | null;
  departmentName?: string | null;
  email: string;
  defaultPassword?: string;
  supportPhone?: string | null;
  supportEmail?: string | null;
  brandColor?: string | null;
  logoUrl?: string | null;
  schoolAddress?: string | null;
  schoolWebsite?: string | null;
  schoolTagline?: string | null;
}

export interface SendEmailResult {
  success: boolean;
  id?: string;
  error?: string;
  statusCode?: number;
}

export interface SendBatchEmailItemResult {
  studentId: string;
  recipientEmail: string;
  messageId?: string;
}

export interface SendBatchEmailResult {
  success: boolean;
  sent: SendBatchEmailItemResult[];
  failed: Array<{
    studentId: string;
    studentName: string;
    email: string;
    error: string;
    statusCode?: number;
  }>;
  message: string;
  statusCode?: number;
}

const UNVERIFIABLE_PUBLIC_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
]);

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[<>"]/g, "").trim();
}

function extractDomain(emailOrFrom: string): string {
  const match = /@([A-Za-z0-9.-]+)/.exec(emailOrFrom);
  return match ? match[1].toLowerCase() : "";
}

function resolveSafeFromEmail(): string {
  const configured = (process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev").trim();
  if (!configured) return "onboarding@resend.dev";
  const domain = extractDomain(configured);
  if (!domain || UNVERIFIABLE_PUBLIC_DOMAINS.has(domain)) {
    return "onboarding@resend.dev";
  }
  return configured;
}

export function getResendFromAddress(institutionName?: string | null): string {
  const rawFrom = resolveSafeFromEmail();
  if (rawFrom.includes("<") && rawFrom.includes(">")) {
    return rawFrom;
  }
  const cleanName = institutionName ? sanitizeHeaderValue(institutionName) : "School Portal";
  return `${cleanName} <${rawFrom}>`;
}

export function isResendConfigured(): boolean {
  const key = process.env.RESEND_API_KEY?.trim();
  return Boolean(key && key.length > 0 && key !== "re_xxxxxxxxx");
}

export function getEmailConfigStatus(institutionName?: string | null): EmailConfigStatus {
  const rawFrom = resolveSafeFromEmail();
  return {
    provider: "Resend",
    configured: isResendConfigured(),
    fromEmail: getResendFromAddress(institutionName),
    usingSandboxSender: rawFrom.toLowerCase().includes("onboarding@resend.dev"),
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface EmailDetailRow {
  label: string;
  value: string;
  badgeColor?: "danger" | "primary";
}

function renderDetailRows(
  rows: EmailDetailRow[],
  palette = buildEmailBrandPalette()
): string {
  return rows
    .map((r, index) => {
      const borderBottom =
        index < rows.length - 1 ? "border-bottom: 1px solid #E2E8F0;" : "";
      const valueHtml =
        r.badgeColor === "danger"
          ? `<span style="display: inline-block; padding: 3px 10px; border-radius: 9999px; background-color: #FEF2F2; border: 1px solid #FECACA; color: #DC2626; font-size: 12px; font-weight: 700;">${escapeHtml(r.value)}</span>`
          : r.badgeColor === "primary"
          ? `<span style="display: inline-block; padding: 3px 10px; border-radius: 8px; background-color: ${palette.badgeBg}; border: 1px solid ${palette.badgeBorder}; color: ${palette.linkColor}; font-size: 13px; font-weight: 700; letter-spacing: 0.3px;">${escapeHtml(r.value)}</span>`
          : escapeHtml(r.value);

      return `
        <tr>
          <td class="email-label" style="padding: 8px 10px 8px 0; font-size: 13px; color: #64748B; font-weight: 500; width: 138px; vertical-align: top; ${borderBottom}">${escapeHtml(r.label)}</td>
          <td class="email-val" style="padding: 8px 0; font-size: 13.5px; color: #0F172A; font-weight: 600; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; ${borderBottom}">${valueHtml}</td>
        </tr>`;
    })
    .join("");
}

function renderModernEmailShell({
  docTitle,
  badgeLabel,
  schoolName,
  bodyHtml,
  footerNote,
  supportPhone,
  supportEmail,
  brandColor,
  logoUrl,
  schoolAddress,
  schoolWebsite,
  schoolTagline,
}: {
  docTitle: string;
  badgeLabel: string;
  schoolName: string;
  bodyHtml: string;
  footerNote: string;
  supportPhone?: string | null;
  supportEmail?: string | null;
  brandColor?: string | null;
  logoUrl?: string | null;
  schoolAddress?: string | null;
  schoolWebsite?: string | null;
  schoolTagline?: string | null;
}): string {
  const palette = buildEmailBrandPalette(brandColor);
  const publicLogoUrl = resolvePublicEmailAssetUrl(logoUrl);
  const safeDocTitle = escapeHtml(docTitle);
  const safeBadge = escapeHtml(badgeLabel);
  const safeSchoolName = escapeHtml(schoolName);
  const safeSupportPhone = escapeHtml((supportPhone || "+880 1XXX-XXXXXX").trim());
  const rawSupportEmail = (supportEmail || "info@yourschool.com").trim();
  const safeSupportEmail = escapeHtml(rawSupportEmail);
  const safeAddress = schoolAddress?.trim() ? escapeHtml(schoolAddress.trim()) : "";
  const safeTagline = schoolTagline?.trim() ? escapeHtml(schoolTagline.trim()) : "";
  const safeWebsite =
    schoolWebsite?.trim() && /^https?:\/\//i.test(schoolWebsite.trim())
      ? escapeHtml(schoolWebsite.trim())
      : "";

  const headerLogoHtml = publicLogoUrl
    ? `<div style="margin: 0 auto 10px auto; text-align: center;">
        <img src="${escapeHtml(publicLogoUrl)}" alt="${safeSchoolName}" width="46" height="46" style="display: inline-block; width: 46px; height: 46px; border-radius: 12px; object-fit: cover; background-color: #FFFFFF; padding: 3px; border: 1px solid rgba(255, 255, 255, 0.35);" />
      </div>`
    : "";

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeDocTitle}</title>
  <style>
    @media only screen and (max-width: 600px) {
      .email-outer {
        padding: 10px 8px !important;
      }
      .email-card {
        border-radius: 12px !important;
      }
      .email-header {
        padding: 20px 16px !important;
      }
      .email-title {
        font-size: 19px !important;
      }
      .email-body {
        padding: 18px 16px !important;
      }
      .email-box {
        padding: 12px 14px !important;
        margin-bottom: 16px !important;
      }
      .email-label {
        width: 110px !important;
        font-size: 12px !important;
        padding: 6px 8px 6px 0 !important;
      }
      .email-val {
        font-size: 13px !important;
        padding: 6px 0 !important;
      }
      .email-cta {
        display: block !important;
        width: 100% !important;
        box-sizing: border-box !important;
        text-align: center !important;
        padding: 12px 16px !important;
      }
      .email-footer {
        padding: 14px 16px !important;
      }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #F1F5F9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B; -webkit-text-size-adjust: 100%;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #F1F5F9;">
    <tr>
      <td align="center" class="email-outer" style="padding: 24px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="email-card" style="max-width: 600px; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; overflow: hidden; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);">
          <tr>
            <td class="email-header" style="background-color: ${palette.primary}; background-image: linear-gradient(135deg, ${palette.headerStart} 0%, ${palette.primary} 60%, ${palette.headerEnd} 100%); padding: 26px 28px; text-align: center;">
              ${headerLogoHtml}
              <span style="display: inline-block; margin: 0 0 10px 0; padding: 4px 12px; border-radius: 9999px; background-color: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.28); font-size: 11px; letter-spacing: 1.2px; text-transform: uppercase; color: ${palette.primaryFg}; font-weight: 700;">
                ${safeBadge}
              </span>
              <h1 class="email-title" style="margin: 0; font-size: 22px; line-height: 1.3; color: ${palette.primaryFg}; font-weight: 700; letter-spacing: -0.2px;">
                ${safeSchoolName}
              </h1>
              ${
                safeTagline
                  ? `<p style="margin: 6px 0 0 0; font-size: 12px; color: ${palette.primaryFg}; opacity: 0.9;">${safeTagline}</p>`
                  : ""
              }
            </td>
          </tr>
          <tr>
            <td class="email-body" style="padding: 26px 28px;">
              ${bodyHtml}
              <div style="margin-top: 22px; padding-top: 16px; border-top: 1px solid #E2E8F0;">
                <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #475569;">
                  Warm regards,<br />
                  <strong style="color: ${palette.linkColor};">${safeSchoolName} Administration</strong>
                </p>
              </div>
            </td>
          </tr>
          <tr>
            <td class="email-footer" style="background-color: #F8FAFC; padding: 18px 24px; text-align: center; border-top: 1px solid #E2E8F0;">
              ${
                safeAddress
                  ? `<p style="margin: 0 0 5px 0; font-size: 12px; line-height: 1.5; color: #475569; font-weight: 500;">${safeAddress}</p>`
                  : ""
              }
              <p style="margin: 0 0 6px 0; font-size: 12.5px; line-height: 1.5; color: #64748B;">
                Need assistance? Call <strong style="color: #334155;">${safeSupportPhone}</strong> or email
                <a href="mailto:${safeSupportEmail}" style="color: ${palette.linkColor}; text-decoration: none; font-weight: 600;">${safeSupportEmail}</a>${
                  safeWebsite
                    ? ` &bull; <a href="${safeWebsite}" style="color: ${palette.linkColor}; text-decoration: none; font-weight: 600;">Website</a>`
                    : ""
                }
              </p>
              <p style="margin: 0; font-size: 11.5px; line-height: 1.5; color: #94A3B8;">
                ${escapeHtml(footerNote)}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

/**
 * Generates the formatted Student Absence & Attendance Update HTML email template
 * with dynamic institution, student, and attendance values.
 */
export function getStudentAbsenceEmail({
  studentName,
  date,
  className,
  schoolName = "Our School",
  supportPhone = "+880 1XXX-XXXXXX",
  supportEmail = "info@yourschool.com",
  brandColor = null,
  logoUrl = null,
  schoolAddress = null,
  schoolWebsite = null,
  schoolTagline = null,
  statusLabel = "Absent",
  attendanceSummaryLine = null,
}: StudentAbsenceEmailParams): string {
  const palette = buildEmailBrandPalette(brandColor);
  const safeStudentName = escapeHtml((studentName || "Student").trim());
  const resolvedSchoolName = (schoolName || "Our School").trim();
  const rawSupportEmail = (supportEmail || "info@yourschool.com").trim();
  const safeSupportEmail = escapeHtml(rawSupportEmail);

  const detailRows: EmailDetailRow[] = [
    { label: "Student Name", value: (studentName || "Student").trim() },
    { label: "Class & Section", value: (className || "Class").trim() },
    { label: "Date / Period", value: (date || "Recent Session").trim() },
    { label: "Status", value: (statusLabel || "Absent").trim(), badgeColor: "danger" },
    ...(attendanceSummaryLine
      ? [{ label: "Record Summary", value: attendanceSummaryLine.trim() }]
      : []),
  ];

  const bodyHtml = `
    <p style="margin: 0 0 12px 0; font-size: 15.5px; line-height: 1.6; color: #0F172A;">
      Dear <strong>${safeStudentName}</strong>,
    </p>
    <p style="margin: 0 0 12px 0; font-size: 14.5px; line-height: 1.65; color: #334155;">
      We missed you in class! Every student brings a unique spark to our classroom, and your presence truly makes a difference.
    </p>
    <p style="margin: 0 0 20px 0; font-size: 14.5px; line-height: 1.65; color: #334155;">
      This is a gentle note regarding <strong>${safeStudentName}</strong>&apos;s attendance record. We sincerely hope everything is well and that you are safe and healthy.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${palette.tintBg}; border: 1px solid ${palette.tintBorder}; border-radius: 12px; margin-bottom: 20px;">
      <tr>
        <td class="email-box" style="padding: 14px 18px;">
          <p style="margin: 0 0 8px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.9px; color: ${palette.linkColor}; font-weight: 700;">
            Attendance Snapshot
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${renderDetailRows(detailRows, palette)}
          </table>
        </td>
      </tr>
    </table>

    <p style="margin: 0 0 12px 0; font-size: 14.5px; line-height: 1.65; color: #334155;">
      If this absence was unplanned or if you are feeling unwell, please let us know so we can support you and help you smoothly catch up on lessons once you return.
    </p>
    <p style="margin: 0 0 22px 0; font-size: 14.5px; line-height: 1.65; color: #334155;">
      Regular attendance helps build strong learning habits, and we look forward to welcoming you back very soon!
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center">
          <a href="mailto:${safeSupportEmail}?subject=Absence%20Update%20-%20${encodeURIComponent(studentName)}" class="email-cta" style="display: inline-block; padding: 12px 26px; background-color: ${palette.primary}; background-image: linear-gradient(135deg, ${palette.headerStart} 0%, ${palette.primary} 100%); border-radius: 10px; font-size: 14px; font-weight: 600; color: ${palette.primaryFg}; text-decoration: none; box-shadow: 0 4px 12px ${palette.shadowColor};">
            Reply to School Office
          </a>
        </td>
      </tr>
    </table>
  `;

  return renderModernEmailShell({
    docTitle: "Student Absence Notice",
    badgeLabel: "Attendance Update",
    schoolName: resolvedSchoolName,
    bodyHtml,
    footerNote: "If you have already informed the school about this absence, please disregard this message.",
    supportPhone,
    supportEmail,
    brandColor,
    logoUrl,
    schoolAddress,
    schoolWebsite,
    schoolTagline,
  });
}

function buildEmailContent(params: SendAttendanceAlertParams) {
  const threshold = params.thresholdPercent ?? 75;
  const from = getResendFromAddress(params.institutionName);
  const placement = [
    params.className,
    params.sectionName ? params.sectionName : null,
    params.rollNumber ? `Roll #${params.rollNumber}` : null,
  ]
    .filter(Boolean)
    .join(" • ");

  const dateDisplay = params.latestAbsentDateLabel
    ? `${params.latestAbsentDateLabel} (${params.periodLabel})`
    : params.periodLabel;

  const statusLabel =
    params.recordedDays > 0
      ? `Below ${threshold}% (${params.attendanceRate}% Standing — ${params.absentDays} Absent)`
      : "Absent";

  const summaryLine =
    params.recordedDays > 0
      ? `${params.presentDays} Present • ${params.lateDays} Late • ${params.absentDays} Absent (${params.recordedDays} Days)`
      : null;

  const subject = `Attendance Update — ${params.studentName} (${params.attendanceRate}%) | ${params.institutionName}`;

  const html = getStudentAbsenceEmail({
    studentName: params.studentName,
    date: dateDisplay,
    className: placement,
    schoolName: params.institutionName,
    supportPhone: params.supportPhone || "+880 1XXX-XXXXXX",
    supportEmail: params.supportEmail || params.replyTo || "info@yourschool.com",
    brandColor: params.brandColor,
    logoUrl: params.logoUrl,
    schoolAddress: params.schoolAddress,
    schoolWebsite: params.schoolWebsite,
    schoolTagline: params.schoolTagline,
    statusLabel,
    attendanceSummaryLine: summaryLine,
  });

  const text = [
    `${params.institutionName} — Attendance Update`,
    "",
    `Dear ${params.studentName},`,
    `This is a gentle note regarding ${params.studentName}'s attendance record for ${dateDisplay}.`,
    `Class / Section: ${placement}`,
    `Status: ${statusLabel}`,
    summaryLine ? `Record Summary: ${summaryLine}` : "",
    "",
    `Warm regards,`,
    `${params.institutionName} Administration`,
    `Support: ${params.supportPhone || "+880 1XXX-XXXXXX"} | ${params.supportEmail || params.replyTo || ""}`,
  ]
    .filter(Boolean)
    .join("\n");

  const replyTo = params.replyTo || params.supportEmail || undefined;
  return { from, subject, html, text, replyTo };
}

function formatResendErrorMessage(rawMessage?: string | null): string {
  const msg = (rawMessage || "Failed to send email via Resend.").trim();
  if (msg.toLowerCase().includes("only send testing emails to your own email")) {
    return `${msg} — Verify your domain on https://resend.com/domains and set RESEND_FROM_EMAIL in .env to send to all student Gmail addresses.`;
  }
  return msg;
}

async function dispatchResendEmail({
  from,
  to,
  subject,
  html,
  text,
  replyTo,
  missingRecipientError = "Recipient email address is missing.",
}: {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  missingRecipientError?: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || apiKey === "re_xxxxxxxxx") {
    return {
      success: false,
      statusCode: 400,
      error:
        "RESEND_API_KEY is not configured. Please add your free Resend API key to .env and restart the server.",
    };
  }

  const recipient = to.trim();
  if (!recipient) {
    return {
      success: false,
      statusCode: 400,
      error: missingRecipientError,
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to: [recipient],
      ...(replyTo ? { replyTo } : {}),
      subject,
      html,
      text,
    });

    if (error) {
      const statusCode =
        typeof (error as { statusCode?: number }).statusCode === "number"
          ? (error as { statusCode?: number }).statusCode
          : 422;
      return {
        success: false,
        statusCode,
        error: formatResendErrorMessage(error.message),
      };
    }

    return {
      success: true,
      id: data?.id,
    };
  } catch (err: any) {
    return {
      success: false,
      statusCode: 500,
      error: err?.message || "Unexpected error communicating with Resend API.",
    };
  }
}

/**
 * Dispatches a dynamic student absence/attendance warning email using Resend.
 */
export async function sendAttendanceAlertEmail(
  params: SendAttendanceAlertParams
): Promise<SendEmailResult> {
  const { from, subject, html, text, replyTo } = buildEmailContent(params);
  return dispatchResendEmail({
    from,
    to: params.to,
    subject,
    html,
    text,
    replyTo,
    missingRecipientError: "Student email address is missing.",
  });
}

function buildOnboardingEmailShell({
  badgeLabel,
  schoolName,
  recipientName,
  introLine,
  rows,
  email,
  defaultPassword,
  closingLine,
  supportPhone,
  supportEmail,
  brandColor,
  logoUrl,
  schoolAddress,
  schoolWebsite,
  schoolTagline,
}: {
  badgeLabel: string;
  schoolName: string;
  recipientName: string;
  introLine: string;
  rows: Array<{ label: string; value: string }>;
  email: string;
  defaultPassword: string;
  closingLine: string;
  supportPhone?: string | null;
  supportEmail?: string | null;
  brandColor?: string | null;
  logoUrl?: string | null;
  schoolAddress?: string | null;
  schoolWebsite?: string | null;
  schoolTagline?: string | null;
}): string {
  const palette = buildEmailBrandPalette(brandColor);
  const safeRecipientName = escapeHtml(recipientName);
  const safeIntro = escapeHtml(introLine);
  const safeClosing = escapeHtml(closingLine);

  const credentialRows: EmailDetailRow[] = [
    { label: "Login Email", value: email },
    { label: "Default Password", value: defaultPassword, badgeColor: "primary" },
  ];

  const bodyHtml = `
    <p style="margin: 0 0 12px 0; font-size: 15.5px; line-height: 1.6; color: #0F172A;">
      Dear <strong>${safeRecipientName}</strong>,
    </p>
    <p style="margin: 0 0 20px 0; font-size: 14.5px; line-height: 1.65; color: #334155;">
      ${safeIntro}
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${palette.tintBg}; border: 1px solid ${palette.tintBorder}; border-radius: 12px; margin-bottom: 16px;">
      <tr>
        <td class="email-box" style="padding: 14px 18px;">
          <p style="margin: 0 0 8px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.9px; color: ${palette.linkColor}; font-weight: 700;">
            Account Overview
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${renderDetailRows(rows, palette)}
          </table>
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; margin-bottom: 20px;">
      <tr>
        <td class="email-box" style="padding: 14px 18px;">
          <p style="margin: 0 0 8px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.9px; color: #0F172A; font-weight: 700;">
            Portal Login Credentials
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${renderDetailRows(credentialRows, palette)}
          </table>
          <p style="margin: 10px 0 0 0; font-size: 12px; line-height: 1.5; color: #64748B;">
            For security, please change your password from your Profile page after your first sign-in.
          </p>
        </td>
      </tr>
    </table>

    <p style="margin: 0; font-size: 14.5px; line-height: 1.65; color: #334155;">
      ${safeClosing}
    </p>
  `;

  return renderModernEmailShell({
    docTitle: badgeLabel,
    badgeLabel,
    schoolName,
    bodyHtml,
    footerNote: `This is an automated confirmation from ${schoolName}.`,
    supportPhone,
    supportEmail,
    brandColor,
    logoUrl,
    schoolAddress,
    schoolWebsite,
    schoolTagline,
  });
}

/**
 * Dispatches an admission confirmation email with login details to a newly enrolled student via Resend.
 */
export async function sendStudentAdmissionEmail(
  params: SendStudentAdmissionEmailParams
): Promise<SendEmailResult> {
  const schoolName = (params.schoolName || "Our School").trim();
  const defaultPassword = params.defaultPassword || "student123";
  const placement = [
    params.className || "Class",
    params.sectionName || null,
    params.rollNumber ? `Roll #${params.rollNumber}` : null,
  ]
    .filter(Boolean)
    .join(" • ");

  const rows: Array<{ label: string; value: string }> = [
    { label: "Student Name", value: params.studentName },
    { label: "Class & Roll", value: placement },
    ...(params.admissionNumber
      ? [{ label: "Admission ID", value: params.admissionNumber }]
      : []),
  ];

  const subject = `Admission Confirmed — Welcome to ${schoolName}!`;
  const html = buildOnboardingEmailShell({
    badgeLabel: "Admission Confirmation",
    schoolName,
    recipientName: params.studentName,
    introLine: `Welcome to ${schoolName}! Your student admission has been confirmed and your academic portal account is now ready.`,
    rows,
    email: params.email,
    defaultPassword,
    closingLine:
      "We are excited to welcome you to our campus and wish you a bright and successful academic journey ahead!",
    supportPhone: params.supportPhone,
    supportEmail: params.supportEmail,
    brandColor: params.brandColor,
    logoUrl: params.logoUrl,
    schoolAddress: params.schoolAddress,
    schoolWebsite: params.schoolWebsite,
    schoolTagline: params.schoolTagline,
  });

  const text = [
    `${schoolName} — Admission Confirmed`,
    "",
    `Dear ${params.studentName},`,
    `Welcome to ${schoolName}! Your admission is confirmed (${placement}${params.admissionNumber ? `, ID: ${params.admissionNumber}` : ""}).`,
    `Login Email: ${params.email}`,
    `Default Password: ${defaultPassword}`,
    "",
    `${schoolName} Administration`,
  ].join("\n");

  return dispatchResendEmail({
    from: getResendFromAddress(schoolName),
    to: params.to,
    subject,
    html,
    text,
    replyTo: params.supportEmail || undefined,
    missingRecipientError: "Student email address is missing.",
  });
}

/**
 * Dispatches an onboarding welcome email with login credentials to a newly created teacher/admin/staff member via Resend.
 */
export async function sendStaffOnboardingEmail(
  params: SendStaffOnboardingEmailParams
): Promise<SendEmailResult> {
  const schoolName = (params.schoolName || "Our School").trim();
  const defaultPassword = params.defaultPassword || "teacher123";
  const upperRole = String(params.role || "TEACHER").toUpperCase();
  const roleTitle =
    upperRole === "SCHOOL_ADMIN" || upperRole === "SUPER_ADMIN"
      ? params.roleLabel || "Administrator"
      : params.roleLabel || params.designation || "Teacher";

  const rows: Array<{ label: string; value: string }> = [
    { label: "Name", value: params.name },
    { label: "Role", value: roleTitle },
    ...(params.designation && params.designation !== roleTitle
      ? [{ label: "Designation", value: params.designation }]
      : []),
    ...(params.departmentName
      ? [{ label: "Department", value: params.departmentName }]
      : []),
    ...(params.employeeId
      ? [{ label: "Employee ID", value: params.employeeId }]
      : []),
  ];

  const subject = `Welcome to ${schoolName} — Your ${roleTitle} Account is Active`;
  const html = buildOnboardingEmailShell({
    badgeLabel: "Staff & Faculty Onboarding",
    schoolName,
    recipientName: params.name,
    introLine: `Welcome to ${schoolName}! Your ${roleTitle} portal account has been activated and you can now access institutional modules and tools.`,
    rows,
    email: params.email,
    defaultPassword,
    closingLine:
      "Thank you for joining our team. Please sign in and update your password from your Profile page.",
    supportPhone: params.supportPhone,
    supportEmail: params.supportEmail,
    brandColor: params.brandColor,
    logoUrl: params.logoUrl,
    schoolAddress: params.schoolAddress,
    schoolWebsite: params.schoolWebsite,
    schoolTagline: params.schoolTagline,
  });

  const text = [
    `${schoolName} — Welcome ${params.name}`,
    "",
    `Your ${roleTitle} account${params.employeeId ? ` (ID: ${params.employeeId})` : ""} is now active.`,
    `Login Email: ${params.email}`,
    `Default Password: ${defaultPassword}`,
    "",
    `${schoolName} Administration`,
  ].join("\n");

  return dispatchResendEmail({
    from: getResendFromAddress(schoolName),
    to: params.to,
    subject,
    html,
    text,
    replyTo: params.supportEmail || undefined,
    missingRecipientError: "Staff email address is missing.",
  });
}

/**
 * Dispatches attendance alert emails in batches of up to 100 via Resend Batch API
 * so institution-wide notifications stay fast and avoid per-second rate limits.
 */
export async function sendAttendanceAlertBatchEmails(
  items: Array<SendAttendanceAlertParams & { studentId: string }>
): Promise<SendBatchEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || apiKey === "re_xxxxxxxxx") {
    const errMsg =
      "RESEND_API_KEY is not configured. Please add your free Resend API key to .env and restart the server.";
    return {
      success: false,
      sent: [],
      failed: items.map((i) => ({
        studentId: i.studentId,
        studentName: i.studentName,
        email: i.to,
        error: errMsg,
        statusCode: 400,
      })),
      message: errMsg,
      statusCode: 400,
    };
  }

  const resend = new Resend(apiKey);
  const sent: SendBatchEmailItemResult[] = [];
  const failed: SendBatchEmailResult["failed"] = [];

  const eligible = items.filter((item) => {
    if (!item.to?.trim()) {
      failed.push({
        studentId: item.studentId,
        studentName: item.studentName,
        email: "",
        error: "No registered email address on profile.",
        statusCode: 400,
      });
      return false;
    }
    return true;
  });

  const CHUNK_SIZE = 100;
  for (let start = 0; start < eligible.length; start += CHUNK_SIZE) {
    const chunk = eligible.slice(start, start + CHUNK_SIZE);
    const payload = chunk.map((params) => {
      const { from, subject, html, text, replyTo } = buildEmailContent(params);
      return {
        from,
        to: [params.to.trim()],
        ...(replyTo ? { replyTo } : {}),
        subject,
        html,
        text,
      };
    });

    try {
      const { data, error } = await resend.batch.send(payload);
      if (error) {
        const statusCode =
          typeof (error as { statusCode?: number }).statusCode === "number"
            ? (error as { statusCode?: number }).statusCode
            : 422;
        const formatted = formatResendErrorMessage(error.message);
        for (const item of chunk) {
          failed.push({
            studentId: item.studentId,
            studentName: item.studentName,
            email: item.to.trim(),
            error: formatted,
            statusCode,
          });
        }
      } else {
        const ids = data?.data || [];
        chunk.forEach((item, idx) => {
          sent.push({
            studentId: item.studentId,
            recipientEmail: item.to.trim(),
            messageId: ids[idx]?.id,
          });
        });
      }
    } catch (err: any) {
      const errMsg = err?.message || "Unexpected error communicating with Resend Batch API.";
      for (const item of chunk) {
        failed.push({
          studentId: item.studentId,
          studentName: item.studentName,
          email: item.to.trim(),
          error: errMsg,
          statusCode: 500,
        });
      }
    }
  }

  if (sent.length === 0) {
    return {
      success: false,
      sent,
      failed,
      message: failed[0]?.error || "Failed to dispatch notification emails.",
      statusCode: failed[0]?.statusCode || 400,
    };
  }

  return {
    success: true,
    sent,
    failed,
    message:
      failed.length > 0
        ? `Sent attendance alert emails to ${sent.length} student(s) (${failed.length} failed).`
        : `Attendance alert emails sent to all ${sent.length} student(s)!`,
    statusCode: 200,
  };
}
