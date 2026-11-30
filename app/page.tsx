"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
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
  Lock,
  Unlock,
  AlertCircle,
  Filter,
  Users,
  BookmarkCheck,
} from "lucide-react";
import badgesCatalog from "../badges.json";
import Navbar from "../components/Navbar";
import { useAppSettings } from "../context/AppSettingsContext";

interface EventItem {
  id: string;
  title: string;
  description: string;
  event_date: string;
  club_id?: string | null;
}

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
}

interface UserProfile {
  id: string;
  wallet_address: string;
  name?: string | null;
  role?: string | null;
}

interface RewardCampaign {
  id: string;
  title: string;
  description?: string | null;
  required_badges: number;
  required_badge_key?: string | null;
  has_required_badge?: boolean;
  expires_at?: string | null;
}

interface StudentCoupon {
  id: string;
  reward_id: string;
  code: string;
  status?: string;
  used_at?: string | null;
  badge_cost?: number;
}

interface ServerBalance {
  available: number;
  spent: number;
  total: number;
}

const BADGE_LABELS: Record<string, { trTitle: string; enTitle: string; trDesc: string; enDesc: string }> = {
  dev3pack: {
    trTitle: "Dev3pack Build Station",
    enTitle: "Dev3pack Build Station",
    trDesc: "Solana & Web3 Geliştirici Katılım Rozeti",
    enDesc: "Solana & Web3 Developer Attendance Badge",
  },
  movie_night: {
    trTitle: "Kampüs Film Gecesi",
    enTitle: "Campus Movie Night",
    trDesc: "Topluluk Sosyal Etkinlik Rozeti",
    enDesc: "Community Social Event Badge",
  },
  android: {
    trTitle: "Android Geliştirme Atölyesi",
    enTitle: "Android Development Workshop",
    trDesc: "Mobil Teknoloji Eğitim Rozeti",
    enDesc: "Mobile Tech Training Badge",
  },
  muhendislergunu: {
    trTitle: "Mühendisler Günü",
    enTitle: "Engineers' Day",
    trDesc: "Mühendislik Topluluğu Özel Rozeti",
    enDesc: "Engineering Community Special Badge",
  },
  "Tıpta Dijitalleşme": {
    trTitle: "Tıpta Dijitalleşme",
    enTitle: "Digitalization in Medicine",
    trDesc: "Sağlık Teknolojileri ve İnovasyon Rozeti",
    enDesc: "Health Technologies & Innovation Badge",
  },
  CoffeeTalk: {
    trTitle: "CoffeeTalk",
    enTitle: "CoffeeTalk",
    trDesc: "Kampüs Networking ve Sohbet Rozeti",
    enDesc: "Campus Networking & Meetup Badge",
  },
};

function IpfsBadgeImage({ uri, alt, isDark }: { uri: string; alt: string; isDark: boolean }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-24 h-24 bg-purple-500/20 text-purple-500 rounded-full flex items-center justify-center mb-3">
        <Award className="w-10 h-10" />
      </div>
    );
  }

  return (
    <div
      className={`w-28 h-28 flex items-center justify-center mb-3 overflow-hidden transition-all ${
        isDark
          ? ""
          : "rounded-full bg-slate-900 p-2 shadow-md ring-2 ring-purple-200"
      }`}
    >
      <Image
        unoptimized
        width={112}
        height={112}
        src={`/api/badge-image?uri=${encodeURIComponent(uri)}`}
        alt={alt}
        onError={() => setFailed(true)}
        className={`w-full h-full object-contain mix-blend-lighten ${
          alt.includes("Dev3pack") ? "scale-125" : "scale-100"
        }`}
      />
    </div>
  );
}

export default function Home() {
  const { publicKey, signMessage } = useWallet();
  const prevWalletRef = useRef<string | null>(null);
  const {
    lang,
    theme,
    selectedUniversity,
    selectedClubId,
    badgeFilter,
    resetFilters,
    customBadges,
  } = useAppSettings();

  const isDark = theme === "dark";

  const [events, setEvents] = useState<EventItem[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [myBadges, setMyBadges] = useState<BadgeItem[]>([]);
  const [rewards, setRewards] = useState<RewardCampaign[]>([]);
  const [myCoupons, setMyCoupons] = useState<StudentCoupon[]>([]);
  const [serverBalance, setServerBalance] = useState<ServerBalance | null>(null);
  const [couponLoadingId, setCouponLoadingId] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [registeredEventIds, setRegisteredEventIds] = useState<string[]>([]);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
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
      .catch(() => {});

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
      .catch(() => {});
  }, []);

  const walletKey = publicKey?.toBase58() ?? null;
  const [previousWalletKey, setPreviousWalletKey] = useState(walletKey);
  if (previousWalletKey !== walletKey) {
    setPreviousWalletKey(walletKey);
    setUserProfile(null);
    setMyCoupons([]);
    setServerBalance(null);
    setMyBadges([]);
    setRegisteredEventIds([]);
  }
  const [previousProfile, setPreviousProfile] = useState(userProfile);
  if (previousProfile !== userProfile) {
    setPreviousProfile(userProfile);
    if (!userProfile) {
      setMyCoupons([]);
      setServerBalance(null);
      setRegisteredEventIds([]);
    }
  }

  useEffect(() => {
    let active = true;
    const currentWallet = publicKey ? publicKey.toBase58() : null;
    const previousWallet = prevWalletRef.current;
    prevWalletRef.current = currentWallet;

    const logoutServerSession = async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } catch {}
      if (!active) return;
      setUserProfile(null);
      setMyCoupons([]);
      setServerBalance(null);
      setRegisteredEventIds([]);
    };

    if (!currentWallet) {
      if (previousWallet) logoutServerSession();
      return () => {
        active = false;
      };
    }

    if (previousWallet && previousWallet !== currentWallet) {
      logoutServerSession();
    } else {
      fetch("/api/auth/me")
        .then((res) => res.json())
        .then((data) => {
          if (!active) return;
          if (data.success && data.user?.wallet_address === currentWallet) {
            setUserProfile(data.user);
            setNameInput(data.user.name || "");
          } else if (data.success && data.user) {
            logoutServerSession();
          } else {
            setUserProfile(null);
          }
        })
        .catch(() => {
          if (active) setUserProfile(null);
        });
    }

    fetch(`/api/badges?wallet=${encodeURIComponent(currentWallet)}`)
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
  }, [publicKey]);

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

  // Kayıt yaptırılan (RSVP) etkinlikleri kontrol et
  useEffect(() => {
    if (!userProfile || events.length === 0) return;
    let active = true;

    async function checkRegisteredEvents() {
      const checks = await Promise.all(
        events.map(async (ev) => {
          try {
            const res = await fetch(`/api/rsvp?event=${encodeURIComponent(ev.id)}`);
            const data = await res.json();
            if (data.success && data.deposit && data.deposit.status !== "none") {
              return ev.id;
            }
          } catch {}
          return null;
        })
      );
      if (!active) return;
      setRegisteredEventIds(checks.filter((id): id is string => Boolean(id)));
    }

    checkRegisteredEvents();
    return () => {
      active = false;
    };
  }, [userProfile, events]);

  const handleWalletLogin = async () => {
    if (!publicKey || !signMessage) return;
    setAuthLoading(true);
    setAuthError(null);

    try {
      const walletAddress = publicKey.toBase58();
      const nonceRes = await fetch("/api/auth/nonce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet_address: walletAddress }),
      });
      const nonceData = await nonceRes.json();
      if (!nonceRes.ok || !nonceData.success) throw new Error(nonceData.message || "Nonce error");

      const encodedMessage = new TextEncoder().encode(nonceData.message);
      const signatureBytes = await signMessage(encodedMessage);

      const loginRes = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: walletAddress,
          nonce: nonceData.nonce,
          signature: Array.from(signatureBytes),
        }),
      });
      const loginData = await loginRes.json();
      if (!loginRes.ok || !loginData.success) throw new Error(loginData.message || "Login failed");

      setUserProfile(loginData.user);
      setNameInput(loginData.user.name || "");
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Sign error");
    } finally {
      setAuthLoading(false);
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
    } catch (err: unknown) {
      setCouponError(err instanceof Error ? err.message : "Error");
    } finally {
      setCouponLoadingId(null);
    }
  };

  const catalogEntries = Object.entries(badgesCatalog);
  const totalBadges = serverBalance ? serverBalance.total : myBadges.length;
  const spentBadges = serverBalance ? serverBalance.spent : 0;
  const badgeCount = serverBalance ? serverBalance.available : Math.max(0, totalBadges - spentBadges);

  const filteredEvents = events.filter((ev) => {
    if (selectedClubId && ev.club_id && ev.club_id !== selectedClubId) return false;
    return true;
  });

  const nowSnapshot = Date.now();
  const activeOrUpcomingCount = filteredEvents.filter((ev) => {
    const closeMs = new Date(ev.event_date).getTime() + 2 * 60 * 60 * 1000;
    return nowSnapshot <= closeMs;
  }).length;

  const cardSurface = isDark
    ? "bg-slate-900/80 border-slate-800 !text-white backdrop-blur-md"
    : "bg-white border-slate-200 !text-slate-900 shadow-sm";

  const mutedText = isDark ? "!text-slate-400" : "!text-slate-600";

  // Ana sayfada vitrin olarak gösterilecek özet rozet listesi (ilk 3 rozet)
  const featuredCatalogItems = [
    ...customBadges.map((b) => ({
      key: b.key,
      uri: b.imageUrl,
      title: lang === "tr" ? b.trTitle : b.enTitle,
      desc: lang === "tr" ? b.trDesc : b.enDesc,
      isCustom: true,
    })),
    ...catalogEntries.map(([key, imageUrl]) => {
      const info = BADGE_LABELS[key] || {
        trTitle: key,
        enTitle: key,
        trDesc: "UniBadge Topluluk Rozeti",
        enDesc: "UniBadge Community Badge",
      };
      return {
        key,
        uri: imageUrl,
        title: lang === "tr" ? info.trTitle : info.enTitle,
        desc: lang === "tr" ? info.trDesc : info.enDesc,
        isCustom: false,
      };
    }),
  ].slice(0, 3);

  return (
    <div className="min-h-screen bg-transparent">
      <Navbar userProfile={userProfile} clubs={clubs} />

      <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-8">
        {/* Aktif Filtre Bildirim Çubuğu */}
        {(selectedUniversity || selectedClubId || badgeFilter !== "all") && (
          <div className={`mb-6 px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs ${cardSurface}`}>
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-purple-400" />
              <span>
                {t.activeFilterLabel}{" "}
                <strong className="text-purple-400 uppercase">
                  {selectedUniversity || selectedClubId || badgeFilter}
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
                  {customBadges.length + catalogEntries.length}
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
                  <div
                    key={badge.id}
                    className={`border rounded-2xl p-4 flex flex-col items-center text-center ${cardSurface}`}
                  >
                    {badge.image_url ? (
                      <IpfsBadgeImage uri={badge.image_url} alt={badge.title} isDark={isDark} />
                    ) : (
                      <div className="w-16 h-16 bg-purple-500/20 text-purple-400 rounded-full flex items-center justify-center mb-3">
                        <Award className="w-8 h-8" />
                      </div>
                    )}
                    <h3 className="font-semibold text-sm">{badge.title}</h3>
                    <span className="text-[11px] text-emerald-500 mt-1">{t.verifiedCnft}</span>
                  </div>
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
                label:
                  lang === "tr"
                    ? `Kayıt Yaptırdıklarım (${registeredEventIds.length})`
                    : `My Registrations (${registeredEventIds.length})`,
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
            const nowMs = Date.now();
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
              if (eventStatusFilter === "active_upcoming") {
                return nowMs <= closeMs;
              }
              if (eventStatusFilter === "upcoming") return nowMs < openMs;
              if (eventStatusFilter === "live") return nowMs >= openMs && nowMs <= closeMs;
              if (eventStatusFilter === "ended") return nowMs > closeMs;
              return true;
            });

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
                {visibleEvents.map((ev) => {
                  const startMs = new Date(ev.event_date).getTime();
                  const openMs = startMs - 15 * 60 * 1000;
                  const closeMs = startMs + 2 * 60 * 60 * 1000;
                  const isLive = nowMs >= openMs && nowMs <= closeMs;
                  const isUpcoming = nowMs < openMs;
                  const isRegistered = registeredEventIds.includes(ev.id);

                  return (
                    <div
                      key={ev.id}
                      className={`border rounded-2xl p-5 flex flex-col justify-between transition hover:border-purple-500/40 ${cardSurface}`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-purple-400 font-medium">
                            {new Date(ev.event_date).toLocaleString(lang === "tr" ? "tr-TR" : "en-US", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {isRegistered && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                <BookmarkCheck className="w-3 h-3" />
                                <span>{t.registeredBadge}</span>
                              </span>
                            )}

                            {isLive ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                                {lang === "tr" ? "Yoklama Aktif" : "Open"}
                              </span>
                            ) : isUpcoming ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400">
                                {lang === "tr" ? "Yaklaşan" : "Upcoming"}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/20 text-slate-400">
                                {lang === "tr" ? "Tamamlandı" : "Ended"}
                              </span>
                            )}
                          </div>
                        </div>

                        <Link href={`/events/${encodeURIComponent(ev.id)}`}>
                          <h3 className="text-lg font-semibold mt-1.5 hover:text-purple-400 transition">
                            {ev.title}
                          </h3>
                        </Link>
                        <p className={`text-sm mt-2 line-clamp-2 ${mutedText}`}>{ev.description}</p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-700/20 flex items-center justify-between gap-2">
                        <Link
                          href={`/events/${encodeURIComponent(ev.id)}`}
                          className={`text-xs font-semibold hover:text-purple-400 transition ${mutedText}`}
                        >
                          {lang === "tr" ? "Detayları Gör" : "View Details"}
                        </Link>

                        <Link
                          href={`/claim?event=${encodeURIComponent(ev.id)}&name=${encodeURIComponent(ev.title)}`}
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-purple-400 hover:text-purple-300"
                        >
                          <Award className="w-4 h-4" />
                          <span>{t.joinEvent}</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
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

          {rewards.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {rewards.slice(0, 3).map((reward) => {
                const requiresSpecificBadge = Boolean(reward.required_badge_key);
                const hasSpecificBadge = requiresSpecificBadge ? Boolean(reward.has_required_badge) : true;
                const isUnlocked = badgeCount >= reward.required_badges && hasSpecificBadge;
                const missing = Math.max(0, reward.required_badges - badgeCount);
                const progressPct = Math.min(100, Math.round((badgeCount / reward.required_badges) * 100));
                const existingCoupon = myCoupons.find((c) => c.reward_id === reward.id);
                const isUsed = existingCoupon?.status === "used" || Boolean(existingCoupon?.used_at);
                const badgeInfo = reward.required_badge_key ? BADGE_LABELS[reward.required_badge_key] : null;
                const specificBadgeLabel = badgeInfo
                  ? lang === "tr"
                    ? badgeInfo.trTitle
                    : badgeInfo.enTitle
                  : reward.required_badge_key;

                return (
                  <div
                    key={reward.id}
                    className={`rounded-2xl p-5 border flex flex-col justify-between transition ${cardSurface}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400">
                          <Gift className="w-5 h-5" />
                        </div>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full inline-flex items-center gap-1 ${
                            isUnlocked || existingCoupon
                              ? "bg-emerald-500/20 text-emerald-400"
                              : isDark
                              ? "bg-slate-800 text-slate-400"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {isUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          <span>
                            {reward.required_badges} {t.badgeUnit}
                            {isUnlocked && !existingCoupon ? ` • ${t.unlocked}` : ""}
                          </span>
                        </span>
                      </div>

                      {specificBadgeLabel && (
                        <div className="mb-2">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30">
                            <Award className="w-3 h-3" />
                            <span>
                              {t.specialReq}: {specificBadgeLabel}
                            </span>
                          </span>
                        </div>
                      )}

                      <h3 className="text-base font-bold">{reward.title}</h3>
                      {reward.description && (
                        <p className={`text-xs mt-2 leading-relaxed ${mutedText}`}>{reward.description}</p>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-700/20">
                      {existingCoupon ? (
                        <div className="p-2.5 border border-emerald-500/40 bg-emerald-500/10 rounded-lg text-center">
                          <span
                            className={`font-mono font-bold text-sm select-all ${
                              isUsed ? "line-through opacity-50" : ""
                            }`}
                          >
                            {existingCoupon.code}
                          </span>
                        </div>
                      ) : isUnlocked ? (
                        <button
                          onClick={() => handleClaimCoupon(reward.id)}
                          disabled={couponLoadingId === reward.id}
                          className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold py-2.5 rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-2"
                        >
                          {couponLoadingId === reward.id ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>{t.creatingCoupon}</span>
                            </>
                          ) : (
                            <span>{t.createCoupon}</span>
                          )}
                        </button>
                      ) : (
                        <div className="space-y-1.5">
                          <div className={`flex justify-between text-[11px] ${mutedText}`}>
                            <span>{t.progress}</span>
                            <span>
                              {badgeCount}/{reward.required_badges} ({missing} {t.moreNeeded})
                            </span>
                          </div>
                          <div
                            className={`w-full h-1.5 rounded-full overflow-hidden ${
                              isDark ? "bg-slate-800" : "bg-slate-200"
                            }`}
                          >
                            <div
                              className="h-full bg-purple-500 rounded-full transition-all"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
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
                {item.isCustom ? (
                  <div
                    className={`w-28 h-28 flex items-center justify-center mb-3 overflow-hidden ${
                      isDark ? "" : "rounded-full bg-slate-900 p-2 shadow-md ring-2 ring-purple-200"
                    }`}
                  >
                    <Image
                      unoptimized
                      width={112}
                      height={112}
                      src={
                        item.uri.startsWith("ipfs://")
                          ? `/api/badge-image?uri=${encodeURIComponent(item.uri)}`
                          : item.uri
                      }
                      alt={item.title}
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <IpfsBadgeImage uri={item.uri} alt={item.title} isDark={isDark} />
                )}
                <h3 className="font-semibold text-sm">{item.title}</h3>
                <p className={`text-xs mt-1 ${mutedText}`}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}