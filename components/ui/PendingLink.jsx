"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

// batas aman: kalau navigasi gagal / dibatalkan, loading tidak nyangkut selamanya
const PENDING_TIMEOUT_MS = 15000;

function isPlainLeftClick(e) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/**
 * Link yang menampilkan loading di elemen yang diklik selama halaman tujuan
 * (yang akan memanggil API) sedang dibuka.
 *
 * - `variant="overlay"` (default): lapisan + spinner menutupi seluruh card.
 * - `variant="none"`: tanpa overlay; pakai children sebagai fungsi `(pending) => ...`
 *   untuk mengganti ikon tombol dengan spinner sendiri.
 * - `overlayOnParent`: overlay menutupi parent terdekat yang `relative` (bukan link-nya saja),
 *   dipakai kalau satu card berisi beberapa link ke halaman yang sama.
 */
export function PendingLink({
  href,
  onClick,
  className = "",
  variant = "overlay",
  spinnerSize = 22,
  overlayOnParent = false,
  overlayClassName = "rounded-[inherit]",
  target,
  children,
  ...rest
}) {
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const timerRef = useRef(null);

  // route sudah berganti -> selesai loading
  useEffect(() => {
    setPending(false);
  }, [pathname]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  function handleClick(e) {
    onClick?.(e);
    if (e.defaultPrevented || target === "_blank" || !isPlainLeftClick(e)) return;

    // link ke halaman yang sedang dibuka tidak memicu navigasi -> jangan tampilkan loading
    const url = new URL(typeof href === "string" ? href : href?.pathname ?? "", window.location.href);
    if (url.pathname + url.search === window.location.pathname + window.location.search) return;

    setPending(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setPending(false), PENDING_TIMEOUT_MS);
  }

  return (
    <Link
      href={href}
      target={target}
      onClick={handleClick}
      aria-busy={pending || undefined}
      data-pending={pending || undefined}
      className={`${variant === "overlay" && !overlayOnParent ? "relative " : ""}${pending ? "pointer-events-none " : ""}${className}`}
      {...rest}
    >
      {typeof children === "function" ? children(pending) : children}

      {variant === "overlay" && pending && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 z-10 flex animate-fade-in items-center justify-center bg-surface/70 backdrop-blur-[1px] ${overlayClassName}`}
        >
          <Loader2 size={spinnerSize} className="animate-spin text-seal" />
        </span>
      )}
    </Link>
  );
}
