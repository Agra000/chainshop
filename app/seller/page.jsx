"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Store,
  MapPin,
  Wallet,
  PackagePlus,
  BarChart3,
  ShieldCheck,
  Edit3,
  Trash2,
  Boxes,
  Eye,
  Star,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { BackButton } from "@/components/ui/BackButton";
import { EmptyState } from "@/components/common/EmptyState";
import { SellerDashboardSkeleton } from "@/components/ui/Skeleton";
import { shortenAddress, formatDate, formatUSDT } from "@/lib/format";
import { sellerservice } from "@/services/SellerService";
import DeleteStoreModal from "@/components/seller/DeleteStoreModal";
import { mapProduct } from "@/data/products";
import { getApiErrorMessage } from "@/lib/axios";
import { toast } from "@/lib/toast";
import { CountBadge } from "@/components/common/CountBadge";
import { useSellerNotifications } from "@/context/SellerNotificationContext";
import { PendingLink } from "@/components/ui/PendingLink";

export default function SellerDashboardPage() {
  const { user, deleteShop, hydrated } = useAuth();
  const { total: orderNotifCount } = useSellerNotifications();
  const router = useRouter();
  const [shop, setShop] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [deleteModal, setDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (!hydrated) return;

    // belum login / belum punya toko (storeId "" setelah info user dimuat) -> keluar
    if (user === null || user.storeId === "") {
      router.replace("/");
    }
  }, [hydrated, user, router]);

  useEffect(() => {
    if (!user?.storeId) return;

    async function loadData() {
      setLoadingData(true);
      try {
        const [info, dash] = await Promise.all([
          sellerservice.GetSellerInfo(user.storeId),
          sellerservice.GetSellerDashboard(user.storeId),
        ]);
        setShop(info);
        if (dash.status) setDashboard(dash);
      } finally {
        setLoadingData(false);
      }
    }

    loadData();
  }, [user?.storeId]);

  const myProducts = (dashboard?.products || []).map(mapProduct);
  // useEffect(() => {
  //   const fetchData = async () => {
  //     const res = await services.SellerService.GetSellerInfo(user.id);
  //     const data = await res.json();
  //     setShop(data);
  //   };
  //   fetchData();
  // }, []);

  const stats = [
    {
      label: "Products listed",
      value: String(myProducts.length),
      icon: PackagePlus,
    },
    {
      label: "Orders received",
      value: String(dashboard?.totalOrders ?? 0),
      icon: BarChart3,
      href: "/seller/orders",
      // order yang butuh perhatian seller (sama dengan badge di navbar & dropdown Toko Saya)
      badge: orderNotifCount,
    },
    {
      label: "Completed sales",
      value: String(dashboard?.completedOrders ?? 0),
      icon: ShieldCheck,
      href: "/seller/orders?status=completed",
    },
  ];

  async function handleDeleteConfirm() {
    setDeleting(true);
    try {
      const res = await deleteShop();
      if (res?.status) {
        setDeleteModal(false);
        router.replace("/");
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to delete store."));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 lg:px-8">
      <BackButton />
      <h1 className="mb-4 mt-1 font-display text-xl font-semibold text-ink">
        Seller Dashboard
      </h1>

      {!hydrated || loadingData ? (
        <SellerDashboardSkeleton />
      ) : (
      <div className="grid gap-5 md:grid-cols-[280px_1fr] md:items-start">
        {/* ── Shop identity card ── */}
        <div className="flex min-w-0 flex-col gap-3">
          <section className="card overflow-hidden">
            {/* shop banner / image */}
            {shop.shopImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={shop.shopImage}
                alt={shop.shopName}
                className="h-32 w-full object-cover"
              />
            ) : (
              <div className="flex h-24 w-full items-center justify-center bg-seal-soft">
                <Store size={32} className="text-seal-dark opacity-60" />
              </div>
            )}

            <div className="flex flex-col items-center gap-2.5 p-5 text-center">
              <p className="w-full break-words [overflow-wrap:anywhere] font-display text-base font-semibold text-ink">
                {shop.shopName}
              </p>

              {shop.shopDescription && (
                <p className="w-full break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-ink-soft">
                  {shop.shopDescription}
                </p>
              )}

              <div className="flex w-full flex-col gap-2 border-t border-border pt-3 text-left text-xs text-ink-soft">
                {shop.city && (
                  <span className="flex items-center gap-2">
                    <MapPin size={13} className="shrink-0 text-ink-faint" />
                    {shop.city}
                  </span>
                )}
                <span className="flex items-center gap-2">
                  <Wallet size={13} className="shrink-0 text-ink-faint" />
                  <span className="truncate font-mono text-signal-dark">
                    {shortenAddress(shop.payoutWallet, 8)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <ShieldCheck size={13} className="shrink-0 text-ledger" />
                  Seller since {formatDate(shop.registeredAt)}
                </span>
              </div>

              <PendingLink
                href="/seller/settings"
                variant="none"
                className="btn-secondary w-full !py-2 !text-xs"
              >
                {(pending) => (
                  <>
                    {pending ? <Loader2 size={13} className="animate-spin" /> : <Edit3 size={13} />}
                    Edit shop info
                  </>
                )}
              </PendingLink>
            </div>
          </section>

          {/* ── Danger zone ── */}
          <section className="card border-danger/20 p-4">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-danger">
              Danger zone
            </p>
            <p className="mb-3 text-xs text-ink-soft">
              Deleting your store is permanent. Your buyer account stays intact.
            </p>
            <button
              type="button"
              onClick={() => setDeleteModal(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger-soft py-2 text-sm font-medium text-danger transition-all duration-200 hover:border-danger hover:bg-danger hover:text-white active:scale-[0.97]"
            >
              <Trash2 size={15} />
              Delete store
            </button>
          </section>
        </div>

        {/* ── Stats + quick actions ── */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-3 gap-3">
            {stats.map(({ label, value, icon: Icon, href, badge }) => {
              const content = (
                <>
                  <CountBadge
                    count={badge}
                    label={`${badge} order${badge > 1 ? "s" : ""} need your attention`}
                    className="absolute -right-2 -top-2"
                  />
                  <Icon size={16} className="mb-2 text-ink-faint" />
                  <p className="font-display text-xl font-semibold text-ink">
                    {value}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-soft">{label}</p>
                </>
              );
              return href ? (
                <PendingLink key={label} href={href} spinnerSize={18} className="card px-4 py-3.5">
                  {content}
                </PendingLink>
              ) : (
                <div key={label} className="card px-4 py-3.5">
                  {content}
                </div>
              );
            })}
          </div>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-ink">
                Your products
              </h2>
              <PendingLink
                href="/seller/products/new"
                variant="none"
                className="btn-primary !px-4 !py-2 !text-xs"
              >
                {(pending) => (
                  <>
                    {pending ? <Loader2 size={14} className="animate-spin" /> : <PackagePlus size={14} />}
                    Add product
                  </>
                )}
              </PendingLink>
            </div>

            {myProducts.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<PackagePlus size={22} />}
                  title="No products yet"
                  description="List your first product so buyers can find your shop."
                  actionLabel="Add your first product"
                  actionHref="/seller/products/new"
                />
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-2.5">
                {myProducts.map((p) => (
                  <div
                    key={p.id}
                    className="relative flex items-center gap-3 rounded-xl border border-border p-3 transition-colors duration-150 hover:border-ink/15 hover:bg-paper/50"
                  >
                    {/* klik foto / nama -> halaman detail produk milik toko sendiri */}
                    {/* loading menutupi seluruh card (overlayOnParent), baik klik foto/nama maupun tombol Detail */}
                    <PendingLink
                      href={`/seller/products/${p.id}`}
                      overlayOnParent
                      overlayClassName="rounded-xl"
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.images?.[0]}
                        alt={p.name}
                        className="h-14 w-14 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {p.name}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {formatUSDT(p.price)} ·{" "}
                          <span className="inline-flex items-center gap-1">
                            <Boxes size={11} className="inline" />
                            {p.stock} in stock
                          </span>{" "}
                          ·{" "}
                          <span className="inline-flex items-center gap-1">
                            <Star size={11} className="inline fill-seal text-seal" />
                            {Number(p.rating || 0).toFixed(1)}
                          </span>
                        </p>
                      </div>
                    </PendingLink>
                    <PendingLink
                      href={`/seller/products/${p.id}`}
                      overlayOnParent
                      overlayClassName="rounded-xl"
                      className="btn-ghost hidden shrink-0 !px-3 !py-1.5 !text-xs sm:inline-flex"
                    >
                      <Eye size={13} />
                      Detail
                    </PendingLink>
                    {/* <Link
                      href={`/seller/products/${p.id}/edit`}
                      className="btn-secondary shrink-0 !px-3 !py-1.5 !text-xs"
                    >
                      <Edit3 size={13} />
                      Edit
                    </Link> */}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-ledger" />
              <div>
                <p className="text-sm font-medium text-ink">Escrow payouts</p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  When a buyer confirms delivery, the smart contract
                  automatically releases funds to{" "}
                  <span className="font-mono text-signal-dark">
                    {shortenAddress(shop.payoutWallet, 6)}
                  </span>
                  .
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
      )}

      <DeleteStoreModal
        shopName={shop.shopName}
        open={deleteModal}
        onClose={() => !deleting && setDeleteModal(false)}
        onConfirm={handleDeleteConfirm}
        deleting={deleting}
      />
    </div>
  );
}
