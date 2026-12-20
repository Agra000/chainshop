"use client";

import "@/lib/navigationHistory";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { TransactionProvider } from "@/context/TransactionContext";
import { ProductProvider } from "@/context/ProductContext";
import { SellerNotificationProvider } from "@/context/SellerNotificationContext";
import { AdminNotificationProvider } from "@/context/AdminNotificationContext";
import { Toaster } from "@/components/ui/Toaster";

export function Providers({ children }) {
  return (
    <AuthProvider>
      <CartProvider>
        <TransactionProvider>
          <ProductProvider>
            <SellerNotificationProvider>
              <AdminNotificationProvider>
                {children}
                <Toaster />
              </AdminNotificationProvider>
            </SellerNotificationProvider>
          </ProductProvider>
        </TransactionProvider>
      </CartProvider>
    </AuthProvider>
  );
}
