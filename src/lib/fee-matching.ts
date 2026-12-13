export interface MatchableClassFee {
  id: string;
  title?: string | null;
}

export interface MatchableInvoice {
  status?: string | null;
  items?: Array<{
    classFeeId?: string | null;
    description?: string | null;
  }> | null;
}

/**
 * Returns true if the student has a PAID invoice covering the given ClassFee
 * (matched by explicit classFeeId or normalized fee title fallback).
 */
export function isClassFeePaid(
  fee: MatchableClassFee,
  invoices: MatchableInvoice[]
): boolean {
  const normalizedTitle = String(fee.title || "").trim().toLowerCase();

  return invoices.some((inv) => {
    if (String(inv.status || "").toUpperCase() !== "PAID") return false;
    const items = inv.items || [];
    return items.some((item) => {
      if (item.classFeeId && item.classFeeId === fee.id) return true;
      const itemDesc = String(item.description || "").trim().toLowerCase();
      return Boolean(normalizedTitle && itemDesc && itemDesc === normalizedTitle);
    });
  });
}
