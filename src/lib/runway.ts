import type { TransactionType } from "@/lib/types";
import {
  type CategoryIndex,
  budgetTypeOf,
  isLifestyleExpense,
} from "@/lib/categories";
import { logicalToday, monthKeyOf, shiftMonthKey, txMonthKey } from "@/lib/dates";

/** How long you want to be able to live without any income. */
export const RUNWAY_GOAL_MONTHS = 3;
const DAYS_PER_MONTH = 365.25 / 12;

/**
 * What a month of living costs: everything except tax, debt repayments and
 * savings, averaged over the last 3 complete months that have any spending.
 */
export function monthlyLivingCost(
  transactions: TransactionType[],
  index: CategoryIndex,
) {
  const current = monthKeyOf(logicalToday());
  const months = [1, 2, 3].map((n) => shiftMonthKey(current, -n));
  const totals = new Map<string, number>();
  for (const t of transactions) {
    if (!isLifestyleExpense(t, index)) continue;
    if (budgetTypeOf(t, index) === "savings") continue;
    const key = txMonthKey(t.date);
    if (months.includes(key)) totals.set(key, (totals.get(key) ?? 0) + t.amount);
  }
  if (totals.size === 0) return 0;
  return [...totals.values()].reduce((s, v) => s + v, 0) / totals.size;
}

export interface Runway {
  /** Balance after tax and debt. */
  free: number;
  monthlyCost: number;
  dailyCost: number;
  months: number;
  goalAmount: number;
  /** Still missing to reach the goal (0 once there). */
  toGoal: number;
}

export function computeRunway(free: number, monthlyCost: number): Runway | null {
  if (monthlyCost <= 0) return null;
  const goalAmount = monthlyCost * RUNWAY_GOAL_MONTHS;
  return {
    free,
    monthlyCost,
    dailyCost: monthlyCost / DAYS_PER_MONTH,
    months: Math.max(0, free) / monthlyCost,
    goalAmount,
    toGoal: Math.max(0, goalAmount - free),
  };
}
