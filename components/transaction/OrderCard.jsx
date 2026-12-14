import Image from "next/image";
import { Calendar, ChevronRight } from "lucide-react";
import { formatDate, formatDateDash, formatUSDT } from "@/lib/format";
import { ORDER_STAGES } from "@/context/TransactionContext";
import { PendingLink } from "@/components/ui/PendingLink";

const STATUS_STYLE = {
  0: "bg-seal-soft text-seal-dark",
  1: "bg-seal-soft text-seal-dark",
  2: "bg-signal-soft text-signal-dark",
  3: "bg-signal-soft text-signal-dark",
  4: "bg-ledger-soft text-ledger-dark",
  5: "bg-ledger-soft text-ledger-dark",
};

const FINAL_STATUS_STYLE = {
  completed: "bg-ledger-soft text-ledger-dark",
  refunded: "bg-signal-soft text-signal-dark",
  cancelled: "bg-danger-soft text-danger",
};

const HISTORY_ACCENT = {
  completed: "border-l-ledger",
  refunded: "border-l-signal",
  cancelled: "border-l-danger",
};

const HISTORY_DATE_PREFIX = {
  completed: "Completed",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

const CARD_HOVER = "transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-ink/10 hover:shadow-md";

/**
 * `footer` (opsional) dirender DI DALAM kartu, di bawah isi order, tapi di luar link
 * (tombol tidak boleh berada di dalam <a>). Dipakai untuk bar rating di Order History.
 * `variant`: "transaction" (default, order aktif) | "history" (order arsip dengan pembeda visual).
 */
export function OrderCard({ tx, ctaLabel = "View details", href, footer, variant = "transaction" }) {
  const visibleThumbs = tx.items.slice(0, 3);
  const extraCount = tx.items.length - visibleThumbs.length;
  const statusLabel = tx.statusLabel ?? ORDER_STAGES[tx.stageIndex];
  const chipStyle = FINAL_STATUS_STYLE[tx.status] ?? STATUS_STYLE[tx.stageIndex];
  const link = href ?? `/transaction/${tx.id}`;
  const isHistory = variant === "history";

  const firstProductName = tx.items[0]?.name && tx.items[0].name !== tx.code ? tx.items[0].name : null;
  const otherItemsCount = Math.max(0, tx.items.length - 1);
  const historyDate = tx.archivedAt || tx.createdAt;
  const historyPrefix = HISTORY_DATE_PREFIX[tx.status] ?? "Archived";
  const historyAccent = tx.needsRating ? "border-l-seal" : HISTORY_ACCENT[tx.status] ?? "border-l-border";

  const thumbsRow = (
    <div className="flex items-center gap-3">
      <div className="flex shrink-0 items-center gap-2">
        {visibleThumbs.map((item, i) => (
          <div key={i} className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-paper">
            {item.image && (
              <Image src={item.image} alt={item.name} fill sizes="56px" className="object-cover" />
            )}
          </div>
        ))}
        {extraCount > 0 && (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-paper text-xs font-medium text-ink-soft">
            +{extraCount}
          </div>
        )}
      </div>

      {firstProductName && (
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{firstProductName}</p>
          {otherItemsCount > 0 && (
            <p className="mt-0.5 text-xs text-ink-faint">
              +{otherItemsCount} more item{otherItemsCount > 1 ? "s" : ""}
            </p>
          )}
        </div>
      )}
    </div>
  );

  const summaryFooter = (
    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
      <div className="shrink-0">
        <p className="text-xs text-ink-faint">Total payment</p>
        <p className="font-display text-base font-semibold text-ink">{formatUSDT(tx.total)}</p>
      </div>
      <span className="flex min-w-0 items-center gap-1 text-sm font-medium text-seal">
        <span className="truncate">{ctaLabel}</span>
        <ChevronRight size={16} className="shrink-0" />
      </span>
    </div>
  );

  if (isHistory) {
    const historyBody = (
      <>
        {/* Header arsip bernuansa paper: 2 baris sejajar kiri-kanan, font normal */}
        <div className="flex flex-col gap-1.5 border-b border-border bg-paper/70 px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-xs text-ink-soft">{tx.code ?? tx.id}</p>
            <span className={`chip shrink-0 whitespace-nowrap ${chipStyle}`}>{statusLabel}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-ink-faint">
            <p>
              Ordered <span className="font-semibold text-ink">{formatDate(tx.createdAt)}</span>
            </p>
            <span className="inline-flex items-center gap-1">
              <Calendar size={12} className="shrink-0" />
              <span>
                {historyPrefix}{" "}
                <span className="font-semibold text-ink">{formatDateDash(historyDate)}</span>
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 p-4 sm:p-5">
          {thumbsRow}
          {summaryFooter}
        </div>
      </>
    );

    if (!footer) {
      return (
        <PendingLink
          href={link}
          className={`flex flex-col overflow-hidden rounded-2xl border border-border border-l-4 ${historyAccent} bg-surface ${CARD_HOVER}`}
        >
          {historyBody}
        </PendingLink>
      );
    }

    return (
      <div
        className={`relative overflow-hidden rounded-2xl border border-border border-l-4 ${historyAccent} bg-surface ${CARD_HOVER}`}
      >
        {/* overlay loading menutupi seluruh kartu termasuk footer */}
        <PendingLink href={link} overlayOnParent className="flex flex-col">
          {historyBody}
        </PendingLink>
        {footer}
      </div>
    );
  }

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-ink-faint">{tx.code ?? tx.id}</p>
          <p className="mt-0.5 text-xs font-semibold text-ink">{formatDate(tx.createdAt)}</p>
        </div>
        <span className={`chip shrink-0 whitespace-nowrap ${chipStyle}`}>{statusLabel}</span>
      </div>

      {thumbsRow}
      {summaryFooter}
    </>
  );

  if (!footer) {
    return (
      <PendingLink
        href={link}
        className={`flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-5 ${CARD_HOVER}`}
      >
        {body}
      </PendingLink>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-border bg-surface ${CARD_HOVER}`}>
      {/* overlay loading menutupi seluruh kartu termasuk footer */}
      <PendingLink href={link} overlayOnParent className="flex flex-col gap-3 p-4 sm:p-5">
        {body}
      </PendingLink>
      {footer}
    </div>
  );
}
