"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Landmark } from "lucide-react";
import { useAppData } from "@/lib/AppDataContext";
import { useTaxYear } from "@/lib/useFinance";
import { formatCurrency } from "@/lib/utils";
import { logicalTodayKey } from "@/lib/dates";
import AmountInput from "@/components/AmountInput";

/**
 * Settling a finished year: the app's estimate until the accountant's number
 * is in, then that number, then the payment.
 */
export default function TaxSettleCard({ year }: { year: number }) {
  const { settings, categories, refetchSettings, refetchTransactions } =
    useAppData();
  const tax = useTaxYear(year);
  const final = settings?.taxFinals?.[String(year)];
  const [value, setValue] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const taxCategory =
    categories.find((c) => c.isTax && !c.parentId) ??
    categories.find((c) => c.isTax);
  const difference = final ? final.amount - final.estimate : 0;

  const run = async (
    request: () => Promise<Response>,
    after: () => Promise<void>,
  ) => {
    setBusy(true);
    setError(null);
    try {
      const res = await request();
      if (!res.ok) throw new Error("Not saved");
      await after();
      setEditing(false);
    } catch {
      setError("That didn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const send = (url: string, method: string, body: unknown) => () =>
    fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  const saveFinal = (amount: number | null) =>
    run(
      send("/api/checkins", "PATCH", {
        taxYear: year,
        amount,
        estimate: Math.max(0, tax.estimatedOutstanding),
      }),
      refetchSettings,
    );

  const pay = () =>
    run(
      send("/api/transactions", "POST", {
        amount: Math.round(tax.outstanding * 100) / 100,
        type: "expense",
        categoryId: taxCategory?._id,
        description: `Tax ${year}`,
        date: logicalTodayKey(),
        isWriteOff: false,
        tags: [],
        taxYear: year,
      }),
      refetchTransactions,
    );

  const showForm = !final || editing;
  const parsed = value.trim() === "" ? NaN : parseFloat(value);
  const fieldId = `tax-final-${year}`;

  return (
    <div className="rounded-2xl bg-card p-4">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        <Landmark className="h-3.5 w-3.5 text-orange-400" />
        Tax for {year}
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums">
        {tax.outstanding > 0.005 ? formatCurrency(tax.outstanding) : "Paid"}
      </div>
      <div className="text-xs text-muted-foreground">
        {final ? (
          <>
            Accountant&apos;s number, set{" "}
            {format(new Date(final.setAt), "MMM d")}
            {Math.abs(difference) >= 0.01
              ? ` · ${formatCurrency(Math.abs(difference))} ${difference < 0 ? "less" : "more"} than estimated`
              : ""}
          </>
        ) : (
          "Estimated from your bruto income, write-offs and tax payments"
        )}
      </div>

      {showForm ? (
        <div className="mt-3">
          <label htmlFor={fieldId} className="text-xs font-medium">
            Still to pay for {year}, according to your accountant
          </label>
          <div className="mt-1.5 flex gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-secondary p-2.5">
              <span className="text-sm text-muted-foreground">€</span>
              <AmountInput
                id={fieldId}
                value={value}
                onChange={setValue}
                className="flex-1 text-base"
              />
            </div>
            <button
              type="button"
              disabled={busy || !Number.isFinite(parsed) || parsed < 0}
              onClick={() => saveFinal(parsed)}
              className="shrink-0 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              Save
            </button>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
            <button
              type="button"
              className="py-2"
              disabled={busy}
              onClick={() => saveFinal(0)}
            >
              Nothing left to pay
            </button>
            {editing ? (
              <>
                <button
                  type="button"
                  className="py-2"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="py-2"
                  disabled={busy}
                  onClick={() => saveFinal(null)}
                >
                  Go back to the estimate
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          {tax.outstanding > 0.005 && taxCategory ? (
            <button
              type="button"
              disabled={busy}
              onClick={pay}
              className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              I&apos;ve paid {formatCurrency(tax.outstanding)}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setValue(final.amount.toFixed(2));
              setEditing(true);
            }}
            className="rounded-xl bg-secondary px-4 py-2.5 text-sm font-medium"
          >
            Change
          </button>
        </div>
      )}
      {error ? (
        <div role="alert" className="mt-2 text-xs text-red-400">
          {error}
        </div>
      ) : null}
    </div>
  );
}
