"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  Calendar,
  Clock,
  Award,
  ArrowLeft,
  ArrowRight,
  Coins,
  Users,
  Sparkles,
  Loader2,
  Building2,
} from "lucide-react";
import Navbar from "../../../components/Navbar";
import { useAppSettings } from "../../../context/AppSettingsContext";

interface EventItem {
  id: string;
  title: string;
  description?: string | null;
  event_date: string;
  club_id?: string | null;
  badge_key?: string | null;
  deposit_lamports?: number | null;
}

interface ClubItem {
  id: string;
  name: string;
}

interface CatalogBadge {
  badge_key: string;
  metadata_uri: string;
  tr_title?: string | null;
  en_title?: string | null;
  tr_desc?: string | null;
  en_desc?: string | null;
}

interface UserProfile {
  wallet_address: string;
  name?: string | null;
  role?: string | null;
}

function formatCountdown(diffMs: number, lang: "tr" | "en") {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) {
    return lang === "tr"
      ? `${days}g ${pad(hours)}s ${pad(minutes)}dk ${pad(seconds)}sn`
      : `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export default function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { publicKey } = useWallet();
  const { lang, theme } = useAppSettings();
  const isDark = theme === "dark";

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [event, setEvent] = useState<EventItem | null>(null);
  const [clubName, setClubName] = useState<string | null>(null);
  const [badgeInfo, setBadgeInfo] = useState<CatalogBadge | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadDetail() {
      setLoading(true);
      try {
        const [meRes, evRes, clubsRes, catRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/events"),
          fetch("/api/clubs"),
          fetch("/api/badges/catalog"),
        ]);

        const [meData, evData, clubsData, catData] = await Promise.all([
          meRes.json(),
          evRes.json(),
          clubsRes.json(),
          catRes.json(),
        ]);

        if (!active) return;

        if (
          meData.success &&
          meData.user &&
          (!publicKey || meData.user.wallet_address === publicKey.toBase58())
        ) {
          setUserProfile(meData.user);
        } else {
          setUserProfile(null);
        }

        const foundEvent: EventItem | undefined = Array.isArray(evData.events)
          ? evData.events.find((e: EventItem) => String(e.id) === String(id))
          : undefined;

        setEvent(foundEvent || null);

        if (foundEvent?.club_id && Array.isArray(clubsData.clubs)) {
          const foundClub = clubsData.clubs.find(
            (c: ClubItem) => String(c.id) === String(foundEvent.club_id)
          );
          if (foundClub) setClubName(foundClub.name);
        }

        if (foundEvent?.badge_key && Array.isArray(catData.badges)) {
          const foundBadge = catData.badges.find(
            (b: CatalogBadge) =>
              b.badge_key.toLowerCase() === foundEvent.badge_key!.toLowerCase()
          );
          if (foundBadge) setBadgeInfo(foundBadge);
        }
      } catch {
        // Sessiz geç
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDetail();
    return () => {
      active = false;
    };
  }, [id, publicKey]);

  const cardSurface = isDark
    ? "bg-slate-900/85 border-slate-800 text-white backdrop-blur-md"
    : "bg-white border-slate-200 text-slate-900 shadow-sm";
  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent">
        <Navbar userProfile={userProfile} />
        <div className="flex items-center justify-center py-28">
          <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-transparent">
        <Navbar userProfile={userProfile} />
        <main className="max-w-3xl mx-auto px-4 py-16 text-center">
          <div className={`p-8 rounded-2xl border space-y-4 ${cardSurface}`}>
            <h1 className="text-xl font-bold">
              {lang === "tr" ? "Etkinlik Bulunamadı" : "Event Not Found"}
            </h1>
            <p className={`text-sm ${mutedText}`}>
              {lang === "tr"
                ? "Aradığınız etkinlik silinmiş veya bağlantı geçersiz olabilir."
                : "The event you are looking for may have been removed or the link is invalid."}
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === "tr" ? "Ana Sayfaya Dön" : "Back to Home"}</span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const startMs = new Date(event.event_date).getTime();
  const openMs = startMs - 15 * 60 * 1000;
  const closeMs = startMs + 2 * 60 * 60 * 1000;

  const isUpcoming = nowTs < openMs;
  const isLive = nowTs >= openMs && nowTs <= closeMs;
  const isEnded = nowTs > closeMs;

  const depositLamports =
    typeof event.deposit_lamports === "number" ? event.deposit_lamports : 500_000_000;
  const depositSol = depositLamports / 1_000_000_000;

  const badgeTitle = badgeInfo
    ? lang === "tr"
      ? badgeInfo.tr_title || badgeInfo.badge_key
      : badgeInfo.en_title || badgeInfo.badge_key
    : event.badge_key;

  const badgeDesc = badgeInfo
    ? lang === "tr"
      ? badgeInfo.tr_desc || "UniBadge Kampüs Katılım Rozeti"
      : badgeInfo.en_desc || "UniBadge Campus Attendance Badge"
    : lang === "tr"
    ? "Solana Devnet üzerinde doğrulanmış cNFT rozet"
    : "Verified cNFT badge on Solana Devnet";

  return (
    <div className="min-h-screen bg-transparent">
      <Navbar userProfile={userProfile} />

      <main className="max-w-4xl mx-auto px-4 sm:px-8 py-8">
        <Link
          href="/#etkinlikler"
          className="inline-flex items-center gap-1.5 text-xs text-purple-400 hover:underline mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{lang === "tr" ? "Tüm Etkinliklere Dön" : "Back to All Events"}</span>
        </Link>

        {/* Ana Etkinlik Kartı */}
        <div className={`rounded-2xl border p-6 sm:p-8 space-y-6 ${cardSurface}`}>
          {/* Durum ve Kulüp Etiketleri */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {isLive ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                  ● {lang === "tr" ? "Yoklama & QR Aktif" : "Check-in & QR Open"}
                </span>
              ) : isUpcoming ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40">
                  {lang === "tr" ? "Yaklaşan Etkinlik" : "Upcoming Event"}
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-500/20 text-slate-400">
                  {lang === "tr" ? "Etkinlik Tamamlandı" : "Event Completed"}
                </span>
              )}

              {clubName && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{clubName}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-400">
              <Calendar className="w-4 h-4" />
              <span>
                {new Date(event.event_date).toLocaleString(lang === "tr" ? "tr-TR" : "en-US", {
                  dateStyle: "long",
                  timeStyle: "short",
                })}
              </span>
            </div>
          </div>

          {/* Başlık ve Açıklama */}
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{event.title}</h1>
            <p className={`text-sm mt-3 leading-relaxed ${mutedText}`}>
              {event.description ||
                (lang === "tr"
                  ? "Bu etkinlik için ayrıntılı açıklama girilmemiş. Katılımınızı QR ile doğrulayarak etkinliğe özel cNFT rozetinizi kazanabilirsiniz."
                  : "No detailed description provided. Verify your attendance via QR to claim your event cNFT badge.")}
            </p>
          </div>

          {/* Canlı Geri Sayım & Depozito Özeti */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div
              className={`p-4 rounded-xl border ${
                isDark ? "bg-slate-950/70 border-slate-800" : "bg-slate-50 border-slate-200"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-purple-400 mb-1">
                <Clock className="w-4 h-4" />
                <span>
                  {isUpcoming
                    ? lang === "tr"
                      ? "Yoklama Açılışına Kalan Süre"
                      : "Time Until Check-in Opens"
                    : isLive
                    ? lang === "tr"
                      ? "Yoklama Kapanışına Kalan Süre"
                      : "Time Until Check-in Closes"
                    : lang === "tr"
                    ? "Durum"
                    : "Status"}
                </span>
              </div>
              <p className="text-xl font-mono font-extrabold tracking-wider">
                {isUpcoming
                  ? formatCountdown(openMs - nowTs, lang)
                  : isLive
                  ? formatCountdown(closeMs - nowTs, lang)
                  : lang === "tr"
                  ? "Süre Doldu"
                  : "Closed"}
              </p>
            </div>

            <div
              className={`p-4 rounded-xl border ${
                isDark ? "bg-slate-950/70 border-slate-800" : "bg-slate-50 border-slate-200"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 mb-1">
                <Coins className="w-4 h-4" />
                <span>{lang === "tr" ? "Katılım Depozitosu (Stake-to-Attend)" : "Attendance Deposit"}</span>
              </div>
              <p className="text-xl font-extrabold">
                {depositSol > 0
                  ? `${depositSol} SOL`
                  : lang === "tr"
                  ? "Ücretsiz (0 SOL)"
                  : "Free (0 SOL)"}
              </p>
              <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                {depositSol > 0
                  ? lang === "tr"
                    ? "QR okuttuğunda tam iade edilir + gelmeyenlerin havuzundan pay kazandırır."
                    : "Fully refunded upon QR check-in + share of no-show pool."
                  : lang === "tr"
                  ? "Depozito gerektirmez, doğrudan QR ile rozet kazanılır."
                  : "No deposit required, claim badge directly via QR."}
              </p>
            </div>
          </div>

          {/* Kazanılacak cNFT Rozet Önizlemesi */}
          {event.badge_key && (
            <div
              className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-center gap-5 ${
                isDark
                  ? "bg-purple-950/20 border-purple-500/30"
                  : "bg-purple-50/70 border-purple-200"
              }`}
            >
              {badgeInfo?.metadata_uri ? (
                <div className="w-24 h-24 rounded-full bg-slate-900 p-2 flex items-center justify-center shrink-0 overflow-hidden shadow-md">
                  <img
                    src={`/api/badge-image?uri=${encodeURIComponent(badgeInfo.metadata_uri)}`}
                    alt={badgeTitle || event.badge_key}
                    className="w-full h-full object-contain mix-blend-lighten"
                  />
                </div>
              ) : (
                <div className="w-20 h-20 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
                  <Award className="w-10 h-10" />
                </div>
              )}

              <div className="text-center sm:text-left">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-purple-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{lang === "tr" ? "Kazanılacak cNFT Rozet" : "Reward cNFT Badge"}</span>
                </span>
                <h2 className="text-lg font-bold mt-0.5">{badgeTitle}</h2>
                <p className={`text-xs mt-1 ${mutedText}`}>{badgeDesc}</p>
              </div>
            </div>
          )}

          {/* Katılım Butonu */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-700/30">
            <div className={`flex items-center gap-2 text-xs ${mutedText}`}>
              <Users className="w-4 h-4 text-purple-400 shrink-0" />
              <span>
                {lang === "tr"
                  ? "Blokzincir ağ ücretleri platform tarafından karşılanır."
                  : "Blockchain network gas fees are sponsored by the platform."}
              </span>
            </div>

            <Link
              href={`/claim?event=${encodeURIComponent(event.id)}&name=${encodeURIComponent(event.title)}`}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition ${
                isEnded
                  ? "bg-slate-700 text-slate-300 hover:bg-slate-600"
                  : "bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-500/25"
              }`}
            >
              <Award className="w-4 h-4" />
              <span>
                {isEnded
                  ? lang === "tr"
                    ? "Etkinlik Kayıtlarını Görüntüle"
                    : "View Event Status"
                  : lang === "tr"
                  ? "Etkinliğe Katıl / Rozet Al"
                  : "Join Event / Claim Badge"}
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}