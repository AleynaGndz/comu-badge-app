"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletAdapterNetwork, WalletError } from "@solana/wallet-adapter-base";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { clusterApiUrl } from "@solana/web3.js";
import { AlertCircle, X } from "lucide-react";
import { useAppSettings } from "../context/AppSettingsContext";

// Varsayılan cüzdan buton stilleri
import "@solana/wallet-adapter-react-ui/styles.css";

export default function WalletContextProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { lang } = useAppSettings();
  const [walletError, setWalletError] = useState<string | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hackathon için Devnet test ağını kullanıyoruz
  const network = WalletAdapterNetwork.Devnet;
  const endpoint = useMemo(() => clusterApiUrl(network), [network]);

  // Phantom ve Solflare tarayıcıda yüklüyse otomatik algılanır
  const wallets = useMemo(() => [], []);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    };
  }, []);

  const handleWalletError = useCallback(
    (error: WalletError) => {
      const raw = error?.message || error?.name || "";
      // Sessiz otomatik bağlantı reddi/hazır değil durumlarını kullanıcıya spam olarak gösterme
      if (error?.name === "WalletWindowClosedError") return;

      const friendlyMessage = raw.toLowerCase().includes("rejected")
        ? lang === "tr"
          ? "Cüzdan bağlantı veya onay isteği iptal edildi."
          : "Wallet connection or approval request was rejected."
        : raw.toLowerCase().includes("not ready")
        ? lang === "tr"
          ? "Cüzdan eklentisi bulunamadı. Lütfen Phantom veya Solflare kurulu olduğundan emin olun."
          : "Wallet extension not ready. Please make sure Phantom or Solflare is installed."
        : raw || (lang === "tr" ? "Cüzdan bağlantısında bir hata oluştu." : "A wallet connection error occurred.");

      setWalletError(friendlyMessage);
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = setTimeout(() => {
        setWalletError(null);
      }, 6000);
    },
    [lang]
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect onError={handleWalletError}>
        <WalletModalProvider>
          {children}
          {walletError && (
            <div
              role="alert"
              className="fixed bottom-4 right-4 z-[80] max-w-sm rounded-xl border border-red-500/40 bg-slate-950/95 text-red-200 px-4 py-3 shadow-2xl backdrop-blur-md flex items-start gap-2.5 text-xs"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed flex-1">{walletError}</span>
              <button
                type="button"
                onClick={() => setWalletError(null)}
                aria-label={lang === "tr" ? "Kapat" : "Dismiss"}
                className="p-0.5 rounded hover:bg-white/10 text-red-300 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}