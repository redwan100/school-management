const TEXTBEE_SEND_SMS_URL = "https://api.textbee.dev/api/v1/gateway/send-sms";

export interface SendSmsResult {
  attempted: boolean;
  sent: boolean;
  recipients: string[];
  reason?: string;
  providerResponse?: unknown;
}

export function isTextBeeConfigured(): boolean {
  const key = (process.env.TEXTBEE_API_KEY || "").trim();
  return Boolean(key && key !== "YOUR_API_KEY");
}

/**
 * Normalizes phone numbers to international E.164 format required by TextBee.
 * Converts local Bangladesh numbers like "01712345678" to "+8801712345678"
 * while preserving explicit international numbers starting with "+".
 */
export function normalizePhoneNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = String(raw)
    .trim()
    .replace(/[\s\-().]/g, "");
  if (!cleaned) return null;

  if (cleaned.startsWith("+")) {
    const digits = cleaned.slice(1).replace(/\D/g, "");
    return digits.length >= 8 ? `+${digits}` : null;
  }

  if (cleaned.startsWith("00")) {
    const digits = cleaned.slice(2).replace(/\D/g, "");
    return digits.length >= 8 ? `+${digits}` : null;
  }

  const digits = cleaned.replace(/\D/g, "");
  if (!digits) return null;

  // Bangladesh local format: 01XXXXXXXXX -> +8801XXXXXXXXX
  if (/^01[3-9]\d{8}$/.test(digits)) {
    return `+88${digits}`;
  }

  // Missing '+' on 8801XXXXXXXXX
  if (/^8801[3-9]\d{8}$/.test(digits)) {
    return `+${digits}`;
  }

  // Missing leading 0 on 1XXXXXXXXX
  if (/^1[3-9]\d{8}$/.test(digits)) {
    return `+880${digits}`;
  }

  return digits.length >= 8 ? `+${digits}` : null;
}

export function collectUniqueSmsRecipients(
  phones: Array<string | null | undefined>
): string[] {
  const set = new Set<string>();
  for (const raw of phones) {
    const normalized = normalizePhoneNumber(raw);
    if (normalized) set.add(normalized);
  }
  return Array.from(set);
}

/**
 * Dispatches an SMS via TextBee Android SMS Gateway (`POST /api/v1/gateway/send-sms`).
 * Never throws so onboarding/account creation stays resilient even if SMS fails or isn't configured yet.
 */
export async function sendTextBeeSms({
  recipients,
  message,
  deviceId,
}: {
  recipients: Array<string | null | undefined>;
  message: string;
  deviceId?: string;
}): Promise<SendSmsResult> {
  const normalizedRecipients = collectUniqueSmsRecipients(recipients);
  if (normalizedRecipients.length === 0) {
    return {
      attempted: false,
      sent: false,
      recipients: [],
      reason: "No valid phone number provided.",
    };
  }

  const apiKey = (process.env.TEXTBEE_API_KEY || "").trim();
  if (!apiKey || apiKey === "YOUR_API_KEY") {
    return {
      attempted: false,
      sent: false,
      recipients: normalizedRecipients,
      reason: "TEXTBEE_API_KEY is not configured in .env.",
    };
  }

  const resolvedDeviceId = (deviceId || process.env.TEXTBEE_DEVICE_ID || "").trim();
  const payload: {
    recipients: string[];
    message: string;
    deviceId?: string;
  } = {
    recipients: normalizedRecipients,
    message: message.trim(),
  };

  if (resolvedDeviceId && resolvedDeviceId !== "YOUR_DEVICE_ID") {
    payload.deviceId = resolvedDeviceId;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(TEXTBEE_SEND_SMS_URL, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const errMsg =
        (data && (data.message || data.error)) ||
        `TextBee SMS Gateway error (${res.status})`;
      return {
        attempted: true,
        sent: false,
        recipients: normalizedRecipients,
        reason: String(errMsg),
        providerResponse: data,
      };
    }

    return {
      attempted: true,
      sent: true,
      recipients: normalizedRecipients,
      providerResponse: data,
    };
  } catch (err: any) {
    return {
      attempted: true,
      sent: false,
      recipients: normalizedRecipients,
      reason:
        err?.name === "AbortError"
          ? "TextBee SMS request timed out."
          : err?.message || "Failed to reach TextBee SMS Gateway.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function buildStudentAdmissionSms({
  schoolName,
  studentName,
  className,
  sectionName,
  rollNumber,
  admissionNumber,
  email,
}: {
  schoolName: string;
  studentName: string;
  className?: string | null;
  sectionName?: string | null;
  rollNumber?: string | null;
  admissionNumber?: string | null;
  email: string;
}): string {
  const placement = [
    className || "Class",
    sectionName ? sectionName : null,
    rollNumber ? `Roll #${rollNumber}` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return [
    `Welcome to ${schoolName}, ${studentName}!`,
    `Admission confirmed (${placement}${admissionNumber ? `, ID: ${admissionNumber}` : ""}).`,
    `Login: ${email} | Pass: student123`,
  ].join(" ");
}

export function buildStaffOnboardingSms({
  schoolName,
  name,
  role,
  roleLabel,
  designation,
  employeeId,
  email,
}: {
  schoolName: string;
  name: string;
  role?: string | null;
  roleLabel?: string | null;
  designation?: string | null;
  employeeId?: string | null;
  email: string;
}): string {
  const upperRole = String(role || "TEACHER").toUpperCase();
  const roleTitle =
    upperRole === "SCHOOL_ADMIN" || upperRole === "SUPER_ADMIN"
      ? roleLabel || "Administrator"
      : roleLabel || designation || "Teacher";

  return [
    `Welcome to ${schoolName}, ${name}!`,
    `Your ${roleTitle} account${employeeId ? ` (ID: ${employeeId})` : ""} is now active.`,
    `Login: ${email} | Pass: teacher123`,
  ].join(" ");
}
