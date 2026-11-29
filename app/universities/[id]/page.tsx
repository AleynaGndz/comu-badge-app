"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Users, MapPin, Calendar, ArrowRight } from "lucide-react";
import Navbar from "../../../components/Navbar";
import { useAppSettings } from "../../../context/AppSettingsContext";
import { UNIVERSITIES_DATA } from "../../../lib/universities";

export default function UniversityDetailPage() {
  const params = useParams();
  const router = useRouter();
  const uniId = String(params?.id || "");
  const { lang, theme, setSelectedClubId, setSelectedUniversity } = useAppSettings();
  const isDark = theme === "dark";

  const [userProfile, setUserProfile] = useState<{
    wallet_address: string;
    name?: string | null;
    role?: string | null;
  } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.user) setUserProfile(data.user);
      })
      .catch(() => {});
  }, []);

  const university = UNIVERSITIES_DATA.find((u) => u.id === uniId);

  const cardSurface = isDark
    ? "bg-slate-900/85 border-slate-800 text-white backdrop-blur-md"
    : "bg-white border-slate-200 text-slate-900 shadow-sm";

  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <div className="min-h-screen bg-transparent">
      <Navbar userProfile={userProfile} />

      <main className="w-full px-4 sm:px-6 lg:px-10 py-8">
        <Link
          href="/universities"
          className="inline-flex items-center gap-1.5 text-xs text-purple-400 hover:underline mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{lang === "tr" ? "Tüm Üniversitelere Dön" : "Back to All Universities"}</span>
        </Link>

        {!university ? (
          <div className={`p-8 rounded-2xl border text-center ${cardSurface}`}>
            <p className="text-sm">{lang === "tr" ? "Üniversite bulunamadı." : "University not found."}</p>
          </div>
        ) : (
          <>
            {/* Üniversite Üst Bilgi Kartı */}
            <div className={`p-6 rounded-2xl border mb-8 flex flex-wrap items-center gap-5 ${cardSurface}`}>
              <div
                className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${university.accentColor} flex items-center justify-center text-white font-extrabold text-lg shadow-lg shrink-0`}
              >
                {university.shortName}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold">
                    {lang === "tr" ? university.nameTr : university.nameEn}
                  </h1>
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                      isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    <MapPin className="w-3 h-3 text-purple-400" />
                    <span>{university.city}</span>
                  </span>
                </div>
                <p className={`text-sm mt-1.5 ${mutedText}`}>
                  {lang === "tr" ? university.descTr : university.descEn}
                </p>
              </div>
            </div>

            {/* Kulüpler Başlığı */}
            <div className="flex items-center gap-2 mb-5">
              <Users className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-bold">
                {lang === "tr"
                  ? `Öğrenci Kulüpleri (${university.clubs.length})`
                  : `Student Clubs (${university.clubs.length})`}
              </h2>
            </div>

            {/* Kulüp Kartları */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {university.clubs.map((club) => (
                <div
                  key={club.id}
                  className={`rounded-2xl p-6 border flex flex-col justify-between transition hover:border-purple-500/50 ${cardSurface}`}
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center mb-4">
                      <Users className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold">
                      {lang === "tr" ? club.nameTr : club.nameEn}
                    </h3>
                    <p className={`text-xs mt-2 leading-relaxed ${mutedText}`}>
                      {lang === "tr" ? club.descTr : club.descEn}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUniversity(university.id);
                      setSelectedClubId(club.id);
                      router.push("/#etkinlikler");
                    }}
                    className="mt-6 pt-4 border-t border-slate-700/20 w-full flex items-center justify-between text-xs font-semibold text-purple-400 hover:text-purple-300 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{lang === "tr" ? "Etkinlikleri Gör" : "View Events"}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}