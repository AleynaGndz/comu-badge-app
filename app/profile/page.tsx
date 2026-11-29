"use client";

import { useState } from "react";
import Link from "next/link";
import { User, Building2, BookOpen, CheckCircle2, ArrowRight, Sparkles } from "lucide-react";
import Navbar from "../../components/Navbar";
import { useAppSettings } from "../../context/AppSettingsContext";
import { useUniversities } from "../../hooks/useUniversities";
import { useClubSocial } from "../../hooks/useClubSocial";

export default function ProfilePage() {
  const { lang, theme } = useAppSettings();
  const { universities } = useUniversities();
  const { loaded, profilePrefs, saveProfilePrefs, followedClubIds } = useClubSocial();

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveProfilePrefs({ name, department, bio, universityId });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const selectedUni = universities.find((u) => u.id === universityId) || universities[0];

  const pageBg = theme === "dark" ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-900";
  const cardBg =
    theme === "dark"
      ? "bg-slate-900/80 border-slate-800"
      : "bg-white border-slate-200 shadow-sm";
  const inputBg =
    theme === "dark"
      ? "bg-slate-950 border-slate-700 text-white focus:border-purple-500"
      : "bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-500";

  return (
    <div className={`min-h-screen ${pageBg}`}>
      <Navbar />

      <main className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
            <User className="w-8 h-8 text-purple-400" />
            <span>{lang === "tr" ? "Profilim" : "My Profile"}</span>
          </h1>
          <p className="mt-2 text-sm opacity-75">
            {lang === "tr"
              ? "Kişisel bilgilerini ve okuduğun üniversiteyi seç. Kulüpler sayfası seçtiğin üniversiteye göre otomatik listelenir."
              : "Update your personal info and select your university. The Clubs page will automatically list clubs from your university."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className={`rounded-2xl border p-6 sm:p-8 space-y-6 ${cardBg}`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold mb-2">
                {lang === "tr" ? "Ad Soyad" : "Full Name"}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={lang === "tr" ? "Örn: Aleyna Gündüz" : "e.g. Aleyna Gündüz"}
                className={`w-full px-4 py-2.5 rounded-xl border outline-none transition ${inputBg}`}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-purple-400" />
                <span>{lang === "tr" ? "Bölüm" : "Department"}</span>
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder={lang === "tr" ? "Örn: Bilgisayar Mühendisliği" : "e.g. Computer Engineering"}
                className={`w-full px-4 py-2.5 rounded-xl border outline-none transition ${inputBg}`}
              />
            </div>
          </div>

          {/* Üniversite Seçimi */}
          <div>
            <label className="block text-sm font-semibold mb-2 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-purple-400" />
              <span>{lang === "tr" ? "Okuduğun Üniversite" : "Your University"}</span>
            </label>
            <select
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

          {/* Hakkımda */}
          <div>
            <label className="block text-sm font-semibold mb-2">
              {lang === "tr" ? "Kısa Biyografi" : "Short Bio"}
            </label>
            <textarea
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

          {/* Kaydet ve Hızlı Geçiş */}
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

        {/* Özet Kartı */}
        {selectedUni && (
          <div className={`mt-6 rounded-2xl border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBg}`}>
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
    </div>
  );
}