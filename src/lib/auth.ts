import bcrypt from "bcryptjs";
import { UserRole } from "@/generated/prisma/client";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  role: UserRole;
  tenantId: string | null;
  tenantName?: string;
  tenantSlug?: string;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}

export function sanitizeUser(user: any): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
    tenantId: user.tenantId ?? null,
    tenantName: user.tenant?.name,
    tenantSlug: user.tenant?.slug,
  };
}
