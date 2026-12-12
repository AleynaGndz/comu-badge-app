"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Sun,
  Moon,
  Globe,
  User,
  Menu,
  QrCode,
} from "lucide-react";
import { useAppSettings } from "../context/AppSettingsContext";
import { useAuth } from "../context/AuthContext";
import { useUniversities } from "../hooks/useUniversities";
import NavbarDrawer from "./NavbarDrawer";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

export default function Navbar() {
  const router = useRouter();
  const { userProfile } = useAuth();
  const {
    lang,
    setLang,
    theme,
    toggleTheme,
    selectedUniversity,
    setSelectedUniversity,
    setSponsorFilter,
    setBadgeFilter,
    resetFilters,
  } = useAppSettings();
  const { universities } = useUniversities();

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
  const canManageSponsor = role === "sponsor";

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
        setPinnedDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdown(null);
        setPinnedDropdown(null);
        setSidebarOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const t = {
    home: lang === "tr" ? "Ana Sayfa" : "Home",
    universities: lang === "tr" ? "Üniversiteler" : "Universities",
    allUniversities: lang === "tr" ? "Tüm Üniversiteler" : "All Universities",
    clubs: lang === "tr" ? "Kulüpler" : "Clubs",
    followedClubs: lang === "tr" ? "Takip Ettiklerim" : "Followed Clubs",
    sponsors: lang === "tr" ? "Sponsorlar" : "Sponsors",
    mainSponsors: lang === "tr" ? "Ana Sponsorlar" : "Main Sponsors",
    eventSponsors: lang === "tr" ? "Etkinlik Sponsorları" : "Event Sponsors",
    badges: lang === "tr" ? "Rozetler" : "Badges",
    allBadges: lang === "tr" ? "Tüm Rozetler" : "All Badges",
    collectibleBadges: lang === "tr" ? "Toplanabilir Rozetler" : "Collectible Badges",
    myCollectedBadges: lang === "tr" ? "Topladıklarım" : "My Collected",
    myProfile: lang === "tr" ? "Profilim" : "My Profile",
    navigationTitle: lang === "tr" ? "Sayfalar" : "Navigation",
    managementMenu: lang === "tr" ? "Yönetim Paneli" : "Management Panel",
    addEvent: lang === "tr" ? "Etkinlik Ekle" : "Add Event",
    addEventDesc: lang === "tr" ? "Etkinlik ve canlı QR kodlarını yönet" : "Manage events & live QR codes",
    addBadge: lang === "tr" ? "Rozet Ekle & Yönet" : "Add & Manage Badges",
    addBadgeDesc: lang === "tr" ? "Yeni cNFT rozeti ekle, düzenle veya sil" : "Create, edit or delete cNFT badges",
    addSponsor: lang === "tr" ? "Sponsorluk Ekle" : "Add Sponsorship",
    addSponsorDesc: lang === "tr" ? "Ödül ve indirim kampanyaları yönet" : "Manage rewards & discount campaigns",
    adminOnlyErr:
      lang === "tr"
        ? "Erişiminiz yok! Bu alana yalnızca yöneticiler (Admin) girebilir."
        : "Access denied! Only administrators (Admin) can access this section.",
    sponsorOnlyErr:
      lang === "tr"
        ? "Erişiminiz yok! Sponsorluk alanına yalnızca Sponsor hesapları girebilir."
        : "Access denied! Only Sponsor accounts can access Add Sponsorship.",
  };

  const navigateMobile = (path: string) => {
    setSidebarOpen(false);
    router.push(path);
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

  const handleGoAddBadge = () => {
    if (!isAdmin) {
      setAccessDeniedMsg(t.adminOnlyErr);
      return;
    }
    setAccessDeniedMsg(null);
    setSidebarOpen(false);
    router.push("/admin/badges");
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

  return (
    <>
      <header
        ref={navRef}
        className={`sticky top-0 z-50 backdrop-blur-sm border-b transition-transform duration-300 ${
          navVisible ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0 pointer-events-none"
        } ${
          theme === "dark"
            ? "bg-slate-950/45 border-slate-800/50 text-white"
            : "bg-white/25 border-purple-200/40 text-slate-900"
        }`}
      >
        <div className="w-full px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2">
          {/* Sol: 3 Çizgi Menü Butonu + Logo */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAccessDeniedMsg(null);
                setSidebarOpen(true);
              }}
              aria-label="Menü"
              className={`p-2 rounded-lg border transition cursor-pointer shrink-0 ${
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
              className="flex items-center justify-center px-1 sm:px-2 mr-1 lg:mr-4 group shrink-0"
            >
              <Image
                src="/logo.svg"
                alt="UniBadge"
                width={491}
                height={134}
                priority
                className="h-7 sm:h-9 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              />
            </Link>
          </div>

          {/* Orta: Masaüstü Navigasyon Butonları (Yalnızca yeterli genişlik varken lg:flex) */}
          <nav className="hidden lg:flex items-center justify-center gap-1 xl:gap-2 text-sm xl:text-[15px] font-semibold">
            <Link
              href="/"
              onClick={() => {
                resetFilters();
                closeAllMenus();
              }}
              className={`px-2.5 xl:px-3.5 py-2 rounded-lg transition whitespace-nowrap ${navBtnStyle}`}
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
                aria-expanded={openDropdown === "universities"}
                aria-haspopup="menu"
                onClick={() => handleMenuClick("universities")}
                className={`inline-flex items-center gap-1 px-2.5 xl:px-3.5 py-2 rounded-lg transition cursor-pointer whitespace-nowrap ${navBtnStyle} ${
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
                    {universities.map((uni) => (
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
                        {lang === "tr" ? uni.nameTr : uni.nameEn}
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
                aria-expanded={openDropdown === "clubs"}
                aria-haspopup="menu"
                onClick={() => handleMenuClick("clubs")}
                className={`inline-flex items-center gap-1 px-2.5 xl:px-3.5 py-2 rounded-lg transition cursor-pointer whitespace-nowrap ${navBtnStyle} ${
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
                <div className="absolute left-0 pt-2 w-52 z-50">
                  <div className={`rounded-xl border p-1.5 backdrop-blur-xl ${dropdownBg}`}>
                    <button
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        router.push("/clubs");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${itemHover}`}
                    >
                      {t.clubs}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        router.push("/clubs?tab=following");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover}`}
                    >
                      {t.followedClubs}
                    </button>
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
                aria-expanded={openDropdown === "sponsors"}
                aria-haspopup="menu"
                onClick={() => handleMenuClick("sponsors")}
                className={`inline-flex items-center gap-1 px-2.5 xl:px-3.5 py-2 rounded-lg transition cursor-pointer whitespace-nowrap ${navBtnStyle} ${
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
                        closeAllMenus();
                        router.push("/sponsors");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover}`}
                    >
                      {t.mainSponsors}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSponsorFilter("event");
                        closeAllMenus();
                        router.push("/sponsors");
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
                aria-expanded={openDropdown === "badges"}
                aria-haspopup="menu"
                onClick={() => handleMenuClick("badges")}
                className={`inline-flex items-center gap-1 px-2.5 xl:px-3.5 py-2 rounded-lg transition cursor-pointer whitespace-nowrap ${navBtnStyle} ${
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
                        closeAllMenus();
                        router.push("/badges");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover}`}
                    >
                      {t.allBadges}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBadgeFilter("collectible");
                        closeAllMenus();
                        router.push("/badges");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition cursor-pointer ${itemHover}`}
                    >
                      {t.collectibleBadges}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBadgeFilter("mine");
                        closeAllMenus();
                        router.push("/badges");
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

          {/* Sağ: QR Okut + Dil Seçici + Tema + Cüzdan + Profil */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/scan"
              onClick={closeAllMenus}
              title={lang === "tr" ? "QR Okut" : "Scan QR"}
              aria-label={lang === "tr" ? "Etkinlik QR kodunu okut" : "Scan event QR code"}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-semibold shadow-sm shadow-purple-500/25 transition"
            >
              <QrCode className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden xl:inline">{lang === "tr" ? "QR Okut" : "Scan QR"}</span>
            </Link>

            <button
              type="button"
              onClick={() => setLang(lang === "tr" ? "en" : "tr")}
              aria-label={lang === "tr" ? "Dili İngilizce yap" : "Switch language to Turkish"}
              className={`inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg border text-xs sm:text-sm font-bold transition cursor-pointer ${
                theme === "dark"
                  ? "bg-slate-900 border-slate-700 text-slate-200 hover:border-purple-500"
                  : "bg-slate-100 border-slate-300 text-slate-700 hover:border-purple-500"
              }`}
            >
              <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-400" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? lang === "tr"
                    ? "Açık temaya geç"
                    : "Switch to light theme"
                  : lang === "tr"
                  ? "Koyu temaya geç"
                  : "Switch to dark theme"
              }
              className={`p-1.5 sm:p-2 rounded-lg border transition cursor-pointer ${
                theme === "dark"
                  ? "bg-slate-900 border-slate-700 text-amber-300 hover:border-purple-500"
                  : "bg-slate-100 border-slate-300 text-slate-700 hover:border-purple-500"
              }`}
            >
              {theme === "dark" ? (
                <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>

            <WalletMultiButton />

            <Link
              href="/profile"
              onClick={closeAllMenus}
              title={t.myProfile}
              aria-label={t.myProfile}
              className={`hidden sm:flex w-10 h-10 rounded-full border items-center justify-center transition ${
                theme === "dark"
                  ? "bg-slate-900 border-purple-500/40 text-purple-300 hover:bg-purple-500/20"
                  : "bg-purple-50 border-purple-300 text-purple-700 hover:bg-purple-100"
              }`}
            >
              <User className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </header>

      <NavbarDrawer
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        lang={lang}
        theme={theme}
        role={role}
        isAdmin={isAdmin}
        canManageSponsor={canManageSponsor}
        accessDeniedMsg={accessDeniedMsg}
        universities={universities}
        labels={t}
        onNavigate={navigateMobile}
        onResetFilters={resetFilters}
        onSelectUniversity={setSelectedUniversity}
        onSelectSponsorFilter={setSponsorFilter}
        onSelectBadgeFilter={setBadgeFilter}
        onGoAddEvent={handleGoAddEvent}
        onGoAddBadge={handleGoAddBadge}
        onGoAddSponsor={handleGoAddSponsor}
      />
    </>
  );
}