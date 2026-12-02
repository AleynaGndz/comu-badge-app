"use client";

import React, { createContext, useContext, useState, useEffect, useSyncExternalStore, useMemo } from "react";

export type Lang = "tr" | "en";
export type ThemeMode = "dark" | "light";
export type SponsorFilter = "all" | "main" | "event";
export type BadgeFilter = "all" | "collectible" | "mine";

export interface CustomBadge {
  key: string;
  imageUrl: string;
  trTitle: string;
  enTitle: string;
  trDesc: string;
  enDesc: string;
}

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
  customBadges: CustomBadge[];
  addCustomBadge: (badge: CustomBadge) => void;
}

const AppSettingsContext = createContext<AppSettingsContextType | undefined>(undefined);

const settingsEvent = "unibadge-settings-change";
function subscribeSettings(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(settingsEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(settingsEvent, onChange);
  };
}
function saveSetting(key: string, value: string) {
  localStorage.setItem(key, value);
  window.dispatchEvent(new Event(settingsEvent));
}
function useSavedSetting(key: string, fallback: string) {
  return useSyncExternalStore(
    subscribeSettings,
    () => localStorage.getItem(key) ?? fallback,
    () => fallback,
  );
}

export function AppSettingsProvider({ children }: { children: React.ReactNode }) {
  const savedLang = useSavedSetting("unibadge_lang", "tr");
  const savedTheme = useSavedSetting("unibadge_theme", "dark");
  const lang: Lang = savedLang === "en" ? "en" : "tr";
  const theme: ThemeMode = savedTheme === "light" ? "light" : "dark";
  const [selectedUniversity, setSelectedUniversity] = useState<string | null>(null);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [sponsorFilter, setSponsorFilter] = useState<SponsorFilter>("all");
  const [badgeFilter, setBadgeFilter] = useState<BadgeFilter>("all");
  const savedBadges = useSavedSetting("unibadge_custom_badges", "[]");
  const customBadges = useMemo<CustomBadge[]>(() => {
    try {
      const badges = JSON.parse(savedBadges);
      return Array.isArray(badges) ? badges : [];
    } catch { return []; }
  }, [savedBadges]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.classList.remove("dark", "light");
    root.classList.add(theme);
    localStorage.setItem("unibadge_theme", theme);

    const timer = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove("theme-switching");
      });
    });

    return () => cancelAnimationFrame(timer);
  }, [theme]);

  const setLang = (newLang: Lang) => {
    saveSetting("unibadge_lang", newLang);
  };

  const toggleTheme = () => {
    saveSetting("unibadge_theme", theme === "dark" ? "light" : "dark");
  };

  const resetFilters = () => {
    setSelectedUniversity(null);
    setSelectedClubId(null);
    setSponsorFilter("all");
    setBadgeFilter("all");
  };

  const addCustomBadge = (badge: CustomBadge) => {
    const updated = [badge, ...customBadges.filter((b) => b.key !== badge.key)];
    saveSetting("unibadge_custom_badges", JSON.stringify(updated));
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
        customBadges,
        addCustomBadge,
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