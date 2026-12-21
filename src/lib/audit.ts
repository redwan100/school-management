import { headers } from "next/headers";
import { AuditAction, AuditSeverity, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const SENSITIVE_EXACT_KEYS = new Set([
  "password",
  "passwordhash",
  "newpassword",
  "oldpassword",
  "currentpassword",
  "confirmpassword",
  "token",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "secret",
  "clientsecret",
  "apikey",
  "privatekey",
  "authorization",
  "cookie",
  "setcookie",
]);

const SENSITIVE_SUFFIXES = [
  "password",
  "passwordhash",
  "token",
  "secret",
  "apikey",
  "privatekey",
];

const SAFE_BOOLEAN_META_KEYS = new Set(["isdefaultpassword"]);

const DEFAULT_DIFF_IGNORED_KEYS = new Set(["updatedAt", "createdAt"]);

const HIGH_RISK_MODULES = new Set([
  "FEES",
  "FINANCE",
  "EXAMS",
  "EXPENSES",
  "PAYROLL",
  "SECURITY",
]);

export type AuditActor = {
  actorId?: string | null;
  actorName: string;
  actorRole: string;
};

export interface RequestMetadata {
  ipAddress: string | null;
  userAgent: string | null;
}

export interface ObjectDiffResult {
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
}

export interface CreateAuditLogParams {
  tenantId?: string | null;
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  action: AuditAction;
  module: string;
  entityType: string;
  entityId?: string | null;
  severity?: AuditSeverity;
  summary: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  request?: Request;
}

function isSensitiveKey(key: string): boolean {
  const normalized = key.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  if (!normalized || SAFE_BOOLEAN_META_KEYS.has(normalized)) {
    return false;
  }
  if (SENSITIVE_EXACT_KEYS.has(normalized)) {
    return true;
  }
  return SENSITIVE_SUFFIXES.some((suffix) => normalized.endsWith(suffix));
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isDecimalLike(value: unknown): value is { toNumber?: () => number; toString: () => string } {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.toFixed === "function" &&
    typeof candidate.toString === "function" &&
    ("d" in candidate || "s" in candidate || "e" in candidate)
  );
}

function normalizeComparableValue(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (isDecimalLike(value)) {
    return typeof value.toNumber === "function" ? value.toNumber() : value.toString();
  }
  if (typeof value !== "object") return value;

  if (seen.has(value)) return "[CIRCULAR]";
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => normalizeComparableValue(item, seen));
  }

  if (isPlainRecord(value)) {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = normalizeComparableValue(value[key], seen);
    }
    return sorted;
  }

  return String(value);
}

function deepEqual(a: unknown, b: unknown): boolean {
  const normA = normalizeComparableValue(a);
  const normB = normalizeComparableValue(b);
  return JSON.stringify(normA) === JSON.stringify(normB);
}

/**
 * Deep-clones objects/arrays and masks sensitive keys (`password`, `passwordHash`,
 * `token`, `refreshToken`, `secret`, `apiKey`, etc.) with `"[REDACTED]"`.
 */
export function redactSensitiveData<T>(value: T, seen = new WeakSet<object>()): T {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return new Date(value.getTime()) as T;
  if (typeof value === "bigint") return value.toString() as unknown as T;
  if (isDecimalLike(value)) {
    const numeric = typeof value.toNumber === "function" ? value.toNumber() : value.toString();
    return numeric as unknown as T;
  }
  if (typeof value !== "object") return value;

  const objRef = value as unknown as object;
  if (seen.has(objRef)) return "[CIRCULAR]" as unknown as T;
  seen.add(objRef);

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, seen)) as unknown as T;
  }

  if (isPlainRecord(value)) {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry === undefined) continue;
      output[key] = isSensitiveKey(key)
        ? "[REDACTED]"
        : redactSensitiveData(entry, seen);
    }
    return output as T;
  }

  return String(value) as unknown as T;
}

/**
 * Computes field-level changes between two records after redacting sensitive data.
 * Returns `{ oldValues: null, newValues: null }` when no tracked fields changed.
 */
export function computeObjectDiff(
  before?: Record<string, unknown> | null,
  after?: Record<string, unknown> | null,
  options?: { ignoreKeys?: string[] }
): ObjectDiffResult {
  const safeBefore = redactSensitiveData(before || {});
  const safeAfter = redactSensitiveData(after || {});
  const ignored = new Set([
    ...DEFAULT_DIFF_IGNORED_KEYS,
    ...(options?.ignoreKeys || []),
  ]);

  const allKeys = new Set([
    ...Object.keys(safeBefore),
    ...Object.keys(safeAfter),
  ]);

  const oldValues: Record<string, unknown> = {};
  const newValues: Record<string, unknown> = {};

  for (const key of allKeys) {
    if (ignored.has(key)) continue;

    const prevVal = safeBefore[key];
    const nextVal = safeAfter[key];
    if (prevVal === undefined && nextVal === undefined) continue;

    if (!deepEqual(prevVal, nextVal)) {
      oldValues[key] = prevVal === undefined ? null : normalizeComparableValue(prevVal);
      newValues[key] = nextVal === undefined ? null : normalizeComparableValue(nextVal);
    }
  }

  if (Object.keys(oldValues).length === 0) {
    return { oldValues: null, newValues: null };
  }

  return { oldValues, newValues };
}

function parseClientIp(headerGetter: (name: string) => string | null): string | null {
  const forwardedFor = headerGetter("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor
      .split(",")
      .map((part) => part.trim())
      .find(Boolean);
    if (firstIp) return firstIp;
  }

  const realIp = headerGetter("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = headerGetter("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  return null;
}

/**
 * Extracts client IP address (`x-forwarded-for`, `x-real-ip`, `cf-connecting-ip`)
 * and `user-agent` from the incoming Request or Next.js `headers()`.
 */
export async function getRequestMetadata(request?: Request): Promise<RequestMetadata> {
  if (request) {
    return {
      ipAddress: parseClientIp((name) => request.headers.get(name)),
      userAgent: request.headers.get("user-agent")?.trim() || null,
    };
  }

  try {
    const headerStore = await headers();
    return {
      ipAddress: parseClientIp((name) => headerStore.get(name)),
      userAgent: headerStore.get("user-agent")?.trim() || null,
    };
  } catch {
    return { ipAddress: null, userAgent: null };
  }
}

export function resolveDefaultAuditSeverity(
  action: AuditAction,
  module: string
): AuditSeverity {
  const normalizedModule = module.trim().toUpperCase();

  if (action === "DELETE" || action === "PERMISSION_CHANGE") {
    return "CRITICAL";
  }

  if (action === "REJECT" || action === "EXPORT") {
    return "WARNING";
  }

  if (action === "UPDATE" && HIGH_RISK_MODULES.has(normalizedModule)) {
    return "WARNING";
  }

  return "INFO";
}

/**
 * Enforces Audit Log read/export access for `SUPER_ADMIN`, `SCHOOL_ADMIN`,
 * or callers holding explicit `audit:read` permission.
 */
export function canReadAuditLogs(
  role?: string | null,
  permissions?: string[] | null
): boolean {
  const normalizedRole = String(role || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (normalizedRole === "SUPER_ADMIN" || normalizedRole === "SCHOOL_ADMIN") {
    return true;
  }
  return Array.isArray(permissions) && permissions.includes("audit:read");
}

/**
 * Resolves a verified actor snapshot (`actorId`, `actorName`, `actorRole`)
 * from incoming request headers and PostgreSQL `User` records.
 */
export async function resolveAuditActor(
  request?: Request
): Promise<AuditActor & { tenantId: string | null; permissions: string[] }> {
  let headerUserId = "";
  let headerEmail = "";
  let headerRole = "";
  let headerTenantId: string | null = null;
  let explicitPermissions: string[] = [];

  if (request) {
    headerUserId = (request.headers.get("x-user-id") || "").trim();
    headerEmail = (request.headers.get("x-user-email") || "").trim().toLowerCase();
    headerRole = (request.headers.get("x-user-role") || "").trim().toUpperCase();
    headerTenantId = request.headers.get("x-tenant-id")?.trim() || null;
    const rawPerms = request.headers.get("x-user-permissions") || "";
    explicitPermissions = rawPerms
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
  } else {
    try {
      const headerStore = await headers();
      headerUserId = (headerStore.get("x-user-id") || "").trim();
      headerEmail = (headerStore.get("x-user-email") || "").trim().toLowerCase();
      headerRole = (headerStore.get("x-user-role") || "").trim().toUpperCase();
      headerTenantId = headerStore.get("x-tenant-id")?.trim() || null;
      const rawPerms = headerStore.get("x-user-permissions") || "";
      explicitPermissions = rawPerms
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
    } catch {
      // Outside HTTP request lifecycle
    }
  }

  if (headerUserId || headerEmail) {
    const dbUser = await prisma.user.findFirst({
      where: headerUserId ? { id: headerUserId } : { email: headerEmail },
      select: { id: true, name: true, role: true, tenantId: true },
    });

    if (dbUser) {
      return {
        actorId: dbUser.id,
        actorName: dbUser.name,
        actorRole: String(dbUser.role),
        tenantId: dbUser.tenantId || headerTenantId,
        permissions: explicitPermissions,
      };
    }
  }

  return {
    actorId: headerUserId || null,
    actorName: headerEmail || headerRole || "System",
    actorRole: headerRole || "SYSTEM",
    tenantId: headerTenantId,
    permissions: explicitPermissions,
  };
}

function toJsonInput(
  value: Record<string, unknown> | null | undefined
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return redactSensitiveData(value) as Prisma.InputJsonValue;
}

/**
 * Append-only audit log writer.
 * - Pass `tx` inside `prisma.$transaction(...)` for atomic financial/exam logging.
 * - Omit `tx` for non-blocking resilient logging that never crashes the caller.
 */
export async function createAuditLog(
  params: CreateAuditLogParams,
  tx?: Prisma.TransactionClient
) {
  const diff =
    params.before !== undefined || params.after !== undefined
      ? computeObjectDiff(params.before, params.after)
      : null;

  const resolvedOld =
    params.oldValues !== undefined ? params.oldValues : diff?.oldValues;
  const resolvedNew =
    params.newValues !== undefined ? params.newValues : diff?.newValues;

  const needMeta = params.ipAddress === undefined || params.userAgent === undefined;
  const reqMeta = needMeta ? await getRequestMetadata(params.request) : null;

  const normalizedModule = params.module.trim().toUpperCase();
  const severity =
    params.severity || resolveDefaultAuditSeverity(params.action, normalizedModule);

  const data: Prisma.AuditLogUncheckedCreateInput = {
    tenantId: params.tenantId ?? null,
    actorId: params.actorId ?? null,
    actorName: params.actorName.trim() || "System",
    actorRole: params.actorRole.trim().toUpperCase() || "SYSTEM",
    action: params.action,
    module: normalizedModule,
    entityType: params.entityType.trim(),
    entityId: params.entityId ?? null,
    severity,
    summary: params.summary.trim(),
    oldValues: toJsonInput(resolvedOld),
    newValues: toJsonInput(resolvedNew),
    ipAddress:
      params.ipAddress !== undefined ? params.ipAddress : reqMeta?.ipAddress ?? null,
    userAgent:
      params.userAgent !== undefined ? params.userAgent : reqMeta?.userAgent ?? null,
  };

  if (tx) {
    return tx.auditLog.create({ data });
  }

  try {
    return await prisma.auditLog.create({ data });
  } catch (error) {
    console.error("Failed to persist audit log entry:", error);
    return null;
  }
}
