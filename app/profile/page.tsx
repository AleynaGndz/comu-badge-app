"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  User,
  Building2,
  BookOpen,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Wallet,
  ShieldCheck,
  Award,
  Ticket,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  Pencil,
  X,
} from "lucide-react";
import BadgeDetailModal, { type BadgeDetailData } from "../../components/BadgeDetailModal";
import BadgeImage from "../../components/BadgeImage";
import CouponCodeBox from "../../components/CouponCodeBox";
import { useAppSettings } from "../../context/AppSettingsContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useUniversities } from "../../hooks/useUniversities";
import { useClubSocial } from "../../hooks/useClubSocial";

interface EarnedBadge {
  id: string;
  title: string;
  image_url: string;
  claimed_at: string;
  tx_signature?: string | null;
  asset_id?: string | null;
}

interface CouponItem {
  id: string;
  reward_id: string;
  code: string;
  status: string;
  created_at?: string;
  used_at?: string | null;
  badge_cost?: number;
}

interface RewardCampaign {
  id: string;
  title: string;
}

interface CouponBalance {
  available: number;
  spent: number;
  total: number;
}

export default function ProfilePage() {
  const { publicKey } = useWallet();
  const { lang, theme } = useAppSettings();
  const { userProfile, setUserProfile, authChecked, authLoading, authError, signIn } = useAuth();
  const { showToast } = useToast();
  const isDark = theme === "dark";
  const { universities } = useUniversities();
  const { loaded, profilePrefs, saveProfilePrefs, followedClubIds } = useClubSocial();

  const [copiedWallet, setCopiedWallet] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState<BadgeDetailData | null>(null);

  // Veritabanı Görünen Ad Düzenleme
  const [editingDbName, setEditingDbName] = useState(false);
  const [dbNameInput, setDbNameInput] = useState("");
  const [savingDbName, setSavingDbName] = useState(false);

  // Rozetler & Kuponlar
  const [myBadges, setMyBadges] = useState<EarnedBadge[]>([]);
  const [myCoupons, setMyCoupons] = useState<CouponItem[]>([]);
  const [rewardsMap, setRewardsMap] = useState<Record<string, string>>({});
  const [balance, setBalance] = useState<CouponBalance>({ available: 0, spent: 0, total: 0 });
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  // Akademik & Kampüs Tercihleri
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [bio, setBio] = useState("");
  const [universityId, setUniversityId] = useState("comu");
  const [savedToast, setSavedToast] = useState(false);

  const profileSnapshot = JSON.stringify(profilePrefs);
  const [previousProfile, setPreviousProfile] = useState<string | null>(null);
  if (loaded && previousProfile !== profileSnapshot) {
    setPreviousProfile(profileSnapshot);
    setName(profilePrefs.name);
    setDepartment(profilePrefs.department);
    setBio(profilePrefs.bio);
    setUniversityId(profilePrefs.universityId || "comu");
  }

  const connectedWallet = publicKey?.toBase58() ?? null;
  const validUser =
    userProfile && (!connectedWallet || userProfile.wallet_address === connectedWallet)
      ? userProfile
      : null;
  const profileLoadKey = `${connectedWallet ?? ""}|${validUser?.id ?? ""}|${validUser?.role ?? ""}`;
  const loadingWeb3Data = !authChecked || loadedKey !== profileLoadKey;

  useEffect(() => {
    if (!authChecked) return;
    let active = true;

    async function fetchProfileAssets() {
      try {
        if (validUser?.name) {
          setDbNameInput(validUser.name);
          if (!profilePrefs.name) setName(validUser.name);
        }

        // 1. Kazanılan rozetler
        const targetWallet = connectedWallet || validUser?.wallet_address;
        if (targetWallet) {
          const badgesRes = await fetch(`/api/badges?wallet=${encodeURIComponent(targetWallet)}`);
          const badgesData = await badgesRes.json();
          if (active && badgesData.success && Array.isArray(badgesData.badges)) {
            setMyBadges(badgesData.badges);
            setBalance((prev) => ({
              ...prev,
              total: badgesData.badges.length,
              available: Math.max(0, badgesData.badges.length - prev.spent),
            }));
          }
        } else if (active) {
          setMyBadges([]);
        }

        // 2. Öğrenci kuponları ve harcanabilir bakiye
        if (validUser && (!validUser.role || validUser.role === "student")) {
          const [couponsRes, rewardsRes] = await Promise.all([
            fetch("/api/coupons"),
            fetch("/api/rewards"),
          ]);
          const couponsData = await couponsRes.json();
          const rewardsData = await rewardsRes.json();

          if (!active) return;
          if (rewardsData.success && Array.isArray(rewardsData.rewards)) {
            const map: Record<string, string> = {};
            rewardsData.rewards.forEach((r: RewardCampaign) => {
              map[r.id] = r.title;
            });
            setRewardsMap(map);
          }

          if (couponsData.success) {
            setMyCoupons(Array.isArray(couponsData.coupons) ? couponsData.coupons : []);
            if (couponsData.balance) {
              setBalance({
                available: Number(couponsData.balance.available ?? 0),
                spent: Number(couponsData.balance.spent ?? 0),
                total: Number(couponsData.balance.total ?? 0),
              });
            }
          }
        } else if (active) {
          setMyCoupons([]);
        }
      } catch {
        // Sessiz geç
      } finally {
        if (active) setLoadedKey(profileLoadKey);
      }
    }

    void fetchProfileAssets();
    return () => {
      active = false;
    };
  }, [authChecked, connectedWallet, validUser, profileLoadKey, profilePrefs.name]);

  const handleWalletSignIn = async () => {
    await signIn();
  };

  const handleSaveDbName = async () => {
    if (!dbNameInput.trim()) return;
    setSavingDbName(true);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: dbNameInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        setUserProfile(data.user);
        setName(data.user.name || dbNameInput.trim());
        saveProfilePrefs({
          name: data.user.name || dbNameInput.trim(),
          department,
          bio,
          universityId,
        });
        setEditingDbName(false);
        showToast(
          lang === "tr" ? "Görünen ad güncellendi!" : "Display name updated!",
          "success"
        );
      }
    } finally {
      setSavingDbName(false);
    }
  };

  const handleCopyAddress = (addr: string) => {
    navigator.clipboard.writeText(addr).catch(() => {});
    setCopiedWallet(true);
    showToast(
      lang === "tr" ? "Cüzdan adresi kopyalandı!" : "Wallet address copied!",
      "info",
      2500
    );
    setTimeout(() => setCopiedWallet(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveProfilePrefs({ name, department, bio, universityId });
    setSavedToast(true);
    showToast(
      lang === "tr" ? "Profil bilgilerin kaydedildi!" : "Profile details saved!",
      "success"
    );
    setTimeout(() => setSavedToast(false), 2500);
  };

  const selectedUni = universities.find((u) => u.id === universityId) || universities[0];
  const displayWallet = publicKey?.toBase58() || userProfile?.wallet_address || null;

  const cardBg = isDark
    ? "bg-slate-900/85 border-slate-800 text-white backdrop-blur-md"
    : "bg-white border-slate-200 text-slate-900 shadow-sm";
  const inputBg = isDark
    ? "bg-slate-950 border-slate-700 text-white focus:border-purple-500"
    : "bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-500";
  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <div className="min-h-screen bg-transparent">
      <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Başlık */}
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
            <User className="w-8 h-8 text-purple-400" />
            <span>{lang === "tr" ? "Profilim & Web3 Kimliğim" : "My Profile & Web3 Identity"}</span>
          </h1>
          <p className={`mt-2 text-sm ${mutedText}`}>
            {lang === "tr"
              ? "Solana cüzdan bilgilerini, doğrulanmış cNFT rozet koleksiyonunu, sponsor kuponlarını ve kampüs tercihlerini tek yerden yönet."
              : "Manage your Solana wallet identity, verified cNFT badge collection, sponsor coupons, and campus preferences."}
          </p>
        </div>

        {/* 1. Web3 Cüzdan & Hesap Kartı */}
        <section className={`rounded-2xl border p-6 sm:p-7 ${cardBg}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-700/30">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-purple-500/20 text-purple-400 shrink-0">
                <Wallet className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {editingDbName ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={dbNameInput}
                        onChange={(e) => setDbNameInput(e.target.value)}
                        className={`px-2.5 py-1 rounded-lg border text-sm font-bold ${inputBg}`}
                      />
                      <button
                        type="button"
                        disabled={savingDbName}
                        onClick={handleSaveDbName}
                        className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                      >
                        {savingDbName ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDbName(false)}
                        className="p-1.5 rounded-lg bg-slate-700 text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <h2 className="text-lg font-bold">
                        {userProfile?.name || name || (lang === "tr" ? "UniBadge Öğrencisi" : "UniBadge Student")}
                      </h2>
                      {userProfile && (
                        <button
                          type="button"
                          onClick={() => {
                            setDbNameInput(userProfile.name || name || "");
                            setEditingDbName(true);
                          }}
                          className={`p-1 rounded hover:text-purple-400 cursor-pointer ${mutedText}`}
                          title={lang === "tr" ? "Görünen Adı Düzenle" : "Edit Display Name"}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}

                  {userProfile && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      <ShieldCheck className="w-3 h-3" />
                      {userProfile.role || "student"}
                    </span>
                  )}
                </div>

                {displayWallet ? (
                  <div className="mt-1.5 flex items-center gap-2">
                    <code className={`text-xs font-mono break-all ${mutedText}`}>{displayWallet}</code>
                    <button
                      type="button"
                      onClick={() => handleCopyAddress(displayWallet)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/15 hover:bg-purple-500/25 text-purple-400 text-[11px] font-semibold cursor-pointer shrink-0"
                    >
                      {copiedWallet ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedWallet ? (lang === "tr" ? "Kopyalandı" : "Copied") : (lang === "tr" ? "Kopyala" : "Copy")}</span>
                    </button>
                  </div>
                ) : (
                  <p className={`text-xs mt-1 ${mutedText}`}>
                    {lang === "tr"
                      ? "Cüzdan bağlı değil. Rozet ve kuponlarını görmek için sağ üstten Phantom cüzdanını bağla."
                      : "Wallet not connected. Connect Phantom from the top right to view badges & coupons."}
                  </p>
                )}
              </div>
            </div>

            {publicKey && !userProfile && (
              <button
                type="button"
                onClick={handleWalletSignIn}
                disabled={authLoading}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shrink-0"
              >
                {authLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{lang === "tr" ? "Cüzdanı İmzala & Doğrula" : "Sign & Verify Wallet"}</span>
              </button>
            )}
          </div>

          {authError && <p className="text-xs text-red-400 mt-3">{authError}</p>}

          {/* Özet Metrik Kutuları */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5">
            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <p className={`text-[11px] ${mutedText}`}>{lang === "tr" ? "Toplam Rozet" : "Total Badges"}</p>
              <p className="text-xl font-extrabold text-purple-400 mt-0.5">{myBadges.length}</p>
            </div>
            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <p className={`text-[11px] ${mutedText}`}>{lang === "tr" ? "Harcanabilir Bakiye" : "Available Balance"}</p>
              <p className="text-xl font-extrabold text-emerald-400 mt-0.5">{balance.available}</p>
            </div>
            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <p className={`text-[11px] ${mutedText}`}>{lang === "tr" ? "Aktif Kuponlarım" : "My Coupons"}</p>
              <p className="text-xl font-extrabold text-amber-400 mt-0.5">{myCoupons.length}</p>
            </div>
            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <p className={`text-[11px] ${mutedText}`}>{lang === "tr" ? "Takip Edilen Kulüp" : "Followed Clubs"}</p>
              <p className="text-xl font-extrabold text-indigo-400 mt-0.5">{followedClubIds.length}</p>
            </div>
          </div>
        </section>

        {/* 2. Kazandığım cNFT Rozetler Vitrini */}
        <section className={`rounded-2xl border p-6 sm:p-7 ${cardBg}`}>
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2 text-purple-400 font-bold">
              <Award className="w-5 h-5" />
              <h2>
                {lang === "tr"
                  ? `Doğrulanmış cNFT Rozetlerim (${myBadges.length})`
                  : `My Verified cNFT Badges (${myBadges.length})`}
              </h2>
            </div>
            <Link href="/badges" className="text-xs font-semibold text-purple-400 hover:underline">
              {lang === "tr" ? "Tüm Kataloğu Gör →" : "View Full Catalog →"}
            </Link>
          </div>

          {loadingWeb3Data ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
            </div>
          ) : myBadges.length === 0 ? (
            <div className={`p-6 rounded-xl border border-dashed text-center text-xs ${mutedText} border-slate-700/40`}>
              {lang === "tr"
                ? "Henüz kazanılmış cNFT rozetiniz bulunmuyor. Etkinliklerdeki QR kodları okutarak ilk rozetinizi kazanabilirsiniz."
                : "No cNFT badges collected yet. Scan QR codes at campus events to earn your first badge."}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {myBadges.map((badge) => (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() =>
                    setSelectedBadge({
                      title: badge.title,
                      image_url: badge.image_url,
                      claimed_at: badge.claimed_at,
                      tx_signature: badge.tx_signature,
                      asset_id: badge.asset_id,
                    })
                  }
                  className={`p-4 rounded-xl border hover:border-purple-500/50 hover:-translate-y-0.5 flex flex-col items-center text-center transition cursor-pointer ${
                    isDark ? "bg-slate-950/70 border-slate-800" : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <BadgeImage
                    uri={badge.image_url}
                    alt={badge.title}
                    size="md"
                    alwaysCircle
                    className="mb-3"
                  />
                  <h3 className="font-bold text-xs line-clamp-1">{badge.title}</h3>
                  {badge.claimed_at && (
                    <p className={`text-[10px] mt-1 ${mutedText}`}>
                      {new Date(badge.claimed_at).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-US")}
                    </p>
                  )}
                  <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-purple-400">
                    <span>{lang === "tr" ? "Detay & Explorer" : "Details & Explorer"}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 3. Sponsor Kuponlarım */}
        {userProfile && (!userProfile.role || userProfile.role === "student") && (
          <section className={`rounded-2xl border p-6 sm:p-7 ${cardBg}`}>
            <div className="flex items-center justify-between gap-2 mb-5">
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <Ticket className="w-5 h-5" />
                <h2>
                  {lang === "tr"
                    ? `Sponsor Kupon Kodlarım (${myCoupons.length})`
                    : `My Sponsor Coupons (${myCoupons.length})`}
                </h2>
              </div>
              <Link href="/sponsors" className="text-xs font-semibold text-emerald-400 hover:underline">
                {lang === "tr" ? "Yeni Ödül Keşfet →" : "Explore Rewards →"}
              </Link>
            </div>

            {myCoupons.length === 0 ? (
              <p className={`text-xs ${mutedText}`}>
                {lang === "tr"
                  ? "Henüz oluşturduğunuz bir sponsor kuponu bulunmuyor."
                  : "You haven't generated any sponsor coupons yet."}
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {myCoupons.map((cpn) => {
                  const isUsed = cpn.status === "used" || Boolean(cpn.used_at);
                  return (
                    <div
                      key={cpn.id}
                      className={`p-4 rounded-xl border ${
                        isUsed
                          ? "opacity-65 border-slate-700/40"
                          : "border-emerald-500/40 bg-emerald-500/5"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] mb-2">
                        <span className="font-semibold truncate pr-2">
                          {rewardsMap[cpn.reward_id] || (lang === "tr" ? "Sponsor Ödülü" : "Sponsor Reward")}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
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
                            ? "Aktif"
                            : "Active"}
                        </span>
                      </div>
                      <CouponCodeBox
                        code={cpn.code}
                        title={
                          rewardsMap[cpn.reward_id] ||
                          (lang === "tr" ? "Sponsor Ödülü" : "Sponsor Reward")
                        }
                        isUsed={isUsed}
                        lang={lang}
                        isDark={isDark}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 4. Akademik & Kampüs Tercihleri Formu */}
        <form onSubmit={handleSubmit} className={`rounded-2xl border p-6 sm:p-8 space-y-6 ${cardBg}`}>
          <h2 className="text-lg font-bold">
            {lang === "tr" ? "Akademik & Kampüs Bilgileri" : "Academic & Campus Details"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="profile-name" className="block text-sm font-semibold mb-2">
                {lang === "tr" ? "Ad Soyad" : "Full Name"}
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={lang === "tr" ? "Örn: Aleyna Gündüz" : "e.g. Aleyna Gündüz"}
                className={`w-full px-4 py-2.5 rounded-xl border outline-none transition ${inputBg}`}
              />
            </div>

            <div>
              <label htmlFor="profile-department" className="block text-sm font-semibold mb-2 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-purple-400" />
                <span>{lang === "tr" ? "Bölüm" : "Department"}</span>
              </label>
              <input
                id="profile-department"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder={lang === "tr" ? "Örn: Bilgisayar Mühendisliği" : "e.g. Computer Engineering"}
                className={`w-full px-4 py-2.5 rounded-xl border outline-none transition ${inputBg}`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-university" className="block text-sm font-semibold mb-2 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-purple-400" />
              <span>{lang === "tr" ? "Okuduğun Üniversite" : "Your University"}</span>
            </label>
            <select
              id="profile-university"
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              className={`w-full px-4 py-3 rounded-xl border outline-none transition cursor-pointer ${inputBg}`}
            >
              {universities.map((uni) => (
                <option key={uni.id} value={uni.id}>
                  {uni.shortName} — {lang === "tr" ? uni.nameTr : uni.nameEn} ({uni.city})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="profile-bio" className="block text-sm font-semibold mb-2">
              {lang === "tr" ? "Kısa Biyografi" : "Short Bio"}
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={
                lang === "tr"
                  ? "İlgi alanların, Web3 veya kulüp deneyimlerin..."
                  : "Your interests, Web3 or club experiences..."
              }
              className={`w-full px-4 py-2.5 rounded-xl border outline-none transition resize-none ${inputBg}`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold transition cursor-pointer shadow-lg shadow-purple-500/20"
            >
              {lang === "tr" ? "Profili Kaydet" : "Save Profile"}
            </button>

            {savedToast && (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                {lang === "tr" ? "Bilgilerin kaydedildi!" : "Profile saved!"}
              </span>
            )}
          </div>
        </form>

        {/* 5. Aktif Kampüs Özeti */}
        {selectedUni && (
          <div className={`rounded-2xl border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBg}`}>
            <div>
              <p className="text-xs uppercase tracking-wider opacity-60 font-semibold">
                {lang === "tr" ? "Aktif Kampüsün" : "Your Active Campus"}
              </p>
              <h2 className="text-lg font-bold mt-1">
                {lang === "tr" ? selectedUni.nameTr : selectedUni.nameEn}
              </h2>
              <p className="text-sm opacity-75 mt-0.5 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" />
                <span>
                  {lang === "tr"
                    ? `${selectedUni.clubs.length} aktif kulüp · ${followedClubIds.length} takip edilen kulüp`
                    : `${selectedUni.clubs.length} active clubs · ${followedClubIds.length} followed clubs`}
                </span>
              </p>
            </div>

            <Link
              href="/clubs"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-purple-500/40 bg-purple-500/10 text-purple-400 hover:bg-purple-500/20 font-semibold text-sm transition"
            >
              <span>{lang === "tr" ? "Üniversitemin Kulüplerine Git" : "Go to My University's Clubs"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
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