/**
 * Format a DZD amount for display.
 * - Under 1,000 → "500 DZD"
 * - 1,000–999,999 → "4 900 DZD"
 * - 1,000,000+ → "1,2M DZD"
 */
export function formatDZD(amount: number, compact = false): string {
  if (compact && amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${m.toLocaleString("fr-DZ", { maximumFractionDigits: 1 })}M DZD`;
  }
  if (compact && amount >= 100_000) {
    const k = amount / 1_000;
    return `${k.toLocaleString("fr-DZ", { maximumFractionDigits: 0 })}K DZD`;
  }
  return `${amount.toLocaleString("fr-DZ")} DZD`;
}

/**
 * Format a Firestore timestamp to a French (fr-DZ) date string.
 */
export function formatDate(
  ts?: { seconds: number } | null,
  opts?: Intl.DateTimeFormatOptions
): string {
  if (!ts) return "—";
  return new Date(ts.seconds * 1000).toLocaleDateString("fr-DZ", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...opts,
  });
}

/**
 * Returns how many days remain until a Firestore timestamp.
 * Negative = already expired.
 */
export function daysLeft(ts?: { seconds: number } | null): number | null {
  if (!ts) return null;
  return Math.ceil((ts.seconds * 1000 - Date.now()) / 86400000);
}

/**
 * Add N months to a date.
 */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}
