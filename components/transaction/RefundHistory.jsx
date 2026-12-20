import { ArrowRight } from "lucide-react";
import { formatDate } from "@/lib/format";
import { TxLink } from "@/components/common/TxLink";

const STATUS_STYLE = {
  pending: "bg-signal-soft text-signal-dark",
  approved: "bg-ledger-soft text-ledger-dark",
  refunded: "bg-ledger-soft text-ledger-dark",
  rejected: "bg-danger-soft text-danger",
  expired: "bg-paper text-ink-soft",
};

const STATUS_TEXT = {
  pending: "Waiting for admin",
  approved: "Approved",
  refunded: "Refunded",
  rejected: "Rejected",
  expired: "Expired (return not shipped)",
};

export function RefundHistory({ refunds, max = 3, activeId = null, onSelect = null }) {
  if (!refunds?.length) return null;
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="font-display text-base font-semibold text-ink">
        Refund requests ({refunds.length}/{max})
      </h2>
      <ul className="mt-3 flex flex-col gap-3">
        {refunds.map((r) => {
          const isActive = !!activeId && r.id === activeId;
          const canSelect = typeof onSelect === "function" && !isActive;

          return (
            <li
              key={r.id}
              className={`rounded-xl border p-3 text-xs transition-colors ${
                isActive ? "border-ink/40 bg-paper/60" : "border-border"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="flex min-w-0 flex-wrap items-center gap-1.5 font-medium text-ink">
                  <span>Attempt #{r.attempt}</span>
                  {r.notDelivered && <span className="font-normal text-ink-faint">· package not delivered</span>}
                  {isActive && (
                    <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-white">
                      Viewing
                    </span>
                  )}
                </p>
                <span className={`chip shrink-0 whitespace-nowrap ${STATUS_STYLE[r.status] || "bg-paper text-ink-soft"}`}>
                  {STATUS_TEXT[r.status] || r.status}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-line break-words [overflow-wrap:anywhere] text-ink-soft">{r.reason}</p>
              {r.photoUrl && (
                <a href={r.photoUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-seal hover:underline">
                  View photo evidence
                </a>
              )}
              {r.adminNote && <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-ink">Admin: {r.adminNote}</p>}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-ink-faint">
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <span>{formatDate(r.createdAt)}</span>
                  {r.requestTxHash && (
                    <span>
                      Request tx <TxLink hash={r.requestTxHash} chars={4} />
                    </span>
                  )}
                  {r.decisionTxHash && (
                    <span>
                      Refund tx <TxLink hash={r.decisionTxHash} chars={4} />
                    </span>
                  )}
                </div>
                {canSelect && (
                  <button
                    type="button"
                    onClick={() => onSelect(r)}
                    className={`inline-flex items-center gap-1 font-medium transition-colors hover:underline ${
                      r.status === "pending" ? "text-seal" : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {r.status === "pending" ? `Review attempt #${r.attempt}` : `View attempt #${r.attempt}`}
                    <ArrowRight size={12} />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
