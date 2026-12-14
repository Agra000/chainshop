"use client";

import { useEffect, useRef } from "react";
import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { canGoBackInApp } from "@/lib/navigationHistory";

/**
 * A consistent "back" affordance for every page that isn't the home feed.
 * Uses router.back() only when there is in-app navigation history to return to;
 * otherwise replaces with fallbackHref (or "/" to avoid looping) so direct URL
 * visits never bounce out to the browser's home/new-tab page.
 */
export function BackButton({ label = "Back", fallbackHref = "/", className = "" }) {
  const router = useRouter();
  const pathname = usePathname();
  const navigatingRef = useRef(false);
  const timerRef = useRef(null);

  useEffect(() => {
    navigatingRef.current = false;
    window.clearTimeout(timerRef.current);
  }, [pathname]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  function handleClick() {
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      navigatingRef.current = false;
    }, 800);

    if (canGoBackInApp()) {
      router.back();
    } else {
      const target = fallbackHref && fallbackHref !== pathname ? fallbackHref : "/";
      router.replace(target);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`btn-ghost -ml-2 !px-3 ${className}`}
    >
      <ArrowLeft size={18} strokeWidth={2.25} />
      <span>{label}</span>
    </button>
  );
}
