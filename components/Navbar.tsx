"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Sun,
  Moon,
  Globe,
  User,
  Building2,
  Users,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAppSettings } from "../context/AppSettingsContext";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

interface ClubOption {
  id: string;
  name: string;
}

interface NavbarProps {
  userProfile?: {
    name?: string | null;
    wallet_address: string;
    role?: string | null;
  } | null;
  clubs?: ClubOption[];
}

const UNIVERSITIES = [
  { id: "agu", tr: "Abdullah Gül Üniversitesi", en: "Abdullah Gül University" },
  { id: "comu", tr: "Çanakkale Onsekiz Mart Ü. (ÇOMÜ)", en: "Çanakkale Onsekiz Mart U. (ÇOMÜ)" },
  { id: "itu", tr: "İstanbul Teknik Üniversitesi (İTÜ)", en: "Istanbul Technical University (ITU)" },
  { id: "odtu", tr: "Orta Doğu Teknik Üniversitesi (ODTÜ)", en: "Middle East Technical University (METU)" },
];

export default function Navbar({ userProfile, clubs = [] }: NavbarProps) {
  const router = useRouter();
  const {
    lang,
    setLang,
    theme,
    toggleTheme,
    selectedUniversity,
    setSelectedUniversity,
    selectedClubId,
    setSelectedClubId,
    setSponsorFilter,
    setBadgeFilter,
    resetFilters,
  } = useAppSettings();

  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const t = {
    home: lang === "tr" ? "Ana Sayfa" : "Home",
    universities: lang === "tr" ? "Üniversiteler" : "Universities",
    allUniversities: lang === "tr" ? "Tüm Üniversiteler" : "All Universities",
    clubs: lang === "tr" ? "Kulüpler" : "Clubs",
    allClubs: lang === "tr" ? "Tüm Kulüpler" : "All Clubs",
    sponsors: lang === "tr" ? "Sponsorlar" : "Sponsors",
    mainSponsors: lang === "tr" ? "Ana Sponsorlar" : "Main Sponsors",
    eventSponsors: lang === "tr" ? "Etkinlik Sponsorları" : "Event Sponsors",
    badges: lang === "tr" ? "Rozetler" : "Badges",
    allBadges: lang === "tr" ? "Tüm Rozetler" : "All Badges",
    collectibleBadges: lang === "tr" ? "Toplanabilir Rozetler" : "Collectible Badges",
    myCollectedBadges: lang === "tr" ? "Topladıklarım" : "My Collected",
    myProfile: lang === "tr" ? "Profilim" : "My Profile",
    myCollection: lang === "tr" ? "Koleksiyonum" : "My Collection",
    myUniversity: lang === "tr" ? "Üniversitem" : "My University",
    myClubs: lang === "tr" ? "Kulüplerim" : "My Clubs",
    adminPanel: lang === "tr" ? "Yönetim & QR" : "Admin & QR",
  };

  const toggleMenu = (key: string) => {
    setOpenDropdown((prev) => (prev === key ? null : key));
  };

  const scrollToSection = (id: string) => {
    setOpenDropdown(null);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    } else {
      router.push(`/#${id}`);
    }
  };

  const dropdownBg =
    theme === "dark"
      ? "bg-slate-900/95 border-slate-700/80 text-slate-200 shadow-2xl"
      : "bg-white/95 border-slate-200 text-slate-800 shadow-xl";

  const itemHover =
    theme === "dark" ? "hover:bg-purple-500/20 hover:text-purple-300" : "hover:bg-purple-50 hover:text-purple-700";

  const navBtnStyle =
    theme === "dark"
      ? "text-slate-200 hover:text-purple-300 hover:bg-slate-800/70"
      : "text-slate-700 hover:text-purple-700 hover:bg-slate-200/70";

  const defaultClubs =
    clubs.length > 0
      ? clubs
      : [
          { id: "muhendishane", name: lang === "tr" ? "Mühendishane" : "Muhendishane Club" },
          { id: "yazilim", name: lang === "tr" ? "Yazılım Geliştirme" : "Software Dev Club" },
          { id: "siber", name: lang === "tr" ? "Siber Güvenlik" : "Cyber Security Club" },
        ];

  return (
    <header
      ref={navRef}
      className={`sticky top-0 z-50 backdrop-blur-md border-b transition-colors ${
        theme === "dark"
          ? "bg-slate-950/75 border-slate-800/80 text-white"
          : "bg-white/80 border-slate-200 text-slate-900"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Sol: Logo + Ana Navigasyon */}
        <div className="flex items-center gap-2 lg:gap-4">
          <Link
            href="/"
            onClick={() => {
              resetFilters();
              setOpenDropdown(null);
            }}
            className="flex items-center gap-2.5 mr-2 group"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white font-extrabold text-xs shadow-md shadow-purple-500/30">
              UB
            </div>
            <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">
              UniBadge
            </span>
          </Link>

          {/* Navigasyon Butonları */}
          <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
            <Link
              href="/"
              onClick={() => {
                resetFilters();
                setOpenDropdown(null);
              }}
              className={`px-3 py-2 rounded-lg transition ${navBtnStyle}`}
            >
              {t.home}
            </Link>

            {/* Üniversiteler Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu("universities")}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg transition cursor-pointer ${navBtnStyle}`}
              >
                <span>{t.universities}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {openDropdown === "universities" && (
                <div className={`absolute left-0 mt-2 w-64 rounded-xl border p-1.5 backdrop-blur-xl ${dropdownBg}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUniversity(null);
                      scrollToSection("etkinlikler");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${itemHover}`}
                  >
                    {t.allUniversities}
                  </button>
                  <div className="my-1 border-t border-slate-700/30" />
                  {UNIVERSITIES.map((uni) => (
                    <button
                      key={uni.id}
                      type="button"
                      onClick={() => {
                        setSelectedUniversity(uni.id);
                        scrollToSection("etkinlikler");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition flex items-center justify-between cursor-pointer ${itemHover} ${
                        selectedUniversity === uni.id ? "text-purple-400 font-bold" : ""
                      }`}
                    >
                      <span>{lang === "tr" ? uni.tr : uni.en}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Kulüpler Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu("clubs")}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg transition cursor-pointer ${navBtnStyle}`}
              >
                <span>{t.clubs}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {openDropdown === "clubs" && (
                <div className={`absolute left-0 mt-2 w-56 rounded-xl border p-1.5 backdrop-blur-xl ${dropdownBg}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClubId(null);
                      scrollToSection("etkinlikler");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${itemHover}`}
                  >
                    {t.allClubs}
                  </button>
                  <div className="my-1 border-t border-slate-700/30" />
                  {defaultClubs.map((club) => (
                    <button
                      key={club.id}
                      type="button"
                      onClick={() => {
                        setSelectedClubId(club.id);
                        scrollToSection("etkinlikler");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition cursor-pointer ${itemHover} ${
                        selectedClubId === club.id ? "text-purple-400 font-bold" : ""
                      }`}
                    >
                      {club.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Sponsorlar Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu("sponsors")}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg transition cursor-pointer ${navBtnStyle}`}
              >
                <span>{t.sponsors}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {openDropdown === "sponsors" && (
                <div className={`absolute left-0 mt-2 w-52 rounded-xl border p-1.5 backdrop-blur-xl ${dropdownBg}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setSponsorFilter("main");
                      scrollToSection("sponsorlar");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition cursor-pointer ${itemHover}`}
                  >
                    {t.mainSponsors}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSponsorFilter("event");
                      scrollToSection("sponsorlar");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition cursor-pointer ${itemHover}`}
                  >
                    {t.eventSponsors}
                  </button>
                </div>
              )}
            </div>

            {/* Rozetler Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu("badges")}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg transition cursor-pointer ${navBtnStyle}`}
              >
                <span>{t.badges}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {openDropdown === "badges" && (
                <div className={`absolute left-0 mt-2 w-52 rounded-xl border p-1.5 backdrop-blur-xl ${dropdownBg}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setBadgeFilter("all");
                      scrollToSection("rozet-katalogu");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition cursor-pointer ${itemHover}`}
                  >
                    {t.allBadges}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBadgeFilter("collectible");
                      scrollToSection("rozet-katalogu");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition cursor-pointer ${itemHover}`}
                  >
                    {t.collectibleBadges}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBadgeFilter("mine");
                      scrollToSection("koleksiyonum");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition cursor-pointer ${itemHover}`}
                  >
                    {t.myCollectedBadges}
                  </button>
                </div>
              )}
            </div>

            {(userProfile?.role === "admin" || userProfile?.role === "sponsor") && (
              <Link
                href="/admin"
                className="px-3 py-2 rounded-lg text-purple-400 hover:bg-purple-500/15 transition"
              >
                {t.adminPanel}
              </Link>
            )}
          </nav>
        </div>

        {/* Sağ: Dil Seçici + Açık/Koyu Mod + Cüzdan + Profil Menüsü */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === "tr" ? "en" : "tr")}
            title={lang === "tr" ? "Switch to English" : "Türkçe'ye Geç"}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
              theme === "dark"
                ? "bg-slate-900 border-slate-700 text-slate-200 hover:border-purple-500"
                : "bg-slate-100 border-slate-300 text-slate-700 hover:border-purple-500"
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-purple-400" />
            <span>{lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === "dark" ? (lang === "tr" ? "Açık Mod" : "Light Mode") : (lang === "tr" ? "Koyu Mod" : "Dark Mode")}
            className={`p-2 rounded-lg border transition cursor-pointer ${
              theme === "dark"
                ? "bg-slate-900 border-slate-700 text-amber-300 hover:border-purple-500"
                : "bg-slate-100 border-slate-300 text-slate-700 hover:border-purple-500"
            }`}
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <WalletMultiButton />

          {/* Profil Açılır Menüsü */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu("profile")}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition cursor-pointer ${
                theme === "dark"
                  ? "bg-slate-900 border-purple-500/40 text-purple-300 hover:bg-purple-500/20"
                  : "bg-purple-50 border-purple-300 text-purple-700 hover:bg-purple-100"
              }`}
              title={t.myProfile}
            >
              <User className="w-4 h-4" />
            </button>

            {openDropdown === "profile" && (
              <div className={`absolute right-0 mt-2 w-56 rounded-xl border p-2 backdrop-blur-xl ${dropdownBg}`}>
                <div className="px-3 py-2 border-b border-slate-700/30 mb-1">
                  <p className="text-xs font-bold truncate">
                    {userProfile?.name || (lang === "tr" ? "Misafir Kullanıcı" : "Guest User")}
                  </p>
                  <p className="text-[11px] opacity-60 truncate">
                    {userProfile?.wallet_address
                      ? `${userProfile.wallet_address.slice(0, 6)}...${userProfile.wallet_address.slice(-4)}`
                      : lang === "tr"
                      ? "Cüzdan Bağlı Değil"
                      : "Wallet Not Connected"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => scrollToSection("profil-karti")}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center gap-2 transition cursor-pointer ${itemHover}`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                  <span>{t.myProfile}</span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection("koleksiyonum")}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center gap-2 transition cursor-pointer ${itemHover}`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                  <span>{t.myCollection}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedUniversity("comu");
                    scrollToSection("etkinlikler");
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center gap-2 transition cursor-pointer ${itemHover}`}
                >
                  <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{t.myUniversity}</span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection("etkinlikler")}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center gap-2 transition cursor-pointer ${itemHover}`}
                >
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.myClubs}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}