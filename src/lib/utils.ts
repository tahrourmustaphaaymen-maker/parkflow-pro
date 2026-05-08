/**
 * Shared UI utilities for ParkFlow Pro.
 */

/** Returns a Tailwind color class for a parking occupancy percentage. */
export function barColor(pct: number): string {
  return pct >= 85 ? "bg-error" : pct >= 70 ? "bg-amber-500" : "bg-primary";
}

/** Returns a Tailwind text color class for an occupancy percentage. */
export function barTextColor(pct: number): string {
  return pct >= 85 ? "text-error" : pct >= 70 ? "text-amber-600" : "text-primary";
}

/** Initials from a full name (up to 2 chars). */
export function initials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
