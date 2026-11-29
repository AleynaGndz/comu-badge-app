"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

export type Lang = "tr" | "en";
export type ThemeMode = "dark" | "light";
export type SponsorFilter = "all" | "main" | "event";
export type BadgeFilter = "all" | "collectible" | "mine";

interface AppSettingsContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  selectedUniversity: string | null;
  setSelectedUniversity: (uni: string | null) => void;
  selectedClubId: string | null;
  setSelectedClubId: (clubId: string | null) => void;
  sponsorFilter: SponsorFilter;
  setSponsorFilter: (filter: SponsorFilter) => void;
  badgeFilter: BadgeFilter;
  setBadgeFilter: (filter: BadgeFilter) => void;
  resetFilters: () => void;
}

const AppSettingsContext = createContext<AppSettingsContextType | undefined>(undefined);

export function AppSettingsProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("tr");
  const [theme, setThemeState] = useState<ThemeMode>("dark");
  const [selectedUniversity, setSelectedUniversity] = useState<string | null>(null);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [sponsorFilter, setSponsorFilter] = useState<SponsorFilter>("all");
  const [badgeFilter, setBadgeFilter] = useState<BadgeFilter>("all");

  useEffect(() => {
    const savedLang = localStorage.getItem("unibadge_lang") as Lang | null;
    const savedTheme = localStorage.getItem("unibadge_theme") as ThemeMode | null;
    if (savedLang === "tr" || savedLang === "en") setLangState(savedLang);
    if (savedTheme === "dark" || savedTheme === "light") setThemeState(savedTheme);
  }, []);

  useEffect(() => {
    document.documentElement.classList.remove("dark", "light");
    document.documentElement.classList.add(theme);
    localStorage.setItem("unibadge_theme", theme);
  }, [theme]);

  const setLang = (newLang: Lang) => {
    setLangState(newLang);
    localStorage.setItem("unibadge_lang", newLang);
  };

  const toggleTheme = () => {
    setThemeState((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const resetFilters = () => {
    setSelectedUniversity(null);
    setSelectedClubId(null);
    setSponsorFilter("all");
    setBadgeFilter("all");
  };

  return (
    <AppSettingsContext.Provider
      value={{
        lang,
        setLang,
        theme,
        toggleTheme,
        selectedUniversity,
        setSelectedUniversity,
        selectedClubId,
        setSelectedClubId,
        sponsorFilter,
        setSponsorFilter,
        badgeFilter,
        setBadgeFilter,
        resetFilters,
      }}
    >
      {children}
    </AppSettingsContext.Provider>
  );
}

export function useAppSettings() {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) throw new Error("useAppSettings must be used within AppSettingsProvider");
  return ctx;
}