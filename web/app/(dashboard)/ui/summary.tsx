"use client";

import { useAccount } from "@/app/(dashboard)/providers/account-provider";
import { usePrices } from "@/app/(dashboard)/providers/prices-provider";
import Skeleton from "@/app/(dashboard)/ui/skeleton";
import { holdingsValueCents, STARTING_CASH_CENTS } from "@/lib/account";
import { formatGain, formatUsd } from "@/lib/format";

export default function Summary() {
  const { account } = useAccount();
  const prices = usePrices();

  // null until the account loads, or when we hold shares but don't have
  // their live prices yet.
  const holdingsCents = account
    ? holdingsValueCents(account, prices?.prices ?? {})
    : null;
  const valueCents =
    account && holdingsCents !== null
      ? account.cashCents + holdingsCents
      : null;
  const gainCents =
    valueCents === null ? null : valueCents - STARTING_CASH_CENTS;

  const gainColor =
    gainCents === null || gainCents === 0
      ? "text-gray-900"
      : gainCents > 0
        ? "text-emerald-700"
        : "text-red-700";

  return (
    <section
      aria-label="Account summary"
      className="flex flex-wrap items-end gap-x-6 gap-y-2 pb-4 pt-4 lg:gap-x-12 lg:pt-5"
    >
      <div className="w-full lg:w-auto">
        <div className="text-xs text-gray-600 lg:text-sm">Portfolio value</div>
        <div className="text-3xl font-bold tabular-nums lg:text-4xl">
          {valueCents === null ? (
            <Skeleton className="my-1 h-7 w-44 lg:h-8" />
          ) : (
            formatUsd(valueCents)
          )}
        </div>
      </div>
      <div className="flex w-full gap-6 lg:w-auto lg:gap-12">
        <div>
          <div className="text-xs text-gray-600 lg:text-sm">Cash</div>
          <div className="text-base font-semibold tabular-nums lg:text-2xl">
            {account ? (
              formatUsd(account.cashCents)
            ) : (
              <Skeleton className="my-1 h-4 w-24 lg:my-1.5 lg:h-5" />
            )}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-600 lg:text-sm">Total gain</div>
          <div
            className={`text-base font-semibold tabular-nums lg:text-2xl ${gainColor}`}
          >
            {gainCents === null ? (
              <Skeleton className="my-1 h-4 w-20 lg:my-1.5 lg:h-5" />
            ) : (
              formatGain(gainCents)
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
