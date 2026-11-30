"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  Gift,
  Sparkles,
  Ticket,
  Lock,
  CheckCircle2,
  ArrowLeft,
  Loader2,
  Award,
  AlertCircle,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import { useAppSettings } from "../../context/AppSettingsContext";

interface UserProfile {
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

interface CouponItem {
  id: string;
  reward_id: string;
  code: string;
  status: string;
}

export default function SponsorsShowcasePage() {
  const { publicKey } = useWallet();
  const { lang, theme, sponsorFilter, setSponsorFilter } = useAppSettings();
  const isDark = theme === "dark";

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [rewards, setRewards] = useState<RewardCampaign[]>([]);
  const [myCoupons, setMyCoupons] = useState<CouponItem[]>([]);
  const [availableBalance, setAvailableBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeTab = sponsorFilter || "all";

  useEffect(() => {
    let active = true;

    async function loadData() {
      setLoading(true);
      try {
        // 1. Oturum kontrolü
        const meRes = await fetch("/api/auth/me");
        const meData = await meRes.json();
        const isStudent =
          meData.success &&
          meData.user &&
          (!publicKey || meData.user.wallet_address === publicKey.toBase58());

        if (active && isStudent) {
          setUserProfile(meData.user);
        } else if (active) {
          setUserProfile(null);
        }

        // 2. Kampanyaları getir (öğrenci giriş yaptıysa uygunluk bilgisiyle)
        const rewardsUrl =
          isStudent && meData.user.role === "student"
            ? "/api/rewards?eligibility=true"
            : "/api/rewards";
        const rewRes = await fetch(rewardsUrl);
        const rewData = await rewRes.json();
        if (active && rewData.success && Array.isArray(rewData.rewards)) {
          setRewards(rewData.rewards);
        }

        // 3. Öğrenci kupon ve harcanabilir rozet bakiyesini getir
        if (isStudent && meData.user.role === "student") {
          const cpnRes = await fetch("/api/coupons");
          const cpnData = await cpnRes.json();
          if (active && cpnData.success) {
            setMyCoupons(Array.isArray(cpnData.coupons) ? cpnData.coupons : []);
            setAvailableBalance(Number(cpnData.balance?.available ?? 0));
          }
        }
      } catch {
        // Sessiz geç
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();
    return () => {
      active = false;
    };
  }, [publicKey]);

  const handleGenerateCoupon = async (rewardId: string) => {
    setClaimingId(rewardId);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reward_id: rewardId }),
      });
      const data = await res.json();

      if (!res.ok || !data.success || !data.coupon) {
        throw new Error(
          data.message ||
            (lang === "tr" ? "Kupon kodu oluşturulamadı." : "Failed to generate coupon.")
        );
      }

      // Kuponları ve güncel bakiyeyi yenile
      const refreshRes = await fetch("/api/coupons");
      const refreshData = await refreshRes.json();
      if (refreshData.success) {
        setMyCoupons(Array.isArray(refreshData.coupons) ? refreshData.coupons : []);
        setAvailableBalance(Number(refreshData.balance?.available ?? 0));
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Bir hata oluştu.");
    } finally {
      setClaimingId(null);
    }
  };

  const filteredRewards = rewards.filter((r) => {
    if (activeTab === "main") return !r.required_badge_key;
    if (activeTab === "event") return Boolean(r.required_badge_key);
    return true;
  });

  const cardSurface = isDark
    ? "bg-slate-900/85 border-slate-800 text-white backdrop-blur-md"
    : "bg-white border-slate-200 text-slate-900 shadow-sm";
  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <div className="min-h-screen bg-transparent">
      <Navbar userProfile={userProfile} />

      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-purple-400 hover:underline mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{lang === "tr" ? "Ana Sayfaya Dön" : "Back to Home"}</span>
        </Link>

        {/* Başlık ve Özet */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-semibold mb-3">
              <Gift className="w-3.5 h-3.5" />
              <span>{lang === "tr" ? "Kampüs İş Ortakları" : "Campus Partners"}</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">
              {lang === "tr"
                ? "Sponsorlar & Öğrenci Ayrıcalıkları"
                : "Sponsors & Student Perks"}
            </h1>
            <p className={`text-sm mt-2 max-w-2xl ${mutedText}`}>
              {lang === "tr"
                ? "Etkinliklere katılarak kazandığınız doğrulanmış cNFT rozetleriyle anlaşmalı yerel işletmelerden tek kullanımlık indirim ve ödül kuponları oluşturun."
                : "Redeem your verified event cNFT badges for single-use discount and reward vouchers at partner local businesses."}
            </p>
          </div>

          {userProfile?.role === "student" && (
            <div
              className={`px-4 py-3 rounded-2xl border flex items-center gap-3 shrink-0 ${cardSurface}`}
            >
              <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className={`text-[11px] ${mutedText}`}>
                  {lang === "tr" ? "Harcanabilir Bakiyeniz" : "Available Balance"}
                </p>
                <p className="text-base font-bold text-purple-400">
                  {availableBalance} {lang === "tr" ? "Rozet" : "Badges"}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Filtre Sekmeleri */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {[
            { id: "all", label: lang === "tr" ? "Tüm Kampanyalar" : "All Campaigns" },
            { id: "main", label: lang === "tr" ? "Ana Sponsorlar " : "Main Sponsors" },
            {
              id: "event",
              label: lang === "tr" ? "Etkinlik Sponsorları " : "Event Sponsors (VIP)",
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSponsorFilter(tab.id as "all" | "main" | "event");
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                activeTab === tab.id
                  ? "bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-500/20"
                  : isDark
                  ? "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700"
                  : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="mb-6 p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Kampanya Kartları */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
          </div>
        ) : filteredRewards.length === 0 ? (
          <div className={`p-10 rounded-2xl border text-center ${cardSurface}`}>
            <Gift className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <p className="font-semibold">
              {lang === "tr"
                ? "Bu kategoride aktif kampanya bulunmuyor."
                : "No active campaigns in this category."}
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredRewards.map((reward) => {
              const existingCoupon = myCoupons.find((c) => c.reward_id === reward.id);
              const isEventSpecific = Boolean(reward.required_badge_key);
              const hasSpecificBadge = reward.has_required_badge ?? false;
              const hasEnoughCount = availableBalance >= reward.required_badges;
              const canClaim =
                userProfile?.role === "student" &&
                hasEnoughCount &&
                (!isEventSpecific || hasSpecificBadge);

              return (
                <div
                  key={reward.id}
                  className={`p-5 rounded-2xl border flex flex-col justify-between transition hover:border-emerald-500/40 ${cardSurface}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                          isEventSpecific
                            ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        }`}
                      >
                        {isEventSpecific
                          ? lang === "tr"
                            ? `Özel: ${reward.required_badge_key}`
                            : `VIP: ${reward.required_badge_key}`
                          : lang === "tr"
                          ? "Genel Kampüs Ödülü"
                          : "General Campus Reward"}
                      </span>

                      <span className="text-xs font-bold text-amber-400 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        {reward.required_badges} {lang === "tr" ? "Rozet" : "Badges"}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold leading-snug">{reward.title}</h2>
                    {reward.description && (
                      <p className={`text-xs mt-2 leading-relaxed ${mutedText}`}>
                        {reward.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-700/30">
                    {existingCoupon ? (
                      <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40">
                        <div className="flex items-center justify-between text-[11px] text-emerald-400 font-semibold mb-1">
                          <span className="flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {existingCoupon.status === "used"
                              ? lang === "tr"
                                ? "Kullanıldı"
                                : "Redeemed"
                              : lang === "tr"
                              ? "Kupon Kodunuz Hazır"
                              : "Coupon Ready"}
                          </span>
                        </div>
                        <p className="font-mono text-sm font-extrabold tracking-wider text-center py-1 select-all">
                          {existingCoupon.code}
                        </p>
                      </div>
                    ) : !userProfile ? (
                      <Link
                        href="/"
                        className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>
                          {lang === "tr"
                            ? "Kupon Almak İçin Giriş Yapın"
                            : "Sign In to Claim"}
                        </span>
                      </Link>
                    ) : canClaim ? (
                      <button
                        type="button"
                        disabled={claimingId === reward.id}
                        onClick={() => handleGenerateCoupon(reward.id)}
                        className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        {claimingId === reward.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Ticket className="w-4 h-4" />
                        )}
                        <span>
                          {lang === "tr" ? "Kupon Kodumu Oluştur" : "Generate Coupon Code"}
                        </span>
                      </button>
                    ) : (
                      <div
                        className={`w-full py-2.5 px-3 rounded-xl border text-center text-xs font-medium flex items-center justify-center gap-1.5 ${
                          isDark
                            ? "bg-slate-950/60 border-slate-800 text-slate-400"
                            : "bg-slate-100 border-slate-200 text-slate-500"
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEventSpecific && !hasSpecificBadge
                            ? lang === "tr"
                              ? `"${reward.required_badge_key}" rozeti gerekli`
                              : `Requires "${reward.required_badge_key}" badge`
                            : lang === "tr"
                            ? `${reward.required_badges} rozet gerekli`
                            : `Requires ${reward.required_badges} badges`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}