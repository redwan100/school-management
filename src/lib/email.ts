import { Resend } from "resend";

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
  statusLabel = "Absent",
  attendanceSummaryLine = null,
}: StudentAbsenceEmailParams): string {
  const safeStudentName = escapeHtml((studentName || "Student").trim());
  const safeDate = escapeHtml((date || "Recent Session").trim());
  const safeClassName = escapeHtml((className || "Class").trim());
  const safeSchoolName = escapeHtml((schoolName || "Our School").trim());
  const safeSupportPhone = escapeHtml((supportPhone || "+880 1XXX-XXXXXX").trim());
  const rawSupportEmail = (supportEmail || "info@yourschool.com").trim();
  const safeSupportEmail = escapeHtml(rawSupportEmail);
  const safeStatusLabel = escapeHtml((statusLabel || "Absent").trim());
  const safeSummaryLine = attendanceSummaryLine ? escapeHtml(attendanceSummaryLine) : null;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Student Absence Notice</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F4F6FB; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1F2937;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #F4F6FB; padding: 32px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgba(23, 75, 215, 0.08);">
          
          <!-- Header -->
          <tr>
            <td style="background-color: #174BD7; padding: 28px 32px; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; color: #BFD0FF; font-weight: 600;">
                Attendance Update
              </p>
              <h1 style="margin: 0; font-size: 22px; line-height: 1.3; color: #FFFFFF; font-weight: 700;">
                ${safeSchoolName}
              </h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 32px;">
              <p style="margin: 0 0 16px 0; font-size: 16px; line-height: 1.6; color: #111827;">
                Dear <strong>${safeStudentName}</strong>,
              </p>

              <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.7; color: #374151;">
                We missed you in class! Every student brings a unique spark to our classroom, and your presence truly makes a difference.
              </p>

              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.7; color: #374151;">
                This is a gentle note regarding <strong>${safeStudentName}</strong>&apos;s attendance record. We sincerely hope everything is well and that you are safe and healthy.
              </p>

              <!-- Details Box -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #F0F4FF; border-left: 4px solid #174BD7; border-radius: 6px; margin-bottom: 24px;">
                <tr>
                  <td style="padding: 16px 20px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding: 4px 0; font-size: 14px; color: #4B5563; width: 130px;">Student Name:</td>
                        <td style="padding: 4px 0; font-size: 14px; color: #111827; font-weight: 600;">${safeStudentName}</td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 0; font-size: 14px; color: #4B5563;">Class / Section:</td>
                        <td style="padding: 4px 0; font-size: 14px; color: #111827; font-weight: 600;">${safeClassName}</td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 0; font-size: 14px; color: #4B5563;">Date / Period:</td>
                        <td style="padding: 4px 0; font-size: 14px; color: #111827; font-weight: 600;">${safeDate}</td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 0; font-size: 14px; color: #4B5563;">Status:</td>
                        <td style="padding: 4px 0; font-size: 14px; color: #DC2626; font-weight: 600;">${safeStatusLabel}</td>
                      </tr>
                      ${
                        safeSummaryLine
                          ? `<tr>
                              <td style="padding: 4px 0; font-size: 14px; color: #4B5563;">Record Summary:</td>
                              <td style="padding: 4px 0; font-size: 14px; color: #111827; font-weight: 600;">${safeSummaryLine}</td>
                            </tr>`
                          : ""
                      }
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.7; color: #374151;">
                If this absence was unplanned or if you are feeling unwell, please let us know so we can support you and help you smoothly catch up on lessons once you return.
              </p>

              <p style="margin: 0 0 28px 0; font-size: 15px; line-height: 1.7; color: #374151;">
                Regular attendance helps build strong learning habits, and we look forward to welcoming you back with a big smile very soon!
              </p>

              <!-- CTA Button -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 auto 24px auto;">
                <tr>
                  <td align="center" style="background-color: #174BD7; border-radius: 8px;">
                    <a href="mailto:${safeSupportEmail}?subject=Absence%20Update%20-%20${encodeURIComponent(studentName)}" style="display: inline-block; padding: 12px 28px; font-size: 14px; font-weight: 600; color: #FFFFFF; text-decoration: none;">
                      Reply to School Office
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #374151;">
                Warm regards,<br />
                <strong style="color: #174BD7;">${safeSchoolName} Administration</strong>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F9FAFB; padding: 20px 32px; text-align: center; border-top: 1px solid #E5E7EB;">
              <p style="margin: 0 0 6px 0; font-size: 13px; color: #6B7280;">
                Need assistance? Call us at <strong>${safeSupportPhone}</strong> or email 
                <a href="mailto:${safeSupportEmail}" style="color: #174BD7; text-decoration: none;">${safeSupportEmail}</a>
              </p>
              <p style="margin: 0; font-size: 12px; color: #9CA3AF;">
                If you have already informed the school about this absence, please disregard this message.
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
}): string {
  const safeSchoolName = escapeHtml(schoolName);
  const safeBadge = escapeHtml(badgeLabel);
  const safeRecipientName = escapeHtml(recipientName);
  const safeIntro = escapeHtml(introLine);
  const safeEmail = escapeHtml(email);
  const safePassword = escapeHtml(defaultPassword);
  const safeClosing = escapeHtml(closingLine);
  const safeSupportPhone = escapeHtml((supportPhone || "+880 1XXX-XXXXXX").trim());
  const rawSupportEmail = (supportEmail || "info@yourschool.com").trim();
  const safeSupportEmail = escapeHtml(rawSupportEmail);

  const detailRowsHtml = rows
    .map(
      (r) => `
        <tr>
          <td style="padding: 5px 0; font-size: 14px; color: #4B5563; width: 150px;">${escapeHtml(r.label)}:</td>
          <td style="padding: 5px 0; font-size: 14px; color: #111827; font-weight: 600;">${escapeHtml(r.value)}</td>
        </tr>`
    )
    .join("");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeBadge}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F4F6FB; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1F2937;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #F4F6FB; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgba(23, 75, 215, 0.08);">
          <tr>
            <td style="background-color: #174BD7; padding: 28px 32px; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; color: #BFD0FF; font-weight: 600;">
                ${safeBadge}
              </p>
              <h1 style="margin: 0; font-size: 22px; line-height: 1.3; color: #FFFFFF; font-weight: 700;">
                ${safeSchoolName}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px;">
              <p style="margin: 0 0 16px 0; font-size: 16px; line-height: 1.6; color: #111827;">
                Dear <strong>${safeRecipientName}</strong>,
              </p>
              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.7; color: #374151;">
                ${safeIntro}
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #F0F4FF; border-left: 4px solid #174BD7; border-radius: 6px; margin-bottom: 20px;">
                <tr>
                  <td style="padding: 16px 20px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      ${detailRowsHtml}
                    </table>
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; margin-bottom: 24px;">
                <tr>
                  <td style="padding: 16px 20px;">
                    <p style="margin: 0 0 10px 0; font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #174BD7; font-weight: 700;">
                      Portal Login Credentials
                    </p>
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding: 4px 0; font-size: 14px; color: #4B5563; width: 150px;">Login Email:</td>
                        <td style="padding: 4px 0; font-size: 14px; color: #111827; font-weight: 600;">${safeEmail}</td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 0; font-size: 14px; color: #4B5563;">Default Password:</td>
                        <td style="padding: 4px 0; font-size: 14px; color: #111827; font-weight: 700;">${safePassword}</td>
                      </tr>
                    </table>
                    <p style="margin: 10px 0 0 0; font-size: 12px; color: #6B7280;">
                      For your security, please update your password after signing in from your Profile page.
                    </p>
                  </td>
                </tr>
              </table>
              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.7; color: #374151;">
                ${safeClosing}
              </p>
              <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #374151;">
                Warm regards,<br />
                <strong style="color: #174BD7;">${safeSchoolName} Administration</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color: #F9FAFB; padding: 20px 32px; text-align: center; border-top: 1px solid #E5E7EB;">
              <p style="margin: 0 0 6px 0; font-size: 13px; color: #6B7280;">
                Need assistance? Call us at <strong>${safeSupportPhone}</strong> or email
                <a href="mailto:${safeSupportEmail}" style="color: #174BD7; text-decoration: none;">${safeSupportEmail}</a>
              </p>
              <p style="margin: 0; font-size: 12px; color: #9CA3AF;">
                This is an automated confirmation from ${safeSchoolName}.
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
