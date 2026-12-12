"use client";

import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Fingerprint,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import BadgeImage from "./BadgeImage";
import type { Lang } from "../context/AppSettingsContext";

export interface BadgeDetailData {
  title: string;
  description?: string | null;
  image_url?: string | null;
  badge_key?: string;
  claimed_at?: string | null;
  tx_signature?: string | null;
  asset_id?: string | null;
}

interface BadgeDetailModalProps {
  badge: BadgeDetailData | null;
  onClose: () => void;
  lang: Lang;
  isDark: boolean;
}

export default function BadgeDetailModal({
  badge,
  onClose,
  lang,
  isDark,
}: BadgeDetailModalProps) {
  const [copiedField, setCopiedField] = useState<"asset" | "tx" | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!badge) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [badge, onClose]);

  if (!badge) return null;

  const handleCopy = async (value: string, field: "asset" | "tx") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard API engellenirse sessiz geç
    }
  };

  const mutedText = isDark ? "text-slate-400" : "text-slate-600";
  const boxSurface = isDark
    ? "bg-slate-950/75 border-slate-800 text-slate-200"
    : "bg-slate-50 border-slate-200 text-slate-800";

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="badge-detail-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        className={`relative z-10 w-full max-w-md rounded-3xl border p-6 sm:p-7 shadow-2xl overflow-hidden ${
          isDark
            ? "bg-slate-900 border-purple-500/35 text-white"
            : "bg-white border-purple-200 text-slate-900"
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-purple-500/20 blur-3xl"
        />

        <div className="relative flex items-center justify-between gap-2 mb-4">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{lang === "tr" ? "Doğrulanmış cNFT Rozet" : "Verified cNFT Badge"}</span>
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label={lang === "tr" ? "Kapat" : "Close"}
            className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative flex flex-col items-center text-center">
          <div className="relative mb-4">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-gradient-to-tr from-purple-500/35 to-emerald-400/35 blur-xl scale-110"
            />
            <BadgeImage
              uri={badge.image_url}
              alt={badge.title}
              badgeKey={badge.badge_key}
              size="lg"
              alwaysCircle
              className="relative ring-2 ring-purple-400/50"
            />
          </div>

          <h2 id="badge-detail-modal-title" className="text-xl font-extrabold tracking-tight">
            {badge.title}
          </h2>

          {badge.description && (
            <p className={`text-xs mt-1.5 leading-relaxed max-w-xs ${mutedText}`}>
              {badge.description}
            </p>
          )}

          <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-purple-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Solana Devnet Compressed NFT</span>
          </div>
        </div>

        <div className="relative mt-5 space-y-2.5 text-xs">
          {badge.claimed_at && (
            <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${boxSurface}`}>
              <span className={`inline-flex items-center gap-1.5 font-medium ${mutedText}`}>
                <Calendar className="w-3.5 h-3.5 text-purple-400" />
                <span>{lang === "tr" ? "Kazanılma Tarihi" : "Claimed On"}</span>
              </span>
              <span className="font-semibold">
                {new Date(badge.claimed_at).toLocaleString(lang === "tr" ? "tr-TR" : "en-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
            </div>
          )}

          {badge.asset_id && (
            <div className={`p-3 rounded-xl border space-y-1.5 ${boxSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1.5 font-medium ${mutedText}`}>
                  <Fingerprint className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Asset ID</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(badge.asset_id!, "asset")}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/15 hover:bg-purple-500/25 text-purple-400 text-[11px] font-semibold cursor-pointer"
                >
                  {copiedField === "asset" ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>
                    {copiedField === "asset"
                      ? lang === "tr"
                        ? "Kopyalandı"
                        : "Copied"
                      : lang === "tr"
                      ? "Kopyala"
                      : "Copy"}
                  </span>
                </button>
              </div>
              <p className="font-mono text-[11px] break-all opacity-80 select-all">
                {badge.asset_id}
              </p>
            </div>
          )}

          {badge.tx_signature && (
            <div className={`p-3 rounded-xl border space-y-1.5 ${boxSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`font-medium ${mutedText}`}>
                  {lang === "tr" ? "İşlem İmzası (Tx)" : "Transaction Signature"}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(badge.tx_signature!, "tx")}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/15 hover:bg-purple-500/25 text-purple-400 text-[11px] font-semibold cursor-pointer"
                >
                  {copiedField === "tx" ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>
                    {copiedField === "tx"
                      ? lang === "tr"
                        ? "Kopyalandı"
                        : "Copied"
                      : lang === "tr"
                      ? "Kopyala"
                      : "Copy"}
                  </span>
                </button>
              </div>
              <p className="font-mono text-[11px] break-all opacity-80 select-all">
                {badge.tx_signature}
              </p>
            </div>
          )}
        </div>

        <div className="relative mt-5 flex items-center gap-2.5">
          {badge.tx_signature && (
            <a
              href={`https://explorer.solana.com/tx/${badge.tx_signature}?cluster=devnet`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-semibold transition"
            >
              <span>Solana Explorer</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`py-2.5 px-4 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              badge.tx_signature ? "" : "w-full"
            } ${
              isDark
                ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                : "border-slate-300 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {lang === "tr" ? "Kapat" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}
