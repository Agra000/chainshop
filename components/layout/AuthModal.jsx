"use client";

import { useState } from "react";
import { Wallet, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";

export function AuthModal({ open, onClose }) {
  const { loginWithWallet } = useAuth();
  const [connecting, setConnecting] = useState(false);

  async function handleWalletConnect() {
    if (connecting) return;
    setConnecting(true);
    try {
      const res = await loginWithWallet();
      if (res?.status) onClose();
    } catch (error) {
      // pesan error sudah ditampilkan di AuthContext
    } finally {
      setConnecting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy="auth-modal-title">
      <h2 id="auth-modal-title" className="font-display text-xl font-semibold text-ink">
        Connect your wallet
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Connect your MetaMask wallet to continue on ChainShop.
      </p>

      <button
        type="button"
        onClick={handleWalletConnect}
        disabled={connecting}
        className="btn-primary mt-5 w-full"
      >
        {connecting ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Connecting wallet...
          </>
        ) : (
          <>
            <Wallet size={16} />
            Connect Wallet
          </>
        )}
      </button>
    </Modal>
  );
}
