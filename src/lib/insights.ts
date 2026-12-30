import type { TransactionType, RecurringPaymentType } from "@/lib/types";
import {
  type CategoryIndex,
  isLifestyleExpense,
  isTaxPayment,
  spendingGroupOf,
} from "@/lib/categories";
import { logicalToday, txDateKey, txMonthKey } from "@/lib/dates";

// ─── Category trends (month-over-month, same day range) ─────────────

export interface CategoryTrend {
  categoryId: string;
  name: string;
  emoji: string;
  color: string;
  current: number;
  previous: number;
  delta: number;
  pctChange: number | null; // null when previous === 0 (new spending)
  sparkline: number[]; // last 6 months of totals, current month-to-date last
}

export function computeCategoryTrends(
  transactions: TransactionType[],
  index: CategoryIndex,
  referenceDate: Date = logicalToday(),
  limit = 5,
): CategoryTrend[] {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const dayOfMonth = referenceDate.getDate();

  interface Bucket {
    name: string;
    emoji: string;
    color: string;
    current: number;
    previous: number;
    monthly: number[]; // index 0..5, oldest first
  }
  const buckets = new Map<string, Bucket>();

  for (const t of transactions) {
    if (!isLifestyleExpense(t, index)) continue;
    const key = txDateKey(t.date);
    const offset =
      (year - Number(key.slice(0, 4))) * 12 + (month - (Number(key.slice(5, 7)) - 1));
    if (offset < 0 || offset > 5) continue;

    const root = spendingGroupOf(t.categoryId, index);
    const catId = root?._id || "unknown";
    let bucket = buckets.get(catId);
    if (!bucket) {
      bucket = {
        name: root?.name || "Unknown",
        emoji: root?.emoji || "📦",
        color: root?.color || "#6366f1",
        current: 0,
        previous: 0,
        monthly: [0, 0, 0, 0, 0, 0],
      };
      buckets.set(catId, bucket);
    }

    bucket.monthly[5 - offset] += t.amount;

    if (offset === 0) {
      bucket.current += t.amount;
    } else if (offset === 1 && Number(key.slice(8, 10)) <= dayOfMonth) {
      // Compare against the same day range of last month
      bucket.previous += t.amount;
    }
  }

  const trends: CategoryTrend[] = [];
  for (const [categoryId, b] of buckets) {
    if (Math.max(b.current, b.previous) < 1) continue;
    const delta = b.current - b.previous;
    trends.push({
      categoryId,
      name: b.name,
      emoji: b.emoji,
      color: b.color,
      current: b.current,
      previous: b.previous,
      delta,
      pctChange: b.previous > 0 ? (delta / b.previous) * 100 : null,
      sparkline: b.monthly,
    });
  }

  return trends
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, limit);
}

// ─── Month-end spending forecast ─────────────────────────────────────

export interface MonthForecast {
  spentSoFar: number;
  variablePacePerDay: number;
  projectedVariable: number;
  unpaidRecurringTotal: number;
  unpaidRecurringCount: number;
  projectedTotal: number;
  lastMonthTotal: number;
  pctVsLastMonth: number | null;
  daysElapsed: number;
  daysRemaining: number;
  daysInMonth: number;
}

export function computeMonthForecast(
  transactions: TransactionType[],
  recurring: RecurringPaymentType[],
  index: CategoryIndex,
  referenceDate: Date = logicalToday(),
): MonthForecast {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const dayOfMonth = referenceDate.getDate();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysRemaining = daysInMonth - dayOfMonth;
  const currentKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const prev = new Date(year, month - 1, 1);
  const previousKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;

  let spentSoFar = 0;
  let variableSpent = 0;
  const paidRecurringIds = new Set<string>();
  let lastMonthTotal = 0;

  for (const t of transactions) {
    if (t.type !== "expense" || isTaxPayment(t, index)) continue;
    const key = txMonthKey(t.date);
    if (key === currentKey) {
      spentSoFar += t.amount;
      if (t.recurringPaymentId) paidRecurringIds.add(String(t.recurringPaymentId));
      else if (isLifestyleExpense(t, index)) variableSpent += t.amount;
    } else if (key === previousKey) {
      lastMonthTotal += t.amount;
    }
  }

  const unpaidRecurring = recurring.filter(
    (p) =>
      p.isActive &&
      !paidRecurringIds.has(p._id) &&
      (!p.startDate || txMonthKey(p.startDate) <= currentKey),
  );
  const unpaidRecurringTotal = unpaidRecurring.reduce(
    (s, p) => s + p.amount,
    0,
  );

  const variablePacePerDay = dayOfMonth > 0 ? variableSpent / dayOfMonth : 0;
  const projectedVariable = variablePacePerDay * daysRemaining;
  const projectedTotal = spentSoFar + projectedVariable + unpaidRecurringTotal;

  return {
    spentSoFar,
    variablePacePerDay,
    projectedVariable,
    unpaidRecurringTotal,
    unpaidRecurringCount: unpaidRecurring.length,
    projectedTotal,
    lastMonthTotal,
    pctVsLastMonth:
      lastMonthTotal > 0
        ? ((projectedTotal - lastMonthTotal) / lastMonthTotal) * 100
        : null,
    daysElapsed: dayOfMonth,
    daysRemaining,
    daysInMonth,
  };
}
