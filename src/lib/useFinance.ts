"use client";

import { useMemo } from "react";
import { useAppData } from "@/lib/AppDataContext";
import { computeSpendable } from "@/lib/spendable";
import { computeTaxYear, taxRatesFrom } from "@/lib/tax";
import {
  type CategoryIndex,
  isDebtRepayment,
} from "@/lib/categories";
import { currentBalance } from "@/lib/balance";
import { logicalToday } from "@/lib/dates";
import { computeRunway, monthlyLivingCost } from "@/lib/runway";
import type { SettingsType, TransactionType } from "@/lib/types";

export function useTaxRates() {
  const { settings } = useAppData();
  return useMemo(() => taxRatesFrom(settings), [settings]);
}

export function useSpendable() {
  const { allTransactions, recurring, settings, categoryIndex } = useAppData();
  const rates = useTaxRates();
  return useMemo(
    () =>
      computeSpendable({
        transactions: allTransactions,
        recurring,
        settings,
        index: categoryIndex,
        rates,
      }),
    [allTransactions, recurring, settings, categoryIndex, rates],
  );
}

export function useTaxYear(year: number) {
  const { allTransactions, categoryIndex } = useAppData();
  const rates = useTaxRates();
  return useMemo(
    () => computeTaxYear(allTransactions, year, categoryIndex, rates),
    [allTransactions, categoryIndex, rates, year],
  );
}

// The first year with complete records; earlier years aren't owed from here.
const FIRST_TAX_YEAR = 2026;

/**
 * Tax still to pay for this year and any earlier one. A year's tax is due
 * the spring after it, so it has to stay owed past January 1.
 */
export function useTaxToPay() {
  const { allTransactions, categoryIndex } = useAppData();
  const rates = useTaxRates();
  return useMemo(() => {
    const currentYear = logicalToday().getFullYear();
    const years: { year: number; outstanding: number; paid: number }[] = [];
    for (let year = Math.min(FIRST_TAX_YEAR, currentYear); year <= currentYear; year++) {
      const tax = computeTaxYear(allTransactions, year, categoryIndex, rates);
      const outstanding = Math.max(0, tax.outstanding);
      if (outstanding > 0 || year === currentYear) {
        years.push({ year, outstanding, paid: tax.paid });
      }
    }
    return { years, total: years.reduce((s, y) => s + y.outstanding, 0) };
  }, [allTransactions, categoryIndex, rates]);
}

export function useRunway() {
  const { allTransactions, settings, categoryIndex } = useAppData();
  const tax = useTaxToPay();
  const credit = useCreditDebt();
  return useMemo(
    () =>
      computeRunway(
        currentBalance(allTransactions, settings) - tax.total - credit.outstanding,
        monthlyLivingCost(allTransactions, categoryIndex),
      ),
    [allTransactions, settings, categoryIndex, tax.total, credit.outstanding],
  );
}

/**
 * Credit debt: the amount set in Settings, minus repayments logged after it
 * was set (by when they were entered, so back-dated entries still count).
 */
export function creditDebtOutstanding(
  settings: SettingsType | null,
  transactions: TransactionType[],
  index: CategoryIndex,
) {
  const base = settings?.creditDebt ?? 0;
  if (base <= 0) return { base: 0, repaid: 0, outstanding: 0 };
  const since = settings?.creditDebtDate
    ? new Date(settings.creditDebtDate).getTime()
    : 0;
  const repaid = transactions
    .filter(
      (t) =>
        isDebtRepayment(t, index) &&
        new Date(t.createdAt ?? t.date).getTime() > since,
    )
    .reduce((s, t) => s + t.amount, 0);
  return { base, repaid, outstanding: Math.max(0, base - repaid) };
}

export function useCreditDebt() {
  const { settings, allTransactions, categoryIndex } = useAppData();
  return useMemo(
    () => creditDebtOutstanding(settings, allTransactions, categoryIndex),
    [settings, allTransactions, categoryIndex],
  );
}
