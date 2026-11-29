"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useWallet } from "@solana/wallet-adapter-react";
import { QRCodeSVG } from "qrcode.react";
import {
  QrCode,
  ShieldCheck,
  Calendar,
  PlusCircle,
  ArrowLeft,
  Loader2,
  Trash2,
  Lock,
  X,
  Coins,
  RefreshCw,
  Award,
  Sparkles,
  Upload,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import { useAppSettings } from "../../context/AppSettingsContext";

interface EventItem {
  id: string;
  title: string;
  description?: string;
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
  image_url?: string | null;
  metadata_uri?: string | null;
  tr_title?: string | null;
  en_title?: string | null;
  tr_desc?: string | null;
  en_desc?: string | null;
}

interface UserProfile {
  id: string;
  wallet_address: string;
  name?: string | null;
  role?: string | null;
}

export default function AdminPage() {
  const { publicKey, signMessage } = useWallet();
  const prevWalletRef = useRef<string | null>(null);
  const { lang, theme, customBadges, addCustomBadge } = useAppSettings();
  const isDark = theme === "dark";

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [badgeCatalog, setBadgeCatalog] = useState<CatalogBadge[]>([]);

  // Etkinlik Rozet Düzenleme State'leri
  const [eventBadgeDrafts, setEventBadgeDrafts] = useState<Record<string, string>>({});
  const [updatingBadgeEventId, setUpdatingBadgeEventId] = useState<string | null>(null);

  // Canlı QR State'leri
  const [activeQrEvent, setActiveQrEvent] = useState<EventItem | null>(null);
  const [claimUrl, setClaimUrl] = useState("");
  const [qrError, setQrError] = useState<string | null>(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);
  const [reconcilingEventId, setReconcilingEventId] = useState<string | null>(null);
  const [distributingEventId, setDistributingEventId] = useState<string | null>(null);
  const [listMessage, setListMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Yeni Etkinlik Formu
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDate, setNewDate] = useState("");
  const [selectedClubId, setSelectedClubId] = useState("");
  const [selectedBadgeKey, setSelectedBadgeKey] = useState("");
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [createMessage, setCreateMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Yeni Rozet Tanımlama Formu
  const [badgeTrTitle, setBadgeTrTitle] = useState("");
  const [badgeEnTitle, setBadgeEnTitle] = useState("");
  const [badgeTrDesc, setBadgeTrDesc] = useState("");
  const [badgeEnDesc, setBadgeEnDesc] = useState("");
  const [badgeImageUrl, setBadgeImageUrl] = useState("");
  const [savingBadge, setSavingBadge] = useState(false);
  const [badgeMsg, setBadgeMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadEvents = useCallback(() => {
    return fetch("/api/events")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.events)) {
          setEvents(data.events);
          const drafts: Record<string, string> = {};
          data.events.forEach((ev: EventItem) => {
            drafts[ev.id] = ev.badge_key || "";
          });
          setEventBadgeDrafts(drafts);
        }
      })
      .catch((err) => console.error("Etkinlikler yüklenemedi:", err));
  }, []);

  const loadBadgeCatalog = useCallback(() => {
    return fetch("/api/badges/catalog")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.badges)) {
          setBadgeCatalog(data.badges);
          if (data.badges.length > 0) {
            setSelectedBadgeKey((prev) => prev || data.badges[0].badge_key);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadEvents();
    loadBadgeCatalog();
  }, [loadEvents, loadBadgeCatalog]);

  const currentWalletKey = publicKey?.toBase58() ?? null;
  const [previousWalletKey, setPreviousWalletKey] = useState(currentWalletKey);
  if (previousWalletKey !== currentWalletKey) {
    setPreviousWalletKey(currentWalletKey);
    setUserProfile(null);
    setClubs([]);
    setActiveQrEvent(null);
    setClaimUrl("");
  }
  const isAdmin = userProfile?.role === "admin";
  const [previousIsAdmin, setPreviousIsAdmin] = useState(isAdmin);
  if (previousIsAdmin !== isAdmin) {
    setPreviousIsAdmin(isAdmin);
    if (!isAdmin) setClubs([]);
  }

  // Cüzdan bağlantısı, hesap değişimi ve logout yönetimi
  useEffect(() => {
    let active = true;
    const currentWallet = publicKey ? publicKey.toBase58() : null;
    const previousWallet = prevWalletRef.current;
    prevWalletRef.current = currentWallet;

    const logoutSession = async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } catch {}
      if (!active) return;
      setUserProfile(null);
      setClubs([]);
      setActiveQrEvent(null);
      setClaimUrl("");
    };

    if (!currentWallet) {
      if (previousWallet) logoutSession();
      return () => { active = false; };
    }

    if (previousWallet && previousWallet !== currentWallet) {
      logoutSession();
    } else {
      fetch("/api/auth/me")
        .then((res) => res.json())
        .then((data) => {
          if (!active) return;
          if (data.success && data.user?.wallet_address === currentWallet) {
            setUserProfile(data.user);
          } else if (data.success && data.user) {
            logoutSession();
          } else {
            setUserProfile(null);
          }
        })
        .catch(() => { if (active) setUserProfile(null); });
    }
    return () => { active = false; };
  }, [publicKey]);

  // Admin oturumu açıldığında kulüpleri çek
  useEffect(() => {
    if (userProfile?.role !== "admin") return;
    let active = true;

    fetch("/api/clubs")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.success && Array.isArray(data.clubs)) {
          setClubs(data.clubs);
          if (data.clubs.length > 0) {
            setSelectedClubId(data.clubs[0].id);
          }
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [userProfile]);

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
      const rawMsg = err instanceof Error ? err.message : "";
      setAuthError(
        rawMsg.toLowerCase().includes("rejected")
          ? lang === "tr"
            ? "İmza isteği iptal edildi."
            : "Signature request rejected."
          : rawMsg || "Oturum açılamadı."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  // Bilgisayardan görsel seçildiğinde Base64 DataURL'e çevir
  const handleBadgeFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setBadgeMsg({
        type: "error",
        text: lang === "tr" ? "Görsel boyutu 1.5 MB'dan küçük olmalıdır." : "Image must be smaller than 1.5 MB.",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setBadgeImageUrl(reader.result);
        setBadgeMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  // Yeni Rozet Tanımla (Backend POST /api/badges/catalog ile kalıcı kayıt)
  const handleDefineBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!badgeTrTitle.trim() || !badgeEnTitle.trim() || !badgeImageUrl.trim()) {
      setBadgeMsg({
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

    const finalKey = generatedKey || `badge_${Date.now()}`;
    const cleanImg = badgeImageUrl.trim();
    const trTitleVal = badgeTrTitle.trim();
    const enTitleVal = badgeEnTitle.trim();
    const trDescVal = badgeTrDesc.trim() || "UniBadge Topluluk Rozeti";
    const enDescVal = badgeEnDesc.trim() || "UniBadge Community Badge";

    setSavingBadge(true);
    setBadgeMsg(null);

    try {
      const res = await fetch("/api/badges/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          badge_key: finalKey,
          image_url: cleanImg,
          metadata_uri: cleanImg,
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

      // Yerel state ve kataloğu güncelle
      addCustomBadge({
        key: finalKey,
        imageUrl: cleanImg,
        trTitle: trTitleVal,
        enTitle: enTitleVal,
        trDesc: trDescVal,
        enDesc: enDescVal,
      });

      setBadgeCatalog((prev) => {
        const filtered = prev.filter((b) => b.badge_key !== finalKey);
        return [
          ...filtered,
          data.badge || {
            badge_key: finalKey,
            image_url: cleanImg,
            metadata_uri: cleanImg,
            tr_title: trTitleVal,
            en_title: enTitleVal,
            tr_desc: trDescVal,
            en_desc: enDescVal,
          },
        ];
      });

      setSelectedBadgeKey(finalKey);
      setBadgeTrTitle("");
      setBadgeEnTitle("");
      setBadgeTrDesc("");
      setBadgeEnDesc("");
      setBadgeImageUrl("");
      setBadgeMsg({
        type: "success",
        text:
          lang === "tr"
            ? `"${finalKey}" rozeti veritabanına kaydedildi! Artık tüm kullanıcılarda ve etkinlik listesinde seçilebilir.`
            : `Badge "${finalKey}" saved to database! It is now available across all users and event selectors.`,
      });
    } catch (err: unknown) {
      setBadgeMsg({
        type: "error",
        text: err instanceof Error ? err.message : lang === "tr" ? "Bir hata oluştu." : "An error occurred.",
      });
    } finally {
      setSavingBadge(false);
    }
  };

  // Tüm rozet seçenekleri (Backend kataloğu + Admin'in yeni tanımladıkları)
  const combinedBadgeKeys = Array.from(
    new Set([
      ...badgeCatalog.map((b) => b.badge_key),
      ...customBadges.map((b) => b.key),
    ])
  );

  const handleOpenLiveQr = async (ev: EventItem) => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setActiveQrEvent(ev);
    setClaimUrl("");
    setQrError(null);
    setLoadingQr(true);

    try {
      const res = await fetch(`/api/events/qr?event=${encodeURIComponent(ev.id)}`);
      const data = await res.json();

      if (res.ok && data.success && data.claim_path) {
        setClaimUrl(`${window.location.origin}${data.claim_path}`);
      } else {
        setQrError(data.message || "QR kodu alınamadı.");
      }
    } catch {
      setQrError("QR servisine bağlanılamadı.");
    } finally {
      setLoadingQr(false);
    }
  };

  const handleUpdateEventBadge = async (ev: EventItem) => {
    const newBadgeKey = eventBadgeDrafts[ev.id];
    if (!newBadgeKey) {
      setListMessage({ type: "error", text: "Lütfen listeden bir rozet tasarımı seçin." });
      return;
    }

    setUpdatingBadgeEventId(ev.id);
    setListMessage(null);

    try {
      const res = await fetch("/api/events", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: ev.id, badge_key: newBadgeKey }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Etkinlik rozeti güncellenemedi.");
      }

      setEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? { ...item, badge_key: newBadgeKey } : item))
      );
      setListMessage({
        type: "success",
        text: `"${ev.title}" etkinliğinin rozeti "${newBadgeKey}" olarak güncellendi!`,
      });
    } catch (err: unknown) {
      setListMessage({ type: "error", text: err instanceof Error ? err.message : "Rozet güncellenemedi." });
    } finally {
      setUpdatingBadgeEventId(null);
    }
  };

  const handleReconcileDeposits = async (ev: EventItem) => {
    setReconcilingEventId(ev.id);
    setListMessage(null);
    try {
      const res = await fetch("/api/deposits/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: ev.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Depozito ve iadeler güncellenemedi.");

      const count = Array.isArray(data.results) ? data.results.length : 0;
      setListMessage({
        type: "success",
        text:
          count > 0
            ? `"${ev.title}" için ${count} bekleyen depozito/iade işlemi kontrol edildi.`
            : `"${ev.title}" için bekleyen depozito veya iade işlemi bulunmuyor.`,
      });
    } catch (err: unknown) {
      setListMessage({ type: "error", text: err instanceof Error ? err.message : "Uzlaştırma başarısız." });
    } finally {
      setReconcilingEventId(null);
    }
  };

  const handleDistributeNoShow = async (ev: EventItem) => {
    setDistributingEventId(ev.id);
    setListMessage(null);
    try {
      const res = await fetch("/api/events/distribute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: ev.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Dağıtım başarısız.");

      const payoutCount = Array.isArray(data.payouts) ? data.payouts.length : 0;
      setListMessage({
        type: "success",
        text:
          payoutCount > 0
            ? `"${ev.title}" için gelmeyenlerin havuzu ${payoutCount} katılımcıya dağıtıldı!`
            : `"${ev.title}" dağıtım kontrolü tamamlandı.`,
      });
    } catch (err: unknown) {
      setListMessage({ type: "error", text: err instanceof Error ? err.message : "Dağıtım başarısız." });
    } finally {
      setDistributingEventId(null);
    }
  };

  const handleDeleteEvent = async (ev: EventItem) => {
    setDeletingEventId(ev.id);
    setListMessage(null);
    try {
      const res = await fetch(`/api/events?id=${encodeURIComponent(ev.id)}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Etkinlik silinemedi.");

      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      if (activeQrEvent?.id === ev.id) {
        setActiveQrEvent(null);
        setClaimUrl("");
      }
      setListMessage({ type: "success", text: `"${ev.title}" etkinliği silindi.` });
    } catch (err: unknown) {
      setListMessage({ type: "error", text: err instanceof Error ? err.message : "Etkinlik silinemedi." });
    } finally {
      setDeletingEventId(null);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) return;

    setCreatingEvent(true);
    setCreateMessage(null);

    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDescription.trim(),
          event_date: new Date(newDate).toISOString(),
          ...(selectedClubId ? { club_id: selectedClubId } : {}),
          ...(selectedBadgeKey ? { badge_key: selectedBadgeKey } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Etkinlik oluşturulamadı.");

      const created: EventItem = data.event;
      setEvents((prev) => [created, ...prev]);
      setEventBadgeDrafts((prev) => ({
        ...prev,
        [created.id]: created.badge_key || selectedBadgeKey || "",
      }));
      setNewTitle("");
      setNewDescription("");
      setNewDate("");
      setCreateMessage({
        type: "success",
        text: `"${created.title}" etkinliği oluşturuldu!`,
      });
    } catch (err: unknown) {
      setCreateMessage({ type: "error", text: err instanceof Error ? err.message : "Bir hata oluştu." });
    } finally {
      setCreatingEvent(false);
    }
  };

  const getEventStatusBadge = (eventDateStr: string) => {
    const startMs = new Date(eventDateStr).getTime();
    const openMs = startMs - 15 * 60 * 1000;
    const closeMs = startMs + 2 * 60 * 60 * 1000;

    if (now < openMs) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-400 border border-amber-500/30">
          {lang === "tr" ? "Yaklaşan" : "Upcoming"}
        </span>
      );
    }
    if (now <= closeMs) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          {lang === "tr" ? "Yoklama Aktif" : "Check-in Open"}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-500/20 text-slate-400">
        {lang === "tr" ? "Tamamlandı" : "Completed"}
      </span>
    );
  };

  const cardSurface = isDark
    ? "bg-slate-900/85 border-slate-800 text-white backdrop-blur-md"
    : "bg-white border-slate-200 text-slate-900 shadow-sm";
  const inputSurface = isDark
    ? "bg-slate-950 border-slate-700 text-white focus:border-purple-500"
    : "bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-500";
  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <div className="min-h-screen bg-transparent">
      <Navbar userProfile={userProfile} clubs={clubs} />

      <main className="w-full px-4 sm:px-6 lg:px-10 py-8">
        {/* Oturum Durum Çubuğu */}
        <div className={`mb-8 p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${cardSurface}`}>
          <div className="text-sm">
            {!publicKey ? (
              <span className={mutedText}>
                {lang === "tr"
                  ? "Etkinlik ve rozet yönetimi için yönetici cüzdanınızı bağlayın."
                  : "Connect your admin wallet to manage events and badges."}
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
                  ? "Cüzdan bağlandı. Yönetim paneli için imza ile oturum açın."
                  : "Wallet connected. Sign to authenticate."}
              </span>
            )}
            {authError && <p className="text-xs text-red-400 mt-1">{authError}</p>}
          </div>

          {publicKey && !userProfile && (
            <button
              onClick={handleAdminLogin}
              disabled={authLoading}
              className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition cursor-pointer"
            >
              {authLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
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
                ? "Etkinlik ekleme ve rozet tanımlama paneline yalnızca Admin yetkisine sahip hesaplar girebilir. Sponsorluk işlemleri için sol menüden Sponsorluk Ekle sayfasına geçebilirsiniz."
                : "Only Admin accounts can access event and badge management. For sponsorship tools, use Add Sponsorship from the left sidebar."}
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
            <h1 className="text-2xl font-bold text-purple-400 mb-2">
              {lang === "tr" ? "Etkinlik & Rozet Yönetim Paneli" : "Event & Badge Admin Panel"}
            </h1>
            <p className={`mb-8 text-sm ${mutedText}`}>
              {lang === "tr"
                ? "Yeni etkinlik oluşturun, yeni rozet tanımlayın, canlı QR ekranını yansıtın ve depozito işlemlerini yönetin."
                : "Create events, define new badges, open live QR check-in screens, and manage deposits."}
            </p>

            {/* Canlı QR Ekranı */}
            {activeQrEvent && (
              <div className={`mb-8 border-2 border-purple-500/60 rounded-2xl p-6 shadow-2xl ${cardSurface}`}>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-2 text-purple-400 font-bold">
                    <QrCode className="w-5 h-5" />
                    <span>Canlı Katılım QR — {activeQrEvent.title}</span>
                  </div>
                  <button
                    onClick={() => {
                      setActiveQrEvent(null);
                      setClaimUrl("");
                    }}
                    className="inline-flex items-center gap-1 text-xs bg-slate-800 text-white px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>{lang === "tr" ? "Kapat" : "Close"}</span>
                  </button>
                </div>

                {loadingQr ? (
                  <div className="flex flex-col items-center justify-center rounded-xl p-10">
                    <Loader2 className="w-8 h-8 text-purple-400 animate-spin mb-2" />
                  </div>
                ) : claimUrl ? (
                  <div className="flex flex-col items-center bg-white p-8 rounded-xl">
                    <QRCodeSVG value={claimUrl} size={230} />
                    <p className="text-slate-900 font-bold text-base mt-4">{activeQrEvent.title}</p>
                  </div>
                ) : (
                  <div className="p-6 text-center text-amber-400 text-sm">{qrError}</div>
                )}
              </div>
            )}

            {/* Üst İkili Grid: 1. Yeni Etkinlik Ekle & 2. Yeni Rozet Tanımla */}
            <div className="grid md:grid-cols-2 gap-8 mb-10">
              {/* Sol: Yeni Etkinlik Ekle */}
              <div className={`p-6 rounded-xl border ${cardSurface}`}>
                <div className="flex items-center gap-2 mb-4 text-purple-400 font-semibold">
                  <PlusCircle className="w-5 h-5" />
                  <h2>{lang === "tr" ? "1. Yeni Kampüs Etkinliği Ekle" : "1. Add New Campus Event"}</h2>
                </div>

                <form onSubmit={handleCreateEvent} className="space-y-4">
                  {clubs.length > 0 && (
                    <div>
                      <label className={`block text-xs mb-1 ${mutedText}`}>
                        {lang === "tr" ? "Kulüp Seçimi" : "Club"}
                      </label>
                      <select
                        value={selectedClubId}
                        onChange={(e) => setSelectedClubId(e.target.value)}
                        className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                      >
                        {clubs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Etkinlik Başlığı" : "Event Title"}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={lang === "tr" ? "Örn: Solana Geliştirici Buluşması" : "e.g. Solana Dev Meetup"}
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                    />
                  </div>

                  <div>
                    <label className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Başlangıç Tarih ve Saati" : "Start Date & Time"}
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                    />
                  </div>

                  {combinedBadgeKeys.length > 0 && (
                    <div>
                      <label className={`block text-xs mb-1 ${mutedText}`}>
                        {lang === "tr" ? "Verilecek cNFT Rozet Tasarımı" : "cNFT Badge Design"}
                      </label>
                      <select
                        value={selectedBadgeKey}
                        onChange={(e) => setSelectedBadgeKey(e.target.value)}
                        className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                      >
                        {combinedBadgeKeys.map((key) => (
                          <option key={key} value={key}>
                            {key}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Açıklama" : "Description"}
                    </label>
                    <textarea
                      rows={2}
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={creatingEvent}
                    className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {creatingEvent && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{lang === "tr" ? "Etkinliği Oluştur" : "Create Event"}</span>
                  </button>
                </form>

                {createMessage && (
                  <div
                    className={`mt-4 p-3 rounded-lg text-xs border ${
                      createMessage.type === "success"
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                        : "bg-red-500/15 border-red-500/40 text-red-400"
                    }`}
                  >
                    {createMessage.text}
                  </div>
                )}
              </div>

              {/* Sağ: Yeni Rozet Tanımla (TR & EN + Görsel) */}
              <div className={`p-6 rounded-xl border ${cardSurface}`}>
                <div className="flex items-center gap-2 mb-4 text-indigo-400 font-semibold">
                  <Sparkles className="w-5 h-5" />
                  <h2>{lang === "tr" ? "2. Yeni Rozet Tanımla" : "2. Define New Badge"}</h2>
                </div>

                <form onSubmit={handleDefineBadge} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                        {lang === "tr" ? "Rozet Adı (İngilizce)" : "Badge Name (English)"}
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={`block text-xs mb-1 ${mutedText}`}>
                        {lang === "tr" ? "Kısa Açıklama (TR)" : "Short Desc (TR)"}
                      </label>
                      <input
                        type="text"
                        placeholder="Teknoloji Zirvesi Rozeti"
                        value={badgeTrDesc}
                        onChange={(e) => setBadgeTrDesc(e.target.value)}
                        className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-xs mb-1 ${mutedText}`}>
                        {lang === "tr" ? "Kısa Açıklama (EN)" : "Short Desc (EN)"}
                      </label>
                      <input
                        type="text"
                        placeholder="Tech Summit Badge"
                        value={badgeEnDesc}
                        onChange={(e) => setBadgeEnDesc(e.target.value)}
                        className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={`block text-xs mb-1 ${mutedText}`}>
                      {lang === "tr" ? "Rozet Görseli (URL/IPFS veya Dosya Yükle)" : "Badge Image (URL/IPFS or Upload)"}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="https://... veya ipfs://..."
                        value={badgeImageUrl.startsWith("data:") ? "(Yerel görsel seçildi)" : badgeImageUrl}
                        onChange={(e) => setBadgeImageUrl(e.target.value)}
                        className={`flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputSurface}`}
                      />
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{lang === "tr" ? "Yükle" : "Upload"}</span>
                        <input type="file" accept="image/*" onChange={handleBadgeFileUpload} className="hidden" />
                      </label>
                    </div>
                  </div>

                  {/* Canlı Rozet Önizlemesi */}
                  {badgeImageUrl && (
                    <div className="flex items-center gap-3 p-2.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10">
                      <div className="w-12 h-12 rounded-full bg-slate-900 p-1 flex items-center justify-center overflow-hidden shrink-0">
                        <Image unoptimized width={112} height={112} src={badgeImageUrl} alt="Preview" className="w-full h-full object-contain" />
                      </div>
                      <div className="text-xs">
                        <p className="font-bold">{badgeTrTitle || "TR Ad"} / {badgeEnTitle || "EN Name"}</p>
                        <p className="opacity-70">{lang === "tr" ? "Önizleme hazır" : "Preview ready"}</p>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={savingBadge}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {savingBadge && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{lang === "tr" ? "Yeni Rozeti Tanımla" : "Save New Badge"}</span>
                  </button>
                </form>

                {badgeMsg && (
                  <div
                    className={`mt-4 p-3 rounded-lg text-xs border ${
                      badgeMsg.type === "success"
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                        : "bg-red-500/15 border-red-500/40 text-red-400"
                    }`}
                  >
                    {badgeMsg.text}
                  </div>
                )}
              </div>
            </div>

            {/* Alt Bölüm: Kayıtlı Etkinlikler Listesi */}
            <div className={`border rounded-xl p-6 ${cardSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div className="flex items-center gap-2 text-purple-400 font-semibold">
                  <Calendar className="w-5 h-5" />
                  <h2>
                    {lang === "tr"
                      ? `Kayıtlı Etkinlikler, Rozet Atama & Depozito Yönetimi (${events.length})`
                      : `Events, Badge Assignment & Deposit Management (${events.length})`}
                  </h2>
                </div>
              </div>

              {listMessage && (
                <div
                  className={`mb-4 p-3 rounded-lg text-xs border ${
                    listMessage.type === "success"
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                      : "bg-red-500/15 border-red-500/40 text-red-400"
                  }`}
                >
                  {listMessage.text}
                </div>
              )}

              {events.length > 0 ? (
                <div className="divide-y divide-slate-700/30">
                  {events.map((ev) => {
                    const draftValue = eventBadgeDrafts[ev.id] ?? ev.badge_key ?? "";
                    const isDirty = draftValue !== (ev.badge_key || "");

                    return (
                      <div
                        key={ev.id}
                        className="py-4 first:pt-0 last:pb-0 flex flex-col xl:flex-row xl:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-sm truncate">{ev.title}</h3>
                            {getEventStatusBadge(ev.event_date)}
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-purple-500/15 text-purple-400 border border-purple-500/30">
                              <Award className="w-3 h-3" />
                              <span>{ev.badge_key || (lang === "tr" ? "Rozet Yok" : "No Badge")}</span>
                            </span>
                          </div>
                          <p className={`text-xs ${mutedText}`}>
                            {new Date(ev.event_date).toLocaleString(lang === "tr" ? "tr-TR" : "en-US", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                            {" • Depozito: 0.5 SOL"}
                          </p>
                        </div>

                        <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 shrink-0">
                          {combinedBadgeKeys.length > 0 && (
                            <div className={`inline-flex items-center gap-1 border rounded-lg p-1 ${inputSurface}`}>
                              <select
                                value={draftValue}
                                onChange={(e) =>
                                  setEventBadgeDrafts((prev) => ({ ...prev, [ev.id]: e.target.value }))
                                }
                                className="bg-transparent text-xs px-1.5 py-0.5 focus:outline-none cursor-pointer max-w-[115px]"
                              >
                                <option value="">{lang === "tr" ? "Rozet Seç..." : "Select..."}</option>
                                {combinedBadgeKeys.map((key) => (
                                  <option key={key} value={key} className="text-slate-900">
                                    {key}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => handleUpdateEventBadge(ev)}
                                disabled={updatingBadgeEventId === ev.id || !draftValue || !isDirty}
                                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-[11px] font-semibold px-2 py-1 rounded transition cursor-pointer whitespace-nowrap"
                              >
                                {updatingBadgeEventId === ev.id ? "..." : lang === "tr" ? "Kaydet" : "Save"}
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenLiveQr(ev)}
                            className="inline-flex items-center gap-1 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>{lang === "tr" ? "Canlı QR" : "Live QR"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleReconcileDeposits(ev)}
                            disabled={reconcilingEventId === ev.id}
                            className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold px-2.5 py-1.5 rounded-lg transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            {reconcilingEventId === ev.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            <span>{lang === "tr" ? "Uzlaştır" : "Reconcile"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDistributeNoShow(ev)}
                            disabled={distributingEventId === ev.id}
                            className="inline-flex items-center gap-1 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            {distributingEventId === ev.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Coins className="w-3.5 h-3.5" />
                            )}
                            <span>{lang === "tr" ? "Pay Dağıt" : "Distribute"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev)}
                            disabled={deletingEventId === ev.id}
                            className="p-1.5 bg-red-950/60 hover:bg-red-600 border border-red-500/40 text-red-300 hover:text-white rounded-lg transition cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {deletingEventId === ev.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className={`text-xs ${mutedText}`}>
                  {lang === "tr" ? "Henüz kayıtlı etkinlik bulunmuyor." : "No events found yet."}
                </p>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}