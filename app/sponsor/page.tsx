"use client";

import { useState, useEffect } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { canManageSponsorship } from "../../lib/sponsor-access";
import Link from "next/link";
import {
  Gift,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  Ticket,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { useAppSettings } from "../../context/AppSettingsContext";
import { useAuth } from "../../context/AuthContext";
import badgesCatalog from "../../badges.json";

interface RewardItem {
  id: string;
  title: string;
  required_badges: number;
}

export default function SponsorPage() {
  const { publicKey } = useWallet();
  const walletAddress = publicKey?.toBase58() ?? null;
  return <SponsorContent key={walletAddress ?? "disconnected"} walletAddress={walletAddress} />;
}

function SponsorContent({ walletAddress }: { walletAddress: string | null }) {
  const { lang, theme } = useAppSettings();
  const { userProfile, authChecked } = useAuth();
  const isDark = theme === "dark";

  const loadingAuth = !authChecked;
  const [catalogBadgeKeys, setCatalogBadgeKeys] = useState<string[]>(() =>
    Object.keys(badgesCatalog)
  );

  // 1. Kampanya Oluşturma
  const [sponsorRewards, setSponsorRewards] = useState<RewardItem[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requiredBadges, setRequiredBadges] = useState(1);
  const [requiredBadgeKey, setRequiredBadgeKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // 2. Kupon Bozdurma (Redeem)
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [redeemingCoupon, setRedeemingCoupon] = useState(false);
  const [redeemResult, setRedeemResult] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // 3. Öğrenci Uygunluğu Sorgulama
  const [selectedRewardId, setSelectedRewardId] = useState("");
  const [studentAddress, setStudentAddress] = useState("");
  const [verifyingStudent, setVerifyingStudent] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [eligibilityResult, setEligibilityResult] = useState<null | {
    eligible: boolean;
    badgeCount: number;
    required_badges: number;
  }>(null);

  const canAccess = canManageSponsorship(userProfile, walletAddress);

  useEffect(() => {
    if (!canAccess) return;
    fetch("/api/rewards?mine=true")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.rewards)) {
          setSponsorRewards(data.rewards);
          if (data.rewards.length > 0) setSelectedRewardId(data.rewards[0].id);
        }
      })
      .catch(() => {});
  }, [canAccess]);

  useEffect(() => {
    let active = true;
    fetch("/api/badges/catalog")
      .then((res) => res.json())
      .then((data) => {
        if (active && data.success && Array.isArray(data.badges) && data.badges.length > 0) {
          setCatalogBadgeKeys(
            Array.from(new Set(data.badges.map((b: { badge_key: string }) => b.badge_key)))
          );
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const allBadgeKeys = catalogBadgeKeys;

  const handleCreateReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          required_badges: Number(requiredBadges) || 1,
          required_badge_key: requiredBadgeKey || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.reward) {
        throw new Error(data.message || "Kampanya oluşturulamadı.");
      }

      setSponsorRewards((prev) => [data.reward, ...prev]);
      if (!selectedRewardId) setSelectedRewardId(data.reward.id);
      setTitle("");
      setDescription("");
      setRequiredBadges(1);
      setRequiredBadgeKey("");
      setFeedback({
        type: "ok",
        text: lang === "tr" ? `"${data.reward.title}" kampanyası yayınlandı!` : `"${data.reward.title}" published!`,
      });
    } catch (err: unknown) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Hata oluştu." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRedeemCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCodeInput.trim()) return;
    setRedeemingCoupon(true);
    setRedeemResult(null);

    try {
      const res = await fetch("/api/coupons/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Kupon doğrulanamadı.");

      setCouponCodeInput("");
      setRedeemResult({
        type: "ok",
        text: lang === "tr" ? "Kupon başarıyla doğrulandı ve kullanıldı olarak işaretlendi!" : "Coupon redeemed successfully!",
      });
    } catch (err: unknown) {
      setRedeemResult({ type: "err", text: err instanceof Error ? err.message : "Kupon bozdurulamadı." });
    } finally {
      setRedeemingCoupon(false);
    }
  };

  const handleVerifyEligibility = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentAddress.trim() || !selectedRewardId) return;
    setVerifyingStudent(true);
    setVerifyError(null);
    setEligibilityResult(null);

    try {
      const res = await fetch("/api/rewards/eligibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reward_id: selectedRewardId, wallet_address: studentAddress.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Sorgulama başarısız.");

      setEligibilityResult({
        eligible: Boolean(data.eligible),
        badgeCount: Number(data.badgeCount ?? 0),
        required_badges: Number(data.required_badges ?? 1),
      });
    } catch (err: unknown) {
      setVerifyError(err instanceof Error ? err.message : "Sorgulama başarısız.");
    } finally {
      setVerifyingStudent(false);
    }
  };

  const cardSurface = isDark
    ? "bg-slate-900/85 border-slate-800 text-white backdrop-blur-md"
    : "bg-white border-slate-200 text-slate-900 shadow-sm";
  const inputStyle = isDark
    ? "bg-slate-950 border-slate-700 text-white focus:border-emerald-500"
    : "bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-500";
  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <div className="min-h-screen bg-transparent">
      <main className="w-full px-4 sm:px-6 lg:px-10 py-8">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-purple-400 hover:underline mb-6">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{lang === "tr" ? "Ana Sayfaya Dön" : "Back to Home"}</span>
        </Link>

        {loadingAuth ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
          </div>
        ) : !canAccess ? (
          <div className={`p-8 rounded-2xl border border-red-500/40 text-center space-y-3 ${cardSurface}`}>
            <ShieldAlert className="w-12 h-12 text-red-400 mx-auto" />
            <h1 className="text-xl font-bold">
              {lang === "tr" ? "Bu Sayfaya Erişiminiz Yok" : "Access Denied"}
            </h1>
            <p className={`text-sm ${mutedText}`}>
              {lang === "tr"
                ? "Sponsorluk paneli için bağlı cüzdanınızla Sponsor hesabına giriş yapmalısınız."
                : "Sign in to a Sponsor account with your connected wallet to access this panel."}
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-emerald-400 mb-2">
              {lang === "tr" ? "Sponsorluk & Kupon Yönetim Paneli" : "Sponsorship & Coupon Management"}
            </h1>
            <p className={`text-sm mb-8 ${mutedText}`}>
              {lang === "tr"
                ? "Yeni ödül kampanyası yayınlayın, öğrenci kuponlarını doğrulayıp bozdurun ve rozet uygunluğunu sorgulayın."
                : "Publish new reward campaigns, redeem student coupons, and verify badge eligibility."}
            </p>

            <div className="grid md:grid-cols-2 gap-8">
              {/* Sol: Yeni Sponsor Kampanyası Oluştur */}
              <div className={`p-6 rounded-2xl border ${cardSurface}`}>
                <div className="flex items-center gap-2 mb-4 text-emerald-400 font-semibold">
                  <Gift className="w-5 h-5" />
                  <h2>{lang === "tr" ? "1. Yeni Sponsorluk Kampanyası Ekle" : "1. Add Sponsorship Campaign"}</h2>
                </div>

                <form onSubmit={handleCreateReward} className="space-y-4">
                  <div>
                    <label htmlFor="reward-title" className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Kampanya / Ödül Başlığı" : "Campaign / Reward Title"}
                    </label>
                    <input
                      id="reward-title"
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={lang === "tr" ? "Örn: Kordon Kahvede %20 İndirim" : "e.g. 20% Off at Campus Cafe"}
                      className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
                    />
                  </div>

                  <div>
                    <label htmlFor="reward-description" className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Açıklama (Opsiyonel)" : "Description (Optional)"}
                    </label>
                    <textarea
                      id="reward-description"
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reward-required-badges" className={`block text-xs mb-1 ${mutedText}`}>
                        {lang === "tr" ? "Gerekli Rozet Sayısı" : "Required Badges"}
                      </label>
                      <input
                        id="reward-required-badges"
                        type="number"
                        min={1}
                        required
                        value={requiredBadges}
                        onChange={(e) => setRequiredBadges(Number(e.target.value))}
                        className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
                      />
                    </div>
                    <div>
                      <label htmlFor="reward-badge-key" className={`block text-xs mb-1 ${mutedText}`}>
                        {lang === "tr" ? "Özel Rozet Şartı" : "Specific Badge Req"}
                      </label>
                      <select
                        id="reward-badge-key"
                        value={requiredBadgeKey}
                        onChange={(e) => setRequiredBadgeKey(e.target.value)}
                        className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
                      >
                        <option value="">{lang === "tr" ? "Genel (Herhangi Rozet)" : "Any Badge"}</option>
                        {allBadgeKeys.map((key) => (
                          <option key={key} value={key}>
                            {key}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm transition cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{lang === "tr" ? "Kampanyayı Yayınla" : "Publish Campaign"}</span>
                  </button>
                </form>

                {feedback && (
                  <div
                    className={`mt-4 p-3 rounded-lg text-xs border ${
                      feedback.type === "ok"
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                        : "bg-red-500/15 border-red-500/40 text-red-400"
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}
              </div>

              {/* Sağ: Kupon Bozdurma & Uygunluk Sorgulama */}
              <div className="space-y-6">
                <div className={`p-6 rounded-2xl border ${cardSurface}`}>
                  <div className="flex items-center gap-2 mb-4 text-emerald-400 font-semibold">
                    <Ticket className="w-5 h-5" />
                    <h2>{lang === "tr" ? "2. Sponsor Kupon Kodu Kullan (Redeem)" : "2. Redeem Student Coupon"}</h2>
                  </div>

                  <form onSubmit={handleRedeemCoupon} className="space-y-3">
                    <input
                      type="text"
                      required
                      placeholder="Örn: CPN-9F3A..."
                      value={couponCodeInput}
                      onChange={(e) => setCouponCodeInput(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none ${inputStyle}`}
                    />
                    <button
                      type="submit"
                      disabled={redeemingCoupon}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm transition cursor-pointer"
                    >
                      {redeemingCoupon
                        ? lang === "tr"
                          ? "İşleniyor..."
                          : "Processing..."
                        : lang === "tr"
                        ? "Kuponu Doğrula ve Kullan"
                        : "Verify & Redeem Coupon"}
                    </button>
                  </form>

                  {redeemResult && (
                    <div
                      className={`mt-3 p-3 rounded-lg text-xs border ${
                        redeemResult.type === "ok"
                          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                          : "bg-red-500/15 border-red-500/40 text-red-400"
                      }`}
                    >
                      {redeemResult.text}
                    </div>
                  )}
                </div>

                <div className={`p-6 rounded-2xl border ${cardSurface}`}>
                  <div className="flex items-center gap-2 mb-4 text-green-400 font-semibold">
                    <ShieldCheck className="w-5 h-5" />
                    <h2>{lang === "tr" ? "3. Öğrenci Kampanya Uygunluğu" : "3. Check Student Eligibility"}</h2>
                  </div>

                  <form onSubmit={handleVerifyEligibility} className="space-y-3">
                    <select
                      value={selectedRewardId}
                      onChange={(e) => setSelectedRewardId(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
                    >
                      {sponsorRewards.length === 0 && (
                        <option value="">{lang === "tr" ? "Kampanya bulunamadı" : "No campaigns found"}</option>
                      )}
                      {sponsorRewards.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title} (Min. {r.required_badges})
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      required
                      placeholder={lang === "tr" ? "Öğrenci Cüzdan Adresi..." : "Student Wallet Address..."}
                      value={studentAddress}
                      onChange={(e) => setStudentAddress(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
                    />

                    <button
                      type="submit"
                      disabled={verifyingStudent || !selectedRewardId}
                      className="w-full bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm transition cursor-pointer"
                    >
                      {verifyingStudent
                        ? lang === "tr"
                          ? "Sorgulanıyor..."
                          : "Checking..."
                        : lang === "tr"
                        ? "Uygunluğu Sorgula"
                        : "Check Eligibility"}
                    </button>
                  </form>

                  {verifyError && (
                    <div className="mt-3 p-3 bg-amber-500/15 border border-amber-500/40 rounded-lg flex items-center gap-2 text-xs text-amber-400">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{verifyError}</span>
                    </div>
                  )}

                  {eligibilityResult && (
                    <div
                      className={`mt-4 p-4 border rounded-lg ${
                        eligibilityResult.eligible
                          ? "bg-emerald-500/15 border-emerald-500/40"
                          : "bg-slate-500/10 border-slate-500/30"
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold mb-1 text-sm">
                        {eligibilityResult.eligible ? (
                          <>
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                            <span className="text-emerald-400">
                              {lang === "tr" ? "Kampanyaya Uygun!" : "Eligible!"}
                            </span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-5 h-5 text-amber-400" />
                            <span className="text-amber-400">
                              {lang === "tr" ? "Yetersiz Rozet" : "Insufficient Badges"}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-xs opacity-80">
                        {eligibilityResult.badgeCount} / {eligibilityResult.required_badges}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}