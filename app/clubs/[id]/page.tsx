"use client";

import { useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Heart,
  ShieldCheck,
  Edit3,
  CheckCircle2,
  Megaphone,
  Building2,
  AtSign,
} from "lucide-react";
import Navbar from "../../../components/Navbar";
import { useAppSettings } from "../../../context/AppSettingsContext";
import { useUniversities } from "../../../hooks/useUniversities";
import { useClubSocial } from "../../../hooks/useClubSocial";

export default function ClubDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { lang, theme } = useAppSettings();
  const { universities, loading } = useUniversities();
  const { followedClubIds, toggleFollowClub, clubOverrides, saveClubOverride } = useClubSocial();

  // Kulübü ve bağlı olduğu üniversiteyi bul
  let foundClub = null;
  let foundUni = null;
  for (const uni of universities) {
    const match = uni.clubs.find((c) => c.id === id);
    if (match) {
      foundClub = match;
      foundUni = uni;
      break;
    }
  }

  // Test amaçlı kulüp admini modu (ileride backend club.admin_wallet ile eşleşecek)
  const [isClubAdmin, setIsClubAdmin] = useState(false);
  const [editing, setEditing] = useState(false);

  const override = clubOverrides[id] || {};
  const [descTr, setDescTr] = useState("");
  const [descEn, setDescEn] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [instagram, setInstagram] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  const detailsSnapshot = JSON.stringify([id, foundClub?.descTr, foundClub?.descEn, override]);
  const [previousDetails, setPreviousDetails] = useState<string | null>(null);
  if (foundClub && previousDetails !== detailsSnapshot) {
    setPreviousDetails(detailsSnapshot);
    setDescTr(override.descTr ?? foundClub.descTr);
    setDescEn(override.descEn ?? foundClub.descEn);
    setAnnouncement(override.announcement ?? "");
    setInstagram(override.instagram ?? "");
  }

  const pageBg = theme === "dark" ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-900";
  const cardBg =
    theme === "dark"
      ? "bg-slate-900/80 border-slate-800"
      : "bg-white border-slate-200 shadow-sm";
  const inputBg =
    theme === "dark"
      ? "bg-slate-950 border-slate-700 text-white focus:border-purple-500"
      : "bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-500";

  if (!foundClub || !foundUni) {
    return (
      <div className={`min-h-screen ${pageBg}`}>
        <Navbar />
        <main className="max-w-3xl mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold">
            {loading
              ? lang === "tr"
                ? "Kulüp bilgileri yükleniyor..."
                : "Loading club details..."
              : lang === "tr"
              ? "Kulüp bulunamadı"
              : "Club not found"}
          </h1>
          {!loading && (
            <Link
              href="/clubs"
              className="inline-flex items-center gap-2 mt-4 text-purple-400 hover:underline font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === "tr" ? "Kulüplere Dön" : "Back to Clubs"}</span>
            </Link>
          )}
        </main>
      </div>
    );
  }

  const isFollowed = followedClubIds.includes(foundClub.id);

  const handleSaveAdminChanges = (e: React.FormEvent) => {
    e.preventDefault();
    saveClubOverride(foundClub!.id, { descTr, descEn, announcement, instagram });
    setEditing(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className={`min-h-screen ${pageBg}`}>
      <Navbar />

      <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Üst Geri Dönüş ve Admin Test Anahtarı */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <Link
            href="/clubs"
            className="inline-flex items-center gap-2 text-sm font-semibold text-purple-400 hover:text-purple-300 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === "tr" ? "Kulüplere Dön" : "Back to Clubs"}</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setIsClubAdmin((prev) => !prev);
              setEditing(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              isClubAdmin
                ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                : theme === "dark"
                ? "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
                : "bg-white border-slate-300 text-slate-600"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {isClubAdmin
                ? lang === "tr"
                  ? "Kulüp Admini Modu: Açık"
                  : "Club Admin Mode: On"
                : lang === "tr"
                ? "Kulüp Admini Görünümü"
                : "Club Admin View"}
            </span>
          </button>
        </div>

        {/* Kulüp Kapak Kartı */}
        <div className={`rounded-2xl border p-6 sm:p-8 ${cardBg}`}>
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span
                  className={`px-3 py-1 rounded-lg text-xs font-bold text-white bg-gradient-to-r ${foundUni.accentColor}`}
                >
                  {foundUni.shortName}
                </span>
                <span className="text-xs opacity-70 flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" />
                  {lang === "tr" ? foundUni.nameTr : foundUni.nameEn}
                </span>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight">
                {lang === "tr" ? foundClub.nameTr : foundClub.nameEn}
              </h1>

              <p className="mt-3 text-base opacity-80 leading-relaxed max-w-2xl">
                {lang === "tr" ? descTr : descEn}
              </p>

              {instagram && (
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-purple-400">
                  <AtSign className="w-3.5 h-3.5" />
                  <span>{instagram.replace(/^@/, "")}</span>
                </p>
              )}
            </div>

            {/* Sağ Aksiyon Butonları: Takip Et ve (Sadece Adminse) Düzenle */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => toggleFollowClub(foundClub!.id)}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                  isFollowed
                    ? "bg-rose-500/15 border-rose-500/40 text-rose-400 hover:bg-rose-500/25"
                    : "bg-purple-600 border-purple-500 text-white hover:bg-purple-500 shadow-lg shadow-purple-500/20"
                }`}
              >
                <Heart className={`w-4 h-4 ${isFollowed ? "fill-rose-400" : ""}`} />
                <span>
                  {isFollowed
                    ? lang === "tr"
                      ? "Takip Ediliyor"
                      : "Following"
                    : lang === "tr"
                    ? "Kulübü Takip Et"
                    : "Follow Club"}
                </span>
              </button>

              {isClubAdmin && (
                <button
                  type="button"
                  onClick={() => setEditing((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 transition cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>{lang === "tr" ? "Sayfayı Düzenle" : "Edit Page"}</span>
                </button>
              )}
            </div>
          </div>

          {savedNotice && (
            <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>{lang === "tr" ? "Kulüp sayfası güncellendi!" : "Club page updated!"}</span>
            </div>
          )}

          {/* Kulüp Duyurusu Varsa Göster */}
          {announcement && !editing && (
            <div className="mt-6 p-4 rounded-xl border border-purple-500/30 bg-purple-500/10 flex items-start gap-3">
              <Megaphone className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-purple-400">
                  {lang === "tr" ? "Kulüp Duyurusu" : "Club Announcement"}
                </p>
                <p className="text-sm mt-1">{announcement}</p>
              </div>
            </div>
          )}

          {/* Sadece Kulüp Adminine Açık Düzenleme Formu */}
          {isClubAdmin && editing && (
            <form
              onSubmit={handleSaveAdminChanges}
              className="mt-6 pt-6 border-t border-slate-700/40 space-y-4"
            >
              <h2 className="text-base font-bold text-amber-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {lang === "tr"
                    ? "Kulüp Admini Düzenleme Paneli"
                    : "Club Admin Edit Panel"}
                </span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    {lang === "tr" ? "Kulüp Açıklaması (TR)" : "Club Description (TR)"}
                  </label>
                  <textarea
                    rows={3}
                    value={descTr}
                    onChange={(e) => setDescTr(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl border text-sm outline-none ${inputBg}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    {lang === "tr" ? "Kulüp Açıklaması (EN)" : "Club Description (EN)"}
                  </label>
                  <textarea
                    rows={3}
                    value={descEn}
                    onChange={(e) => setDescEn(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl border text-sm outline-none ${inputBg}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    {lang === "tr" ? "Sabit Duyuru" : "Pinned Announcement"}
                  </label>
                  <input
                    type="text"
                    value={announcement}
                    onChange={(e) => setAnnouncement(e.target.value)}
                    placeholder={
                      lang === "tr"
                        ? "Örn: Bu Cuma 15:00'te Web3 atölyemiz var!"
                        : "e.g. Web3 workshop this Friday at 15:00!"
                    }
                    className={`w-full px-3.5 py-2 rounded-xl border text-sm outline-none ${inputBg}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Instagram</label>
                  <input
                    type="text"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="@kuluphesabi"
                    className={`w-full px-3.5 py-2 rounded-xl border text-sm outline-none ${inputBg}`}
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition cursor-pointer"
                >
                  {lang === "tr" ? "Değişiklikleri Kaydet" : "Save Changes"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-sm font-semibold hover:bg-slate-800/50 transition cursor-pointer"
                >
                  {lang === "tr" ? "İptal" : "Cancel"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}