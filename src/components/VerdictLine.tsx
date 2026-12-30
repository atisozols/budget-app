"use client";

import { formatCurrency } from "@/lib/utils";
import { MONTH_NAMES } from "@/lib/dates";
import type { SpendableResult } from "@/lib/spendable";

/** The one-line answer to "how am I doing?"; the cards below are the detail. */
export default function VerdictLine({ result }: { result: SpendableResult }) {
  if (!result.hasGoal) return null;
  const month = MONTH_NAMES[Number(result.monthKey.slice(5, 7)) - 1];
  const leftToday = result.allowanceToday - result.oneOffToday;

  const verdict =
    result.left < 0
      ? {
          color: "#d9535a",
          title: `Past the plan for ${month}`,
          detail: `${formatCurrency(-result.left)} over`,
        }
      : leftToday < 0
        ? {
            color: "#f7a94c",
            title: "Over for today, month still on plan",
            detail: `${formatCurrency(result.left)} left for ${month}`,
          }
        : {
            color: "#10b981",
            title: "On plan",
            detail: `${formatCurrency(leftToday)} left today`,
          };

  return (
    <div className="flex items-start gap-2.5 px-1 pt-1">
      <span
        className="mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: verdict.color }}
        aria-hidden
      />
      <div>
        <div className="text-lg font-bold leading-6">{verdict.title}</div>
        <div className="text-sm text-muted-foreground tabular-nums">
          {verdict.detail}
        </div>
      </div>
    </div>
  );
}
