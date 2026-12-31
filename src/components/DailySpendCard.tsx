"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Flame, X } from "lucide-react";
import { format } from "date-fns";
import { cn, formatCurrency } from "@/lib/utils";
import type { TransactionType } from "@/lib/types";
import {
  NO_SPEND_RULE_START,
  spendDays,
  type SpendDay as Day,
} from "@/lib/spendInsights";
import { streakBeforeToday, streakChange } from "@/lib/streak";
import {
  MONTH_SHORT,
  dateKeyToDate,
  logicalToday,
  txDateKey,
} from "@/lib/dates";

const BAR_DAYS = 14;
const GRID_WEEKS = 26;
const CHART_HEIGHT = 96;
const BAR_GAP = 1.4; // % of chart width
/** Weekly strip colours, indexed by on-track days in the week (0 to 7). */
const WEEK_COLORS = [
  "#3a2352",
  "#5a2a68",
  "#852f72",
  "#b23a6c",
  "#d9535a",
  "#ee7b4b",
  "#f7a94c",
  "#ffdb70",
];

/**
 * Everyday one-off spending (no bills, tax or debt): the last two weeks as
 * bars, and half a year as a GitHub-style map. A day counts as "on track"
 * when it stays at or under what was typical at the time; dots and bars use
 * the same rule, and the streak shrinks by how far over a day went. Today's allowance is only shown as text.
 */
export default function DailySpendCard({
  transactions,
  allowance,
  noSpendDays,
  onMarkNoSpend,
}: {
  transactions: TransactionType[];
  allowance: number | null;
  noSpendDays: string[];
  onMarkNoSpend: (dateKey: string, marked: boolean) => Promise<void>;
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string | null>(null);

  const { days, grid, monthLabels, typical, streak, todayChange, last7, prev7 } =
    useMemo(() => {
      // Monday-first week; the grid ends with the current week.
      const todayIndexInWeek = (logicalToday().getDay() + 6) % 7;
      const gridDays = (GRID_WEEKS - 1) * 7 + todayIndexInWeek + 1;
      const days = spendDays(transactions, gridDays, noSpendDays);
      const today = days[days.length - 1];

      // The streak runs from the first day on record, not just this window.
      const firstKey = transactions.reduce((first, t) => {
        const key = txDateKey(t.date);
        return key < first ? key : first;
      }, today.dateKey);
      const span =
        Math.round(
          (today.date.getTime() - dateKeyToDate(firstKey).getTime()) / 86_400_000,
        ) + 1;
      const streak = streakBeforeToday(spendDays(transactions, span, noSpendDays));
      const todayChange = Math.max(streakChange(today), -streak);

      // Columns of 7 (Mon → Sun), padded at the end of the current week.
      const cells: (Day | null)[] = [...days];
      while (cells.length % 7 !== 0) cells.push(null);
      const grid: (Day | null)[][] = [];
      for (let i = 0; i < cells.length; i += 7) grid.push(cells.slice(i, i + 7));

      const monthLabels = grid.map((week, i) => {
        const first = week[0];
        if (!first) return "";
        const previous = grid[i - 1]?.[0];
        return !previous || previous.date.getMonth() !== first.date.getMonth()
          ? MONTH_SHORT[first.date.getMonth()]
          : "";
      });

      const last7 = days.slice(-7).reduce((s, d) => s + d.spend, 0);
      const prev7 = days.slice(-14, -7).reduce((s, d) => s + d.spend, 0);
      return {
        days,
        grid,
        monthLabels,
        typical: today.typical,
        streak,
        todayChange,
        last7,
        prev7,
      };
    }, [transactions, noSpendDays]);

  const [marking, setMarking] = useState(false);
  const [markFailed, setMarkFailed] = useState(false);
  const mark = async (key: string, marked: boolean) => {
    setMarking(true);
    setMarkFailed(false);
    try {
      await onMarkNoSpend(key, marked);
    } catch {
      setMarkFailed(true);
    } finally {
      setMarking(false);
    }
  };
  // Oldest first, so a gap of a few days is cleared in order.
  const unlogged = days.slice(-14).find((d) => !d.logged && !d.isToday);
  const hasUnlogged = days.some((d) => !d.logged && !d.isToday);

  const today = days[days.length - 1];
  const bars = days.slice(-BAR_DAYS);
  const maxSpend = Math.max(
    ...bars.map((b) => Math.max(b.spend, b.typical)),
    1,
  );

  // Bar gaps in % of chart width. Percent margins let the typical line be
  // drawn as one path that lines up with the bars.
  const gaps: number[] = bars.map((_, i) => (i === 0 ? 0 : BAR_GAP));
  const barWidth = (100 - gaps.reduce((s, g) => s + g, 0)) / bars.length;
  const typicalPath = (() => {
    let x = 0;
    const parts: string[] = [];
    bars.forEach((bar, i) => {
      const y = 100 - (bar.typical / maxSpend) * 100;
      const left = i === 0 ? 0 : x + gaps[i] / 2;
      x += gaps[i] + barWidth;
      const right = i === bars.length - 1 ? 100 : x + gaps[i + 1] / 2;
      parts.push(i === 0 ? `M${left},${y}` : `V${y}`, `H${right}`);
    });
    return parts.join(" ");
  })();
  const change = prev7 > 0 ? ((last7 - prev7) / prev7) * 100 : null;
  const selectedDay = selectedKey
    ? (days.find((d) => d.dateKey === selectedKey) ?? null)
    : null;
  const toggle = (key: string) =>
    setSelectedKey((current) => (current === key ? null : key));
  const onTrackDays = days.filter((d) => !d.isToday && d.underTypical).length;

  // On-track days per week. Today isn't settled yet, so it never counts and
  // its week stays "in progress".
  const weeks = grid.map((week) => {
    const settled = week.filter((d): d is Day => d !== null && !d.isToday);
    return {
      key: week[0]?.dateKey ?? "",
      start: week[0]?.date ?? null,
      onTrack: settled.filter((d) => d.underTypical).length,
      settled: settled.length,
      complete: settled.length === 7,
    };
  });
  const weekLabel = (week: (typeof weeks)[number]) =>
    `Week of ${week.start ? format(week.start, "MMM d") : ""}: ${week.onTrack} of ${week.settled} on track${week.complete ? "" : " so far"}`;
  const selectedWeek = weeks.find((w) => w.key === selectedWeekKey);

  return (
    <div className="rounded-2xl bg-card p-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Today · one-off
          </div>
          <div className="text-2xl font-bold tabular-nums text-foreground">
            {formatCurrency(today.spend)}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {allowance && allowance > 0
              ? `of ${formatCurrency(allowance)} allowed today`
              : `typical day ${formatCurrency(typical)}`}
          </div>
        </div>
        <div className="space-y-1 text-right">
          <div className="flex items-center justify-end gap-1 text-xs font-medium">
            <Flame
              className={cn(
                "h-3.5 w-3.5",
                streak > 0 ? "text-orange-400" : "text-muted-foreground",
              )}
            />
            {streak}-day streak
          </div>
          <div className="text-[11px] text-muted-foreground">
            {todayChange > 0
              ? "+1 if today stays under"
              : todayChange < 0
                ? `today costs ${-todayChange} day${todayChange === -1 ? "" : "s"}`
                : "nothing to lose today"}
          </div>
          <div className="text-[11px] text-muted-foreground">
            7 days {formatCurrency(last7)}
            {change !== null ? (
              <span
                className={cn(
                  "ml-1 inline-flex items-center",
                  change <= 0 ? "text-emerald-400" : "text-red-400",
                )}
              >
                {change <= 0 ? (
                  <ArrowDown className="h-3 w-3" />
                ) : (
                  <ArrowUp className="h-3 w-3" />
                )}
                {Math.abs(change).toFixed(0)}%
              </span>
            ) : null}
          </div>
          <div className="text-[11px] text-muted-foreground">
            typical {formatCurrency(typical)}/day
          </div>
        </div>
      </div>

      {/* Last 14 days: amounts sit in the bars; the dashed segment behind
          each bar is that day's typical (it drifts slowly, day to day). */}
      <div className="relative mt-4 flex items-end" style={{ height: CHART_HEIGHT }}>
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full text-muted-foreground/40"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path
            d={typicalPath}
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {bars.map((bar, i) => {
          // Empty days get a small stub so they still read as a bar.
          const heightPct =
            bar.spend > 0
              ? Math.max((bar.spend / maxSpend) * 100, 4)
              : (4 / CHART_HEIGHT) * 100;
          const barPx = (heightPct / 100) * CHART_HEIGHT;
          const over = !bar.underTypical;
          const label =
            bar.spend > 0
              ? bar.spend >= 1000
                ? `${(bar.spend / 1000).toFixed(1)}k`
                : String(Math.round(bar.spend))
              : "";
          const labelInside = barPx >= 16;
          const gap = gaps[i];
          return (
            <button
              key={bar.dateKey}
              type="button"
              onClick={() => toggle(bar.dateKey)}
              aria-label={`${format(bar.date, "EEE MMM d")}: ${formatCurrency(bar.spend)}`}
              className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              style={{ marginLeft: `${gap}%` }}
            >
              {label && !labelInside ? (
                <span className="mb-0.5 text-[8px] leading-none text-muted-foreground tabular-nums">
                  {label}
                </span>
              ) : null}
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${heightPct}%` }}
                transition={{ duration: 0.4, delay: i * 0.02 }}
                className={cn(
                  "relative flex w-full justify-center rounded-[3px]",
                  bar.spend === 0
                    ? "bg-muted-foreground/25"
                    : over
                      ? "bg-[#1b4a3b]"
                      : "bg-emerald-500",
                  bar.isToday && !over && "opacity-60",
                  selectedKey === bar.dateKey &&
                    "ring-1 ring-inset ring-foreground/70",
                )}
              >
                {label && labelInside ? (
                  <span
                    className={cn(
                      "pt-1 text-[8px] font-medium leading-none tabular-nums",
                      over ? "text-emerald-100" : "text-emerald-950",
                    )}
                  >
                    {label}
                  </span>
                ) : null}
              </motion.div>
            </button>
          );
        })}
      </div>

      {/* Half-year streak map */}
      <div className="mt-5">
        <div className="mb-2 flex items-baseline justify-between text-[10px] text-muted-foreground">
          <span className="uppercase tracking-wider">Last 6 months</span>
          <span aria-live="polite">
            {selectedWeek
              ? weekLabel(selectedWeek)
              : `${onTrackDays} of ${days.length - 1} days on track`}
          </span>
        </div>
        <div
          className="mb-1 grid gap-[3px] text-[8px] leading-none text-muted-foreground"
          style={{ gridTemplateColumns: `repeat(${grid.length}, minmax(0, 1fr))` }}
        >
          {monthLabels.map((label, i) => (
            <span key={i} className="overflow-visible whitespace-nowrap">
              {label}
            </span>
          ))}
        </div>
        <div
          className="grid gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${grid.length}, minmax(0, 1fr))` }}
        >
          {grid.map((week, wi) => (
            <div key={wi} className="grid gap-[3px]">
              {week.map((day, di) =>
                day ? (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => toggle(day.dateKey)}
                    aria-label={`${format(day.date, "MMM d")}: ${formatCurrency(day.spend)}`}
                    className={cn(
                      "aspect-square w-full rounded-full transition-transform",
                      day.isToday
                        ? "bg-transparent ring-1 ring-inset ring-foreground/70"
                        : !day.logged
                          ? "border border-dashed border-muted-foreground/80!"
                        : day.underTypical
                          ? "bg-emerald-500 shadow-[0_0_4px_rgba(34,197,94,0.25)]"
                          : "bg-emerald-500/20",
                      selectedKey === day.dateKey && "scale-125 ring-1 ring-foreground",
                    )}
                  />
                ) : (
                  <span key={`empty-${di}`} className="aspect-square w-full" />
                ),
              )}
            </div>
          ))}
        </div>
        {/* Weekly mood: the more on-track days, the brighter the week */}
        <div
          className="mt-2 grid gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${grid.length}, minmax(0, 1fr))` }}
        >
          {weeks.map((week) => (
            <button
              key={week.key}
              type="button"
              onClick={() =>
                setSelectedWeekKey((current) =>
                  current === week.key ? null : week.key,
                )
              }
              aria-label={weekLabel(week)}
              aria-pressed={selectedWeekKey === week.key}
              className={cn(
                "h-5 w-full rounded-[3px]",
                !week.complete &&
                  "border border-dashed border-muted-foreground/60!",
                selectedWeekKey === week.key && "ring-1 ring-foreground",
              )}
              style={
                week.complete
                  ? { backgroundColor: WEEK_COLORS[week.onTrack] }
                  : undefined
              }
            />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[9px] text-muted-foreground">
          <span className="mr-auto flex items-center gap-1">
            week 0
            <span className="flex gap-px" aria-hidden>
              {WEEK_COLORS.map((color) => (
                <span
                  key={color}
                  className="h-2 w-2 rounded-[2px]"
                  style={{ backgroundColor: color }}
                />
              ))}
            </span>
            7
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> at or under
            typical
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500/20" /> over
          </span>
          {hasUnlogged ? (
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full border border-dashed border-muted-foreground/80!" />{" "}
              not logged
            </span>
          ) : null}
        </div>
      </div>

      {unlogged ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-secondary/60 py-2 pl-3 pr-2">
          <span className="text-xs">
            Nothing logged on {format(unlogged.date, "EEE, MMM d")}
          </span>
          <button
            type="button"
            disabled={marking}
            onClick={() => mark(unlogged.dateKey, true)}
            className="shrink-0 rounded-lg bg-background px-3 py-2 text-xs font-medium disabled:opacity-50"
          >
            Spent nothing
          </button>
        </div>
      ) : null}
      {markFailed ? (
        <div role="alert" className="mt-2 text-xs text-red-400">
          That didn&apos;t save. Check your connection and try again.
        </div>
      ) : null}

      {/* Selected day */}
      <AnimatePresence initial={false}>
        {selectedDay ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-1.5 border-t border-border/30 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {format(selectedDay.date, "EEEE, MMM d")} ·{" "}
                  {formatCurrency(selectedDay.spend)}
                  <span className="text-muted-foreground/60">
                    {" "}
                    (typical then {formatCurrency(selectedDay.typical)})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedKey(null)}
                  aria-label="Close day"
                  className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              {selectedDay.transactions.length === 0 ? (
                <div className="flex items-center justify-between gap-3 py-1 text-xs text-muted-foreground">
                  <span>
                    {selectedDay.noSpend
                      ? "Marked as spent nothing"
                      : selectedDay.logged && !selectedDay.isToday
                        ? "No one-off spending"
                        : "Nothing logged"}
                  </span>
                  {selectedDay.dateKey >= NO_SPEND_RULE_START &&
                  (selectedDay.noSpend ||
                    selectedDay.isToday ||
                    !selectedDay.logged) ? (
                    <button
                      type="button"
                      disabled={marking}
                      onClick={() => mark(selectedDay.dateKey, !selectedDay.noSpend)}
                      className="shrink-0 rounded-lg bg-secondary px-3 py-2 font-medium text-foreground disabled:opacity-50"
                    >
                      {selectedDay.noSpend ? "Undo" : "Spent nothing"}
                    </button>
                  ) : null}
                </div>
              ) : (
                selectedDay.transactions.map((tx) => (
                  <div
                    key={tx._id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span>{tx.categoryId?.emoji ?? "📦"}</span>
                      <span className="truncate">
                        {tx.description || tx.categoryId?.name}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-red-400">
                      {formatCurrency(tx.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
