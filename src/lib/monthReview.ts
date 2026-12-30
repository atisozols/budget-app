import type { TransactionType } from "@/lib/types";
import type { MonthResult } from "@/lib/spendable";
import { type CategoryIndex, isDebtRepayment } from "@/lib/categories";
import { dateKeyToDate, logicalToday, monthKeyOf, txMonthKey } from "@/lib/dates";
import { spendDays, type SpendDay } from "@/lib/spendInsights";

export interface MonthReview {
  month: MonthResult;
  /** Days of living the month added (or used up). */
  runwayDays: number | null;
  onTrack: number;
  days: number;
  bestWeek: { start: Date; onTrack: number; spend: number } | null;
}

export function computeMonthReview(params: {
  month: MonthResult;
  transactions: TransactionType[];
  noSpendDays: string[];
  index: CategoryIndex;
  dailyCost: number;
}): MonthReview {
  const { month, transactions, noSpendDays, index, dailyCost } = params;
  const first = dateKeyToDate(`${month.monthKey}-01`);
  const span =
    Math.round((logicalToday().getTime() - first.getTime()) / 86_400_000) + 1;
  const series = spendDays(transactions, span, noSpendDays);
  const inMonth = series.filter((d) => monthKeyOf(d.date) === month.monthKey);

  // Full Monday-to-Sunday weeks that start in the month.
  let bestWeek: MonthReview["bestWeek"] = null;
  series.forEach((day, i) => {
    if (day.date.getDay() !== 1 || monthKeyOf(day.date) !== month.monthKey) return;
    const week: SpendDay[] = series.slice(i, i + 7);
    if (week.length < 7 || week.some((d) => d.isToday)) return;
    const onTrack = week.filter((d) => d.underTypical).length;
    const spend = week.reduce((s, d) => s + d.spend, 0);
    if (
      !bestWeek ||
      onTrack > bestWeek.onTrack ||
      (onTrack === bestWeek.onTrack && spend < bestWeek.spend)
    ) {
      bestWeek = { start: day.date, onTrack, spend };
    }
  });

  // Paying off debt lowers the balance and the debt alike, so it doesn't
  // cost any runway.
  const repaid = transactions
    .filter((t) => txMonthKey(t.date) === month.monthKey && isDebtRepayment(t, index))
    .reduce((s, t) => s + t.amount, 0);

  return {
    month,
    runwayDays:
      dailyCost > 0 ? Math.round((month.kept + repaid) / dailyCost) : null,
    onTrack: inMonth.filter((d) => d.underTypical).length,
    days: inMonth.length,
    bestWeek,
  };
}
