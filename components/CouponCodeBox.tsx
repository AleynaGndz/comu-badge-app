"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, QrCode, Ticket, X } from "lucide-react";
import type { Lang } from "../context/AppSettingsContext";
import { useToast } from "../context/ToastContext";

interface CouponCodeBoxProps {
  code: string;
  title?: string;
  isUsed?: boolean;
  lang: Lang;
  isDark: boolean;
}

export default function CouponCodeBox({
  code,
  title,
  isUsed = false,
  lang,
  isDark,
}: CouponCodeBoxProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showQrModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowQrModal(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showQrModal]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      showToast(
        lang === "tr" ? "Kupon kodu kopyalandı!" : "Coupon code copied!",
        "success",
        2500
      );
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API engellenirse sessiz geç
    }
  };

  return (
    <>
      <div className="space-y-2">
        <div
          className={`px-3 py-2 rounded-lg text-center border ${
            isUsed
              ? isDark
                ? "bg-slate-950/50 border-slate-700/50"
                : "bg-slate-100 border-slate-200"
              : isDark
              ? "bg-slate-950/70 border-emerald-500/40"
              : "bg-emerald-50/80 border-emerald-300"
          }`}
        >
          <span
            className={`font-mono font-extrabold text-sm tracking-wider select-all break-all ${
              isUsed
                ? "line-through opacity-50"
                : isDark
                ? "text-emerald-300"
                : "text-emerald-700"
            }`}
          >
            {code}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
              copied
                ? "bg-emerald-600 border-emerald-500 text-white"
                : isDark
                ? "bg-slate-900 border-slate-700 text-slate-200 hover:border-emerald-500/60"
                : "bg-white border-slate-300 text-slate-700 hover:border-emerald-500"
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copied
                ? lang === "tr"
                  ? "Kopyalandı"
                  : "Copied"
                : lang === "tr"
                ? "Kopyala"
                : "Copy"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
              isUsed
                ? isDark
                  ? "bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700"
                  : "bg-slate-100 border-slate-200 text-slate-500 hover:border-slate-300"
                : isDark
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
                : "bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100"
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{lang === "tr" ? "Kasa QR" : "Show QR"}</span>
          </button>
        </div>
      </div>

      {showQrModal && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coupon-qr-modal-title"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setShowQrModal(false)}
          />

          <div
            className={`relative z-10 w-full max-w-sm rounded-2xl border p-6 shadow-2xl text-center space-y-4 ${
              isDark
                ? "bg-slate-900 border-slate-700 text-white"
                : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-start justify-between gap-2 text-left">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
                  <Ticket className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 id="coupon-qr-modal-title" className="text-sm font-bold truncate">
                    {title || (lang === "tr" ? "Sponsor Kuponu" : "Sponsor Coupon")}
                  </h2>
                  <span
                    className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isUsed
                        ? "bg-slate-500/20 text-slate-400"
                        : "bg-emerald-500/20 text-emerald-400"
                    }`}
                  >
                    {isUsed
                      ? lang === "tr"
                        ? "Kullanıldı"
                        : "Redeemed"
                      : lang === "tr"
                      ? "Aktif — Kasada Geçerli"
                      : "Active — Ready to Redeem"}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                aria-label={lang === "tr" ? "Kapat" : "Close"}
                className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white p-5 rounded-2xl inline-flex items-center justify-center shadow-inner border border-slate-200">
              <QRCodeSVG
                value={code}
                size={196}
                level="M"
                bgColor="#ffffff"
                fgColor="#0f172a"
              />
            </div>

            <div
              className={`px-4 py-2.5 rounded-xl font-mono text-base font-extrabold tracking-widest select-all border ${
                isUsed
                  ? "line-through opacity-50 border-slate-700/40"
                  : isDark
                  ? "bg-slate-950 border-emerald-500/40 text-emerald-300"
                  : "bg-emerald-50 border-emerald-300 text-emerald-700"
              }`}
            >
              {code}
            </div>

            <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-600"}`}>
              {isUsed
                ? lang === "tr"
                  ? "Bu kupon kodu daha önce kullanılmıştır."
                  : "This coupon code has already been redeemed."
                : lang === "tr"
                ? "İndiriminizi kullanmak için bu QR kodu veya kodu kasadaki görevliye gösterin."
                : "Show this QR code or coupon code at checkout to redeem your discount."}
            </p>

            <button
              type="button"
              onClick={handleCopy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>
                {copied
                  ? lang === "tr"
                    ? "Kupon Kodu Kopyalandı!"
                    : "Coupon Code Copied!"
                  : lang === "tr"
                  ? "Kupon Kodunu Kopyala"
                  : "Copy Coupon Code"}
              </span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
