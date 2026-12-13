import { formatCurrency } from "./formatCurrency";

/**
 * Formats a numeric amount into a localized currency string (defaults to BDT).
 * Pass `null` as currency to return only the formatted number without a currency code.
 */
export const currencyFormatter = (
  amount: number | string | null | undefined,
  currency: string | null = "BDT"
): string => {
  if (amount === null || amount === undefined || amount === "") {
    return formatCurrency(undefined, currency);
  }

  const numericAmount = typeof amount === "number" ? amount : Number(amount);
  return formatCurrency(numericAmount, currency);
};
