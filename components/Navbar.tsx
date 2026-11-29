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
  Menu,
  X,
  CalendarPlus,
  Gift,
  Lock,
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
  const [pinnedDropdown, setPinnedDropdown] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accessDeniedMsg, setAccessDeniedMsg] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const [navVisible, setNavVisible] = useState(true);
  const lastScrollY = useRef(0);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMenuEnter = (key: string) => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    if (pinnedDropdown && pinnedDropdown !== key) {
      setPinnedDropdown(null);
    }
    setOpenDropdown(key);
  };

  const handleMenuLeave = (key: string) => {
    if (pinnedDropdown === key) return;

    hoverTimeoutRef.current = setTimeout(() => {
      setOpenDropdown((prev) => (prev === key ? null : prev));
    }, 150);
  };

  const handleMenuClick = (key: string) => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    if (pinnedDropdown === key) {
      setPinnedDropdown(null);
      setOpenDropdown(null);
    } else {
      setPinnedDropdown(key);
      setOpenDropdown(key);
    }
  };

  useEffect(() => {
    lastScrollY.current = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = Math.max(0, window.scrollY);

      if (currentScrollY <= 50 || sidebarOpen || openDropdown) {
        setNavVisible(true);
        lastScrollY.current = currentScrollY;
        return;
      }

      const diff = currentScrollY - lastScrollY.current;

      if (diff > 8) {
        setNavVisible(false);
        lastScrollY.current = currentScrollY;
      } else if (diff < 0) {
        setNavVisible(true);
        lastScrollY.current = currentScrollY;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [sidebarOpen, openDropdown]);

  const role = userProfile?.role || "student";
  const isAdmin = role === "admin";
  const canManageSponsor = role === "admin" || role === "sponsor";

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
        setPinnedDropdown(null);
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
    managementMenu: lang === "tr" ? "Yönetim Paneli" : "Management Panel",
    addEvent: lang === "tr" ? "Etkinlik Ekle" : "Add Event",
    addEventDesc: lang === "tr" ? "Etkinlik, QR ve yeni rozet tanımla" : "Create events, QR & new badges",
    addSponsor: lang === "tr" ? "Sponsorluk Ekle" : "Add Sponsorship",
    addSponsorDesc: lang === "tr" ? "Ödül ve indirim kampanyaları yönet" : "Manage rewards & discount campaigns",
    adminOnlyErr:
      lang === "tr"
        ? "Erişiminiz yok! Etkinlik ekleme alanına yalnızca yöneticiler (Admin) girebilir."
        : "Access denied! Only administrators (Admin) can access Add Event.",
    sponsorOnlyErr:
      lang === "tr"
        ? "Erişiminiz yok! Sponsorluk alanına yalnızca Admin ve Sponsor hesapları girebilir."
        : "Access denied! Only Admin and Sponsor accounts can access Add Sponsorship.",
  };

  const handleGoAddEvent = () => {
    if (!isAdmin) {
      setAccessDeniedMsg(t.adminOnlyErr);
      return;
    }
    setAccessDeniedMsg(null);
    setSidebarOpen(false);
    router.push("/admin");
  };

  const handleGoAddSponsor = () => {
    if (!canManageSponsor) {
      setAccessDeniedMsg(t.sponsorOnlyErr);
      return;
    }
    setAccessDeniedMsg(null);
    setSidebarOpen(false);
    router.push("/sponsor");
  };

  const closeAllMenus = () => {
    setOpenDropdown(null);
    setPinnedDropdown(null);
  };

  const scrollToSection = (id: string) => {
    closeAllMenus();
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
          { id: "muhendishane", name: lang === "tr" ? "Mühendishane Kulübü" : "Muhendishane Club" },
          { id: "yazilim", name: lang === "tr" ? "Yazılım Geliştirme Kulübü" : "Software Dev Club" },
          { id: "siber", name: lang === "tr" ? "Siber Güvenlik Kulübü" : "Cyber Security Club" },
        ];

  return (
    <>
      <header
        ref={navRef}
        className={`fixed top-0 left-0 right-0 z-50 backdrop-blur-md border-b transition-transform duration-300 ${
          navVisible ? "translate-y-0" : "-translate-y-full"
        } ${
          theme === "dark"
            ? "bg-slate-950/90 border-slate-800/80 text-white"
            : "bg-white/95 border-slate-200 text-slate-900"
        }`}
      >
        <div className="w-full px-4 sm:px-6 lg:px-10 h-20 flex items-center justify-between gap-4">
          {/* Sol: 3 Çizgi Menü Butonu + Logo + Ana Navigasyon */}
          <div className="flex items-center gap-2 lg:gap-4">
            <button
              type="button"
              onClick={() => {
                setAccessDeniedMsg(null);
                setSidebarOpen(true);
              }}
              aria-label="Menü"
              className={`p-2 rounded-lg border transition cursor-pointer ${
                theme === "dark"
                  ? "bg-slate-900 border-slate-700 text-slate-200 hover:border-purple-500"
                  : "bg-slate-100 border-slate-300 text-slate-700 hover:border-purple-500"
              }`}
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link
              href="/"
              onClick={() => {
                resetFilters();
                closeAllMenus();
              }}
              className="flex items-center gap-2.5 mr-2 group"
            >
              <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white font-extrabold text-sm shadow-md shadow-purple-500/30">
                UB
              </div>
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">
                UniBadge
              </span>
            </Link>

            {/* Navigasyon Butonları */}
            <nav className="hidden md:flex items-center gap-2 text-sm sm:text-[15px] font-semibold">
              <Link
                href="/"
                onClick={() => {
                  resetFilters();
                  closeAllMenus();
                }}
                className={`px-3.5 py-2.5 rounded-lg transition ${navBtnStyle}`}
              >
                {t.home}
              </Link>

              {/* Üniversiteler */}
              <div
                className="relative"
                onMouseEnter={() => handleMenuEnter("universities")}
                onMouseLeave={() => handleMenuLeave("universities")}
              >
                <button
                  type="button"
                  onClick={() => handleMenuClick("universities")}
                  className={`inline-flex items-center gap-1 px-3.5 py-2.5 rounded-lg transition cursor-pointer ${navBtnStyle} ${
                    pinnedDropdown === "universities" ? "text-purple-400" : ""
                  }`}
                >
                  <span>{t.universities}</span>
                  <ChevronDown
                    className={`w-4 h-4 opacity-70 transition-transform duration-200 ${
                      openDropdown === "universities" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openDropdown === "universities" && (
                  <div className="absolute left-0 pt-2 w-72 z-50">
                    <div className={`rounded-xl border p-1.5 backdrop-blur-xl ${dropdownBg}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUniversity(null);
                          closeAllMenus();
                          router.push("/universities");
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${itemHover}`}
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
                            closeAllMenus();
                            router.push(`/universities/${uni.id}`);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover} ${
                            selectedUniversity === uni.id ? "text-purple-400 font-bold" : ""
                          }`}
                        >
                          {lang === "tr" ? uni.tr : uni.en}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Kulüpler */}
              <div
                className="relative"
                onMouseEnter={() => handleMenuEnter("clubs")}
                onMouseLeave={() => handleMenuLeave("clubs")}
              >
                <button
                  type="button"
                  onClick={() => handleMenuClick("clubs")}
                  className={`inline-flex items-center gap-1 px-3.5 py-2.5 rounded-lg transition cursor-pointer ${navBtnStyle} ${
                    pinnedDropdown === "clubs" ? "text-purple-400" : ""
                  }`}
                >
                  <span>{t.clubs}</span>
                  <ChevronDown
                    className={`w-4 h-4 opacity-70 transition-transform duration-200 ${
                      openDropdown === "clubs" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openDropdown === "clubs" && (
                  <div className="absolute left-0 pt-2 w-60 z-50">
                    <div className={`rounded-xl border p-1.5 backdrop-blur-xl ${dropdownBg}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedClubId(null);
                          scrollToSection("etkinlikler");
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${itemHover}`}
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
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover} ${
                            selectedClubId === club.id ? "text-purple-400 font-bold" : ""
                          }`}
                        >
                          {club.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sponsorlar */}
              <div
                className="relative"
                onMouseEnter={() => handleMenuEnter("sponsors")}
                onMouseLeave={() => handleMenuLeave("sponsors")}
              >
                <button
                  type="button"
                  onClick={() => handleMenuClick("sponsors")}
                  className={`inline-flex items-center gap-1 px-3.5 py-2.5 rounded-lg transition cursor-pointer ${navBtnStyle} ${
                    pinnedDropdown === "sponsors" ? "text-purple-400" : ""
                  }`}
                >
                  <span>{t.sponsors}</span>
                  <ChevronDown
                    className={`w-4 h-4 opacity-70 transition-transform duration-200 ${
                      openDropdown === "sponsors" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openDropdown === "sponsors" && (
                  <div className="absolute left-0 pt-2 w-56 z-50">
                    <div className={`rounded-xl border p-1.5 backdrop-blur-xl ${dropdownBg}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setSponsorFilter("main");
                          scrollToSection("sponsorlar");
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover}`}
                      >
                        {t.mainSponsors}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSponsorFilter("event");
                          scrollToSection("sponsorlar");
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover}`}
                      >
                        {t.eventSponsors}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Rozetler */}
              <div
                className="relative"
                onMouseEnter={() => handleMenuEnter("badges")}
                onMouseLeave={() => handleMenuLeave("badges")}
              >
                <button
                  type="button"
                  onClick={() => handleMenuClick("badges")}
                  className={`inline-flex items-center gap-1 px-3.5 py-2.5 rounded-lg transition cursor-pointer ${navBtnStyle} ${
                    pinnedDropdown === "badges" ? "text-purple-400" : ""
                  }`}
                >
                  <span>{t.badges}</span>
                  <ChevronDown
                    className={`w-4 h-4 opacity-70 transition-transform duration-200 ${
                      openDropdown === "badges" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openDropdown === "badges" && (
                  <div className="absolute left-0 pt-2 w-56 z-50">
                    <div className={`rounded-xl border p-1.5 backdrop-blur-xl ${dropdownBg}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setBadgeFilter("all");
                          scrollToSection("rozet-katalogu");
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover}`}
                      >
                        {t.allBadges}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBadgeFilter("collectible");
                          scrollToSection("rozet-katalogu");
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover}`}
                      >
                        {t.collectibleBadges}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBadgeFilter("mine");
                          scrollToSection("koleksiyonum");
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover}`}
                      >
                        {t.myCollectedBadges}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </nav>
          </div>

          {/* Sağ: Dil Seçici + Tema + Cüzdan + Profil */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "tr" ? "en" : "tr")}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg border text-sm font-bold transition cursor-pointer ${
                theme === "dark"
                  ? "bg-slate-900 border-slate-700 text-slate-200 hover:border-purple-500"
                  : "bg-slate-100 border-slate-300 text-slate-700 hover:border-purple-500"
              }`}
            >
              <Globe className="w-4 h-4 text-purple-400" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className={`p-2 rounded-lg border transition cursor-pointer ${
                theme === "dark"
                  ? "bg-slate-900 border-slate-700 text-amber-300 hover:border-purple-500"
                  : "bg-slate-100 border-slate-300 text-slate-700 hover:border-purple-500"
              }`}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <WalletMultiButton />

            <div className="relative">
              <button
                type="button"
                onClick={() => handleMenuClick("profile")}
                className={`w-10 h-10 rounded-full border flex items-center justify-center transition cursor-pointer ${
                  theme === "dark"
                    ? "bg-slate-900 border-purple-500/40 text-purple-300 hover:bg-purple-500/20"
                    : "bg-purple-50 border-purple-300 text-purple-700 hover:bg-purple-100"
                }`}
              >
                <User className="w-5 h-5" />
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
      <div className="h-20" aria-hidden="true" />

      {/* Sol Kenar Paneli (Drawer) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Karartılmış arka plan */}
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Panel Gövdesi */}
          <aside
            className={`relative z-10 w-80 max-w-[85vw] h-full p-5 border-r flex flex-col justify-between shadow-2xl ${
              theme === "dark"
                ? "bg-slate-950 border-slate-800 text-white"
                : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div>
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-700/30">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white font-bold text-xs">
                    UB
                  </div>
                  <span className="font-bold text-base">{t.managementMenu}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-800/40 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                {/* Etkinlik Ekle (Sadece Admin) */}
                <button
                  type="button"
                  onClick={handleGoAddEvent}
                  className={`w-full text-left p-3.5 rounded-xl border transition flex items-start gap-3 cursor-pointer ${
                    isAdmin
                      ? theme === "dark"
                        ? "bg-slate-900 border-purple-500/40 hover:bg-purple-500/15"
                        : "bg-purple-50/70 border-purple-200 hover:bg-purple-100/70"
                      : theme === "dark"
                      ? "bg-slate-900/40 border-slate-800 opacity-65 hover:opacity-90"
                      : "bg-slate-50 border-slate-200 opacity-70 hover:opacity-95"
                  }`}
                >
                  <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400 shrink-0">
                    {isAdmin ? <CalendarPlus className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-1.5">
                      <span>{t.addEvent}</span>
                      {!isAdmin && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700/40">Admin</span>}
                    </div>
                    <p className="text-xs opacity-70 mt-0.5">{t.addEventDesc}</p>
                  </div>
                </button>

                {/* Sponsorluk Ekle (Admin & Sponsor) */}
                <button
                  type="button"
                  onClick={handleGoAddSponsor}
                  className={`w-full text-left p-3.5 rounded-xl border transition flex items-start gap-3 cursor-pointer ${
                    canManageSponsor
                      ? theme === "dark"
                        ? "bg-slate-900 border-emerald-500/40 hover:bg-emerald-500/15"
                        : "bg-emerald-50/70 border-emerald-200 hover:bg-emerald-100/70"
                      : theme === "dark"
                      ? "bg-slate-900/40 border-slate-800 opacity-65 hover:opacity-90"
                      : "bg-slate-50 border-slate-200 opacity-70 hover:opacity-95"
                  }`}
                >
                  <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0">
                    {canManageSponsor ? <Gift className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-1.5">
                      <span>{t.addSponsor}</span>
                      {!canManageSponsor && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700/40">Admin / Sponsor</span>
                      )}
                    </div>
                    <p className="text-xs opacity-70 mt-0.5">{t.addSponsorDesc}</p>
                  </div>
                </button>
              </div>

              {/* Yetkisiz Erişim Uyarısı */}
              {accessDeniedMsg && (
                <div className="mt-4 p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 text-xs leading-relaxed">
                  {accessDeniedMsg}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-700/30 text-xs opacity-60">
              {lang === "tr" ? "Mevcut Rol:" : "Current Role:"}{" "}
              <strong className="uppercase text-purple-400">{role}</strong>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}