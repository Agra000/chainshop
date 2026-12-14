"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingCart, Zap, Check, PackageX, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { toast } from "@/lib/toast";

export function ProductActions({ product }) {
  const { user, isLoggedIn, openAuth } = useAuth();
  const { addItem } = useCart();
  const router = useRouter();
  const stock = Number(product.stock) || 0;
  const outOfStock = stock <= 0;

  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState("");

  function clamp(n) {
    return Math.min(Math.max(1, n), Math.max(1, stock));
  }

  async function handleAddToCart() {
    if (outOfStock || busy) return;
    setBusy("cart");
    try {
      const ok = await addItem(product, qty);
      if (!ok) return;
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1500);
    } finally {
      setBusy("");
    }
  }

  function handleBuyNow() {
    if (outOfStock || busy) return;

    const target = `/payment?productId=${encodeURIComponent(product.id)}&qty=${qty}`;

    // tamu diminta login dulu; setelah login otomatis lanjut ke halaman payment produk ini
    if (!isLoggedIn) {
      toast.info("Log in dulu untuk membeli produk ini.");
      openAuth("login", target);
      return;
    }

    if (user?.storeId && product.sellerId && product.sellerId === user.storeId) {
      toast.error("You cannot buy your own product.");
      return;
    }

    setBusy("buy");
    router.push(target);
    window.setTimeout(() => setBusy(""), 10000);
  }

  if (outOfStock) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3">
          <PackageX size={18} className="shrink-0 text-danger" />
          <div>
            <p className="text-sm font-semibold text-danger-dark">Out of stock</p>
            <p className="text-xs text-ink-soft">
              This product is currently unavailable. Please check back later.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button type="button" disabled className="btn-secondary flex-1">
            <ShoppingCart size={17} />
            Add to cart
          </button>
          <button type="button" disabled className="btn-primary flex-1">
            <PackageX size={17} />
            Out of stock
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="text-sm text-ink-soft">Quantity</span>
        <div className="flex items-center rounded-full border border-border">
          <button
            type="button"
            onClick={() => setQty((q) => clamp(q - 1))}
            disabled={qty <= 1}
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition-colors duration-150 hover:bg-paper hover:text-ink active:scale-90 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:active:scale-100"
            aria-label="Decrease quantity"
          >
            <Minus size={15} />
          </button>
          <span className="w-10 text-center text-sm font-medium text-ink">
            {qty}
          </span>
          <button
            type="button"
            onClick={() => setQty((q) => clamp(q + 1))}
            disabled={qty >= stock}
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition-colors duration-150 hover:bg-paper hover:text-ink active:scale-90 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:active:scale-100"
            aria-label="Increase quantity"
          >
            <Plus size={15} />
          </button>
        </div>
        <span
          className={`text-xs ${stock <= 5 ? "font-medium text-seal" : "text-ink-faint"}`}
        >
          {stock <= 5 ? `Only ${stock} left!` : `${stock} available`}
        </span>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={!!busy}
          className="btn-secondary flex-1"
        >
          {busy === "cart" ? (
            <Loader2 size={17} className="animate-spin" />
          ) : added ? (
            <Check size={17} />
          ) : (
            <ShoppingCart size={17} />
          )}
          {added ? "Added to cart" : busy === "cart" ? "Adding…" : "Add to cart"}
        </button>
        <button
          type="button"
          onClick={handleBuyNow}
          disabled={!!busy}
          className="btn-primary flex-1"
        >
          {busy === "buy" ? <Loader2 size={17} className="animate-spin" /> : <Zap size={17} />}
          {busy === "buy" ? "Processing…" : "Buy now"}
        </button>
      </div>
    </div>
  );
}
