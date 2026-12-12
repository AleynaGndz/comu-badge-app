"use client";

import React, { useCallback, useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletAdapterNetwork, WalletError } from "@solana/wallet-adapter-base";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { clusterApiUrl } from "@solana/web3.js";
import { useAppSettings } from "../context/AppSettingsContext";
import { useToast } from "../context/ToastContext";

// Varsayılan cüzdan buton stilleri
import "@solana/wallet-adapter-react-ui/styles.css";

export default function WalletContextProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { lang } = useAppSettings();
  const { showToast } = useToast();

  // Hackathon için Devnet test ağını kullanıyoruz
  const network = WalletAdapterNetwork.Devnet;
  const endpoint = useMemo(() => clusterApiUrl(network), [network]);

  // Phantom ve Solflare tarayıcıda yüklüyse otomatik algılanır
  const wallets = useMemo(() => [], []);

  const handleWalletError = useCallback(
    (error: WalletError) => {
      const raw = error?.message || error?.name || "";
      if (error?.name === "WalletWindowClosedError") return;

      const friendlyMessage = raw.toLowerCase().includes("rejected")
        ? lang === "tr"
          ? "Cüzdan bağlantı veya onay isteği iptal edildi."
          : "Wallet connection or approval request was rejected."
        : raw.toLowerCase().includes("not ready")
        ? lang === "tr"
          ? "Cüzdan eklentisi bulunamadı. Lütfen Phantom veya Solflare kurulu olduğundan emin olun."
          : "Wallet extension not ready. Please make sure Phantom or Solflare is installed."
        : raw ||
          (lang === "tr"
            ? "Cüzdan bağlantısında bir hata oluştu."
            : "A wallet connection error occurred.");

      showToast(friendlyMessage, "error", 5500);
    },
    [lang, showToast]
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect onError={handleWalletError}>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}