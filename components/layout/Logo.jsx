import Image from "next/image";
import Link from "next/link";

export function Logo({ className = "" }) {
  return (
    <Link
      href="/"
      // di HP area sentuh diperbesar (-m/p) tanpa mengubah ukuran tampilan logo
      className={`group -m-1.5 flex shrink-0 items-center gap-2 rounded-full p-1.5 sm:m-0 sm:p-0 ${className}`}
      aria-label="ChainShop home"
    >
      <Image
        src="/logo.png"
        alt=""
        width={30}
        height={30}
        className="transition-transform duration-300 ease-out group-hover:scale-105"
        aria-hidden="true"
      />
      {/* tulisan disembunyikan di HP supaya search bar bisa lebih lebar */}
      <span className="hidden font-display text-lg font-bold tracking-tight text-white sm:inline">
        Chain<span className="text-white/85">Shop</span>
      </span>
    </Link>
  );
}
