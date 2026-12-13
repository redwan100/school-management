export const formatCurrency = (amount, currency) => {
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return "N/A";
  }

  const numberFormatter = new Intl.NumberFormat("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Return only the formatted amount without any currency symbol
  if (currency === null || currency === undefined) {
    return numberFormatter.format(amount);
  }

  try {
    const formatter = new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency: currency,
      currencyDisplay: "code",
      minimumFractionDigits: 2,
    });

    return formatter
      .formatToParts(amount)
      .map((part) => (part.type === "currency" ? `${part.value}` : part.value))
      .join("");
  } catch (error) {
    return numberFormatter.format(amount);
  }
};
