"use client";

import { formatCurrency } from "@/lib/utils";
import { RUNWAY_GOAL_MONTHS, type Runway } from "@/lib/runway";

export default function RunwayCard({ runway }: { runway: Runway }) {
  return (
    <div className="rounded-2xl bg-card p-4">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
        Runway without income
      </div>
      <div className="mt-1 text-4xl font-bold tabular-nums tracking-tight">
        {runway.months.toFixed(1)}
        <span className="ml-2 text-sm font-normal tracking-normal text-muted-foreground">
          of {RUNWAY_GOAL_MONTHS} months
        </span>
      </div>

      <div className="mt-3 flex gap-1" aria-hidden>
        {Array.from({ length: RUNWAY_GOAL_MONTHS }, (_, i) => (
          <div key={i} className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{
                width: `${Math.min(Math.max(runway.months - i, 0), 1) * 100}%`,
              }}
            />
          </div>
        ))}
      </div>

      <div className="mt-3 text-xs text-muted-foreground">
        {runway.free < 0 ? (
          <>
            Tax and debt are {formatCurrency(-runway.free)} more than your
            balance. Runway starts once that&apos;s covered.
          </>
        ) : (
          <>
            {formatCurrency(runway.free)} after tax and debt, at about{" "}
            {formatCurrency(runway.monthlyCost)} a month.
          </>
        )}
      </div>
      <div className="mt-1 text-xs font-medium">
        {runway.toGoal <= 0
          ? "Goal reached."
          : runway.free < 0
            ? `${formatCurrency(runway.toGoal)} to go.`
            : `Every ${formatCurrency(runway.dailyCost)} you keep buys a day. ${formatCurrency(runway.toGoal)} to go.`}
      </div>
    </div>
  );
}
