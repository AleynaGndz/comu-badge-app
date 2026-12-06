"use client";

import { use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Heart,
  Megaphone,
  Building2,
  AtSign,
} from "lucide-react";
import { useAppSettings } from "../../../context/AppSettingsContext";
import { useUniversities } from "../../../hooks/useUniversities";
import { useClubSocial } from "../../../hooks/useClubSocial";

export default function ClubDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { lang, theme } = useAppSettings();
  const { universities, loading } = useUniversities();
  const { followedClubIds, toggleFollowClub, clubOverrides } = useClubSocial();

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

  const override = clubOverrides[id] || {};
  const descTr = override.descTr ?? foundClub?.descTr ?? "";
  const descEn = override.descEn ?? foundClub?.descEn ?? "";
  const announcement = override.announcement ?? "";
  const instagram = override.instagram ?? "";

  const pageBg = theme === "dark" ? "bg-transparent text-white" : "bg-transparent text-slate-900";
  const cardBg =
    theme === "dark"
      ? "bg-slate-900/85 border-slate-800 backdrop-blur-md"
      : "bg-white border-slate-200 shadow-sm";

  if (!foundClub || !foundUni) {
    return (
      <div className={`min-h-screen ${pageBg}`}>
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

  return (
    <div className={`min-h-screen ${pageBg}`}>
      <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Üst Geri Dönüş */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <Link
            href="/clubs"
            className="inline-flex items-center gap-2 text-sm font-semibold text-purple-400 hover:text-purple-300 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === "tr" ? "Kulüplere Dön" : "Back to Clubs"}</span>
          </Link>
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

            {/* Sağ Aksiyon Butonu: Takip Et */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => toggleFollowClub(foundClub.id)}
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
            </div>
          </div>

          {/* Kulüp Duyurusu Varsa Göster */}
          {announcement && (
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
        </div>
      </main>
    </div>
  );
}