"use client";

import { useState } from "react";
import {
  ChevronDown,
  User,
  X,
  CalendarPlus,
  Gift,
  Lock,
  Award,
  Home,
  Building2,
  Users,
  QrCode,
} from "lucide-react";
import type { BadgeFilter, Lang, SponsorFilter, ThemeMode } from "../context/AppSettingsContext";
import type { UniversityItem } from "../lib/universities";

export interface NavbarDrawerLabels {
  home: string;
  universities: string;
  allUniversities: string;
  clubs: string;
  followedClubs: string;
  sponsors: string;
  mainSponsors: string;
  eventSponsors: string;
  badges: string;
  allBadges: string;
  collectibleBadges: string;
  myCollectedBadges: string;
  myProfile: string;
  navigationTitle: string;
  managementMenu: string;
  addEvent: string;
  addEventDesc: string;
  addBadge: string;
  addBadgeDesc: string;
  addSponsor: string;
  addSponsorDesc: string;
}

interface NavbarDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  theme: ThemeMode;
  role: string;
  isAdmin: boolean;
  canManageSponsor: boolean;
  accessDeniedMsg: string | null;
  universities: UniversityItem[];
  labels: NavbarDrawerLabels;
  onNavigate: (path: string) => void;
  onResetFilters: () => void;
  onSelectUniversity: (id: string | null) => void;
  onSelectSponsorFilter: (filter: SponsorFilter) => void;
  onSelectBadgeFilter: (filter: BadgeFilter) => void;
  onGoAddEvent: () => void;
  onGoAddBadge: () => void;
  onGoAddSponsor: () => void;
}

export default function NavbarDrawer({
  open,
  onClose,
  lang,
  theme,
  role,
  isAdmin,
  canManageSponsor,
  accessDeniedMsg,
  universities,
  labels: t,
  onNavigate,
  onResetFilters,
  onSelectUniversity,
  onSelectSponsorFilter,
  onSelectBadgeFilter,
  onGoAddEvent,
  onGoAddBadge,
  onGoAddSponsor,
}: NavbarDrawerProps) {
  const [mobileAccordion, setMobileAccordion] = useState<string | null>(null);

  if (!open) return null;

  const navigateAndClose = (path: string) => {
    setMobileAccordion(null);
    onNavigate(path);
  };

  const itemHover =
    theme === "dark"
      ? "hover:bg-purple-500/20 hover:text-purple-300"
      : "hover:bg-purple-50 hover:text-purple-700";

  const mobileRowStyle =
    theme === "dark"
      ? "text-slate-200 hover:bg-slate-900 border-slate-800/70"
      : "text-slate-800 hover:bg-slate-100 border-slate-200";

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label={lang === "tr" ? "Gezinme ve Yönetim Menüsü" : "Navigation and Management Menu"}
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
      />

      <aside
        className={`relative z-10 w-80 max-w-[85vw] h-full p-5 border-r flex flex-col justify-between overflow-y-auto shadow-2xl ${
          theme === "dark"
            ? "bg-slate-950 border-slate-800 text-white"
            : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div>
          {/* Drawer Üst Başlık */}
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-700/30">
            <span className="text-lg font-extrabold bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">
              UniBadge
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === "tr" ? "Menüyü kapat" : "Close menu"}
              className="p-1.5 rounded-lg hover:bg-slate-800/40 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* DAR EKRAN GEZİNME MENÜSÜ */}
          <div className="lg:hidden mb-6 pb-5 border-b border-slate-700/30">
            <button
              type="button"
              onClick={() => navigateAndClose("/scan")}
              className="w-full mb-3 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold shadow-md shadow-purple-500/20 transition cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>{lang === "tr" ? "Etkinlik QR Kodunu Okut" : "Scan Event QR Code"}</span>
            </button>

            <p className="text-[11px] font-bold uppercase tracking-wider opacity-50 mb-2.5 px-1">
              {t.navigationTitle}
            </p>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  onResetFilters();
                  navigateAndClose("/");
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${mobileRowStyle}`}
              >
                <Home className="w-4 h-4 text-purple-400" />
                <span>{t.home}</span>
              </button>

              {/* Üniversiteler Akordeon */}
              <div>
                <button
                  type="button"
                  aria-expanded={mobileAccordion === "universities"}
                  onClick={() =>
                    setMobileAccordion((prev) => (prev === "universities" ? null : "universities"))
                  }
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${mobileRowStyle}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-indigo-400" />
                    <span>{t.universities}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 opacity-70 transition-transform ${
                      mobileAccordion === "universities" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {mobileAccordion === "universities" && (
                  <div className="pl-7 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectUniversity(null);
                        navigateAndClose("/universities");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${itemHover}`}
                    >
                      {t.allUniversities}
                    </button>
                    {universities.map((uni) => (
                      <button
                        key={uni.id}
                        type="button"
                        onClick={() => {
                          onSelectUniversity(uni.id);
                          navigateAndClose(`/universities/${uni.id}`);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer ${itemHover}`}
                      >
                        {lang === "tr" ? uni.nameTr : uni.nameEn}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Kulüpler Akordeon */}
              <div>
                <button
                  type="button"
                  aria-expanded={mobileAccordion === "clubs"}
                  onClick={() =>
                    setMobileAccordion((prev) => (prev === "clubs" ? null : "clubs"))
                  }
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${mobileRowStyle}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-purple-400" />
                    <span>{t.clubs}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 opacity-70 transition-transform ${
                      mobileAccordion === "clubs" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {mobileAccordion === "clubs" && (
                  <div className="pl-7 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => navigateAndClose("/clubs")}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${itemHover}`}
                    >
                      {t.clubs}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateAndClose("/clubs?tab=following")}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer ${itemHover}`}
                    >
                      {t.followedClubs}
                    </button>
                  </div>
                )}
              </div>

              {/* Sponsorlar Akordeon */}
              <div>
                <button
                  type="button"
                  aria-expanded={mobileAccordion === "sponsors"}
                  onClick={() =>
                    setMobileAccordion((prev) => (prev === "sponsors" ? null : "sponsors"))
                  }
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${mobileRowStyle}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Gift className="w-4 h-4 text-emerald-400" />
                    <span>{t.sponsors}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 opacity-70 transition-transform ${
                      mobileAccordion === "sponsors" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {mobileAccordion === "sponsors" && (
                  <div className="pl-7 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSponsorFilter("main");
                        navigateAndClose("/sponsors");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer ${itemHover}`}
                    >
                      {t.mainSponsors}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSponsorFilter("event");
                        navigateAndClose("/sponsors");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer ${itemHover}`}
                    >
                      {t.eventSponsors}
                    </button>
                  </div>
                )}
              </div>

              {/* Rozetler Akordeon */}
              <div>
                <button
                  type="button"
                  aria-expanded={mobileAccordion === "badges"}
                  onClick={() =>
                    setMobileAccordion((prev) => (prev === "badges" ? null : "badges"))
                  }
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${mobileRowStyle}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Award className="w-4 h-4 text-amber-400" />
                    <span>{t.badges}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 opacity-70 transition-transform ${
                      mobileAccordion === "badges" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {mobileAccordion === "badges" && (
                  <div className="pl-7 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBadgeFilter("all");
                        navigateAndClose("/badges");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer ${itemHover}`}
                    >
                      {t.allBadges}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBadgeFilter("collectible");
                        navigateAndClose("/badges");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer ${itemHover}`}
                    >
                      {t.collectibleBadges}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBadgeFilter("mine");
                        navigateAndClose("/badges");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer ${itemHover}`}
                    >
                      {t.myCollectedBadges}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => navigateAndClose("/profile")}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${mobileRowStyle}`}
              >
                <User className="w-4 h-4 text-purple-400" />
                <span>{t.myProfile}</span>
              </button>
            </div>
          </div>

          {/* YÖNETİM PANELİ BÖLÜMÜ */}
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-50 mb-3 px-1">
            {t.managementMenu}
          </p>

          <div className="space-y-3">
            <button
              type="button"
              onClick={onGoAddEvent}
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

            <button
              type="button"
              onClick={onGoAddBadge}
              className={`w-full text-left p-3.5 rounded-xl border transition flex items-start gap-3 cursor-pointer ${
                isAdmin
                  ? theme === "dark"
                    ? "bg-slate-900 border-indigo-500/40 hover:bg-indigo-500/15"
                    : "bg-indigo-50/70 border-indigo-200 hover:bg-indigo-100/70"
                  : theme === "dark"
                  ? "bg-slate-900/40 border-slate-800 opacity-65 hover:opacity-90"
                  : "bg-slate-50 border-slate-200 opacity-70 hover:opacity-95"
              }`}
            >
              <div className="p-2 rounded-lg bg-indigo-500/20 text-indigo-400 shrink-0">
                {isAdmin ? <Award className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <div>
                <div className="font-semibold text-sm flex items-center gap-1.5">
                  <span>{t.addBadge}</span>
                  {!isAdmin && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700/40">Admin</span>}
                </div>
                <p className="text-xs opacity-70 mt-0.5">{t.addBadgeDesc}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={onGoAddSponsor}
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
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700/40">Sponsor</span>
                  )}
                </div>
                <p className="text-xs opacity-70 mt-0.5">{t.addSponsorDesc}</p>
              </div>
            </button>
          </div>

          {accessDeniedMsg && (
            <div
              role="alert"
              className="mt-4 p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 text-xs leading-relaxed"
            >
              {accessDeniedMsg}
            </div>
          )}
        </div>

        <div className="pt-4 mt-6 border-t border-slate-700/30 text-xs opacity-60">
          {lang === "tr" ? "Mevcut Rol:" : "Current Role:"}{" "}
          <strong className="uppercase text-purple-400">{role}</strong>
        </div>
      </aside>
    </div>
  );
}
