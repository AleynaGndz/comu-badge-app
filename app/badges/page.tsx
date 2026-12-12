"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  Award,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  ExternalLink,
  Calendar,
} from "lucide-react";
import BadgeDetailModal, { type BadgeDetailData } from "../../components/BadgeDetailModal";
import BadgeImage from "../../components/BadgeImage";
import { BadgeGridSkeleton } from "../../components/SkeletonCards";
import { useAppSettings } from "../../context/AppSettingsContext";
import { useAuth } from "../../context/AuthContext";
import { useNow } from "../../hooks/useNow";
import { resolveBadgeText } from "../../lib/badge-labels";
import badgesCatalog from "../../badges.json";

interface CatalogBadge {
  badge_key: string;
  metadata_uri: string;
  tr_title?: string | null;
  en_title?: string | null;
  tr_desc?: string | null;
  en_desc?: string | null;
}

interface EarnedBadge {
  id: string;
  title: string;
  image_url: string;
  claimed_at: string;
  tx_signature?: string | null;
  asset_id?: string | null;
}

interface EventItem {
  id: string;
  title: string;
  event_date: string;
  badge_key?: string | null;
}

export default function BadgesCatalogPage() {
  const { publicKey } = useWallet();
  const { lang, theme, badgeFilter, setBadgeFilter } = useAppSettings();
  const { userProfile } = useAuth();
  const isDark = theme === "dark";

  const [catalog, setCatalog] = useState<CatalogBadge[]>([]);
  const [myBadges, setMyBadges] = useState<EarnedBadge[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const nowMs = useNow(30_000);
  const [loading, setLoading] = useState(true);
  const [selectedBadge, setSelectedBadge] = useState<BadgeDetailData | null>(null);

  const activeFilter = badgeFilter || "all";

  useEffect(() => {
    let active = true;

    async function loadBadgesData() {
      setLoading(true);
      try {
        // 1. Canlı rozet kataloğu ve etkinlikler
        const [catRes, evRes] = await Promise.all([
          fetch("/api/badges/catalog"),
          fetch("/api/events"),
        ]);
        const [catData, evData] = await Promise.all([catRes.json(), evRes.json()]);

        if (active && catData.success && Array.isArray(catData.badges)) {
          setCatalog(catData.badges);
        } else if (active) {
          const fallbackList: CatalogBadge[] = Object.entries(badgesCatalog).map(
            ([key, uri]) => ({
              badge_key: key,
              metadata_uri: uri,
            })
          );
          setCatalog(fallbackList);
        }

        if (active && evData.success && Array.isArray(evData.events)) {
          setEvents(evData.events);
        }

        // 2. Kullanıcının kazandığı rozetler
        const walletToQuery = publicKey?.toBase58() || userProfile?.wallet_address || null;
        if (walletToQuery) {
          const earnedRes = await fetch(
            `/api/badges?wallet=${encodeURIComponent(walletToQuery)}`
          );
          const earnedData = await earnedRes.json();
          if (active && earnedData.success && Array.isArray(earnedData.badges)) {
            setMyBadges(earnedData.badges);
          }
        } else if (active) {
          setMyBadges([]);
        }
      } catch {
        // Sessiz geç
      } finally {
        if (active) setLoading(false);
      }
    }

    loadBadgesData();
    return () => {
      active = false;
    };
  }, [publicKey, userProfile?.wallet_address]);

  // Yoklaması aktif (başlangıç + 2 saat geçmemiş) veya gelecekte olan etkinlikler
  const activeOrUpcomingEvents = events.filter((ev) => {
    if (!ev.badge_key) return false;
    if (nowMs === null) return true;
    const closeMs = new Date(ev.event_date).getTime() + 2 * 60 * 60 * 1000;
    return closeMs > nowMs;
  });

  const collectibleBadgeKeys = new Set(
    activeOrUpcomingEvents.map((ev) => ev.badge_key!.toLowerCase())
  );

  const ownedUris = new Set(myBadges.map((b) => b.image_url));
  const ownedTitles = new Set(myBadges.map((b) => b.title.toLowerCase()));

  const isOwnedBadge = (item: CatalogBadge) => {
    if (ownedUris.has(item.metadata_uri)) return true;
    if (ownedTitles.has(item.badge_key.toLowerCase())) return true;
    return false;
  };

  const displayedCatalog = catalog.filter((item) => {
    const owned = isOwnedBadge(item);
    if (activeFilter === "mine") return owned;
    if (activeFilter === "collectible") {
      return !owned && collectibleBadgeKeys.has(item.badge_key.toLowerCase());
    }
    return true;
  });

  const cardSurface = isDark
    ? "bg-slate-900/85 border-slate-800 text-white backdrop-blur-md"
    : "bg-white border-slate-200 text-slate-900 shadow-sm";
  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <div className="min-h-screen bg-transparent">
      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-purple-400 hover:underline mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{lang === "tr" ? "Ana Sayfaya Dön" : "Back to Home"}</span>
        </Link>

        {/* Başlık ve İstatistik */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/15 text-purple-400 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Solana Devnet Compressed NFT</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">
              {lang === "tr" ? "Kampüs cNFT Rozet Kataloğu" : "Campus cNFT Badge Catalog"}
            </h1>
            <p className={`text-sm mt-2 max-w-2xl ${mutedText}`}>
              {lang === "tr"
                ? "Üniversite etkinliklerine katılarak blokzincir üzerinde doğrulanabilir dijital rozetler toplayın ve kampüs içi ayrıcalıkların kilidini açın."
                : "Attend university events to collect verifiable on-chain digital badges and unlock campus-wide perks."}
            </p>
          </div>

          <div
            className={`px-4 py-3 rounded-2xl border flex items-center gap-3 shrink-0 ${cardSurface}`}
          >
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className={`text-[11px] ${mutedText}`}>
                {lang === "tr" ? "Koleksiyon İlerlemesi" : "Collection Progress"}
              </p>
              <p className="text-base font-bold">
                <span className="text-purple-400">{myBadges.length}</span> / {catalog.length}{" "}
                <span className="text-xs font-normal opacity-75">
                  {lang === "tr" ? "Rozet" : "Badges"}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Filtre Sekmeleri */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {[
            { id: "all", label: lang === "tr" ? "Tüm Rozetler" : "All Badges" },
            {
              id: "collectible",
              label: lang === "tr" ? "Toplanabilir Rozetler" : "Collectible Badges",
            },
            { id: "mine", label: lang === "tr" ? "Topladıklarım" : "My Collected" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                setBadgeFilter(tab.id as "all" | "collectible" | "mine")
              }
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                activeFilter === tab.id
                  ? "bg-purple-600 border-purple-500 text-white shadow-md shadow-purple-500/20"
                  : isDark
                  ? "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700"
                  : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Rozet Grid'i */}
        {loading ? (
          <BadgeGridSkeleton count={8} isDark={isDark} />
        ) : displayedCatalog.length === 0 ? (
          <div className={`p-10 rounded-2xl border text-center ${cardSurface}`}>
            <Award className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <p className="font-semibold">
              {activeFilter === "mine"
                ? lang === "tr"
                  ? "Henüz kazanılmış bir rozetiniz bulunmuyor."
                  : "You haven't collected any badges yet."
                : activeFilter === "collectible"
                ? lang === "tr"
                  ? "Şu an aktif veya gelecek etkinliklere tanımlı toplanabilir yeni rozet bulunmuyor."
                  : "No collectible badges assigned to active or upcoming events right now."
                : lang === "tr"
                ? "Gösterilecek rozet bulunamadı."
                : "No badges found."}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {displayedCatalog.map((item) => {
              const { title, desc } = resolveBadgeText(item.badge_key, lang, item);
              const owned = isOwnedBadge(item);
              const earnedRecord = myBadges.find(
                (b) =>
                  b.image_url === item.metadata_uri ||
                  b.title.toLowerCase() === item.badge_key.toLowerCase()
              );
              const linkedEvent = activeOrUpcomingEvents.find(
                (ev) => ev.badge_key?.toLowerCase() === item.badge_key.toLowerCase()
              );

              return (
                <div
                  key={item.badge_key}
                  className={`p-5 rounded-2xl border flex flex-col items-center justify-between text-center relative transition ${
                    owned
                      ? "border-emerald-500/50 shadow-lg shadow-emerald-500/10"
                      : "hover:border-purple-500/40"
                  } ${cardSurface}`}
                >
                  {owned && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      {lang === "tr" ? "Kazanıldı" : "Owned"}
                    </span>
                  )}

                  <div className="flex flex-col items-center">
                    <BadgeImage
                      uri={item.metadata_uri}
                      alt={title}
                      badgeKey={item.badge_key}
                      isDark={isDark}
                      size="lg"
                      className="mb-4"
                    />

                    <h2 className="font-bold text-base">{title}</h2>
                    <p className={`text-xs mt-1.5 leading-relaxed ${mutedText}`}>{desc}</p>
                  </div>

                  {linkedEvent && !owned && (
                    <Link
                      href={`/claim?event=${encodeURIComponent(linkedEvent.id)}&name=${encodeURIComponent(linkedEvent.title)}`}
                      className="mt-4 w-full py-2 px-3 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{linkedEvent.title}</span>
                    </Link>
                  )}

                  {owned && earnedRecord && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedBadge({
                          title,
                          description: desc,
                          image_url: item.metadata_uri,
                          badge_key: item.badge_key,
                          claimed_at: earnedRecord.claimed_at,
                          tx_signature: earnedRecord.tx_signature,
                          asset_id: earnedRecord.asset_id,
                        })
                      }
                      className="mt-4 w-full py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <span>{lang === "tr" ? "Rozet Detayları & Explorer" : "Badge Details & Explorer"}</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <BadgeDetailModal
        badge={selectedBadge}
        onClose={() => setSelectedBadge(null)}
        lang={lang}
        isDark={isDark}
      />
    </div>
  );
}