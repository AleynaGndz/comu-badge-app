"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  Award,
  Sparkles,
  Upload,
  ShieldCheck,
  Lock,
  ArrowLeft,
  Loader2,
  Edit3,
  Trash2,
  Check,
  X,
} from "lucide-react";
import Navbar from "../../../components/Navbar";
import { useAppSettings } from "../../../context/AppSettingsContext";

interface UserProfile {
  id: string;
  wallet_address: string;
  name?: string | null;
  role?: string | null;
}

interface CatalogBadge {
  badge_key: string;
  image_url?: string | null;
  metadata_uri: string;
  tr_title?: string | null;
  en_title?: string | null;
  tr_desc?: string | null;
  en_desc?: string | null;
}

export default function AdminBadgesPage() {
  const { publicKey, signMessage } = useWallet();
  const { lang, theme, addCustomBadge } = useAppSettings();
  const isDark = theme === "dark";

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [badges, setBadges] = useState<CatalogBadge[]>([]);
  const [loadingBadges, setLoadingBadges] = useState(true);

  // Yeni Rozet Formu
  const [badgeTrTitle, setBadgeTrTitle] = useState("");
  const [badgeEnTitle, setBadgeEnTitle] = useState("");
  const [badgeTrDesc, setBadgeTrDesc] = useState("");
  const [badgeEnDesc, setBadgeEnDesc] = useState("");
  const [badgeImageUrl, setBadgeImageUrl] = useState("");
  const [savingBadge, setSavingBadge] = useState(false);
  const [formMsg, setFormMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Düzenleme & Silme State'leri
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editTrTitle, setEditTrTitle] = useState("");
  const [editEnTitle, setEditEnTitle] = useState("");
  const [editTrDesc, setEditTrDesc] = useState("");
  const [editEnDesc, setEditEnDesc] = useState("");
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [listMsg, setListMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadCatalog = useCallback(async (response?: Response) => {
    setLoadingBadges(true);
    try {
      const res = response ?? await fetch("/api/badges/catalog");
      const data = await res.json();
      if (data.success && Array.isArray(data.badges)) {
        setBadges(data.badges);
      }
    } catch {
      // Sessiz geç
    } finally {
      setLoadingBadges(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/badges/catalog")
      .then((response) => loadCatalog(response))
      .catch(() => setLoadingBadges(false));
  }, [loadCatalog]);

  useEffect(() => {
    let active = true;
    const currentWallet = publicKey ? publicKey.toBase58() : null;

    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.success && data.user && (!currentWallet || data.user.wallet_address === currentWallet)) {
          setUserProfile(data.user);
        } else {
          setUserProfile(null);
        }
      })
      .catch(() => {
        if (active) setUserProfile(null);
      });

    return () => {
      active = false;
    };
  }, [publicKey]);

  const handleAdminLogin = async () => {
    if (!publicKey || !signMessage) {
      setAuthError(lang === "tr" ? "Cüzdan mesaj imzalamayı desteklemiyor." : "Wallet does not support signing.");
      return;
    }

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
      if (!nonceRes.ok || !nonceData.success) throw new Error(nonceData.message || "Nonce alınamadı.");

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
      if (!loginRes.ok || !loginData.success) throw new Error(loginData.message || "Giriş doğrulanamadı.");

      setUserProfile(loginData.user);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Oturum açılamadı.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleBadgeFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setFormMsg({
        type: "error",
        text: lang === "tr" ? "Görsel boyutu 1.5 MB'dan küçük olmalıdır." : "Image must be smaller than 1.5 MB.",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setBadgeImageUrl(reader.result);
        setFormMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!badgeTrTitle.trim() || !badgeEnTitle.trim() || !badgeImageUrl.trim()) {
      setFormMsg({
        type: "error",
        text:
          lang === "tr"
            ? "Lütfen Türkçe ad, İngilizce ad ve rozet görselini girin."
            : "Please enter Turkish name, English name, and badge image.",
      });
      return;
    }

    const generatedKey = badgeEnTitle
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

    const finalKey = generatedKey && /^[a-z]/.test(generatedKey) ? generatedKey.slice(0, 64) : `badge_${Date.now()}`;
    const cleanImg = badgeImageUrl.trim();
    const isDataUrl = cleanImg.startsWith("data:");
    const trTitleVal = badgeTrTitle.trim();
    const enTitleVal = badgeEnTitle.trim();
    const trDescVal = badgeTrDesc.trim() || "UniBadge Topluluk Rozeti";
    const enDescVal = badgeEnDesc.trim() || "UniBadge Community Badge";

    setSavingBadge(true);
    setFormMsg(null);

    try {
      const res = await fetch("/api/badges/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          badge_key: finalKey,
          image_url: cleanImg,
          ...(isDataUrl ? {} : { metadata_uri: cleanImg }),
          tr_title: trTitleVal,
          en_title: enTitleVal,
          tr_desc: trDescVal,
          en_desc: enDescVal,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(
          data.message || (lang === "tr" ? "Rozet veritabanına kaydedilemedi." : "Failed to save badge.")
        );
      }

      addCustomBadge({
        key: finalKey,
        imageUrl: data.badge?.image_url || cleanImg,
        trTitle: trTitleVal,
        enTitle: enTitleVal,
        trDesc: trDescVal,
        enDesc: enDescVal,
      });

      await loadCatalog();
      setBadgeTrTitle("");
      setBadgeEnTitle("");
      setBadgeTrDesc("");
      setBadgeEnDesc("");
      setBadgeImageUrl("");
      setFormMsg({
        type: "success",
        text:
          lang === "tr"
            ? `"${finalKey}" rozeti veritabanına kaydedildi!`
            : `Badge "${finalKey}" saved to database!`,
      });
    } catch (err: unknown) {
      setFormMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Bir hata oluştu.",
      });
    } finally {
      setSavingBadge(false);
    }
  };

  const startEditing = (b: CatalogBadge) => {
    setEditingKey(b.badge_key);
    setEditTrTitle(b.tr_title || b.badge_key);
    setEditEnTitle(b.en_title || b.badge_key);
    setEditTrDesc(b.tr_desc || "");
    setEditEnDesc(b.en_desc || "");
    setListMsg(null);
  };

  const handleSaveEdit = async (badgeKey: string) => {
    setUpdatingKey(badgeKey);
    setListMsg(null);

    try {
      const res = await fetch("/api/badges/catalog", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          badge_key: badgeKey,
          tr_title: editTrTitle.trim(),
          en_title: editEnTitle.trim(),
          tr_desc: editTrDesc.trim(),
          en_desc: editEnDesc.trim(),
        }),
      });

      if (res.status === 405) {
        throw new Error(
          lang === "tr"
            ? "Backend tarafında PATCH /api/badges/catalog ucu henüz aktif değil."
            : "Backend PATCH /api/badges/catalog endpoint is not enabled yet."
        );
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || (lang === "tr" ? "Rozet güncellenemedi." : "Failed to update badge."));
      }

      setBadges((prev) =>
        prev.map((item) =>
          item.badge_key === badgeKey
            ? {
                ...item,
                tr_title: editTrTitle.trim(),
                en_title: editEnTitle.trim(),
                tr_desc: editTrDesc.trim(),
                en_desc: editEnDesc.trim(),
              }
            : item
        )
      );
      setEditingKey(null);
      setListMsg({
        type: "success",
        text: lang === "tr" ? `"${badgeKey}" rozeti güncellendi.` : `Badge "${badgeKey}" updated.`,
      });
    } catch (err: unknown) {
      setListMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Güncelleme başarısız.",
      });
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleDeleteBadge = async (badgeKey: string) => {
    setDeletingKey(badgeKey);
    setListMsg(null);

    try {
      const res = await fetch(`/api/badges/catalog?badge_key=${encodeURIComponent(badgeKey)}`, {
        method: "DELETE",
      });

      if (res.status === 405) {
        throw new Error(
          lang === "tr"
            ? "Backend tarafında DELETE /api/badges/catalog ucu henüz aktif değil."
            : "Backend DELETE /api/badges/catalog endpoint is not enabled yet."
        );
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || (lang === "tr" ? "Rozet silinemedi." : "Failed to delete badge."));
      }

      setBadges((prev) => prev.filter((item) => item.badge_key !== badgeKey));
      setListMsg({
        type: "success",
        text: lang === "tr" ? `"${badgeKey}" rozeti silindi.` : `Badge "${badgeKey}" deleted.`,
      });
    } catch (err: unknown) {
      setListMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Silme işlemi başarısız.",
      });
    } finally {
      setDeletingKey(null);
    }
  };

  const isAdmin = userProfile?.role === "admin";
  const cardSurface = isDark
    ? "bg-slate-900/85 border-slate-800 text-white backdrop-blur-md"
    : "bg-white border-slate-200 text-slate-900 shadow-sm";
  const inputSurface = isDark
    ? "bg-slate-950 border-slate-700 text-white focus:border-indigo-500"
    : "bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500";
  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <div className="min-h-screen bg-transparent">
      <Navbar userProfile={userProfile} />

      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-8">
        {/* Oturum Çubuğu */}
        <div className={`mb-8 p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${cardSurface}`}>
          <div className="text-sm">
            {!publicKey ? (
              <span className={mutedText}>
                {lang === "tr"
                  ? "Rozet kataloğu yönetimi için yönetici cüzdanınızı bağlayın."
                  : "Connect your admin wallet to manage the badge catalog."}
              </span>
            ) : userProfile ? (
              <div className="flex items-center gap-2 text-emerald-500 font-medium">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {userProfile.name || userProfile.wallet_address.slice(0, 8) + "..."} —{" "}
                  <strong className="uppercase">{userProfile.role || "student"}</strong>
                </span>
              </div>
            ) : (
              <span className="text-amber-400">
                {lang === "tr"
                  ? "Cüzdan bağlandı. Devam etmek için imza ile oturum açın."
                  : "Wallet connected. Sign to authenticate."}
              </span>
            )}
            {authError && <p className="text-xs text-red-400 mt-1">{authError}</p>}
          </div>

          {publicKey && !userProfile && (
            <button
              onClick={handleAdminLogin}
              disabled={authLoading}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition cursor-pointer"
            >
              {authLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{lang === "tr" ? "Cüzdanı İmzala ve Giriş Yap" : "Sign Wallet & Login"}</span>
            </button>
          )}
        </div>

        {/* Sadece Admin Koruması */}
        {!isAdmin ? (
          <div className={`p-8 border border-amber-500/40 rounded-2xl text-center space-y-4 ${cardSurface}`}>
            <Lock className="w-10 h-10 text-amber-400 mx-auto" />
            <h1 className="text-xl font-bold">
              {lang === "tr" ? "Erişiminiz Yok (Sadece Admin)" : "Access Denied (Admin Only)"}
            </h1>
            <p className={`text-sm max-w-md mx-auto ${mutedText}`}>
              {lang === "tr"
                ? "Rozet ekleme, düzenleme ve silme sayfasına yalnızca Admin yetkisine sahip hesaplar erişebilir."
                : "Only Admin accounts can add, edit, or delete catalog badges."}
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === "tr" ? "Ana Sayfaya Dön" : "Back to Home"}</span>
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="text-2xl font-bold text-indigo-400">
                  {lang === "tr" ? "Rozet Kataloğu Yönetim Paneli" : "Badge Catalog Admin Panel"}
                </h1>
                <p className={`mt-1 text-sm ${mutedText}`}>
                  {lang === "tr"
                    ? "Yeni cNFT rozeti tanımlayın, mevcut rozetlerin başlık/açıklamalarını düzenleyin veya katalogdan kaldırın."
                    : "Define new cNFT badges, edit existing badge titles/descriptions, or remove them from the catalog."}
                </p>
              </div>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition"
              >
                <span>{lang === "tr" ? "Etkinlik Paneline Git" : "Go to Events Panel"}</span>
              </Link>
            </div>

            {/* 1. Yeni Rozet Tanımlama Formu */}
            <div className={`p-6 rounded-2xl border mb-10 ${cardSurface}`}>
              <div className="flex items-center gap-2 mb-4 text-indigo-400 font-semibold">
                <Sparkles className="w-5 h-5" />
                <h2>{lang === "tr" ? "Yeni Rozet Ekle" : "Add New Badge"}</h2>
              </div>

              <form onSubmit={handleCreateBadge} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Rozet Adı (Türkçe)" : "Badge Name (Turkish)"}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Örn: Yapay Zeka Zirvesi"
                      value={badgeTrTitle}
                      onChange={(e) => setBadgeTrTitle(e.target.value)}
                      className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Rozet Adı (İngilizce — Anahtar Üretir)" : "Badge Name (English — Generates Key)"}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. AI Summit 2026"
                      value={badgeEnTitle}
                      onChange={(e) => setBadgeEnTitle(e.target.value)}
                      className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Kısa Açıklama (TR)" : "Short Description (TR)"}
                    </label>
                    <input
                      type="text"
                      placeholder="Teknoloji Zirvesi Katılım Rozeti"
                      value={badgeTrDesc}
                      onChange={(e) => setBadgeTrDesc(e.target.value)}
                      className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Kısa Açıklama (EN)" : "Short Description (EN)"}
                    </label>
                    <input
                      type="text"
                      placeholder="Tech Summit Attendance Badge"
                      value={badgeEnDesc}
                      onChange={(e) => setBadgeEnDesc(e.target.value)}
                      className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`block text-xs mb-1 ${mutedText}`}>
                    {lang === "tr" ? "Rozet Görseli (URL / IPFS veya Dosya Yükle)" : "Badge Image (URL / IPFS or Upload)"}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="https://... veya ipfs://..."
                      value={badgeImageUrl.startsWith("data:") ? "(Bilgisayardan görsel seçildi)" : badgeImageUrl}
                      onChange={(e) => setBadgeImageUrl(e.target.value)}
                      className={`flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                    />
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer shrink-0">
                      <Upload className="w-4 h-4" />
                      <span>{lang === "tr" ? "Dosya Yükle" : "Upload File"}</span>
                      <input type="file" accept="image/*" onChange={handleBadgeFileUpload} className="hidden" />
                    </label>
                  </div>
                </div>

                {badgeImageUrl && (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 max-w-md">
                    <div className="w-14 h-14 rounded-full bg-slate-900 p-1.5 flex items-center justify-center overflow-hidden shrink-0">
                      <img src={badgeImageUrl} alt="Preview" className="w-full h-full object-contain" />
                    </div>
                    <div className="text-xs">
                      <p className="font-bold">
                        {badgeTrTitle || "TR Başlık"} / {badgeEnTitle || "EN Title"}
                      </p>
                      <p className="opacity-70">{lang === "tr" ? "Rozet önizlemesi hazır" : "Badge preview ready"}</p>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingBadge}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg text-sm transition inline-flex items-center gap-2 cursor-pointer"
                >
                  {savingBadge && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{lang === "tr" ? "Rozeti Kaydet" : "Save Badge"}</span>
                </button>
              </form>

              {formMsg && (
                <div
                  className={`mt-4 p-3 rounded-lg text-xs border ${
                    formMsg.type === "success"
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                      : "bg-red-500/15 border-red-500/40 text-red-400"
                  }`}
                >
                  {formMsg.text}
                </div>
              )}
            </div>

            {/* 2. Kayıtlı Rozetler Listesi (Düzenle & Sil) */}
            <div className={`p-6 rounded-2xl border ${cardSurface}`}>
              <div className="flex items-center gap-2 mb-5 text-indigo-400 font-semibold">
                <Award className="w-5 h-5" />
                <h2>
                  {lang === "tr"
                    ? `Katalogdaki Rozetler (${badges.length})`
                    : `Catalog Badges (${badges.length})`}
                </h2>
              </div>

              {listMsg && (
                <div
                  className={`mb-4 p-3 rounded-lg text-xs border ${
                    listMsg.type === "success"
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                      : "bg-red-500/15 border-red-500/40 text-red-400"
                  }`}
                >
                  {listMsg.text}
                </div>
              )}

              {loadingBadges ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
                </div>
              ) : badges.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>
                  {lang === "tr" ? "Katalogda henüz rozet bulunmuyor." : "No badges in catalog yet."}
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {badges.map((b) => {
                    const isEditing = editingKey === b.badge_key;

                    return (
                      <div
                        key={b.badge_key}
                        className={`p-4 rounded-xl border flex flex-col justify-between ${
                          isDark ? "bg-slate-950/70 border-slate-800" : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-16 h-16 rounded-full bg-slate-900 p-1.5 flex items-center justify-center overflow-hidden shrink-0">
                              <img
                                src={`/api/badge-image?uri=${encodeURIComponent(b.metadata_uri)}`}
                                alt={b.badge_key}
                                className="w-full h-full object-contain mix-blend-lighten"
                              />
                            </div>
                            <div className="min-w-0">
                              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-400">
                                {b.badge_key}
                              </span>
                              {!isEditing && (
                                <h3 className="font-bold text-sm mt-1 truncate">
                                  {lang === "tr" ? b.tr_title || b.badge_key : b.en_title || b.badge_key}
                                </h3>
                              )}
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="space-y-2 mt-2">
                              <input
                                type="text"
                                placeholder="TR Başlık"
                                value={editTrTitle}
                                onChange={(e) => setEditTrTitle(e.target.value)}
                                className={`w-full border rounded px-2.5 py-1.5 text-xs ${inputSurface}`}
                              />
                              <input
                                type="text"
                                placeholder="EN Title"
                                value={editEnTitle}
                                onChange={(e) => setEditEnTitle(e.target.value)}
                                className={`w-full border rounded px-2.5 py-1.5 text-xs ${inputSurface}`}
                              />
                              <input
                                type="text"
                                placeholder="TR Açıklama"
                                value={editTrDesc}
                                onChange={(e) => setEditTrDesc(e.target.value)}
                                className={`w-full border rounded px-2.5 py-1.5 text-xs ${inputSurface}`}
                              />
                              <input
                                type="text"
                                placeholder="EN Description"
                                value={editEnDesc}
                                onChange={(e) => setEditEnDesc(e.target.value)}
                                className={`w-full border rounded px-2.5 py-1.5 text-xs ${inputSurface}`}
                              />
                            </div>
                          ) : (
                            <p className={`text-xs leading-relaxed ${mutedText}`}>
                              {lang === "tr"
                                ? b.tr_desc || "UniBadge Kampüs Katılım Rozeti"
                                : b.en_desc || "UniBadge Campus Attendance Badge"}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-700/30 flex items-center justify-end gap-2">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setEditingKey(null)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 text-white text-xs cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>{lang === "tr" ? "İptal" : "Cancel"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={updatingKey === b.badge_key}
                                onClick={() => handleSaveEdit(b.badge_key)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                              >
                                {updatingKey === b.badge_key ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                <span>{lang === "tr" ? "Kaydet" : "Save"}</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditing(b)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 text-xs font-semibold cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>{lang === "tr" ? "Düzenle" : "Edit"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={deletingKey === b.badge_key}
                                onClick={() => handleDeleteBadge(b.badge_key)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-600 text-red-300 hover:text-white text-xs font-semibold cursor-pointer"
                              >
                                {deletingKey === b.badge_key ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                                <span>{lang === "tr" ? "Sil" : "Delete"}</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}