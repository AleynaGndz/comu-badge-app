"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Building2, MapPin, Users, ArrowRight } from "lucide-react";
import Navbar from "../../components/Navbar";
import { useAppSettings } from "../../context/AppSettingsContext";
import { UNIVERSITIES_DATA } from "../../lib/universities";

export default function UniversitiesPage() {
  const { lang, theme } = useAppSettings();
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

  const cardSurface = isDark
    ? "bg-slate-900/85 border-slate-800 hover:border-purple-500/50 text-white backdrop-blur-md"
    : "bg-white border-slate-200 hover:border-purple-400 text-slate-900 shadow-sm";

  const mutedText = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <div className="min-h-screen bg-transparent">
      <Navbar userProfile={userProfile} />

      <main className="w-full px-4 sm:px-6 lg:px-10 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-2.5 text-purple-400 mb-2">
            <Building2 className="w-6 h-6" />
            <h1 className="text-2xl font-bold">
              {lang === "tr" ? "UniBadge Üniversiteleri" : "UniBadge Universities"}
            </h1>
          </div>
          <p className={`text-sm ${mutedText}`}>
            {lang === "tr"
              ? "Platformda aktif olan üniversiteleri keşfedin. Bir üniversiteye tıklayarak bünyesindeki öğrenci kulüplerini görüntüleyebilirsiniz."
              : "Explore universities active on the platform. Click a university to view its student clubs."}
          </p>
        </div>

        {/* Ödüller kısmındaki gibi kart ızgarası (Tam genişlikte 4 sütun) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {UNIVERSITIES_DATA.map((uni) => (
            <Link
              key={uni.id}
              href={`/universities/${uni.id}`}
              className={`group rounded-2xl p-6 border flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${cardSurface}`}
            >
              <div>
                <div className="flex items-center justify-between gap-3 mb-4">
                  {/* Üniversite Logo / Monogram */}
                  <div
                    className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${uni.accentColor} flex items-center justify-center text-white font-extrabold text-sm shadow-lg shrink-0`}
                  >
                    {uni.shortName}
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full inline-flex items-center gap-1 ${
                      isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    <MapPin className="w-3 h-3 text-purple-400" />
                    <span>{uni.city}</span>
                  </span>
                </div>

                <h2 className="text-base font-bold group-hover:text-purple-400 transition">
                  {lang === "tr" ? uni.nameTr : uni.nameEn}
                </h2>
                <p className={`text-xs mt-2 leading-relaxed ${mutedText}`}>
                  {lang === "tr" ? uni.descTr : uni.descEn}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-700/20 flex items-center justify-between text-xs font-semibold text-purple-400">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {uni.clubs.length} {lang === "tr" ? "Kulüp" : "Clubs"}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  <span>{lang === "tr" ? "Kulüpleri Gör" : "View Clubs"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}