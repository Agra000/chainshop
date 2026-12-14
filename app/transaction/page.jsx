"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PackageSearch, SlidersHorizontal, Truck } from "lucide-react";
import { ONGOING_STATUS_FILTERS, useTransactions } from "@/context/TransactionContext";
import { BackButton } from "@/components/ui/BackButton";
import { OrderCard } from "@/components/transaction/OrderCard";
import { EmptyState } from "@/components/common/EmptyState";
import { OrderListPageSkeleton } from "@/components/ui/Skeleton";

export default function TransactionListPage() {
  const { ongoing, completed, refunded, cancelled, hydrated } = useTransactions();
  const [statusFilter, setStatusFilter] = useState("");

  const hasHistory = completed.length + refunded.length + cancelled.length > 0;

  const statusCounts = useMemo(() => {
    const counts = { "": ongoing.length };
    for (const tx of ongoing) {
      counts[tx.status] = (counts[tx.status] || 0) + 1;
    }
    return counts;
  }, [ongoing]);

  const visibleStatusFilters = useMemo(
    () => ONGOING_STATUS_FILTERS.filter((opt) => opt.value === "" || (statusCounts[opt.value] || 0) >= 1),
    [statusCounts],
  );

  // jika status yang sedang dipilih sudah tidak punya order setelah refresh, reset ke All statuses
  useEffect(() => {
    if (statusFilter && (statusCounts[statusFilter] || 0) < 1) {
      setStatusFilter("");
    }
  }, [statusFilter, statusCounts]);

  const filteredOngoing = useMemo(
    () => (statusFilter ? ongoing.filter((tx) => tx.status === statusFilter) : ongoing),
    [ongoing, statusFilter],
  );

  const activeFilterLabel =
    ONGOING_STATUS_FILTERS.find((opt) => opt.value === statusFilter)?.label || statusFilter;

  if (!hydrated) return <OrderListPageSkeleton />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 lg:px-8">
      <BackButton />

      <div className="mb-5 mt-1 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-seal-soft text-seal-dark">
            <Truck size={18} />
          </div>
          <h1 className="font-display text-xl font-semibold text-ink">My Transactions</h1>
        </div>
        {hasHistory && (
          <Link href="/history" className="text-sm font-medium text-seal hover:underline">
            View order history
          </Link>
        )}
      </div>

      {ongoing.length === 0 ? (
        <EmptyState
          icon={<PackageSearch size={26} />}
          title="No ongoing orders"
          description="Orders you pay for will show up here with live delivery tracking."
          actionLabel="Start shopping"
          actionHref="/"
        />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-ink-soft">
              Showing <span className="font-semibold text-ink">{filteredOngoing.length}</span> of{" "}
              <span className="font-semibold text-ink">{ongoing.length}</span> ongoing order
              {ongoing.length > 1 ? "s" : ""}
            </p>
            <div className="relative w-full sm:w-72">
              <SlidersHorizontal
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
              />
              <select
                aria-label="Filter ongoing orders by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input-field bg-surface pl-10 text-sm"
              >
                {visibleStatusFilters.map((opt) => (
                  <option key={opt.value || "all"} value={opt.value}>
                    {opt.label} ({statusCounts[opt.value] || 0})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredOngoing.length === 0 ? (
            <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-ink-faint">
                <PackageSearch size={24} />
              </div>
              <div>
                <p className="font-display text-base font-semibold text-ink">No matching orders</p>
                <p className="mt-1 text-sm text-ink-soft">
                  You don&apos;t have any ongoing orders with the &ldquo;{activeFilterLabel}&rdquo; status right now.
                </p>
              </div>
              <button type="button" onClick={() => setStatusFilter("")} className="btn-secondary mt-1">
                Show all orders
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredOngoing.map((tx) => (
                <OrderCard key={tx.id} tx={tx} ctaLabel="Track order" variant="transaction" />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
