"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, Scale, ShieldAlert, XCircle } from "lucide-react";
import { RefundDecisionModal } from "@/components/admin/RefundDecisionModal";
import { useAuth } from "@/context/AuthContext";
import { useAdminNotifications } from "@/context/AdminNotificationContext";
import { useSellerNotifications } from "@/context/SellerNotificationContext";
import { FINISHED_STATUSES, mapOrderDetail, toIsoDate } from "@/context/TransactionContext";
import { refundService } from "@/services/RefundService";
import {
  adminRefundOnchain,
  getChainErrorMessage,
  getOnchainOrder,
  getWallet,
  hasAdminRole,
} from "@/lib/blockchain";
import { formatDate, formatGasEstimate, formatUSDT, shortenAddress } from "@/lib/format";
import { BackButton } from "@/components/ui/BackButton";
import { EmptyState } from "@/components/common/EmptyState";
import { TxLink } from "@/components/common/TxLink";
import { InvoiceCard } from "@/components/invoice/InvoiceCard";
import { RefundHistory } from "@/components/transaction/RefundHistory";
import { EscrowCard } from "@/components/transaction/EscrowCard";
import { OrderDetailSkeleton } from "@/components/ui/Skeleton";
import { toast } from "@/lib/toast";

const POLL_MS = 10_000;

export default function AdminRefundDetailPage({ params }) {
  const { user, hydrated } = useAuth();
  const { refreshAdminNotifications } = useAdminNotifications();
  const { refreshSellerNotifications } = useSellerNotifications();
  const [refund, setRefund] = useState(null);
  const [order, setOrder] = useState(null);
  const [selectedRefundId, setSelectedRefundId] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [decision, setDecision] = useState(null); // "approve" | "reject" | null (modal)
  const [busy, setBusy] = useState("");
  const [step, setStep] = useState("");

  const requestIdRef = useRef(0);
  const knownOrderIdRef = useRef(null);
  const knownRefundIdsRef = useRef(new Set());
  const initializedSelectionRef = useRef(false);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!user?.userId) return;
      const reqId = ++requestIdRef.current;
      const res = await refundService.AdminDetail(user.userId, params.id);
      if (reqId !== requestIdRef.current) return;

      if (res.status) {
        const nextRefund = res.refund;
        const nextOrder = res.order ? mapOrderDetail(res.order) : null;
        const refunds = nextOrder?.refunds || [];
        const pendingInOrder =
          nextOrder?.status === "refund_requested"
            ? refunds.find((r) => r.status === "pending") || null
            : null;

        const isNewOrder = !nextOrder || knownOrderIdRef.current !== nextOrder.id;
        if (isNewOrder) {
          knownOrderIdRef.current = nextOrder?.id ?? null;
          knownRefundIdsRef.current = new Set(refunds.map((r) => r.id));
          initializedSelectionRef.current = false;
        }

        if (!initializedSelectionRef.current) {
          initializedSelectionRef.current = true;
          // Jika attempt di URL sudah selesai (mis. rejected) tapi order punya attempt baru yang pending,
          // langsung tampilkan attempt pending terbaru di card kiri tanpa pindah halaman.
          if (nextRefund?.status !== "pending" && pendingInOrder) {
            setSelectedRefundId(pendingInOrder.id);
          } else {
            setSelectedRefundId(nextRefund?.id ?? null);
          }
        } else if (pendingInOrder && !knownRefundIdsRef.current.has(pendingInOrder.id)) {
          // Attempt baru (Attempt #2 / #3) baru saja masuk saat admin masih berada di halaman ini.
          setSelectedRefundId(pendingInOrder.id);
          refreshAdminNotifications(true);
          if (silent) {
            toast.info(`Buyer submitted refund attempt #${pendingInOrder.attempt}.`);
          }
        }

        knownRefundIdsRef.current = new Set(refunds.map((r) => r.id));
        setRefund(nextRefund);
        setOrder(nextOrder);
      }
      setLoaded(true);
    },
    [user?.userId, params.id, refreshAdminNotifications],
  );

  useEffect(() => {
    initializedSelectionRef.current = false;
    setSelectedRefundId(null);
    setDecision(null);
  }, [params.id]);

  useEffect(() => {
    if (!hydrated) return;
    load().catch(() => setLoaded(true));
  }, [hydrated, load]);

  const isOrderOpen = !!order && !FINISHED_STATUSES.includes(order.status);

  // Deteksi attempt baru (Attempt #2 / #3) secara otomatis saat admin tetap di halaman ini
  // lewat polling ringan (10 detik) dan saat tab kembali aktif (tanpa window.focus agar popup MetaMask tidak memicu spam).
  useEffect(() => {
    if (!hydrated || !user?.userId || !isOrderOpen) return;

    function maybeRefresh() {
      if (document.visibilityState !== "visible") return;
      if (decision || busy) return;
      load({ silent: true }).catch(() => {});
    }

    const timer = setInterval(maybeRefresh, POLL_MS);
    document.addEventListener("visibilitychange", maybeRefresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", maybeRefresh);
    };
  }, [hydrated, user?.userId, isOrderOpen, decision, busy, load]);

  const activeRefund =
    (selectedRefundId && order?.refunds?.find((r) => r.id === selectedRefundId)) ||
    (refund && order?.refunds?.find((r) => r.id === refund.id)) ||
    refund;

  // dipanggil dari RefundDecisionModal
  async function decide(note) {
    if (!activeRefund) return;
    const approve = decision === "approve";
    const verb = decision;
    // hanya approve refund "barang tak sampai" yang memindahkan dana onchain; sisanya off-chain tanpa gas
    const needsChain = approve && activeRefund.notDelivered;

    setBusy(verb);
    try {
      let txHash = null;
      if (needsChain) {
        setStep("Checking admin wallet…");
        const { account } = await getWallet();
        if (!(await hasAdminRole(account))) {
          throw new Error(`Wallet ${shortenAddress(account)} does not have ADMIN_ROLE in the escrow contract.`);
        }

        const order_ = await getOnchainOrder(order.onchainOrderId).catch(() => null);
        if (order_?.statusName === "Refunded") {
          // refund sudah terkirim sebelumnya, tinggal simpan keputusan (backend memverifikasi state onchain)
          txHash = null;
        } else {
          setStep("Confirm the refund in MetaMask…");
          const onchain = await adminRefundOnchain(order.onchainOrderId);
          txHash = onchain.txHash;
        }
      }

      setStep("Saving decision…");
      const res = await refundService.AdminDecide(user.userId, activeRefund.id, {
        approve,
        note: note || null,
        txHash,
      });
      if (!res.status) throw new Error(res.message);

      toast.success(res.message);
      setDecision(null);
      await load();
      refreshAdminNotifications(true);
      refreshSellerNotifications(true);
    } catch (error) {
      toast.error(getChainErrorMessage(error, "Failed to submit decision."));
    } finally {
      setBusy("");
      setStep("");
    }
  }

  if (!hydrated || !loaded) return <OrderDetailSkeleton />;

  if (!activeRefund || !order) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 lg:px-8">
        <BackButton fallbackHref="/admin/refunds" />
        <div className="mt-3">
          <EmptyState
            icon={<Scale size={26} />}
            title="Refund request not found"
            actionLabel="Back to list"
            actionHref="/admin/refunds"
          />
        </div>
      </div>
    );
  }

  const invoiceMatches =
    !!order.invoiceTxHash && activeRefund.invoiceTxHash?.toLowerCase() === order.invoiceTxHash.toLowerCase();
  const pending = activeRefund.status === "pending" && order.status === "refund_requested";
  const otherPendingAttempt =
    !pending && order.status === "refund_requested"
      ? (order.refunds || []).find((r) => r.status === "pending" && r.id !== activeRefund.id) || null
      : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 lg:px-8">
      <BackButton fallbackHref="/admin/refunds" />
      <div className="mb-5 mt-1">
        <h1 className="font-display text-xl font-semibold text-ink">
          Refund #{activeRefund.attempt} · {order.code}
        </h1>
        <p className="break-words [overflow-wrap:anywhere] text-sm text-ink-faint">
          {order.buyerName} → {order.shopName} · requested {formatDate(toIsoDate(activeRefund.createdAt))}
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 md:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-base font-semibold text-ink">Buyer&apos;s request</h2>
            {activeRefund.notDelivered && (
              <p className="mt-2 rounded-lg bg-signal-soft px-3 py-2 text-xs text-signal-dark">
                Package not delivered 7 days after shipping. If approved, the refund is paid immediately (no return).
              </p>
            )}
            <p className="mt-3 whitespace-pre-line break-words [overflow-wrap:anywhere] text-sm text-ink">
              {activeRefund.reason}
            </p>
            {activeRefund.photoUrl && (
              <a href={activeRefund.photoUrl} target="_blank" rel="noreferrer" className="mt-3 block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={activeRefund.photoUrl} alt="Refund evidence" className="max-h-64 w-full rounded-xl border border-border object-cover" />
              </a>
            )}

            <dl className="mt-4 flex flex-col gap-2 border-t border-border pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-faint">Invoice tx (from buyer)</dt>
                <dd className="flex items-center gap-1.5">
                  <TxLink hash={activeRefund.invoiceTxHash} chars={5} />
                  {invoiceMatches ? (
                    <CheckCircle2 size={14} className="text-ledger" />
                  ) : (
                    <XCircle size={14} className="text-danger" />
                  )}
                </dd>
              </div>
              {activeRefund.requestTxHash && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-faint">Request tx</dt>
                  <dd>
                    <TxLink hash={activeRefund.requestTxHash} chars={5} />
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-faint">Courier / tracking</dt>
                <dd className="text-ink">
                  {order.courier.name} · <span className="font-mono">{order.courier.trackingNumber}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-faint">Delivered</dt>
                <dd className="text-ink">{formatDate(order.deliveredAt)}</dd>
              </div>
            </dl>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
              <Scale size={17} className="text-ink-soft" />
              Decision
            </h2>
            <dl className="mt-3 flex flex-col gap-1.5 text-xs">
              <div className="flex justify-between text-ink-soft">
                <dt>Refund to buyer (items + shipping)</dt>
                <dd className="font-medium text-ink">{formatUSDT(order.itemsTotal + order.shippingFee)}</dd>
              </div>
              <div className="flex justify-between text-ink-soft">
                <dt>Gas estimate (stays with seller)</dt>
                <dd>{formatGasEstimate(order.gasFee)}</dd>
              </div>
            </dl>

            {pending ? (
              <>
                <ul className="mt-3 list-disc pl-5 text-xs text-ink-soft">
                  <li>
                    <strong>Approve</strong>:{" "}
                    {activeRefund.notDelivered
                      ? "refund is paid to the buyer right away."
                      : "the buyer must ship the item back within 3 days; the refund is paid when the seller confirms (or automatically 3 days after the return arrives)."}
                  </li>
                  <li>
                    <strong>Reject</strong>: the order continues and the buyer&apos;s timer resumes from the remaining time.
                    The buyer can request again ({order.refundCount}/{order.maxRefundRequests} used).
                  </li>
                </ul>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => setDecision("reject")} disabled={!!busy} className="btn-secondary flex-1">
                    {busy === "reject" ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
                    Reject
                  </button>
                  <button type="button" onClick={() => setDecision("approve")} disabled={!!busy} className="btn-primary flex-1">
                    {busy === "approve" ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    Approve
                  </button>
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-[11px] text-ink-faint">
                  <ShieldAlert size={12} className="mt-0.5 shrink-0" />
                  {activeRefund.notDelivered
                    ? "Approving pays the refund on-chain: use the MetaMask wallet that has ADMIN_ROLE in the escrow contract."
                    : "Approve and reject are recorded off-chain, no MetaMask transaction needed."}
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 rounded-lg bg-paper/70 px-3 py-2 text-xs text-ink-soft">
                  Status: <span className="font-medium text-ink">{activeRefund.status}</span>
                  {activeRefund.adminNote ? ` · ${activeRefund.adminNote}` : ""}
                  {activeRefund.decisionTxHash && (
                    <>
                      {" "}
                      · <TxLink hash={activeRefund.decisionTxHash} chars={4} />
                    </>
                  )}
                </p>
                {otherPendingAttempt && (
                  <div className="mt-3 rounded-xl border border-signal/30 bg-signal-soft p-3 text-xs text-signal-dark">
                    <p>
                      Buyer submitted a newer refund request (<strong>Attempt #{otherPendingAttempt.attempt}</strong>)
                      that is waiting for your decision.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedRefundId(otherPendingAttempt.id)}
                      className="btn-primary mt-2.5 w-full"
                    >
                      Review Attempt #{otherPendingAttempt.attempt}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <InvoiceCard tx={order} />
          <RefundHistory
            refunds={order.refunds}
            max={order.maxRefundRequests}
            activeId={activeRefund.id}
            onSelect={(r) => setSelectedRefundId(r.id)}
          />
          <EscrowCard tx={order} viewer="admin" />
        </div>
      </div>

      <RefundDecisionModal
        open={!!decision}
        mode={decision}
        onClose={() => setDecision(null)}
        onConfirm={decide}
        order={order}
        refund={activeRefund}
        processing={!!busy}
        step={step}
      />
    </div>
  );
}
