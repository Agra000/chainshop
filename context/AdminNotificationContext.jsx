"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { refundService } from "@/services/RefundService";

// Satu sumber data untuk badge notifikasi refund admin (avatar navbar & dropdown Refund Arbitration).
const POLL_MS = 30_000;
const MIN_AUTO_REFRESH_MS = 3_000;

const EMPTY = { pendingRefunds: 0, total: 0 };

const AdminNotificationContext = createContext(null);

export function AdminNotificationProvider({ children }) {
  const { user, isAdmin, hydrated } = useAuth();
  const adminUserId = isAdmin && user?.userId ? user.userId : null;
  const pathname = usePathname();
  const [counts, setCounts] = useState(EMPTY);
  const requestId = useRef(0);
  const lastFetchedAt = useRef(0);

  const refreshAdminNotifications = useCallback(
    async (force = true) => {
      if (!adminUserId) {
        lastFetchedAt.current = 0;
        setCounts(EMPTY);
        return EMPTY;
      }
      const now = Date.now();
      if (!force && now - lastFetchedAt.current < MIN_AUTO_REFRESH_MS) {
        return null;
      }
      lastFetchedAt.current = now;
      const id = ++requestId.current;
      try {
        const res = await refundService.AdminNotifications(adminUserId);
        if (!res?.status || id !== requestId.current) return null; // abaikan respons lama
        const pendingRefunds = res.pendingRefunds ?? res.total ?? 0;
        const next = { pendingRefunds, total: pendingRefunds };
        setCounts(next);
        return next;
      } catch (error) {
        return null; // biarkan angka terakhir; dicoba lagi di polling berikutnya
      }
    },
    [adminUserId],
  );

  // muat saat login sebagai admin + setiap pindah halaman (dibatasi cooldown singkat agar tidak dobel)
  useEffect(() => {
    if (!hydrated) return;
    refreshAdminNotifications(false);
  }, [hydrated, refreshAdminNotifications, pathname]);

  // polling berkala + muat ulang saat tab kembali terlihat (tanpa window.focus agar pop-up MetaMask tidak memicu spam)
  useEffect(() => {
    if (!adminUserId) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refreshAdminNotifications(false);
    }, POLL_MS);
    function onVisible() {
      if (document.visibilityState === "visible") refreshAdminNotifications(false);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [adminUserId, refreshAdminNotifications]);

  return (
    <AdminNotificationContext.Provider value={{ ...counts, refreshAdminNotifications }}>
      {children}
    </AdminNotificationContext.Provider>
  );
}

export function useAdminNotifications() {
  const ctx = useContext(AdminNotificationContext);
  if (!ctx) throw new Error("useAdminNotifications must be used within AdminNotificationProvider");
  return ctx;
}
