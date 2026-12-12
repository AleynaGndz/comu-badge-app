"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Calendar, Check, Copy, Minimize2, QrCode, Sparkles } from "lucide-react";
import type { Lang } from "../context/AppSettingsContext";
import { useToast } from "../context/ToastContext";

interface LiveQrProjectorModalProps {
  open: boolean;
  eventTitle: string;
  eventDate?: string;
  claimUrl: string;
  lang: Lang;
  onClose: () => void;
}

export default function LiveQrProjectorModal({
  open,
  eventTitle,
  eventDate,
  claimUrl,
  lang,
  onClose,
}: LiveQrProjectorModalProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;

    const enterFullscreen = async () => {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Tarayıcı tam ekran izni vermezse tam pencere overlay ile devam edilir
      }
    };
    void enterFullscreen();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, [open, onClose]);

  if (!open || !claimUrl) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(claimUrl);
      setCopied(true);
      showToast(
        lang === "tr" ? "Canlı katılım linki kopyalandı!" : "Live claim link copied!",
        "success"
      );
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(
        lang === "tr" ? "Link kopyalanamadı." : "Could not copy link.",
        "error"
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="projector-qr-title"
      className="fixed inset-0 z-[90] bg-slate-950 text-white flex flex-col items-center justify-between p-6 sm:p-10 overflow-y-auto"
    >
      {/* Üst Çubuk */}
      <div className="w-full max-w-4xl flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 text-xs sm:text-sm font-bold">
          <Sparkles className="w-4 h-4" />
          <span>UniBadge • {lang === "tr" ? "Canlı Yoklama Ekranı" : "Live Check-in Screen"}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? (lang === "tr" ? "Kopyalandı" : "Copied") : (lang === "tr" ? "Linki Kopyala" : "Copy Link")}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" />
            <span>{lang === "tr" ? "Kapat (ESC)" : "Exit (ESC)"}</span>
          </button>
        </div>
      </div>

      {/* Orta: Dev Yüksek Kontrastlı QR */}
      <div className="my-6 flex flex-col items-center text-center max-w-2xl">
        <h1
          id="projector-qr-title"
          className="text-2xl sm:text-4xl font-extrabold tracking-tight mb-2"
        >
          {eventTitle}
        </h1>

        {eventDate && (
          <p className="inline-flex items-center gap-1.5 text-sm text-purple-300 mb-6">
            <Calendar className="w-4 h-4" />
            <span>
              {new Date(eventDate).toLocaleString(lang === "tr" ? "tr-TR" : "en-US", {
                dateStyle: "long",
                timeStyle: "short",
              })}
            </span>
          </p>
        )}

        <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-[0_0_80px_rgba(168,85,247,0.3)] border-4 border-purple-400/50">
          <QRCodeSVG
            value={claimUrl}
            size={340}
            level="M"
            bgColor="#ffffff"
            fgColor="#020617"
            className="w-[min(70vw,340px)] h-auto"
          />
        </div>

        <div className="mt-6 inline-flex items-center gap-2 text-sm sm:text-base text-slate-300 font-medium">
          <QrCode className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>
            {lang === "tr"
              ? "Katılımını doğrulayıp cNFT rozetini almak için QR kodu telefonunla okut"
              : "Scan this QR code with your phone to verify attendance & claim your cNFT badge"}
          </span>
        </div>
      </div>

      {/* Alt Bilgi */}
      <p className="text-xs text-slate-500 font-mono truncate max-w-full">
        {claimUrl}
      </p>
    </div>
  );
}
