"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, History as HistoryIcon, SlidersHorizontal, Star } from "lucide-react";
import { HISTORY_STATUS_FILTERS, useTransactions } from "@/context/TransactionContext";
import { formatDateDash } from "@/lib/format";
import { BackButton } from "@/components/ui/BackButton";
import { OrderCard } from "@/components/transaction/OrderCard";
import { EmptyState } from "@/components/common/EmptyState";
import { OrderListPageSkeleton } from "@/components/ui/Skeleton";
import { RateOrderModal } from "@/components/transaction/RateOrderModal";

export default function HistoryPage() {
  const { ongoing, completed, refunded, cancelled, hydrated } = useTransactions();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [ratingOrder, setRatingOrder] = useState(null);

  // order selesai + order yang di-refund + order yang dibatalkan;
  // urut berdasarkan waktu terakhir kali order masuk ke history (archivedAt, fallback createdAt)
  const history = useMemo(
    () =>
      [...completed, ...refunded, ...cancelled].sort(
        (a, b) =>
          new Date(b.archivedAt || b.createdAt || 0) - new Date(a.archivedAt || a.createdAt || 0),
      ),
    [completed, refunded, cancelled],
  );

  // order completed yang dananya sudah dilepas ke seller dan masih punya barang belum dirating
  const waitingRating = useMemo(() => completed.filter((tx) => tx.needsRating).length, [completed]);

  const statusCounts = useMemo(
    () => ({
      "": history.length,
      waiting_rating: waitingRating,
      completed: completed.length,
      refunded: refunded.length,
      cancelled: cancelled.length,
    }),
    [history.length, waitingRating, completed.length, refunded.length, cancelled.length],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((tx) => {
      if (statusFilter === "waiting_rating" && !tx.needsRating) return false;
      if (statusFilter && statusFilter !== "waiting_rating" && tx.status !== statusFilter) return false;
      if (!q) return true;

      const archiveDateText = formatDateDash(tx.archivedAt || tx.createdAt).toLowerCase();
      const createdDateText = formatDateDash(tx.createdAt).toLowerCase();
      return (
        (tx.code ?? tx.id).toLowerCase().includes(q) ||
        tx.items.some((it) => it.name?.toLowerCase().includes(q)) ||
        archiveDateText.includes(q) ||
        createdDateText.includes(q)
      );
    });
  }, [history, statusFilter, query]);

  const activeFilterLabel =
    HISTORY_STATUS_FILTERS.find((opt) => opt.value === statusFilter)?.label || statusFilter;

  if (!hydrated) return <OrderListPageSkeleton />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 lg:px-8">
      <BackButton />

      <div className="mb-5 mt-1 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-seal-soft text-seal-dark">
            <HistoryIcon size={18} />
          </div>
          <h1 className="font-display text-xl font-semibold text-ink">Order History</h1>
        </div>
        {ongoing.length > 0 && (
          <Link href="/transaction" className="text-sm font-medium text-seal hover:underline">
            View ongoing orders
          </Link>
        )}
      </div>

      {history.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon size={26} />}
          title="No completed orders yet"
          description="Orders you've confirmed as received will be archived here."
          actionLabel="Start shopping"
          actionHref="/"
        />
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by order ID, product name, or date"
                className="input-field pl-10"
              />
            </div>

            <div className="relative w-full sm:w-64">
              <SlidersHorizontal
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
              />
              <select
                aria-label="Filter order history by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input-field bg-surface pl-10 text-sm"
              >
                {HISTORY_STATUS_FILTERS.map((opt) => (
                  <option key={opt.value || "all"} value={opt.value}>
                    {opt.label} ({statusCounts[opt.value] || 0})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="mb-4 text-xs text-ink-soft">
            Showing <span className="font-semibold text-ink">{filtered.length}</span> of{" "}
            <span className="font-semibold text-ink">{history.length}</span> archived order
            {history.length > 1 ? "s" : ""}
          </p>

          {filtered.length === 0 ? (
            <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-ink-faint">
                <HistoryIcon size={24} />
              </div>
              <div>
                <p className="font-display text-base font-semibold text-ink">No matching orders</p>
                <p className="mt-1 text-sm text-ink-soft">
                  {query.trim() && statusFilter
                    ? `No "${activeFilterLabel}" orders match "${query.trim()}".`
                    : query.trim()
                      ? `No archived orders match "${query.trim()}".`
                      : `You don't have any orders with the "${activeFilterLabel}" status yet.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("");
                }}
                className="btn-secondary mt-1"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filtered.map((tx) => (
                <OrderCard
                  key={tx.id}
                  tx={tx}
                  variant="history"
                  footer={
                    tx.needsRating && (
                      <div className="flex items-center justify-between gap-3 border-t border-seal/15 bg-seal-soft/60 px-4 py-2.5 sm:px-5">
                        <p className="flex items-center gap-2 text-sm text-ink">
                          <Star size={15} className="shrink-0 fill-seal text-seal" />
                          {tx.unreviewedCount} item{tx.unreviewedCount > 1 ? "s" : ""} in this order waiting for your rating
                        </p>
                        <button
                          type="button"
                          onClick={() => setRatingOrder(tx)}
                          className="btn-primary shrink-0 !px-4 !py-1.5 text-xs"
                        >
                          Rate now
                        </button>
                      </div>
                    )
                  }
                />
              ))}
            </div>
          )}
        </>
      )}

      <RateOrderModal open={!!ratingOrder} order={ratingOrder} onClose={() => setRatingOrder(null)} />
    </div>
  );
}
