export function formatMoney(minor: number, currency: string, decimals: number, locale: string) {
  const whole = minor % 10 ** decimals === 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: whole ? 0 : decimals,
    maximumFractionDigits: decimals,
  }).format(minor / 10 ** decimals);
}

/** "12,500.50" becomes 1250050. Works on text throughout, so nothing is lost to rounding. */
export function parseMoney(input: string, decimals: number): number | null {
  const text = input.replace(/[\s,]/g, "");
  const match = /^(\d{1,10})(?:\.(\d+))?$/.exec(text);
  if (!match) return null;
  const fraction = match[2] ?? "";
  if (fraction.length > decimals) return null;
  return Number(match[1] + fraction.padEnd(decimals, "0"));
}
