"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Html5Qrcode } from "html5-qrcode";
import { startScannerSession } from "@/lib/qr-scanner";
import { QrCode, ArrowLeft, AlertCircle, Camera } from "lucide-react";
import { useAppSettings } from "../../context/AppSettingsContext";

const SCANNER_ELEMENT_ID = "standalone-qr-reader";

export default function ScanPage() {
  const router = useRouter();
  const { lang, theme } = useAppSettings();
  const isDark = theme === "dark";
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const isRedirectingRef = useRef(false);

  useEffect(() => {
    const container = document.getElementById(SCANNER_ELEMENT_ID);
    if (!container) return;

    let isCancelled = false;
    isRedirectingRef.current = false;

    const session = startScannerSession(
      container,
      () => new Html5Qrcode(SCANNER_ELEMENT_ID),
      (scanner) =>
        scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            if (isRedirectingRef.current || isCancelled) return;

            try {
              const parsed = new URL(decodedText, window.location.origin);
              const isSameOrigin = parsed.origin === window.location.origin;
              const isClaimPath = parsed.pathname === "/claim";
              const eventParam = parsed.searchParams.get("event");
              const tokenParam = parsed.searchParams.get("token");

              if (isSameOrigin && isClaimPath && eventParam && tokenParam) {
                isRedirectingRef.current = true;
                setScanError(null);
                const targetPath = `${parsed.pathname}${parsed.search}`;

                session.stop().finally(() => {
                  if (isCancelled) return;
                  router.push(targetPath);
                });
                return;
              }
            } catch {
              // Geçerli URL değilse aşağıdaki uyarıya düşer
            }

            setScanError(
              lang === "tr"
                ? "Geçersiz QR kod! Lütfen yalnızca UniBadge etkinlik QR kodunu okutun."
                : "Invalid QR code! Please scan an official UniBadge event QR code."
            );
          },
          () => {
            // Karede QR bulunamadığında sessizce devam et
          }
        )
    );
    session.ready.catch((err) => {
      if (!isCancelled) {
        console.error("Kamera başlatılamadı:", err);
        setCameraError(
          lang === "tr"
            ? "Kameraya erişilemedi. Tarayıcı izinlerini kontrol edin veya masaüstündeyseniz etkinlik kartından doğrudan rozet sayfasına gidin."
            : "Camera access failed. Check your browser permissions or open the event card directly on desktop."
        );
      }
    });

    return () => {
      isCancelled = true;
      void session.stop();
    };
  }, [router, lang]);

  const cardSurface = isDark
    ? "bg-slate-900/85 border-slate-800 text-white backdrop-blur-md"
    : "bg-white/95 border-slate-200 text-slate-900 shadow-lg";
  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <main className="min-h-[calc(100vh-5rem)] bg-transparent flex items-center justify-center p-6">
      <div className={`max-w-md w-full border rounded-2xl p-8 text-center shadow-xl ${cardSurface}`}>
        <div className="text-left mb-6">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 text-xs hover:text-purple-400 transition ${mutedText}`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === "tr" ? "Ana Sayfa" : "Home"}</span>
          </Link>
        </div>

        <div className="w-16 h-16 bg-purple-500/20 text-purple-400 rounded-full flex items-center justify-center mx-auto mb-4">
          <QrCode className="w-8 h-8" />
        </div>

        <h1 className="text-xl font-bold mb-2">
          {lang === "tr" ? "Etkinlik QR Kodunu Okut" : "Scan Event QR Code"}
        </h1>
        <p className={`text-sm mb-6 ${mutedText}`}>
          {lang === "tr"
            ? "Etkinlik alanındaki ekranda yer alan katılım QR kodunu kameraya gösterin."
            : "Point your camera at the attendance QR code displayed at the event venue."}
        </p>

        {cameraError ? (
          <div className="p-4 bg-red-500/15 border border-red-500/40 rounded-xl text-xs text-red-400 space-y-2">
            <Camera className="w-6 h-6 text-red-400 mx-auto" />
            <p>{cameraError}</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-purple-500/40 bg-black">
            <div id={SCANNER_ELEMENT_ID} className="w-full" />
          </div>
        )}

        {scanError && (
          <div className="mt-4 p-3 bg-amber-500/15 border border-amber-500/40 rounded-xl flex items-start gap-2 text-xs text-amber-400 text-left">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{scanError}</span>
          </div>
        )}
      </div>
    </main>
  );
}