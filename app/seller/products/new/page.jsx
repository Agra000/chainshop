"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PackagePlus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useProducts } from "@/context/ProductContext";
import { BackButton } from "@/components/ui/BackButton";
import { FormSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { ProductForm } from "@/components/seller/ProductForm";
import { sellerservice } from "@/services/SellerService";
import { getApiErrorMessage } from "@/lib/axios";
import { deleteImage, uploadImageIfNeeded } from "@/lib/upload";
import { toast } from "@/lib/toast";

export default function AddProductPage() {
  const { user, isSeller, hydrated } = useAuth();
  const { createProduct } = useProducts();
  const router = useRouter();
  const [shop, setShop] = useState([]);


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
      const res = await sellerservice.GetSellerInfo(user.storeId);
      setShop(res);
    }

    loadData();
  }, [user?.storeId]);

  async function handleSubmit(values) {
    let image = { url: "", uploaded: false };
    try {
      // upload foto produk ke storage baru saat tombol "List product" ditekan
      image = await uploadImageIfNeeded(user.userId, "products", values.images?.[0]);
      await createProduct(user.storeId, { ...values, images: [image.url] });
      // sukses -> toast notif (pengganti layar sukses), lalu kembali ke dashboard toko
      toast.success(`${values.name} is now live in your shop.`, { title: "Product listed!" });
      router.push("/seller");
    } catch (error) {
      // simpan produk gagal -> jangan tinggalkan file yatim di storage
      if (image.uploaded) await deleteImage(user.userId, image.url);
      toast.error(getApiErrorMessage(error, "Failed to list product."));
    }
  }

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-4 sm:px-6 lg:px-8">
        <BackButton fallbackHref="/seller" />
        <div className="mb-4 mt-1 flex items-center gap-3">
          <Skeleton className="h-10 w-10 !rounded-xl" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3 w-56" />
          </div>
        </div>
        <FormSkeleton fields={5} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 sm:px-6 lg:px-8">
      <BackButton fallbackHref="/seller" />

      <div className="mb-4 mt-1 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-seal-soft text-seal-dark">
          <PackagePlus size={18} />
        </div>
        <div>
          <h1 className="font-display text-xl font-semibold text-ink">
            Add new product
          </h1>
          <p className="text-xs text-ink-faint">
            All fields are required before it can go live.
          </p>
        </div>
      </div>

      <ProductForm
        onSubmit={handleSubmit}
        submitLabel="List product"
        submitPendingLabel="Listing…"
        submitIcon={PackagePlus}
        cancelHref="/seller"
      />
    </div>
  );
}
