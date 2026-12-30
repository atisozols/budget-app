"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { useAppData } from "@/lib/AppDataContext";
import { cn, formatCurrency } from "@/lib/utils";
import { monthKeyLabel } from "@/lib/dates";
import { computeMonthReview } from "@/lib/monthReview";
import { monthlyLivingCost, computeRunway } from "@/lib/runway";
import type { MonthResult } from "@/lib/spendable";

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="text-lg font-bold tabular-nums">{value}</div>
      <div className="text-[11px] text-muted-foreground">{detail}</div>
    </div>
  );
}

/** Closing a month: what it did for you, and one line to remember it by. */
export default function MonthReviewCard({
  month,
  goal,
}: {
  month: MonthResult;
  goal: number;
}) {
  const { allTransactions, categoryIndex, settings, refetchSettings } = useAppData();
  const savedNote = settings?.monthNotes?.[month.monthKey];
  const [note, setNote] = useState(savedNote ?? "");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const review = useMemo(
    () =>
      computeMonthReview({
        month,
        transactions: allTransactions,
        noSpendDays: settings?.noSpendDays ?? [],
        index: categoryIndex,
        dailyCost:
          computeRunway(0, monthlyLivingCost(allTransactions, categoryIndex))
            ?.dailyCost ?? 0,
      }),
    [month, allTransactions, categoryIndex, settings],
  );

  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      const res = await fetch("/api/checkins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ closeMonth: month.monthKey, note }),
      });
      if (!res.ok) throw new Error("Not saved");
      await refetchSettings();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const { runwayDays, bestWeek } = review;
  const plural = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
  const fieldId = `month-note-${month.monthKey}`;

  return (
    <div className="rounded-2xl bg-card p-4">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {monthKeyLabel(month.monthKey)} in review
      </div>
      <div className="mt-1 text-xl font-bold leading-7">
        {month.kept >= 0
          ? `You kept ${formatCurrency(month.kept)}`
          : `You spent ${formatCurrency(-month.kept)} more than came in`}
      </div>
      <div
        className={cn(
          "text-xs",
          month.vsGoal >= 0 ? "text-emerald-400" : "text-muted-foreground",
        )}
      >
        {month.vsGoal >= 0
          ? `${formatCurrency(month.vsGoal)} above your ${formatCurrency(goal)} goal`
          : `${formatCurrency(-month.vsGoal)} short of your ${formatCurrency(goal)} goal`}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {runwayDays !== null ? (
          <Stat
            label="Runway"
            value={`${runwayDays >= 0 ? "+" : "−"}${plural(Math.abs(runwayDays))}`}
            detail={runwayDays >= 0 ? "gained" : "used"}
          />
        ) : null}
        <Stat
          label="On track"
          value={plural(review.onTrack)}
          detail={`of ${review.days}`}
        />
        {bestWeek ? (
          <Stat
            label="Best week"
            value={format(bestWeek.start, "MMM d")}
            detail={`${bestWeek.onTrack} of 7 on track`}
          />
        ) : null}
      </div>

      <label htmlFor={fieldId} className="mt-4 block text-sm font-medium">
        What was worth the money?
      </label>
      <textarea
        id={fieldId}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        rows={2}
        className="mt-2 w-full resize-none rounded-xl bg-secondary px-3 py-2.5 text-base outline-none focus-visible:ring-1 focus-visible:ring-foreground/60"
      />
      {failed ? (
        <div role="alert" className="mt-1 text-xs text-red-400">
          That didn&apos;t save. Check your connection and try again.
        </div>
      ) : null}
      <button
        type="button"
        onClick={save}
        disabled={saving || (savedNote !== undefined && savedNote === note.trim())}
        className="mt-2 w-full rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {saving
          ? "Saving"
          : savedNote === undefined
            ? `Close ${monthKeyLabel(month.monthKey)}`
            : "Save note"}
      </button>
    </div>
  );
}
