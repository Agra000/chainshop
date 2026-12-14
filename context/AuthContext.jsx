"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AUTH_QUERY, NEXT_QUERY, requiresLogin, safeNextPath } from "@/lib/routes";
import { authService } from "@/services/AuthService";
import { sellerservice } from "@/services/SellerService";
import { getApiErrorMessage } from "@/lib/axios";
import {
  clearRoleCookie,
  clearStoreCookie,
  clearToken,
  setRoleCookie,
  setStoreCookie,
  getTokenUserId,
  isTokenValid,
  setToken,
  SESSION_EXPIRED_EVENT,
} from "@/lib/session";
import { toast } from "@/lib/toast";

const AuthContext = createContext(null);
const STORAGE_KEY = "chainshop_user";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const loggedOutRef = useRef(false);

  // modal login/signup global: bisa dibuka dari mana saja (tombol Buy now, Add to cart, middleware redirect)
  const [authMode, setAuthMode] = useState(null); // "login" | "signup" | null
  const pendingNextRef = useRef(null);

  const openAuth = useCallback((mode = "login", next = null) => {
    pendingNextRef.current = safeNextPath(next);
    setAuthMode(mode);
  }, []);

  const closeAuth = useCallback(() => {
    pendingNextRef.current = null;
    setAuthMode(null);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    clearStoreCookie();
    clearRoleCookie();
    loggedOutRef.current = true;
    setUser(null);
    // buang cache halaman di router supaya halaman yang butuh login tidak bisa dibuka lagi dari cache
    router.refresh();
  }, [router]);

  async function getUserInfo(userId = user?.userId) {
    try {
      if (userId) {
        setIsLoading(true);
        const res = await authService.GetUserInfo(userId);
        if (!res.status) return res;

        setUser((prev) => ({
          ...prev,
          userId,
          name: res.username || "User",
          email: res.email,
          phone: res.phone,
          city: res.city,
          authMethod: res.authMethod,
          joinedAt: res.joinedAt || prev?.joinedAt || new Date().toISOString(),
          storeId: res.storeId,
          storeName: res.storeName,
          walletAddress: res.walletAddress,
          role: res.role || "user",
        }));
        return res;
      } else {
        return;
      }
    } catch (error) {
      console.error("GetUserInfo error:", error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (hydrated && user?.userId) {
      getUserInfo().catch(() => {});
    }
  }, [hydrated, user?.userId]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const stored = raw ? JSON.parse(raw) : null;
      // user hanya dianggap login jika JWT di cookie masih valid & milik user yang sama
      if (stored && isTokenValid() && getTokenUserId() === stored.userId) {
        setUser(stored);
      } else {
        clearToken();
      }
    } catch (e) {
      // ignore corrupted storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (user) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      // ignore write failures (e.g. private browsing)
    }
  }, [user, hydrated]);

  // Penjaga di sisi client: middleware hanya jalan saat request ke server, sedangkan halaman yang sudah
  // pernah dibuka bisa disajikan dari cache router (mis. setelah logout lalu tekan Back). Jadi setiap
  // pindah halaman / status login berubah, cek lagi aksesnya di sini.
  useEffect(() => {
    if (!hydrated || user || !requiresLogin(pathname)) return;
    if (loggedOutRef.current) {
      loggedOutRef.current = false;
      router.replace("/");
      return;
    }
    const params = new URLSearchParams({ [AUTH_QUERY]: "login", [NEXT_QUERY]: pathname });
    router.replace(`/?${params.toString()}`);
  }, [hydrated, user, pathname, router]);

  // token expired / 401 dari backend -> logout otomatis
  useEffect(() => {
    function handleExpired() {
      clearStoreCookie();
      clearRoleCookie();
      setUser(null);
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
  }, []);

  // Pantau status akun MetaMask: jika akun di-disconnect, MetaMask di-lock, atau
  // akun aktif diganti ke wallet lain, langsung auto-logout dari web.
  useEffect(() => {
    const activeWallet = user?.walletAddress?.toLowerCase();
    if (!hydrated || !activeWallet) return;
    const ethereum = typeof window !== "undefined" ? window.ethereum : undefined;
    if (!ethereum?.request) return;

    let handled = false;

    function triggerWalletLogout(message) {
      if (handled) return;
      handled = true;
      logout();
      toast.info(message);
    }

    function evaluateAccounts(accounts) {
      if (!Array.isArray(accounts) || accounts.length === 0) {
        triggerWalletLogout("MetaMask wallet disconnected. You have been logged out.");
        return;
      }
      const current = accounts[0]?.toLowerCase();
      if (current !== activeWallet) {
        triggerWalletLogout("MetaMask account changed. Please reconnect your wallet.");
      }
    }

    async function verifyConnectedAccount() {
      if (handled) return;
      try {
        const accounts = await ethereum.request({ method: "eth_accounts" });
        if (!handled) evaluateAccounts(accounts);
      } catch (error) {
        // abaikan error sementara dari provider/ekstensi
      }
    }

    function handleAccountsChanged(accounts) {
      evaluateAccounts(accounts);
    }

    function handleVisibilityOrFocus() {
      if (document.visibilityState === "visible") {
        verifyConnectedAccount();
      }
    }

    // Cek langsung saat halaman dimuat (antisipasi user disconnect saat tab tertutup/refresh)
    verifyConnectedAccount();

    ethereum.on?.("accountsChanged", handleAccountsChanged);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      handled = true;
      ethereum.removeListener?.("accountsChanged", handleAccountsChanged);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [hydrated, user?.walletAddress, logout]);

  function startSession(res) {
    setToken(res.token, res.expiresAt);
    setUser({
      userId: res.userId,
      email: res.email,
      walletAddress: res.walletAddress,
      joinedAt: new Date().toISOString(),
    });

    // lanjut ke halaman yang tadi diminta sebelum diminta login (mis. /cart, /payment)
    const next = pendingNextRef.current;
    pendingNextRef.current = null;
    loggedOutRef.current = false;
    setAuthMode(null);
    router.refresh();
    if (next) router.push(next);
  }

  // 1. Fungsi Login Berbasis Email / Auth Biasa
  // mode "signup" akan register dulu, lalu langsung login
  async function login({ email, password, name, mode = "login" }) {
    try {
      setIsLoading(true);

      const payload = {
        email: email?.trim(),
        password: password ?? "", // jika backend menggunakan password
        name: name?.trim() || "ChainShop User",
      };

      if (mode === "signup") {
        const reg = await authService.register(payload);
        if (!reg.status) {
          toast.error(reg.message);
          return reg;
        }
      }

      // Tembak ke API login backend
      const res = await authService.login(payload);
      if (!res.status) {
        toast.error(res.message);
        return res;
      }

      // Simpan session (JWT) + user dari database ke state
      startSession(res);

      return res;
    } catch (error) {
      console.error("Email login error:", error);
      toast.error(getApiErrorMessage(error, "Failed to log in."));
      throw error;
    } finally {
      setIsLoading(false);
    }
  }

  // 2. Fungsi Login Berbasis MetaMask Wallet
  async function loginWithWallet() {
    if (typeof window.ethereum === "undefined") {
      toast.error("MetaMask not detected. Please install the MetaMask browser extension first.");
      return;
    }

    try {
      setIsLoading(true);

      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      const walletAddress = accounts[0];

      const payload = {
        walletAddress: walletAddress,
      };

      const res = await authService.loginWithWallet(payload);

      if (res.status === true) {
        startSession({ ...res, walletAddress });
      } else {
        toast.error(res.message);
      }

      return res;
    } catch (error) {
      console.error("Wallet login error:", error);
      toast.error(getApiErrorMessage(error, "Failed to connect wallet."));
      throw error;
    } finally {
      setIsLoading(false);
    }
  }

  // update profile ke backend (name, email, phone, city)
  async function updateProfile(partial) {
    if (!user) return;
    try {
      const res = await authService.UpdateProfile(user.userId, {
        name: partial.name ?? user.name,
        email: partial.email ?? user.email,
        phone: partial.phone ?? user.phone,
        city: partial.city ?? user.city,
      });
      if (!res.status) {
        toast.error(res.message);
        return res;
      }
      await getUserInfo();
      return res;
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to save profile."));
      throw error;
    }
  }

  /**
   * Register the current user as a seller.
   * `shopData` shape: { shopName, image, shopDescription, city, payoutWalletAddress }
   */
  async function registerSeller(shopData) {
    const res = await sellerservice.becomeSeller(user.userId, shopData);
    if (res.status) await getUserInfo();
    return res;
  }

  /**
   * Re-fetch shop info after the seller edits it.
   */
  async function updateShop() {
    return getUserInfo();
  }

  /**
   * Permanently delete the seller's shop, reverting the user back to a
   * regular buyer. Equivalent to "unregister seller".
   */
  async function deleteShop() {
    if (!user?.storeId) return;
    const res = await sellerservice.DeleteStore(user.storeId);
    if (!res.status) {
      toast.error(res.message);
      return res;
    }
    setUser((prev) => (prev ? { ...prev, storeId: "", storeName: "" } : prev));
    return res;
  }

  useEffect(() => {
    if (!hydrated) return;
    if (user?.storeId) setStoreCookie(user.storeId);
    else if (!user || user.storeId === "") clearStoreCookie();
  }, [hydrated, user, user?.storeId]);

  // role admin (= arbiter refund) dari database -> cookie untuk middleware /admin
  useEffect(() => {
    if (!hydrated) return;
    setRoleCookie(user?.role);
  }, [hydrated, user?.role]);

  const isSeller = !!user?.storeId;
  const isAdmin = user?.role === "admin";

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn: !!user,
        isLoading,
        isSeller,
        isAdmin,
        login,
        loginWithWallet,
        logout,
        updateProfile,
        registerSeller,
        updateShop,
        deleteShop,
        hydrated,
        getUserInfo,
        authMode,
        openAuth,
        closeAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
