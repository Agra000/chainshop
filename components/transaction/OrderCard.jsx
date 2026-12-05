import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { formatDate, formatUSDT } from "@/lib/format";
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

const CARD_HOVER = "transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-ink/10 hover:shadow-md";

/**
 * `footer` (opsional) dirender DI DALAM kartu, di bawah isi order, tapi di luar link
 * (tombol tidak boleh berada di dalam <a>). Dipakai untuk bar rating di Order History.
 */
export function OrderCard({ tx, ctaLabel = "View details", href, footer }) {
  const visibleThumbs = tx.items.slice(0, 3);
  const extraCount = tx.items.length - visibleThumbs.length;
  const statusLabel = tx.statusLabel ?? ORDER_STAGES[tx.stageIndex];
  const link = href ?? `/transaction/${tx.id}`;

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-ink-faint">{tx.code ?? tx.id}</p>
          <p className="text-xs text-ink-faint">{formatDate(tx.createdAt)}</p>
        </div>
        <span className={`chip shrink-0 whitespace-nowrap ${STATUS_STYLE[tx.stageIndex]}`}>{statusLabel}</span>
      </div>

      <div className="flex items-center gap-2">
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
