"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ShoppingCart, Wallet, Loader2 } from "lucide-react";
import { Logo } from "./Logo";
import { SearchBar } from "./SearchBar";
import { CategoryBar, CategoryBarFallback } from "./CategoryBar";
import { UserMenu } from "./UserMenu";
import { AuthModal } from "./AuthModal";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { AUTH_QUERY, NEXT_QUERY } from "@/lib/routes";

// Middleware mengarahkan tamu ke "?auth=login&next=/cart" -> buka modal login, lalu hapus query dari URL.
// Dipisah + dibungkus Suspense karena useSearchParams.
function AuthQueryListener() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { isLoggedIn, hydrated, openAuth } = useAuth();

  useEffect(() => {
    const mode = searchParams.get(AUTH_QUERY);
    if (!mode || !hydrated) return;

    const next = searchParams.get(NEXT_QUERY);
    // ditunda 1 tick: efek "tutup modal saat pindah halaman" di TopNavbar berjalan setelah efek ini
    if (!isLoggedIn) window.setTimeout(() => openAuth(mode === "signup" ? "signup" : "login", next), 0);

    const rest = new URLSearchParams(searchParams.toString());
    rest.delete(AUTH_QUERY);
    rest.delete(NEXT_QUERY);
    const query = rest.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [searchParams, pathname, hydrated, isLoggedIn, openAuth, router]);

  return null;
}

export function TopNavbar() {
  const { isLoggedIn, hydrated, authMode, openAuth, closeAuth, loginWithWallet } = useAuth();
  const [connecting, setConnecting] = useState(false);

  // tombol Connect Wallet di navbar: langsung buka MetaMask, tanpa modal
  async function handleConnectWallet() {
    if (connecting) return;
    setConnecting(true);
    try {
      await loginWithWallet();
    } catch (error) {
      // pesan error sudah ditampilkan di AuthContext
    } finally {
      setConnecting(false);
    }
  }
  const { totalCount, bump } = useCart();
  const pathname = usePathname();
  const isHomepage = pathname === "/";

  // TopNavbar lives in the root layout, so it never unmounts between page
  // navigations — without this, opening the auth modal and then navigating
  // (e.g. via the browser back button) leaves it stuck open on top of
  // whatever page you land on next, blocking it from view (e.g. /cart).
  useEffect(() => {
    closeAuth();
  }, [pathname, closeAuth]);

  return (
    <header className="sticky top-0 z-30 bg-navbar backdrop-blur">
      {/* top row: brand pinned left, search fills the middle, cart + account
          pinned right — full viewport width, not boxed into a centered column */}
      <div className="flex w-full items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6 lg:px-8">
        <div className="flex shrink-0 items-center gap-3">
          <Logo />
        </div>

        <div className="min-w-0 flex-1">
          <SearchBar />
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden h-6 w-px bg-white/25 sm:block" aria-hidden="true" />

          <Link
            href="/cart"
            aria-label="Open cart"
            onClick={(e) => {
              // tamu: langsung buka modal login, setelah login lanjut ke cart
              if (isLoggedIn) return;
              e.preventDefault();
              openAuth("login", "/cart");
            }}
            className="icon-btn relative shrink-0 !text-white hover:!bg-white/15 hover:!text-white"
          >
            <ShoppingCart size={21} strokeWidth={2} />
            {totalCount > 0 && (
              <span
                key={bump}
                className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 text-[11px] font-semibold text-navbar animate-bump"
              >
                {totalCount > 99 ? "99+" : totalCount}
              </span>
            )}
          </Link>

          {!hydrated ? (
            <div
              role="status"
              aria-label="Loading account"
              className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5"
            >
              <span className="h-8 w-8 animate-pulse rounded-full bg-white/25" />
              <span className="hidden h-3.5 w-20 animate-pulse rounded-full bg-white/25 sm:inline-block" />
            </div>
          ) : isLoggedIn ? (
            <UserMenu />
          ) : (
            <button
              type="button"
              onClick={handleConnectWallet}
              disabled={connecting}
              aria-label="Connect wallet"
              className="btn-secondary !border-white/40 !bg-white/10 !px-2.5 !text-white hover:!border-white/60 hover:!bg-white/20 sm:!px-4"
            >
              {connecting ? <Loader2 size={16} className="animate-spin" /> : <Wallet size={16} />}
              <span className="hidden sm:inline">{connecting ? "Connecting..." : "Connect Wallet"}</span>
            </button>
          )}
        </div>
      </div>

      {/* bottom row: category menu, floated as a white card straddling the
          red header and the page below it — homepage only, like a typical
          marketplace where the category rail isn't needed on every page */}
      {isHomepage && (
        <div className="relative pt-3">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="-mb-6 rounded-2xl bg-white p-2.5 shadow-lg shadow-black/10 sm:p-3">
              <Suspense fallback={<CategoryBarFallback />}>
                <CategoryBar />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      <AuthModal open={authMode !== null} onClose={closeAuth} />
      <Suspense fallback={null}>
        <AuthQueryListener />
      </Suspense>
    </header>
  );
}
