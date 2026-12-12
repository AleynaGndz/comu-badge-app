"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL, Transaction } from "@solana/web3.js";
import { Html5Qrcode } from "html5-qrcode";
import { startScannerSession } from "@/lib/qr-scanner";
import badgesCatalog from "../../badges.json";
import BadgeImage from "../../components/BadgeImage";
import ClaimCelebration from "../../components/ClaimCelebration";
import { useAppSettings } from "../../context/AppSettingsContext";
import { useAuth } from "../../context/AuthContext";
import { useNow } from "../../hooks/useNow";
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  ArrowLeft,
  ExternalLink,
  AlertCircle,
  Camera,
  Coins,
  Users,
  X,
  Clock,
  RefreshCw,
  Sparkles,
} from "lucide-react";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

interface EventDetail {
  id: string;
  title: string;
  description?: string;
  event_date: string;
  deposit_lamports?: number;
  badge_key?: string | null;
}

interface DepositRecord {
  id: string;
  event_id: string;
  state: string;
  lamports: number;
  treasury_address: string;
  payment_signature: string | null;
}

interface SolPayoutRecord {
  id: string;
  kind: "refund" | "bonus" | string;
  state: string;
  lamports: number;
  tx_signature: string | null;
}

function ClaimContent() {
  const searchParams = useSearchParams();
  const eventId = searchParams.get("event") || "";
  const { lang, theme } = useAppSettings();
  const isDark = theme === "dark";
  const paramEventName =
    searchParams.get("name") ||
    (lang === "tr" ? "UniBadge Topluluk Etkinliği" : "UniBadge Community Event");
  const urlToken = searchParams.get("token") || "";

  const { publicKey, signTransaction } = useWallet();
  const { userProfile, authChecked, authLoading, authError, signIn, refreshSession } = useAuth();
  const walletAddress = publicKey ? publicKey.toBase58() : "";

  const [solBalance, setSolBalance] = useState<number | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(Boolean(walletAddress));
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const balanceRequestRef = useRef(0);

  const [eventDetail, setEventDetail] = useState<EventDetail | null>(null);
  const [catalogMap, setCatalogMap] = useState<Record<string, string>>(badgesCatalog);
  const nowTs = useNow(15_000);

  const isAuthenticated: boolean | null =
    !walletAddress || !eventId
      ? false
      : !authChecked
      ? null
      : Boolean(userProfile && userProfile.wallet_address === walletAddress);

  const [deposit, setDeposit] = useState<DepositRecord | null>(null);
  const [payouts, setPayouts] = useState<SolPayoutRecord[]>([]);
  const [rsvpLoading, setRsvpLoading] = useState(false);
  const [rsvpProcessing, setRsvpProcessing] = useState(false);

  const [activeToken, setActiveToken] = useState<string>(urlToken);
  const [showScanner, setShowScanner] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [claiming, setClaiming] = useState(false);
  const [processingChain, setProcessingChain] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [txSignature, setTxSignature] = useState<string | null>(null);
  const [assetId, setAssetId] = useState<string | null>(null);
  const [copiedAssetId, setCopiedAssetId] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canRetryFailed, setCanRetryFailed] = useState(false);

  const isProcessingQrRef = useRef(false);
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rsvpPollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const paymentRequestRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
      if (rsvpPollRef.current) clearTimeout(rsvpPollRef.current);
    };
  }, []);

  useEffect(() => {
    fetch("/api/badges/catalog")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.badges)) {
          setCatalogMap((prev) => {
            const next = { ...prev };
            data.badges.forEach((b: { badge_key: string; metadata_uri?: string; image_url?: string }) => {
              const uri = b.metadata_uri || b.image_url;
              if (b.badge_key && uri) {
                next[b.badge_key] = uri;
              }
            });
            return next;
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!eventId) return;

    fetch("/api/events")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.events)) {
          const found = data.events.find((ev: EventDetail) => String(ev.id) === String(eventId));
          if (found) {
            setEventDetail(found);
          }
        }
      })
      .catch(() => {});
  }, [eventId]);

  const loadBalance = useCallback(() => {
    const requestId = ++balanceRequestRef.current;
    if (!walletAddress) {
      return;
    }
    fetch(`/api/wallet/balance?wallet=${encodeURIComponent(walletAddress)}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !Number.isSafeInteger(data.lamports) || data.lamports < 0) {
          throw new Error(data.message || "Bakiye alınamadı. Tekrar deneyin.");
        }
        if (isMountedRef.current && requestId === balanceRequestRef.current) {
          setSolBalance(data.lamports / LAMPORTS_PER_SOL);
        }
      })
      .catch((error) => {
        if (isMountedRef.current && requestId === balanceRequestRef.current) {
          setBalanceError(error.message || "Bakiye alınamadı.");
        }
      })
      .finally(() => {
        if (isMountedRef.current && requestId === balanceRequestRef.current) {
          setBalanceLoading(false);
        }
      });
  }, [walletAddress]);

  const refreshBalance = useCallback(() => {
    setSolBalance(null);
    setBalanceError(null);
    setBalanceLoading(Boolean(walletAddress));
    loadBalance();
  }, [walletAddress, loadBalance]);

  useEffect(() => {
    loadBalance();
    const requestRef = balanceRequestRef;
    return () => { requestRef.current++; };
  }, [loadBalance]);

  const fetchRsvpStatus = useCallback(async function pollRsvpStatus() {
    if (!eventId || !walletAddress) return;
    const requestId = paymentRequestRef.current;
    if (rsvpPollRef.current) {
      clearTimeout(rsvpPollRef.current);
      rsvpPollRef.current = null;
    }

    try {
      const res = await fetch(`/api/rsvp?event=${encodeURIComponent(eventId)}`);
      const data = await res.json().catch(() => ({}));
      if (!isMountedRef.current || paymentRequestRef.current !== requestId) return;

      if (data.deposit !== undefined) setDeposit(data.deposit);
      if (Array.isArray(data.payouts)) setPayouts(data.payouts);

      const pendingRefund = data.payouts?.find(
        (p: SolPayoutRecord) =>
          p.kind === "refund" && ["pending", "preparing", "prepared", "submitted"].includes(p.state)
      );
      if (pendingRefund) {
        await fetch("/api/rsvp/refund", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event_id: eventId }),
        });
        if (!isMountedRef.current || paymentRequestRef.current !== requestId) return;
      }
      if (res.status === 202 || data.processing || pendingRefund) {
        setRsvpProcessing(res.status === 202 || !!data.processing);
        const retrySec = Number(res.headers.get("Retry-After")) || 3;
        rsvpPollRef.current = setTimeout(() => {
          if (isMountedRef.current && paymentRequestRef.current === requestId) pollRsvpStatus();
        }, retrySec * 1000);
      } else {
        setRsvpProcessing(false);
        if (data.deposit?.state === "confirmed") {
          refreshBalance();
        }
      }
    } catch {
      if (isMountedRef.current) setRsvpProcessing(false);
    }
  }, [eventId, walletAddress, refreshBalance]);

  useEffect(() => {
    paymentRequestRef.current++;
    if (!walletAddress || !eventId || isAuthenticated !== true) return;
    void fetchRsvpStatus();
  }, [walletAddress, eventId, isAuthenticated, fetchRsvpStatus]);

  const eventStartMs = eventDetail?.event_date ? new Date(eventDetail.event_date).getTime() : null;
  const windowOpenMs = eventStartMs !== null ? eventStartMs - 15 * 60 * 1000 : null;
  const windowCloseMs = eventStartMs !== null ? eventStartMs + 2 * 60 * 60 * 1000 : null;

  const isBeforeWindow = nowTs !== null && windowOpenMs !== null && nowTs < windowOpenMs;
  const isAfterWindow = nowTs !== null && windowCloseMs !== null && nowTs > windowCloseMs;
  const isAttendanceOpen = nowTs !== null && !isBeforeWindow && !isAfterWindow;

  const requiredSol = eventDetail?.deposit_lamports
    ? eventDetail.deposit_lamports / LAMPORTS_PER_SOL
    : 0.5;
  const hasEnoughSol = solBalance !== null && solBalance >= requiredSol;
  const needsDeposit = Number(eventDetail?.deposit_lamports ?? 0) > 0;
  const isDepositConfirmed = !!eventDetail && (!needsDeposit || deposit?.state === "confirmed");

  const refundPayout = payouts.find((p) => p.kind === "refund");
  const bonusPayout = payouts.find((p) => p.kind === "bonus");

  // Etkinliğin rozet görselini çözümle
  const eventBadgeKey = eventDetail?.badge_key || "";
  const rawBadgeUri = eventBadgeKey ? catalogMap[eventBadgeKey] || "" : "";

  const handleClaimLogin = async () => {
    const loggedIn = await signIn();
    if (loggedIn && isMountedRef.current) {
      setErrorMsg(null);
      void fetchRsvpStatus();
    }
  };

  const handleRegisterStake = async () => {
    if (!walletAddress || !eventId) return;
    if (!signTransaction) {
      setErrorMsg("Cüzdanınız işlem imzalamayı desteklemiyor.");
      return;
    }

    const requestId = ++paymentRequestRef.current;
    setRsvpLoading(true);
    setErrorMsg(null);

    try {
      const prepRes = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: eventId }),
      });
      const prepData = await prepRes.json().catch(() => ({}));

      if (!prepRes.ok || !prepData.success) {
        throw new Error(prepData.message || "Depozito işlemi hazırlanamadı.");
      }

      if (paymentRequestRef.current !== requestId) return;
      if (prepData.deposit) {
        setDeposit(prepData.deposit);
      }

      if (prepData.deposit?.state === "confirmed") {
        await fetchRsvpStatus();
        return;
      }

      if (!prepData.transaction) {
        await fetchRsvpStatus();
        return;
      }

      const rawBytes = Uint8Array.from(atob(prepData.transaction), (c) => c.charCodeAt(0));
      const tx = Transaction.from(rawBytes);
      const signedTx = await signTransaction(tx);
      if (paymentRequestRef.current !== requestId) return;
      const signedBase64 = signedTx.serialize({ requireAllSignatures: false }).toString("base64");

      const confirmRes = await fetch("/api/rsvp/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deposit_id: prepData.deposit.id,
          signed_transaction: signedBase64,
        }),
      });
      const confirmData = await confirmRes.json().catch(() => ({}));
      if (paymentRequestRef.current !== requestId) return;

      if (!confirmRes.ok && confirmRes.status !== 202) {
        throw new Error(confirmData.message || "Depozito ödemesi doğrulanamadı.");
      }

      if (confirmData.deposit) {
        setDeposit(confirmData.deposit);
      }

      if (confirmRes.status === 202 || confirmData.processing) {
        setRsvpProcessing(true);
        rsvpPollRef.current = setTimeout(() => {
          if (isMountedRef.current) fetchRsvpStatus();
        }, 3000);
      } else {
        refreshBalance();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Ödeme işlemi tamamlanamadı.";
      setErrorMsg(msg);
    } finally {
      if (isMountedRef.current && paymentRequestRef.current === requestId) setRsvpLoading(false);
    }
  };

  const submitClaim = useCallback(
    async function pollClaim(qrTokenToUse: string, retryFailed = false) {
      if (!walletAddress || !eventId) return;

      if (pollTimeoutRef.current) {
        clearTimeout(pollTimeoutRef.current);
        pollTimeoutRef.current = null;
      }

      setClaiming(true);
      setErrorMsg(null);
      setCanRetryFailed(false);

      try {
        const response = await fetch("/api/claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event_id: eventId,
            qr_token: qrTokenToUse,
            walletAddress,
            ...(retryFailed ? { retry_failed: true } : {}),
          }),
        });

        const data = await response.json().catch(() => ({}));

        if (!isMountedRef.current) return;

        if (response.status === 202 || data.processing) {
          setProcessingChain(true);
          if (data.txSignature) {
            setTxSignature(data.txSignature);
          }

          const retryAfterSec = Number(response.headers.get("Retry-After")) || 3;
          pollTimeoutRef.current = setTimeout(() => {
            if (isMountedRef.current) {
              pollClaim(qrTokenToUse, false);
            }
          }, retryAfterSec * 1000);
          return;
        }

        if (response.ok && data.success) {
          setProcessingChain(false);
          setClaiming(false);
          setTxSignature(data.txSignature || null);
          setAssetId(data.assetId || null);
          setClaimed(true);
          fetchRsvpStatus();
          refreshBalance();
          return;
        }

        setProcessingChain(false);
        setClaiming(false);

        if (response.status === 401) {
          void refreshSession();
          throw new Error(
            lang === "tr"
              ? "Rozet almadan önce cüzdanınızı imzalayarak oturum açmalısınız."
              : "Please sign with your wallet to authenticate before claiming a badge."
          );
        }

        if (response.status === 409) {
          setCanRetryFailed(true);
        }

        throw new Error(data.message || "Rozet alma işlemi tamamlanamadı.");
      } catch (error: unknown) {
        if (!isMountedRef.current) return;
        setProcessingChain(false);
        setClaiming(false);
        const message = error instanceof Error ? error.message : "Bir hata oluştu.";
        setErrorMsg(message);
      }
    },
    [walletAddress, eventId, fetchRsvpStatus, refreshBalance, refreshSession, lang]
  );

  useEffect(() => {
    if (
      urlToken &&
      walletAddress &&
      isAuthenticated === true &&
      isDepositConfirmed &&
      !claimed &&
      !claiming &&
      !processingChain &&
      !errorMsg
    ) {
      submitClaim(urlToken, false);
    }
  }, [
    urlToken,
    walletAddress,
    isAuthenticated,
    isDepositConfirmed,
    claimed,
    claiming,
    processingChain,
    errorMsg,
    submitClaim,
  ]);

  useEffect(() => {
    if (!showScanner) return;

    const scannerId = "claim-inline-qr-reader";
    const container = document.getElementById(scannerId);
    if (!container) return;

    let isCancelled = false;
    isProcessingQrRef.current = false;
    const session = startScannerSession(
      container,
      () => new Html5Qrcode(scannerId),
      (scanner) =>
        scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (isProcessingQrRef.current || isCancelled) return;

            try {
              const parsed = new URL(decodedText, window.location.origin);
              const isSameOrigin = parsed.origin === window.location.origin;
              const isClaimPath = parsed.pathname === "/claim";
              const scannedEventId = parsed.searchParams.get("event");
              const scannedToken = parsed.searchParams.get("token");

              if (isSameOrigin && isClaimPath && scannedEventId === eventId && scannedToken) {
                isProcessingQrRef.current = true;
                setScanError(null);
                setActiveToken(scannedToken);

                session.stop().finally(() => {
                  if (isCancelled) return;
                  setShowScanner(false);
                  submitClaim(scannedToken, false);
                });
                return;
              }

              if (isSameOrigin && isClaimPath && scannedEventId && scannedEventId !== eventId) {
                setScanError("Bu QR kod başka bir etkinliğe ait! Lütfen bu etkinliğin QR kodunu okutun.");
                return;
              }
            } catch {}

            setScanError("Geçersiz QR kod! Lütfen etkinlik alanındaki UniBadge QR kodunu okutun.");
          },
          () => {}
        )
    );
    session.ready.catch((err) => {
      if (!isCancelled) {
        console.error("Kamera başlatılamadı:", err);
        setCameraError("Kameraya erişilemedi. Lütfen tarayıcı kamera izinlerini kontrol edin.");
      }
    });

    return () => {
      isCancelled = true;
      void session.stop();
    };
  }, [showScanner, eventId, submitClaim]);

  const displayTitle = eventDetail?.title || paramEventName;
  const cardSurface = isDark
    ? "bg-slate-900/90 border-slate-800 text-white backdrop-blur-md"
    : "bg-white/95 border-slate-200 text-slate-900 shadow-lg";
  const subSurface = isDark
    ? "bg-slate-950/70 border-slate-800 text-slate-300"
    : "bg-slate-50 border-slate-200 text-slate-700";
  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <main className={`relative overflow-hidden max-w-md w-full border rounded-2xl p-8 text-center shadow-xl ${cardSurface}`}>
        {claimed && <ClaimCelebration />}

        <div className="text-left mb-6">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 text-xs hover:text-purple-400 transition ${mutedText}`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === "tr" ? "Ana Sayfa" : "Home"}</span>
          </Link>
        </div>

        {/* Üst Rozet Alanı: QR okutulana kadar standart ikon, QR okutulduktan sonra ilgili etkinliğin gerçek rozeti */}
        {claimed && rawBadgeUri ? (
          <div className="relative mx-auto mb-4 w-28 h-28 flex items-center justify-center claim-badge-pop">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-gradient-to-tr from-emerald-400/40 via-purple-500/35 to-amber-300/35 blur-xl scale-125"
            />
            <BadgeImage
              uri={rawBadgeUri}
              alt={displayTitle}
              badgeKey={eventBadgeKey}
              size="lg"
              alwaysCircle
              className="relative border-2 border-emerald-400/80 shadow-lg shadow-emerald-500/25"
            />
          </div>
        ) : (
          <div className="w-16 h-16 bg-purple-500/20 text-purple-400 rounded-full flex items-center justify-center mx-auto mb-4 transition-all">
            <Award className="w-8 h-8" />
          </div>
        )}

        <span className="text-xs uppercase tracking-wider text-purple-400 font-semibold">
          {lang === "tr" ? "Etkinlik Katılımı & Rozet (cNFT)" : "Event Check-in & Badge (cNFT)"}
        </span>
        <h1 className="text-2xl font-bold mt-1 mb-2">{displayTitle}</h1>

        {eventDetail?.event_date && (
          <p className="text-xs text-purple-400 mb-3">
            {lang === "tr" ? "Etkinlik Zamanı: " : "Event Time: "}
            {new Date(eventDetail.event_date).toLocaleString(lang === "tr" ? "tr-TR" : "en-US", {
              dateStyle: "long",
              timeStyle: "short",
            })}
          </p>
        )}

        <p className={`text-sm mb-6 ${mutedText}`}>
          {needsDeposit
            ? lang === "tr"
              ? `Etkinliğe ${requiredSol} SOL depozito ile kaydol. QR katılımı doğrulandığında tam iaden başlatılır ve rozetin hazırlanır.`
              : `Register with a ${requiredSol} SOL deposit. When QR attendance is verified, your full refund starts and your cNFT badge is minted.`
            : lang === "tr"
            ? "Bu etkinlik depozitosuzdur. Katılımını QR ile doğrulayıp rozetini alabilirsin."
            : "This event requires no deposit. Verify attendance via QR to claim your badge."}
        </p>

        {/* Stake-to-Attend Bilgi Kutusu */}
        {needsDeposit && (
          <div className={`mb-6 p-4 border rounded-xl text-left space-y-2 text-xs ${subSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-purple-400 font-semibold">
                <Coins className="w-4 h-4 shrink-0" />
                <span>
                  {lang === "tr"
                    ? `${requiredSol} SOL Katılım Depozitosu`
                    : `${requiredSol} SOL Attendance Deposit`}
                </span>
              </div>
              {publicKey && (
                <span
                  className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                    hasEnoughSol || isDepositConfirmed
                      ? "bg-emerald-500/15 text-emerald-500"
                      : "bg-red-500/15 text-red-400"
                  }`}
                >
                  {balanceLoading
                    ? lang === "tr"
                      ? "Bakiye ölçülüyor..."
                      : "Checking balance..."
                    : solBalance === null
                    ? lang === "tr"
                      ? "Bakiye alınamadı"
                      : "Balance unavailable"
                    : `${lang === "tr" ? "Bakiye" : "Balance"}: ${solBalance.toFixed(4)} SOL`}
                </span>
              )}
            </div>
            <p className={mutedText}>
              {lang === "tr" ? (
                <>
                  Etkinliğe katılıp QR okuttuğunda <strong>{requiredSol} SOL</strong> cüzdanına iade edilir ve cNFT rozetini kazanırsın.
                </>
              ) : (
                <>
                  Attend and scan the QR to receive your <strong>{requiredSol} SOL</strong> refund and mint your cNFT badge.
                </>
              )}
            </p>
            <div className="flex items-start gap-2 text-emerald-500 pt-1">
              <Users className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {lang === "tr" ? (
                  <>
                    Kayıt olup gelmeyenlerin depozitoları, etkinliğe katılanlar arasında <strong>eşit olarak paylaştırılır</strong>.
                  </>
                ) : (
                  <>
                    Deposits from no-shows are <strong>split equally</strong> among verified attendees.
                  </>
                )}
              </span>
            </div>
            <p className={`text-[11px] pt-1 ${mutedText}`}>
              {lang === "tr"
                ? "Gönderim, iade ve dağıtım ağ ücretlerini proje cüzdanı karşılar; öğrenciden yalnızca depozito çıkar."
                : "Network fees for deposits, refunds, and payouts are sponsored by the platform."}
            </p>
          </div>
        )}

        {/* Kazanılan Ek No-Show Payı Kartı (Varsa) */}
        {bonusPayout && (
          <div className="mb-5 p-4 bg-amber-500/15 border border-amber-500/40 rounded-xl text-left space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-amber-400 font-semibold">
              <span>{lang === "tr" ? "🎉 Gelmeyenlerin Havuzundan Ek Kazanç" : "🎉 No-Show Pool Bonus"}</span>
              <span className="font-mono">+{(bonusPayout.lamports / LAMPORTS_PER_SOL).toFixed(4)} SOL</span>
            </div>
            <p className="opacity-85">
              {lang === "tr" ? "Durum: " : "Status: "}
              <strong>
                {bonusPayout.state === "confirmed"
                  ? lang === "tr"
                    ? "Cüzdanına Aktarıldı"
                    : "Sent to Your Wallet"
                  : lang === "tr"
                  ? "Blokzincir Onayı Bekliyor"
                  : "Awaiting On-Chain Confirmation"}
              </strong>
            </p>
            {bonusPayout.tx_signature && (
              <a
                href={`https://explorer.solana.com/tx/${bonusPayout.tx_signature}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-amber-400 underline hover:opacity-80"
              >
                <span>{lang === "tr" ? "Ek Kazanç İşlemini Explorer'da Gör" : "View Bonus Tx on Explorer"}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {!publicKey ? (
          <div className="flex flex-col items-center gap-3">
            <p className={`text-xs ${mutedText}`}>
              {lang === "tr"
                ? "Devam etmek için Solana cüzdanını bağla:"
                : "Connect your Solana wallet to continue:"}
            </p>
            <WalletMultiButton />
          </div>
        ) : isAuthenticated === null ? (
          <div className={`py-6 flex flex-col items-center gap-2 text-xs ${mutedText}`}>
            <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
            <span>{lang === "tr" ? "Oturum kontrol ediliyor..." : "Checking session..."}</span>
          </div>
        ) : isAuthenticated === false ? (
          <div className="p-4 bg-amber-500/15 border border-amber-500/40 rounded-xl space-y-3 text-xs">
            <p>
              {lang === "tr"
                ? "Depozito yatırmak ve rozet alabilmek için cüzdanını imzalayarak Web3 oturumunu doğrula."
                : "Sign with your wallet to verify your Web3 session before staking or claiming."}
            </p>
            <button
              type="button"
              onClick={handleClaimLogin}
              disabled={authLoading}
              className="inline-flex items-center justify-center gap-2 w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg transition cursor-pointer"
            >
              {authLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{lang === "tr" ? "İmza Bekleniyor..." : "Awaiting Signature..."}</span>
                </>
              ) : (
                <span>{lang === "tr" ? "Cüzdanı İmzala ve Devam Et" : "Sign Wallet & Continue"}</span>
              )}
            </button>
            {authError && <p className="text-red-400 text-xs">{authError}</p>}
          </div>
        ) : claimed ? (
          <div className="space-y-4">
            <div className="p-5 bg-emerald-500/15 border border-emerald-500/40 rounded-xl space-y-2.5">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <h2 className="font-bold text-emerald-400 text-base">
                {lang === "tr"
                  ? "Katılım Onaylandı & cNFT Rozet Kazanıldı!"
                  : "Attendance Verified & cNFT Badge Claimed!"}
              </h2>
              <p className={`text-xs ${mutedText}`}>
                {needsDeposit
                  ? lang === "tr"
                    ? `cNFT rozetin Solana Devnet üzerinde basıldı ve ${requiredSol} SOL depozito iade sürecin başlatıldı.`
                    : `Your cNFT badge has been minted on Solana Devnet and your ${requiredSol} SOL refund has started.`
                  : lang === "tr"
                  ? "cNFT rozetin Solana Devnet üzerinde basıldı."
                  : "Your cNFT badge has been minted on Solana Devnet."}
              </p>

              {refundPayout && (
                <div className={`p-2.5 border border-emerald-500/30 rounded-lg text-xs text-emerald-400 space-y-1 ${subSurface}`}>
                  <div>
                    {lang === "tr" ? "Depozito İadesi" : "Deposit Refund"} ({(refundPayout.lamports / LAMPORTS_PER_SOL).toFixed(2)} SOL):{" "}
                    <strong>
                      {refundPayout.state === "confirmed"
                        ? lang === "tr"
                          ? "Cüzdanına İade Edildi"
                          : "Refunded to Wallet"
                        : lang === "tr"
                        ? "Onaylanıyor..."
                        : "Confirming..."}
                    </strong>
                  </div>
                  {refundPayout.tx_signature && (
                    <a
                      href={`https://explorer.solana.com/tx/${refundPayout.tx_signature}?cluster=devnet`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-400 underline hover:opacity-80"
                    >
                      <span>{lang === "tr" ? "İade İşlemini Explorer'da Gör" : "View Refund on Explorer"}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {assetId && (
                <div className={`p-2.5 rounded-lg border text-left space-y-1 ${subSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider opacity-70">
                      Asset ID
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(assetId).then(() => {
                          setCopiedAssetId(true);
                          setTimeout(() => setCopiedAssetId(false), 2000);
                        }).catch(() => {});
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[10px] font-semibold cursor-pointer"
                    >
                      {copiedAssetId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>
                        {copiedAssetId
                          ? lang === "tr"
                            ? "Kopyalandı"
                            : "Copied"
                          : lang === "tr"
                          ? "Kopyala"
                          : "Copy"}
                      </span>
                    </button>
                  </div>
                  <p className="text-[11px] font-mono text-emerald-400/90 break-all select-all">
                    {assetId}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                href="/#koleksiyonum"
                className="inline-flex items-center justify-center gap-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold py-3 px-4 rounded-xl transition"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{lang === "tr" ? "Rozetlerimi Gör" : "View My Badges"}</span>
              </Link>

              {txSignature && (
                <a
                  href={`https://explorer.solana.com/tx/${txSignature}?cluster=devnet`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold py-3 px-4 rounded-xl transition"
                >
                  <span>{lang === "tr" ? "cNFT İşlemini Doğrula" : "Verify on Explorer"}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-center">
              <WalletMultiButton />
            </div>

            {processingChain && (
              <div className="p-4 bg-purple-500/15 border border-purple-500/40 rounded-xl space-y-2 text-xs">
                <Loader2 className="w-6 h-6 animate-spin text-purple-400 mx-auto" />
                <p className="font-semibold text-purple-400">
                  {lang === "tr" ? "cNFT Blokzincirde Basılıyor..." : "Minting cNFT On-Chain..."}
                </p>
                <p className={mutedText}>
                  {lang === "tr"
                    ? "Solana Devnet onayı bekleniyor (otomatik kontrol ediliyor, lütfen sayfayı kapatmayın)."
                    : "Awaiting Solana Devnet confirmation (checking automatically, please keep this page open)."}
                </p>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 bg-red-500/15 border border-red-500/40 rounded-lg text-xs text-red-400 space-y-2">
                <div className="flex items-center justify-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
                {canRetryFailed && (
                  <button
                    onClick={() => submitClaim(activeToken, true)}
                    disabled={claiming}
                    className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white font-semibold px-3 py-1.5 rounded-lg transition cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{lang === "tr" ? "İşlemi Tekrar Dene" : "Retry Transaction"}</span>
                  </button>
                )}
              </div>
            )}

            {!isDepositConfirmed ? (
              <div className="space-y-3">
                {rsvpProcessing && (
                  <div className="p-3 bg-blue-500/15 border border-blue-500/40 rounded-xl text-xs text-blue-400 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>
                      {lang === "tr"
                        ? `${requiredSol} SOL depozito ödemen Solana Devnet üzerinde kesinleşiyor...`
                        : `Finalizing your ${requiredSol} SOL deposit on Solana Devnet...`}
                    </span>
                  </div>
                )}

                {!balanceLoading && balanceError && (
                  <div className="p-3 text-amber-400 text-sm">
                    {balanceError}
                    <button type="button" onClick={refreshBalance} className="ml-2 underline cursor-pointer">
                      {lang === "tr" ? "Bakiyeyi tekrar sorgula" : "Retry balance"}
                    </button>
                  </div>
                )}
                {!balanceLoading && solBalance !== null && !hasEnoughSol && !rsvpProcessing && (
                  <div className="p-3 bg-amber-500/15 border border-amber-500/40 rounded-xl text-xs text-amber-400 flex items-center justify-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === "tr" ? (
                        <>
                          Kayıt için cüzdanınızda en az <strong>{requiredSol} SOL</strong> bulunmalıdır. Ağ ücretini proje karşılar.
                        </>
                      ) : (
                        <>
                          You need at least <strong>{requiredSol} SOL</strong> to register. Network fees are sponsored.
                        </>
                      )}
                    </span>
                  </div>
                )}

                <button
                  onClick={handleRegisterStake}
                  disabled={rsvpLoading || rsvpProcessing || balanceLoading || !hasEnoughSol || isAfterWindow}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  {rsvpLoading || rsvpProcessing || balanceLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>
                        {balanceLoading
                          ? lang === "tr"
                            ? "Bakiye Kontrol Ediliyor..."
                            : "Checking Balance..."
                          : rsvpProcessing
                          ? lang === "tr"
                            ? "Blokzincir Onayı Bekleniyor..."
                            : "Awaiting On-Chain Confirmation..."
                          : lang === "tr"
                          ? "Cüzdan Onayı Bekleniyor..."
                          : "Awaiting Wallet Approval..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <Coins className="w-5 h-5" />
                      <span>
                        {lang === "tr"
                          ? `Katılacağım (${requiredSol} SOL Depozito Yatır)`
                          : `Register (${requiredSol} SOL Deposit)`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-xs text-emerald-500 space-y-1">
                  <div className="flex items-center justify-center gap-2 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {needsDeposit
                        ? lang === "tr"
                          ? `Etkinliğe kayıtlısın (${requiredSol} SOL depozito onaylandı)`
                          : `You are registered (${requiredSol} SOL deposit confirmed)`
                        : lang === "tr"
                        ? "Bu etkinlik için depozito gerekmiyor"
                        : "No deposit required for this event"}
                    </span>
                  </div>
                  {deposit?.payment_signature && (
                    <a
                      href={`https://explorer.solana.com/tx/${deposit.payment_signature}?cluster=devnet`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] underline hover:opacity-80"
                    >
                      <span>{lang === "tr" ? "Depozito İşlemini Explorer'da Gör" : "View Deposit on Explorer"}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {isBeforeWindow && windowOpenMs !== null ? (
                  <div className={`p-4 border rounded-xl text-xs space-y-1.5 ${subSurface}`}>
                    <div className="flex items-center justify-center gap-1.5 text-amber-400 font-semibold">
                      <Clock className="w-4 h-4" />
                      <span>{lang === "tr" ? "Yoklama Henüz Başlamadı" : "Check-in Not Open Yet"}</span>
                    </div>
                    <p className={mutedText}>
                      {lang === "tr" ? "QR okutma ve rozet alma ekranı etkinlikten 15 dakika önce (" : "QR check-in opens 15 minutes before the event ("}
                      <strong>
                        {new Date(windowOpenMs).toLocaleString(lang === "tr" ? "tr-TR" : "en-US", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </strong>
                      {lang === "tr" ? ") aktif olacaktır." : ")."}
                    </p>
                  </div>
                ) : isAfterWindow ? (
                  <div className="p-4 bg-red-500/15 border border-red-500/30 rounded-xl text-xs text-red-400 flex items-center justify-center gap-2">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === "tr"
                        ? "Bu etkinliğin yoklama ve rozet alma süresi sona ermiştir."
                        : "The check-in window for this event has closed."}
                    </span>
                  </div>
                ) : showScanner ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">
                        {lang === "tr" ? "Etkinlik QR Kodunu Okutun" : "Scan Event QR Code"}
                      </span>
                      <button
                        onClick={() => setShowScanner(false)}
                        className={`inline-flex items-center gap-1 hover:text-purple-400 cursor-pointer ${mutedText}`}
                      >
                        <X className="w-4 h-4" />
                        <span>{lang === "tr" ? "Kapat" : "Close"}</span>
                      </button>
                    </div>

                    {cameraError ? (
                      <div className="p-3 bg-red-500/15 border border-red-500/40 rounded-xl text-xs text-red-400">
                        {cameraError}
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-xl border border-purple-500/40 bg-black">
                        <div id="claim-inline-qr-reader" className="w-full" />
                      </div>
                    )}

                    {scanError && (
                      <div className="p-3 bg-amber-500/15 border border-amber-500/40 rounded-xl flex items-start gap-2 text-xs text-amber-400 text-left">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{scanError}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setErrorMsg(null);
                      if (activeToken) {
                        submitClaim(activeToken, false);
                      } else {
                        setScanError(null);
                        setCameraError(null);
                        setShowScanner(true);
                      }
                    }}
                    disabled={claiming || processingChain || !isAttendanceOpen}
                    className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {claiming || processingChain ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>{lang === "tr" ? "İşleniyor..." : "Processing..."}</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-5 h-5" />
                        <span>
                          {needsDeposit
                            ? lang === "tr"
                              ? `Rozetimi Al & ${requiredSol} SOL İadeyi Başlat (QR Okut)`
                              : `Claim Badge & Refund ${requiredSol} SOL (Scan QR)`
                            : lang === "tr"
                            ? "Rozetimi Al (QR Okut)"
                            : "Claim My Badge (Scan QR)"}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
    </main>
  );
}

function ClaimSession() {
  const params = useSearchParams();
  const { publicKey } = useWallet();
  return <ClaimContent key={JSON.stringify([publicKey?.toBase58(), params.get("event"), params.get("token")])} />;
}

export default function ClaimPage() {
  return (
    <div className="min-h-[calc(100vh-5rem)] bg-transparent flex items-center justify-center p-6">
      <Suspense fallback={<div className="text-slate-400 text-sm">Loading...</div>}>
        <ClaimSession />
      </Suspense>
    </div>
  );
}