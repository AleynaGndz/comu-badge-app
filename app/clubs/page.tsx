"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Users, Heart, Building2, ArrowRight, Sparkles } from "lucide-react";
import Navbar from "../../components/Navbar";
import { useAppSettings } from "../../context/AppSettingsContext";
import { useUniversities } from "../../hooks/useUniversities";
import { useClubSocial } from "../../hooks/useClubSocial";

function ClubsContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "following" ? "following" : "university";

  const { lang, theme, selectedUniversity } = useAppSettings();
  const { universities } = useUniversities();
  const { profilePrefs, followedClubIds, toggleFollowClub, clubOverrides } = useClubSocial();
  const [activeTab, setActiveTab] = useState<"university" | "following">(initialTab);

  const [previousTab, setPreviousTab] = useState(initialTab);
  if (previousTab !== initialTab) {
    setPreviousTab(initialTab);
    setActiveTab(initialTab);
  }

  // Öncelik: Navbar/Üniversite seçiminden gelen aktif üniversite, yoksa Profildeki üniversite
  const activeUniId = selectedUniversity || profilePrefs.universityId || "comu";
  const activeUniversity =
    universities.find((u) => u.id === activeUniId) || universities[0];

  // Tüm üniversitelerdeki tüm kulüpler (Takip ettiklerim sekmesi için)
  const allClubsWithUni = universities.flatMap((uni) =>
    uni.clubs.map((club) => ({
      ...club,
      universityId: uni.id,
      universityShort: uni.shortName,
      universityName: lang === "tr" ? uni.nameTr : uni.nameEn,
      accentColor: uni.accentColor,
    }))
  );

  const displayedClubs =
    activeTab === "following"
      ? allClubsWithUni.filter((c) => followedClubIds.includes(c.id))
      : activeUniversity.clubs.map((club) => ({
          ...club,
          universityId: activeUniversity.id,
          universityShort: activeUniversity.shortName,
          universityName: lang === "tr" ? activeUniversity.nameTr : activeUniversity.nameEn,
          accentColor: activeUniversity.accentColor,
        }));

  const pageBg = theme === "dark" ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-900";
  const cardBg =
    theme === "dark"
      ? "bg-slate-900/80 border-slate-800 hover:border-purple-500/50"
      : "bg-white border-slate-200 hover:border-purple-400 shadow-sm";

  return (
    <div className={`min-h-screen ${pageBg}`}>
      <Navbar />

      <main className="w-full px-4 sm:px-6 lg:px-10 py-10">
        {/* Başlık ve Aktif Üniversite Bilgisi */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-400 border border-purple-500/30 mb-3">
              <Building2 className="w-3.5 h-3.5" />
              <span>
                {lang === "tr"
                  ? `Aktif Üniversite: ${activeUniversity.shortName}`
                  : `Active University: ${activeUniversity.shortName}`}
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
              <Users className="w-8 h-8 text-purple-400" />
              <span>
                {activeTab === "following"
                  ? lang === "tr"
                    ? "Takip Ettiğim Kulüpler"
                    : "Followed Clubs"
                  : lang === "tr"
                  ? `${activeUniversity.shortName} Öğrenci Kulüpleri`
                  : `${activeUniversity.shortName} Student Clubs`}
              </span>
            </h1>
            <p className="mt-2 text-sm opacity-75">
              {activeTab === "following"
                ? lang === "tr"
                  ? "Takip ettiğin tüm üniversite kulüplerine buradan hızlıca ulaşabilirsin."
                  : "Quickly access all university clubs you follow."
                : lang === "tr"
                ? `${activeUniversity.nameTr} bünyesindeki aktif kulüpleri inceleyebilir ve takip edebilirsin.`
                : `Explore and follow active student clubs at ${activeUniversity.nameEn}.`}
            </p>
          </div>

          {/* Sekmeler: Kulüpler / Takip Ettiklerim */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("university")}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                activeTab === "university"
                  ? "bg-purple-600 border-purple-500 text-white shadow-md shadow-purple-500/20"
                  : theme === "dark"
                  ? "bg-slate-900 border-slate-800 text-slate-300 hover:border-purple-500/40"
                  : "bg-white border-slate-300 text-slate-700 hover:border-purple-400"
              }`}
            >
              {lang === "tr"
                ? `${activeUniversity.shortName} Kulüpleri (${activeUniversity.clubs.length})`
                : `${activeUniversity.shortName} Clubs (${activeUniversity.clubs.length})`}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("following")}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                activeTab === "following"
                  ? "bg-purple-600 border-purple-500 text-white shadow-md shadow-purple-500/20"
                  : theme === "dark"
                  ? "bg-slate-900 border-slate-800 text-slate-300 hover:border-purple-500/40"
                  : "bg-white border-slate-300 text-slate-700 hover:border-purple-400"
              }`}
            >
              <Heart className="w-4 h-4" />
              <span>
                {lang === "tr"
                  ? `Takip Ettiklerim (${followedClubIds.length})`
                  : `Following (${followedClubIds.length})`}
              </span>
            </button>
          </div>
        </div>

        {/* Kulüp Kartları Listesi */}
        {displayedClubs.length === 0 ? (
          <div className={`rounded-2xl border p-12 text-center ${cardBg}`}>
            <Sparkles className="w-10 h-10 text-purple-400 mx-auto mb-3 opacity-80" />
            <h2 className="text-lg font-bold">
              {lang === "tr" ? "Henüz takip ettiğin bir kulüp yok" : "You don't follow any clubs yet"}
            </h2>
            <p className="text-sm opacity-70 mt-1 mb-5">
              {lang === "tr"
                ? "Üniversite kulüplerini keşfedip takip ederek duyuru ve etkinliklerinden haberdar olabilirsin."
                : "Discover and follow university clubs to stay updated on their announcements and events."}
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("university")}
              className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold transition cursor-pointer"
            >
              {lang === "tr" ? "Kulüpleri Keşfet" : "Explore Clubs"}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedClubs.map((club) => {
              const isFollowed = followedClubIds.includes(club.id);
              const override = clubOverrides[club.id];
              const description =
                lang === "tr"
                  ? override?.descTr || club.descTr
                  : override?.descEn || club.descEn;

              return (
                <div
                  key={club.id}
                  className={`rounded-2xl border p-6 flex flex-col justify-between transition ${cardBg}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <span
                        className={`px-3 py-1 rounded-lg text-xs font-bold text-white bg-gradient-to-r ${club.accentColor}`}
                      >
                        {club.universityShort}
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleFollowClub(club.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                          isFollowed
                            ? "bg-rose-500/15 border-rose-500/40 text-rose-400 hover:bg-rose-500/25"
                            : theme === "dark"
                            ? "bg-slate-800 border-slate-700 text-slate-300 hover:border-purple-500"
                            : "bg-slate-100 border-slate-300 text-slate-700 hover:border-purple-500"
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFollowed ? "fill-rose-400" : ""}`} />
                        <span>
                          {isFollowed
                            ? lang === "tr"
                              ? "Takip Ediliyor"
                              : "Following"
                            : lang === "tr"
                            ? "Takip Et"
                            : "Follow"}
                        </span>
                      </button>
                    </div>

                    <h2 className="text-xl font-bold">
                      {lang === "tr" ? club.nameTr : club.nameEn}
                    </h2>
                    <p className="text-sm opacity-75 mt-2 leading-relaxed">{description}</p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-700/30 flex items-center justify-between">
                    <span className="text-xs opacity-60">{club.universityName}</span>
                    <Link
                      href={`/clubs/${club.id}`}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-purple-400 hover:text-purple-300 transition"
                    >
                      <span>{lang === "tr" ? "Kulüp Sayfası" : "Club Page"}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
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

export default function ClubsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <ClubsContent />
    </Suspense>
  );
}