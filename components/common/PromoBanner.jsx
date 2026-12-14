"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Star,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { fetchProducts } from "@/data/products";
import { formatUSDT } from "@/lib/format";
import { PendingLink } from "@/components/ui/PendingLink";
import { PromoBannerSkeleton } from "@/components/ui/Skeleton";

const MAX_RECOMMENDATIONS = 3;
const AUTOPLAY_MS = 4000;
const SWIPE_THRESHOLD_PX = 40;
const BANNER_ASPECT = "aspect-[16/9] sm:aspect-[3/1] lg:aspect-[7/2]";

function formatSold(sold) {
  const n = Number(sold) || 0;
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k sold`;
  return `${n} sold`;
}

function categoryName(category) {
  if (!category) return null;
  if (typeof category === "string") return category;
  return category.name || category.label || null;
}

// rekomendasi dari semua produk: hanya yang stok >= 1, urut terlaris lalu rating tertinggi
function pickRecommendations(all) {
  return all
    .filter((p) => (Number(p.stock) || 0) >= 1 && p.image)
    .sort(
      (a, b) =>
        (Number(b.sold) || 0) - (Number(a.sold) || 0) ||
        (Number(b.rating) || 0) - (Number(a.rating) || 0),
    )
    .slice(0, MAX_RECOMMENDATIONS);
}

export function PromoBanner() {
  const [recommended, setRecommended] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadRecommendations() {
      setLoading(true);
      try {
        const all = await fetchProducts();
        if (!cancelled) {
          setRecommended(pickRecommendations(all));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadRecommendations();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <PromoBannerSkeleton />;
  }

  // tidak ada produk yang masih ada stok: banner tidak ditampilkan
  if (recommended.length === 0) return null;

  return <BannerCarousel products={recommended} />;
}

function BannerCarousel({ products }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(null);
  const swiped = useRef(false);
  const count = products.length;
  const multiple = count > 1;

  const goTo = useCallback((i) => setIndex(((i % count) + count) % count), [count]);
  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  // geser otomatis; berhenti saat kursor di atas banner
  useEffect(() => {
    if (!multiple || paused) return;
    const t = window.setTimeout(next, AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [multiple, paused, next]);

  function handleTouchStart(e) {
    touchStartX.current = e.touches[0].clientX;
    swiped.current = false;
    setPaused(true);
  }

  function handleTouchEnd(e) {
    const start = touchStartX.current;
    touchStartX.current = null;
    setPaused(false);
    if (start == null || !multiple) return;
    const dx = e.changedTouches[0].clientX - start;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;
    swiped.current = true;
    if (dx < 0) next();
    else prev();
  }

  // swipe tidak boleh ikut dianggap klik ke halaman produk
  function handleClickCapture(e) {
    if (swiped.current) {
      e.preventDefault();
      e.stopPropagation();
      swiped.current = false;
    }
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Recommended products"
      className={`group/banner relative ${BANNER_ASPECT} w-full overflow-hidden rounded-2xl bg-ink`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClickCapture={handleClickCapture}
    >
      <div
        className="flex h-full transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {products.map((product, i) => (
          <PendingLink
            key={product.id}
            href={`/product/${product.id}`}
            aria-hidden={i !== index}
            tabIndex={i === index ? 0 : -1}
            className="relative block h-full w-full shrink-0 overflow-hidden"
          >
            <BannerSlide product={product} rank={i + 1} active={i === index} />
          </PendingLink>
        ))}
      </div>

      {multiple && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label="Previous slide"
            className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-ink shadow-md backdrop-blur-sm transition-opacity hover:bg-white sm:h-9 sm:w-9 lg:opacity-0 lg:focus-visible:opacity-100 lg:group-hover/banner:opacity-100 sm:left-3"
          >
            <ChevronLeft className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next slide"
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-ink shadow-md backdrop-blur-sm transition-opacity hover:bg-white sm:h-9 sm:w-9 lg:opacity-0 lg:focus-visible:opacity-100 lg:group-hover/banner:opacity-100 sm:right-3"
          >
            <ChevronRight className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
          </button>

          <div className="absolute bottom-3 right-4 flex gap-1.5 rounded-full bg-ink/25 px-2 py-1.5 backdrop-blur-sm sm:bottom-4 sm:right-6">
            {products.map((product, i) => (
              <button
                key={product.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === index}
                className={`h-2 rounded-full shadow transition-all duration-300 ${
                  i === index ? "w-6 bg-white" : "w-2 bg-white/60 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// ambil warna dominan dari pinggiran gambar produk, supaya latar banner menyatu dengan gambarnya.
// gambar diambil lewat optimizer Next (/_next/image) yang same-origin, jadi canvas tidak kena CORS.
const colorCache = new Map();

function useImageColor(src) {
  const [color, setColor] = useState(() => colorCache.get(src) ?? null);

  useEffect(() => {
    if (!src) return;
    if (colorCache.has(src)) {
      setColor(colorCache.get(src));
      return;
    }
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let r = 0, g = 0, b = 0, n = 0;
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            // hanya piksel di tepi (2px) yang dihitung
            if (x > 1 && x < size - 2 && y > 1 && y < size - 2) continue;
            const i = (y * size + x) * 4;
            if (data[i + 3] < 128) continue; // abaikan piksel transparan
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
            n++;
          }
        }
        const result = n
          ? { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) }
          : { r: 255, g: 255, b: 255 }; // gambar transparan penuh -> latar putih
        colorCache.set(src, result);
        if (!cancelled) setColor(result);
      } catch {
        // gagal baca piksel: biarkan warna default
      }
    };
    img.src = `/_next/image?url=${encodeURIComponent(src)}&w=32&q=75`;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return color;
}

// latar terang -> teks gelap, latar gelap -> teks putih
function isLightColor({ r, g, b }) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

function BannerSlide({ product, rank, active }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const category = categoryName(product.category);
  const rating = Number(product.rating) || 0;
  const color = useImageColor(product.image);
  const light = color ? isLightColor(color) : false;
  const bg = color ? `rgb(${color.r}, ${color.g}, ${color.b})` : undefined;

  const text = light
    ? { main: "text-ink", soft: "text-ink-soft", divider: "bg-ink/20", chip: "bg-ink/10 text-ink" }
    : { main: "text-white", soft: "text-white/80", divider: "bg-white/30", chip: "bg-white/15 text-white/90" };

  return (
    <div
      className="absolute inset-0 bg-ink transition-colors duration-500"
      style={bg ? { backgroundColor: bg } : undefined}
    >
      {/* sedikit bayangan di kiri supaya ada kedalaman, warna dasarnya tetap warna gambar */}
      <div
        className={`absolute inset-0 bg-gradient-to-r ${
          light ? "from-black/[0.06]" : "from-black/30"
        } to-transparent`}
      />

      {/* gambar produk utuh di sisi kanan */}
      <div className="absolute inset-y-0 right-0 w-[45%] p-3 sm:w-[42%] sm:p-5">
        <div className="relative h-full w-full">
          {!imgLoaded && (
            <div
              aria-hidden="true"
              className={`absolute inset-0 animate-pulse rounded-xl ${
                light ? "bg-ink/10" : "bg-white/10"
              }`}
            />
          )}
          <Image
            src={product.image}
            alt={product.name}
            fill
            priority={rank === 1}
            sizes="(max-width: 640px) 45vw, 540px"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgLoaded(true)}
            className={`object-contain transition-all duration-700 ease-out ${
              active ? "scale-100" : "scale-90"
            } ${imgLoaded ? "opacity-100" : "opacity-0"}`}
          />
        </div>
      </div>

      {/* info produk */}
      <div className="absolute inset-y-0 left-0 flex w-[58%] flex-col justify-center gap-1.5 pl-11 pr-2 sm:gap-2.5 sm:px-16">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-seal px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white shadow sm:px-2.5 sm:py-1 sm:text-[11px]">
            <Sparkles size={11} strokeWidth={2.5} />
            #{rank} Recommended
          </span>
          {category && (
            <span className={`hidden rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm sm:inline-block ${text.chip}`}>
              {category}
            </span>
          )}
        </div>

        <h2 className={`line-clamp-2 break-words font-display text-base font-bold leading-snug [overflow-wrap:anywhere] sm:text-2xl lg:text-3xl ${text.main}`}>
          {product.name}
        </h2>

        <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-sm ${text.soft}`}>
          <span className="inline-flex items-center gap-1">
            <Star size={13} className="fill-seal text-seal" />
            <span className={`font-semibold ${text.main}`}>{rating.toFixed(1)}</span>
          </span>
          <span className={`h-3 w-px ${text.divider}`} />
          <span>{formatSold(product.sold)}</span>
          <span className={`hidden h-3 w-px sm:block ${text.divider}`} />
          <span className="hidden sm:inline">{product.stock} left in stock</span>
        </div>

        <p className={`font-display text-lg font-bold sm:text-3xl ${light ? "text-seal" : "text-white"}`}>
          {formatUSDT(product.price)}
        </p>

        <div className="mt-1 flex items-center gap-3 sm:mt-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-md transition-colors sm:px-4 sm:py-2 sm:text-sm ${
              light
                ? "bg-seal text-white group-hover/banner:bg-seal-dark"
                : "bg-white text-seal group-hover/banner:bg-seal group-hover/banner:text-white"
            }`}
          >
            Shop now
            <ArrowRight size={14} strokeWidth={2.5} />
          </span>
          <span className={`hidden items-center gap-1 text-xs md:inline-flex ${text.soft}`}>
            <ShieldCheck size={14} className={light ? "text-ledger" : "text-ledger-soft"} />
            Escrow protected
          </span>
        </div>
      </div>
    </div>
  );
}
