"use client";

import Link from "next/link";
import { Compass, ArrowLeft, Calendar } from "lucide-react";
import { useAppSettings } from "../context/AppSettingsContext";

export default function NotFound() {
  const { lang } = useAppSettings();

  return (
    <main className="min-h-[calc(100vh-5rem)] bg-transparent flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border p-8 text-center shadow-xl bg-white/95 border-slate-200 text-slate-900 dark:bg-slate-900/90 dark:border-slate-800 dark:text-white backdrop-blur-md space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-purple-500/15 text-purple-400 flex items-center justify-center mx-auto">
          <Compass className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-purple-400">404</p>
          <h1 className="text-2xl font-extrabold tracking-tight">
            {lang === "tr" ? "Sayfa Bulunamadı" : "Page Not Found"}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {lang === "tr"
              ? "Aradığınız sayfa taşınmış, kaldırılmış veya bağlantı hatalı olabilir."
              : "The page you are looking for may have been moved, removed, or the link is invalid."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === "tr" ? "Ana Sayfaya Dön" : "Back to Home"}</span>
          </Link>
          <Link
            href="/#etkinlikler"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-purple-500 text-xs font-semibold transition"
          >
            <Calendar className="w-4 h-4 text-purple-400" />
            <span>{lang === "tr" ? "Etkinlikleri Gör" : "Browse Events"}</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
