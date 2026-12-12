"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  Calendar,
  Award,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Loader2,
  Pencil,
  Check,
  X,
  Gift,
  AlertCircle,
  Filter,
  Users,
  QrCode,
} from "lucide-react";
import badgesCatalog from "../badges.json";
import BadgeDetailModal, { type BadgeDetailData } from "../components/BadgeDetailModal";
import BadgeImage from "../components/BadgeImage";
import EventCard, { type EventCardItem } from "../components/EventCard";
import RewardCard, {
  type RewardCampaignItem,
  type StudentCouponItem,
} from "../components/RewardCard";
import { EventGridSkeleton, RewardGridSkeleton } from "../components/SkeletonCards";
import { useAppSettings } from "../context/AppSettingsContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useNow } from "../hooks/useNow";
import { resolveBadgeText } from "../lib/badge-labels";

type EventItem = EventCardItem;

interface ClubItem {
  id: string;
  name: string;
}

interface BadgeItem {
  id: string;
  title: string;
  image_url?: string;
  claimed_at?: string;
  tx_signature?: string;
  asset_id?: string | null;
}

type RewardCampaign = RewardCampaignItem;
type StudentCoupon = StudentCouponItem;

interface ServerBalance {
  available: number;
  spent: number;
  total: number;
}

interface CatalogBadgeItem {
  badge_key: string;
  metadata_uri: string;
  image_url?: string | null;
  tr_title?: string | null;
  en_title?: string | null;
  tr_desc?: string | null;
  en_desc?: string | null;
}

export default function Home() {
  const { publicKey } = useWallet();
  const {
    lang,
    theme,
    selectedUniversity,
    selectedClubId,
    badgeFilter,
    resetFilters,
  } = useAppSettings();
  const { userProfile, setUserProfile, authLoading, authError, signIn } = useAuth();
  const { showToast } = useToast();

  const isDark = theme === "dark";

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const nowMs = useNow(30_000);
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [catalogBadges, setCatalogBadges] = useState<CatalogBadgeItem[]>(() =>
    Object.entries(badgesCatalog).map(([key, uri]) => ({
      badge_key: key,
      metadata_uri: uri,
    }))
  );
  const [myBadges, setMyBadges] = useState<BadgeItem[]>([]);
  const [rewards, setRewards] = useState<RewardCampaign[]>([]);
  const [loadingRewards, setLoadingRewards] = useState(true);
  const [myCoupons, setMyCoupons] = useState<StudentCoupon[]>([]);
  const [serverBalance, setServerBalance] = useState<ServerBalance | null>(null);
  const [couponLoadingId, setCouponLoadingId] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [registeredEventIds, setRegisteredEventIds] = useState<string[]>([]);
  const [registeredEventsLoaded, setRegisteredEventsLoaded] = useState(false);

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [selectedBadgeDetail, setSelectedBadgeDetail] = useState<BadgeDetailData | null>(null);
  const [eventSearch, setEventSearch] = useState("");
  const [eventStatusFilter, setEventStatusFilter] = useState<
    "active_upcoming" | "registered" | "live" | "upcoming" | "ended" | "all"
  >("active_upcoming");

  const t = {
    heroBadge:
      lang === "tr"
        ? "Solana Devnet • Çoklu Kampüs cNFT Platformu"
        : "Solana Devnet • Multi-Campus cNFT Platform",
    heroTitle:
      lang === "tr"
        ? "Kampüs Etkinliklerine Katıl, cNFT Rozet Topla, Ödülleri Aç"
        : "Join Campus Events, Collect cNFT Badges, Unlock Perks",
    heroDesc:
      lang === "tr"
        ? "Kulüp etkinliklerine kayıt ol, alandaki QR kodu okutarak blokzincir onaylı rozetini cüzdanına al ve yerel sponsor indirimlerinden yararlan."
        : "Register for club events, scan the venue QR code to mint your on-chain badge, and unlock local sponsor discounts.",
    exploreEventsBtn: lang === "tr" ? "Etkinlikleri Keşfet" : "Explore Events",
    exploreClubsBtn: lang === "tr" ? "Kulüpleri İncele" : "Browse Clubs",
    statActiveEvents: lang === "tr" ? "Aktif / Yaklaşan Etkinlik" : "Active / Upcoming Events",
    statCollectibleBadges: lang === "tr" ? "Kazanılabilir Rozet" : "Collectible Badges",
    statSponsorDeals: lang === "tr" ? "Sponsor Fırsatı" : "Sponsor Deals",
    verifiedSession:
      lang === "tr"
        ? "Web3 Oturumu Doğrulandı (Supabase Kayıtlı)"
        : "Web3 Session Verified (Supabase Registered)",
    pendingSession:
      lang === "tr"
        ? "Cüzdan Bağlandı — Oturum Doğrulaması Bekleniyor"
        : "Wallet Connected — Awaiting Session Verification",
    connectPrompt:
      lang === "tr"
        ? "Üniversite kulüp etkinliklerinden cNFT rozetleri toplamak ve kampüs ödüllerini açmak için sağ üstten cüzdanını bağla."
        : "Connect your wallet in the top right to collect cNFT badges from university club events and unlock campus rewards.",
    signAndLogin: lang === "tr" ? "Cüzdanı İmzala ve Giriş Yap" : "Sign Wallet & Login",
    awaitingSign: lang === "tr" ? "İmza Bekleniyor..." : "Awaiting Signature...",
    edit: lang === "tr" ? "Düzenle" : "Edit",
    address: lang === "tr" ? "Adres" : "Address",
    myCollection: lang === "tr" ? "Koleksiyonum" : "My Collection",
    badgeUnit: lang === "tr" ? "Rozet" : "Badges",
    verifiedCnft: lang === "tr" ? "Doğrulanmış cNFT" : "Verified cNFT",
    noBadgesYet:
      lang === "tr"
        ? "Henüz cüzdanında rozet görünmüyor. Etkinlik alanındaki QR kodu okutarak ilk rozetini alabilirsin!"
        : "No badges in your wallet yet. Scan the QR code at an event venue to claim your first badge!",
    sponsorRewardsTitle:
      lang === "tr" ? "Öne Çıkan Sponsor İndirimleri" : "Featured Sponsor Discounts",
    viewAllSponsors: lang === "tr" ? "Tüm Kampanyalar" : "All Campaigns",
    currentBalance: lang === "tr" ? "Mevcut Bakiyen" : "Available Balance",
    spent: lang === "tr" ? "Harcanan" : "Spent",
    total: lang === "tr" ? "Toplam" : "Total",
    unlocked: lang === "tr" ? "Kilit Açıldı" : "Unlocked",
    specialReq: lang === "tr" ? "Özel Şart" : "Special Req",
    createCoupon: lang === "tr" ? "Kupon Kodumu Oluştur" : "Generate My Coupon Code",
    creatingCoupon: lang === "tr" ? "Kupon Oluşturuluyor..." : "Generating Coupon...",
    progress: lang === "tr" ? "İlerleme" : "Progress",
    moreNeeded: lang === "tr" ? "rozet daha" : "more badges",
    collectibleCatalog:
      lang === "tr" ? "Öne Çıkan Üniversite Rozetleri" : "Featured University Badges",
    viewAllBadges: lang === "tr" ? "Tüm Rozetler" : "All Badges",
    activeEvents: lang === "tr" ? "Kampüs Etkinlikleri" : "Campus Events",
    joinEvent: lang === "tr" ? "Etkinliğe Katıl / Rozet Al" : "Join Event / Claim Badge",
    registeredBadge: lang === "tr" ? "Kayıtlısın" : "Registered",
    clearFilter: lang === "tr" ? "Filtreyi Temizle" : "Clear Filter",
    activeFilterLabel: lang === "tr" ? "Aktif Filtre:" : "Active Filter:",
  };

  useEffect(() => {
    fetch("/api/events")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.events)) {
          setEvents(data.events);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingEvents(false));

    fetch("/api/clubs")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.clubs)) {
          setClubs(data.clubs);
        }
      })
      .catch(() => {});

    fetch("/api/rewards")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.rewards)) {
          setRewards(data.rewards);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingRewards(false));

    fetch("/api/badges/catalog")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.badges) && data.badges.length > 0) {
          setCatalogBadges(data.badges);
        }
      })
      .catch(() => {});
  }, []);

  const walletKey = publicKey?.toBase58() ?? null;
  const [previousWalletKey, setPreviousWalletKey] = useState(walletKey);
  if (previousWalletKey !== walletKey) {
    setPreviousWalletKey(walletKey);
    setMyCoupons([]);
    setServerBalance(null);
    setMyBadges([]);
    setRegisteredEventIds([]);
    setRegisteredEventsLoaded(false);
  }
  const [previousProfile, setPreviousProfile] = useState(userProfile);
  if (previousProfile !== userProfile) {
    setPreviousProfile(userProfile);
    if (!userProfile) {
      setMyCoupons([]);
      setServerBalance(null);
      setRegisteredEventIds([]);
      setRegisteredEventsLoaded(false);
    } else {
      setNameInput(userProfile.name || "");
    }
  }

  useEffect(() => {
    if (!walletKey) return;
    let active = true;

    fetch(`/api/badges?wallet=${encodeURIComponent(walletKey)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.success && Array.isArray(data.badges)) {
          setMyBadges(data.badges);
        } else {
          setMyBadges([]);
        }
      })
      .catch(() => {
        if (active) setMyBadges([]);
      });
    return () => {
      active = false;
    };
  }, [walletKey]);

  useEffect(() => {
    if (!userProfile) return;
    let active = true;

    fetch("/api/coupons")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.success && Array.isArray(data.coupons)) {
          setMyCoupons(data.coupons);
        }
        if (data.success && data.balance) {
          setServerBalance({
            available: Number(data.balance.available ?? 0),
            spent: Number(data.balance.spent ?? 0),
            total: Number(data.balance.total ?? 0),
          });
        }
      })
      .catch(() => {});

    fetch("/api/rewards?eligibility=true")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.success && Array.isArray(data.rewards)) {
          setRewards(data.rewards);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [userProfile]);

  // Kayıt yaptırılan (RSVP) etkinlikleri yalnızca ilgili sekme açıldığında kontrol et (rate-limit korumalı)
  const isStudentUser = Boolean(userProfile && (!userProfile.role || userProfile.role === "student"));
  const loadingRegisteredEvents =
    eventStatusFilter === "registered" &&
    isStudentUser &&
    events.length > 0 &&
    !registeredEventsLoaded;

  useEffect(() => {
    if (
      eventStatusFilter !== "registered" ||
      !isStudentUser ||
      events.length === 0 ||
      registeredEventsLoaded
    ) {
      return;
    }
    let active = true;

    async function checkRegisteredEvents() {
      const confirmedIds: string[] = [];
      for (const ev of events) {
        if (!active) return;
        try {
          const res = await fetch(`/api/rsvp?event=${encodeURIComponent(ev.id)}`);
          if (res.status === 401 || res.status === 403 || res.status === 429) {
            break;
          }
          const data = await res.json().catch(() => ({}));
          if (data.deposit?.state === "confirmed") {
            confirmedIds.push(ev.id);
          }
        } catch {}
      }
      if (!active) return;
      setRegisteredEventIds(confirmedIds);
      setRegisteredEventsLoaded(true);
    }

    checkRegisteredEvents();
    return () => {
      active = false;
    };
  }, [eventStatusFilter, isStudentUser, events, registeredEventsLoaded]);

  const handleWalletLogin = async () => {
    const loggedIn = await signIn();
    if (loggedIn) {
      setNameInput(loggedIn.name || "");
    }
  };

  const handleSaveName = async () => {
    if (!nameInput.trim()) return;
    setSavingName(true);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nameInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUserProfile(data.user);
        setIsEditingName(false);
        showToast(
          lang === "tr" ? "Görünen adın güncellendi!" : "Display name updated!",
          "success"
        );
      }
    } finally {
      setSavingName(false);
    }
  };

  const handleClaimCoupon = async (rewardId: string) => {
    if (!userProfile) return;
    setCouponLoadingId(rewardId);
    setCouponError(null);

    try {
      const res = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reward_id: rewardId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.coupon) {
        throw new Error(data.message || "Error");
      }

      const refreshRes = await fetch("/api/coupons");
      const refreshData = await refreshRes.json();
      if (refreshData.success) {
        if (Array.isArray(refreshData.coupons)) setMyCoupons(refreshData.coupons);
        if (refreshData.balance) {
          setServerBalance({
            available: Number(refreshData.balance.available ?? 0),
            spent: Number(refreshData.balance.spent ?? 0),
            total: Number(refreshData.balance.total ?? 0),
          });
        }
      }
      showToast(
        lang === "tr" ? "Kupon kodun oluşturuldu!" : "Your coupon code is ready!",
        "success"
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error";
      setCouponError(msg);
      showToast(msg, "error");
    } finally {
      setCouponLoadingId(null);
    }
  };

  const totalBadges = serverBalance ? serverBalance.total : myBadges.length;
  const spentBadges = serverBalance ? serverBalance.spent : 0;
  const badgeCount = serverBalance ? serverBalance.available : Math.max(0, totalBadges - spentBadges);

  const filteredEvents = events.filter((ev) => {
    if (selectedClubId && ev.club_id !== selectedClubId) return false;
    return true;
  });

  const selectedClubName = selectedClubId
    ? clubs.find((c) => c.id === selectedClubId)?.name || selectedClubId
    : null;

  const activeOrUpcomingCount = filteredEvents.filter((ev) => {
    if (nowMs === null) return true;
    const closeMs = new Date(ev.event_date).getTime() + 2 * 60 * 60 * 1000;
    return nowMs <= closeMs;
  }).length;

  const cardSurface = isDark
    ? "bg-slate-900/80 border-slate-800 !text-white backdrop-blur-md"
    : "bg-white border-slate-200 !text-slate-900 shadow-sm";

  const mutedText = isDark ? "!text-slate-400" : "!text-slate-600";

  // Ana sayfada vitrin olarak gösterilecek özet rozet listesi (ilk 3 rozet)
  const featuredCatalogItems = catalogBadges.slice(0, 3).map((b) => {
    const { title, desc } = resolveBadgeText(b.badge_key, lang, b);
    return {
      key: b.badge_key,
      uri: b.metadata_uri || b.image_url || "",
      title,
      desc,
    };
  });

  return (
    <div className="min-h-screen bg-transparent">
      <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-8">
        {/* Aktif Filtre Bildirim Çubuğu */}
        {(selectedUniversity || selectedClubId || badgeFilter !== "all") && (
          <div className={`mb-6 px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs ${cardSurface}`}>
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-purple-400" />
              <span>
                {t.activeFilterLabel}{" "}
                <strong className="text-purple-400 uppercase">
                  {selectedClubName || selectedUniversity || badgeFilter}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-purple-400 hover:underline font-semibold cursor-pointer"
            >
              {t.clearFilter}
            </button>
          </div>
        )}

        {/* 1. Kompakt Hero & Canlı İstatistik Şeridi */}
        <section
          className={`mb-8 rounded-3xl border p-6 sm:p-8 relative overflow-hidden ${
            isDark
              ? "bg-gradient-to-br from-slate-900/95 via-purple-950/30 to-slate-900/95 border-purple-500/25"
              : "bg-gradient-to-br from-white via-purple-50/60 to-indigo-50/60 border-purple-200 shadow-sm"
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-400 border border-purple-500/30">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.heroBadge}</span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
                {t.heroTitle}
              </h1>
              <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{t.heroDesc}</p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href="#etkinlikler"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-purple-500/20 transition"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{t.exploreEventsBtn}</span>
                </a>
                <Link
                  href="/scan"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-emerald-500/20 transition"
                >
                  <QrCode className="w-4 h-4" />
                  <span>{lang === "tr" ? "QR Okut" : "Scan QR"}</span>
                </Link>
                <Link
                  href="/clubs"
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                    isDark
                      ? "bg-slate-900/80 border-slate-700 text-slate-200 hover:border-purple-500"
                      : "bg-white border-slate-300 text-slate-700 hover:border-purple-500"
                  }`}
                >
                  <Users className="w-4 h-4 text-purple-400" />
                  <span>{t.exploreClubsBtn}</span>
                </Link>
              </div>
            </div>

            {/* Hızlı Platform İstatistikleri */}
            <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5 sm:gap-3 shrink-0 lg:w-60">
              <div
                className={`p-3 rounded-2xl border ${
                  isDark ? "bg-slate-950/70 border-slate-800" : "bg-white/90 border-slate-200"
                }`}
              >
                <p className={`text-[11px] ${mutedText}`}>{t.statActiveEvents}</p>
                <p className="text-lg sm:text-xl font-extrabold text-purple-400 mt-0.5">
                  {activeOrUpcomingCount}
                </p>
              </div>
              <div
                className={`p-3 rounded-2xl border ${
                  isDark ? "bg-slate-950/70 border-slate-800" : "bg-white/90 border-slate-200"
                }`}
              >
                <p className={`text-[11px] ${mutedText}`}>{t.statCollectibleBadges}</p>
                <p className="text-lg sm:text-xl font-extrabold text-indigo-400 mt-0.5">
                  {catalogBadges.length}
                </p>
              </div>
              <div
                className={`p-3 rounded-2xl border ${
                  isDark ? "bg-slate-950/70 border-slate-800" : "bg-white/90 border-slate-200"
                }`}
              >
                <p className={`text-[11px] ${mutedText}`}>{t.statSponsorDeals}</p>
                <p className="text-lg sm:text-xl font-extrabold text-emerald-400 mt-0.5">
                  {rewards.length}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Profil & Cüzdan Doğrulama Kartı */}
        <div id="profil-karti" className="text-center mb-10 scroll-mt-24">
          {publicKey ? (
            <div
              className={`p-5 sm:p-6 rounded-2xl border space-y-3 ${
                isDark
                  ? "bg-slate-900/85 border-purple-500/30"
                  : "bg-white/95 border-purple-300 shadow-md"
              }`}
            >
              <div className="flex items-center justify-center gap-2 text-emerald-500 font-semibold text-sm">
                <ShieldCheck className="w-5 h-5" />
                <span>{userProfile ? t.verifiedSession : t.pendingSession}</span>
              </div>

              {userProfile && (
                <div className="pt-1 flex items-center justify-center gap-2">
                  {isEditingName ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        className={`border rounded-lg px-3 py-1.5 text-sm focus:outline-none ${
                          isDark
                            ? "bg-slate-950 border-purple-500/50 text-white"
                            : "bg-slate-50 border-purple-400 text-slate-900"
                        }`}
                      />
                      <button
                        onClick={handleSaveName}
                        disabled={savingName}
                        className="p-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-white cursor-pointer"
                      >
                        {savingName ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => {
                          setIsEditingName(false);
                          setNameInput(userProfile.name || "");
                        }}
                        className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-sm">
                      <span>
                        <strong className="text-purple-400">{userProfile.name || "UniBadge User"}</strong>
                      </span>
                      <button
                        onClick={() => setIsEditingName(true)}
                        className={`text-xs hover:text-purple-400 inline-flex items-center gap-1 underline cursor-pointer ${mutedText}`}
                      >
                        <Pencil className="w-3 h-3" />
                        <span>{t.edit}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <p className={`text-xs break-all ${mutedText}`}>
                {t.address}: {publicKey.toBase58()}
              </p>

              {!userProfile && (
                <div className="pt-2">
                  <button
                    onClick={handleWalletLogin}
                    disabled={authLoading}
                    className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition cursor-pointer"
                  >
                    {authLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t.awaitingSign}</span>
                      </>
                    ) : (
                      <span>{t.signAndLogin}</span>
                    )}
                  </button>
                </div>
              )}

              {authError && <p className="text-xs text-red-400 mt-2">{authError}</p>}
            </div>
          ) : (
            <div className={`p-5 rounded-2xl border ${cardSurface}`}>
              <p className="font-medium text-sm">{t.connectPrompt}</p>
            </div>
          )}
        </div>

        {/* 3. Koleksiyonum (Cüzdan Bağlıysa) */}
        {publicKey && (
          <div id="koleksiyonum" className="mb-12 scroll-mt-24">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-yellow-400" />
                <h2 className="text-lg font-bold">
                  {t.myCollection} ({myBadges.length} {t.badgeUnit})
                </h2>
              </div>
              <Link
                href="/profile"
                className="text-xs font-semibold text-purple-400 hover:text-purple-300 inline-flex items-center gap-1"
              >
                <span>{lang === "tr" ? "Profilime Git" : "Go to Profile"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {myBadges.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {myBadges.map((badge) => (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() =>
                      setSelectedBadgeDetail({
                        title: badge.title,
                        image_url: badge.image_url,
                        claimed_at: badge.claimed_at,
                        tx_signature: badge.tx_signature,
                        asset_id: badge.asset_id,
                      })
                    }
                    className={`border hover:border-purple-500/50 hover:-translate-y-0.5 rounded-2xl p-4 flex flex-col items-center text-center transition cursor-pointer ${cardSurface}`}
                  >
                    <BadgeImage
                      uri={badge.image_url}
                      alt={badge.title}
                      isDark={isDark}
                      size="lg"
                      className="mb-3"
                    />
                    <h3 className="font-semibold text-sm">{badge.title}</h3>
                    <span className="text-[11px] text-emerald-500 mt-1">{t.verifiedCnft}</span>
                    <span className="text-[10px] text-purple-400/80 mt-1">
                      {lang === "tr" ? "Detayları Gör" : "View Details"}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className={`p-5 border border-dashed rounded-2xl text-center text-sm ${cardSurface} ${mutedText}`}>
                {t.noBadgesYet}
              </div>
            )}
          </div>
        )}

        {/* 4. Kampüs Etkinlikleri (Öncelikli Vitrin + Kayıt Yaptırdıklarım Sekmesi) */}
        <div id="etkinlikler" className="mb-14 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-bold">{t.activeEvents}</h2>
            </div>

            <input
              type="text"
              aria-label={lang === "tr" ? "Etkinlik ara" : "Search events"}
              value={eventSearch}
              onChange={(e) => setEventSearch(e.target.value)}
              placeholder={lang === "tr" ? "Etkinlik ara..." : "Search events..."}
              className={`w-full sm:w-64 px-3.5 py-2 rounded-xl border text-xs outline-none transition ${
                isDark
                  ? "bg-slate-900/90 border-slate-700 text-white focus:border-purple-500"
                  : "bg-white border-slate-300 text-slate-900 focus:border-purple-500"
              }`}
            />
          </div>

          {/* Durum & Kayıt Filtre Sekmeleri */}
          <div className="flex flex-wrap items-center gap-2 mb-5">
            {[
              {
                id: "active_upcoming",
                label: lang === "tr" ? "Aktif & Yaklaşan" : "Active & Upcoming",
              },
              {
                id: "registered",
                label: registeredEventsLoaded
                  ? lang === "tr"
                    ? `Kayıt Yaptırdıklarım (${registeredEventIds.length})`
                    : `My Registrations (${registeredEventIds.length})`
                  : lang === "tr"
                  ? "Kayıt Yaptırdıklarım"
                  : "My Registrations",
              },
              { id: "live", label: lang === "tr" ? "Yoklama Aktif" : "Check-in Open" },
              { id: "upcoming", label: lang === "tr" ? "Yaklaşan" : "Upcoming" },
              { id: "ended", label: lang === "tr" ? "Tamamlanan" : "Completed" },
              { id: "all", label: lang === "tr" ? "Tümü" : "All" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setEventStatusFilter(
                    tab.id as
                      | "active_upcoming"
                      | "registered"
                      | "live"
                      | "upcoming"
                      | "ended"
                      | "all"
                  )
                }
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  eventStatusFilter === tab.id
                    ? "bg-purple-600 border-purple-500 text-white"
                    : isDark
                    ? "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700"
                    : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {(() => {
            const visibleEvents = filteredEvents.filter((ev) => {
              if (
                eventSearch.trim() &&
                !ev.title.toLowerCase().includes(eventSearch.toLowerCase()) &&
                !(ev.description || "").toLowerCase().includes(eventSearch.toLowerCase())
              ) {
                return false;
              }
              const startMs = new Date(ev.event_date).getTime();
              const openMs = startMs - 15 * 60 * 1000;
              const closeMs = startMs + 2 * 60 * 60 * 1000;

              if (eventStatusFilter === "registered") {
                return registeredEventIds.includes(ev.id);
              }
              if (nowMs === null) return true;
              if (eventStatusFilter === "active_upcoming") {
                return nowMs <= closeMs;
              }
              if (eventStatusFilter === "upcoming") return nowMs < openMs;
              if (eventStatusFilter === "live") return nowMs >= openMs && nowMs <= closeMs;
              if (eventStatusFilter === "ended") return nowMs > closeMs;
              return true;
            });

            if (loadingEvents) {
              return <EventGridSkeleton count={4} isDark={isDark} />;
            }

            if (loadingRegisteredEvents) {
              return (
                <div className={`p-6 rounded-2xl border text-center text-xs flex items-center justify-center gap-2 ${cardSurface} ${mutedText}`}>
                  <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                  <span>
                    {lang === "tr"
                      ? "Kayıtlı etkinliklerin kontrol ediliyor..."
                      : "Checking your registered events..."}
                  </span>
                </div>
              );
            }

            if (visibleEvents.length === 0) {
              return (
                <div className={`p-6 rounded-2xl border text-center text-xs space-y-2 ${cardSurface} ${mutedText}`}>
                  <p>
                    {eventStatusFilter === "registered"
                      ? publicKey
                        ? lang === "tr"
                          ? "Henüz depozito yatırarak kayıt yaptırdığınız bir etkinlik bulunmuyor."
                          : "You have not registered with a deposit for any event yet."
                        : lang === "tr"
                        ? "Kayıt yaptırdığınız etkinlikleri görmek için cüzdanınızı bağlayın."
                        : "Connect your wallet to see your registered events."
                      : lang === "tr"
                      ? "Seçilen filtreye uygun etkinlik bulunamadı."
                      : "No events match the selected filter."}
                  </p>
                  {eventStatusFilter === "active_upcoming" && events.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEventStatusFilter("all")}
                      className="text-purple-400 hover:underline font-semibold cursor-pointer"
                    >
                      {lang === "tr"
                        ? `Geçmiş dahil tüm etkinlikleri göster (${events.length})`
                        : `Show all events including past (${events.length})`}
                    </button>
                  )}
                </div>
              );
            }

            return (
              <div className="grid md:grid-cols-2 gap-4">
                {visibleEvents.map((ev) => (
                  <EventCard
                    key={ev.id}
                    event={ev}
                    nowMs={nowMs}
                    isRegistered={registeredEventIds.includes(ev.id)}
                    lang={lang}
                    cardSurface={cardSurface}
                    mutedText={mutedText}
                  />
                ))}
              </div>
            );
          })()}
        </div>

        {/* 5. Öne Çıkan Sponsor İndirimleri & Ödüller (İlk 3 Kampanya + Tümünü Gör) */}
        <div id="sponsorlar" className="mb-14 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg font-bold">{t.sponsorRewardsTitle}</h2>
            </div>

            <div className="flex items-center gap-4">
              <span className={`text-xs ${mutedText}`}>
                {t.currentBalance}:{" "}
                <strong className="text-purple-400">
                  {badgeCount} {t.badgeUnit}
                </strong>
                {spentBadges > 0 && (
                  <span>
                    {" "}
                    ({t.total}: {totalBadges}, {t.spent}: {spentBadges})
                  </span>
                )}
              </span>

              <Link
                href="/sponsors"
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
              >
                <span>{t.viewAllSponsors}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {couponError && (
            <div className="mb-4 p-3 bg-red-950/60 border border-red-500/40 rounded-lg text-xs text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{couponError}</span>
            </div>
          )}

          {loadingRewards ? (
            <RewardGridSkeleton count={3} isDark={isDark} />
          ) : (
            rewards.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {rewards.slice(0, 3).map((reward) => (
                  <RewardCard
                    key={reward.id}
                    reward={reward}
                    badgeCount={badgeCount}
                    existingCoupon={myCoupons.find((c) => c.reward_id === reward.id)}
                    isLoading={couponLoadingId === reward.id}
                    isDark={isDark}
                    lang={lang}
                    cardSurface={cardSurface}
                    mutedText={mutedText}
                    onClaim={handleClaimCoupon}
                  />
                ))}
              </div>
            )
          )}
        </div>

        {/* 6. Öne Çıkan Üniversite Rozetleri (İlk 3 Rozet + Tümünü Gör) */}
        <div id="rozet-katalogu" className="scroll-mt-24">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-bold">{t.collectibleCatalog}</h2>
            </div>

            <Link
              href="/badges"
              className="text-xs font-semibold text-purple-400 hover:text-purple-300 inline-flex items-center gap-1"
            >
              <span>{t.viewAllBadges}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {featuredCatalogItems.map((item) => (
              <div
                key={item.key}
                className={`border hover:border-purple-500/40 rounded-2xl p-4 flex flex-col items-center text-center transition ${cardSurface}`}
              >
                <BadgeImage
                  uri={item.uri}
                  alt={item.title}
                  badgeKey={item.key}
                  isDark={isDark}
                  size="lg"
                  className="mb-3"
                />
                <h3 className="font-semibold text-sm">{item.title}</h3>
                <p className={`text-xs mt-1 ${mutedText}`}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      <BadgeDetailModal
        badge={selectedBadgeDetail}
        onClose={() => setSelectedBadgeDetail(null)}
        lang={lang}
        isDark={isDark}
      />
    </div>
  );
}