/**
 * Formatting helpers shared by UI components, API reasons, and PDF export.
 */

export function formatInr(amount: number, decimals?: number): string {
  const hasFraction = Math.abs(amount - Math.round(amount)) > 0.001;
  const fractionDigits = decimals !== undefined ? decimals : hasFraction ? 2 : 0;

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount);
}

export function formatHour(hour: number): string {
  return String(hour).padStart(2, "0");
}

export function formatHourRange(hours: number[]): string {
  if (hours.length === 0) return "None";
  return hours.map(formatHour).join(", ");
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundOneDecimal(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}
