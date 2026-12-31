import type { SpendDay } from "@/lib/spendInsights";

/** One day never costs more than this, so a big planned buy isn't a reset. */
export const MAX_DAYS_LOST = 7;

/**
 * What a day does to the streak: +1 at or under typical, otherwise one day
 * lost per typical day overspent, rounded up. Days that weren't logged do
 * nothing.
 */
export function streakChange(day: SpendDay) {
  if (!day.logged && !day.isToday) return 0;
  if (day.underTypical) return 1;
  if (day.typical <= 0) return 0;
  const over = Math.ceil((day.spend - day.typical) / day.typical);
  return -Math.min(Math.max(over, 1), MAX_DAYS_LOST);
}

/** The streak as it stood this morning; today isn't settled yet. */
export function streakBeforeToday(days: SpendDay[]) {
  return days
    .filter((d) => !d.isToday)
    .reduce((streak, day) => Math.max(0, streak + streakChange(day)), 0);
}
