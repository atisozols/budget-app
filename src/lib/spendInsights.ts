import type { TransactionType } from "@/lib/types";
import { logicalToday, toDateKey, txDateKey } from "@/lib/dates";

const SPEND_WIDGET_BUDGET_TYPES = new Set(["needs", "wants"]);

/** "Typical" is the average day over this many days before it. */
export const TYPICAL_DAYS = 90;

/**
 * From this day on, a day with nothing logged only counts as on track when
 * it's marked "spent nothing". Earlier history keeps the old rule.
 */
export const NO_SPEND_RULE_START = "2027-01-01";

/** Everyday one-off spending: needs/wants, not bills, tax or debt. */
export function isSpendWidgetExpense(transaction: TransactionType) {
  return (
    transaction.type === "expense" &&
    !transaction.recurringPaymentId &&
    !transaction.debtPayment &&
    !transaction.categoryId?.isTax &&
    SPEND_WIDGET_BUDGET_TYPES.has(transaction.categoryId?.budgetType ?? "")
  );
}

export interface SpendDay {
  date: Date;
  dateKey: string;
  spend: number;
  transactions: TransactionType[];
  isToday: boolean;
  /** Something was entered for the day, or it was marked "spent nothing". */
  logged: boolean;
  /** Marked by hand as a day without spending. */
  noSpend: boolean;
  /** Average daily spend over the 90 days before this day. */
  typical: number;
  /** On track: logged, and at or under typical. */
  underTypical: boolean;
}

/** The last `days` days (today included), crossing year boundaries. */
export function spendDays(
  transactions: TransactionType[],
  days: number,
  noSpendDays: string[] = [],
): SpendDay[] {
  const today = logicalToday();
  const marked = new Set(noSpendDays);
  const byKey = new Map<string, TransactionType[]>();
  const touched = new Set<string>();
  for (const t of transactions) {
    const key = txDateKey(t.date);
    // Bills can be ticked off without thinking about the day's spending.
    if (!t.recurringPaymentId) touched.add(key);
    if (!isSpendWidgetExpense(t)) continue;
    const list = byKey.get(key) ?? [];
    list.push(t);
    byKey.set(key, list);
  }

  // Running totals; days that weren't logged don't pull typical down.
  const total = days + TYPICAL_DAYS;
  const spendSum = [0];
  const loggedCount = [0];
  const result: SpendDay[] = [];
  for (let i = 0; i < total; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() - (total - 1 - i));
    const dateKey = toDateKey(date);
    const list = byKey.get(dateKey) ?? [];
    const spend = list.reduce((s, t) => s + t.amount, 0);
    const isToday = i === total - 1;
    const noSpend = marked.has(dateKey) && spend === 0;
    const logged =
      dateKey < NO_SPEND_RULE_START || touched.has(dateKey) || noSpend;

    const from = Math.max(0, i - TYPICAL_DAYS);
    const count = loggedCount[i] - loggedCount[from];
    const typical = count > 0 ? (spendSum[i] - spendSum[from]) / count : 0;
    spendSum.push(spendSum[i] + spend);
    loggedCount.push(loggedCount[i] + (logged ? 1 : 0));

    result.push({
      date,
      dateKey,
      spend,
      transactions: list,
      isToday,
      logged,
      noSpend,
      typical,
      underTypical: count > 0 && (logged || isToday) && spend <= typical,
    });
  }
  return result.slice(-days);
}
