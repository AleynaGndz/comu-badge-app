"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react";
import { useAppSettings } from "../context/AppSettingsContext";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { lang } = useAppSettings();

  useEffect(() => {
    console.error("Unhandled UI error:", error);
  }, [error]);

  return (
    <main className="min-h-[calc(100vh-5rem)] bg-transparent flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border p-8 text-center shadow-xl bg-white/95 border-red-200 text-slate-900 dark:bg-slate-900/90 dark:border-red-500/30 dark:text-white backdrop-blur-md space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-red-500/15 text-red-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-extrabold tracking-tight">
            {lang === "tr" ? "Beklenmeyen Bir Hata Oluştu" : "Something Went Wrong"}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {lang === "tr"
              ? "Sayfa yüklenirken bir sorunla karşılaşıldı. Tekrar deneyebilir veya ana sayfaya dönebilirsiniz."
              : "An unexpected error occurred while rendering this page. You can retry or return home."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{lang === "tr" ? "Tekrar Dene" : "Try Again"}</span>
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-purple-500 text-xs font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === "tr" ? "Ana Sayfa" : "Home"}</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
