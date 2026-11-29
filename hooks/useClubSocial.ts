"use client";

import { useSyncExternalStore, useMemo, useCallback } from "react";

export interface ClubAdminOverride {
  descTr?: string;
  descEn?: string;
  announcement?: string;
  instagram?: string;
}

export interface UserProfilePrefs {
  name: string;
  department: string;
  bio: string;
  universityId: string;
}

const PREFS_KEY = "unibadge_user_prefs";
const FOLLOWS_KEY = "unibadge_followed_clubs";
const OVERRIDES_KEY = "unibadge_club_overrides";

const CHANGE_EVENT = "unibadge-club-social-change";
const DEFAULT_PREFS: UserProfilePrefs = { name: "", department: "", bio: "", universityId: "comu" };
const DEFAULT_FOLLOWS: string[] = [];
const DEFAULT_OVERRIDES: Record<string, ClubAdminOverride> = {};
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}
function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function parse<T>(value: string | null, fallback: T): T {
  try { return value ? JSON.parse(value) ?? fallback : fallback; } catch { return fallback; }
}
function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
const serverSnapshot = () => null;
const prefsSnapshot = () => read(PREFS_KEY);
const followsSnapshot = () => read(FOLLOWS_KEY);
const overridesSnapshot = () => read(OVERRIDES_KEY);

export function useClubSocial() {
  const prefs = useSyncExternalStore(subscribe, prefsSnapshot, serverSnapshot);
  const follows = useSyncExternalStore(subscribe, followsSnapshot, serverSnapshot);
  const overrides = useSyncExternalStore(subscribe, overridesSnapshot, serverSnapshot);
  const loaded = useSyncExternalStore(subscribe, () => true, () => false);
  const profilePrefs = useMemo(() => parse(prefs, DEFAULT_PREFS), [prefs]);
  const followedClubIds = useMemo(() => parse(follows, DEFAULT_FOLLOWS), [follows]);
  const clubOverrides = useMemo(() => parse(overrides, DEFAULT_OVERRIDES), [overrides]);

  const saveProfilePrefs = useCallback((next: UserProfilePrefs) => write(PREFS_KEY, next), []);
  const toggleFollowClub = useCallback((clubId: string) => {
    const current = parse(read(FOLLOWS_KEY), DEFAULT_FOLLOWS);
    write(FOLLOWS_KEY, current.includes(clubId) ? current.filter((id) => id !== clubId) : [...current, clubId]);
  }, []);
  const saveClubOverride = useCallback((clubId: string, data: ClubAdminOverride) => {
    const current = parse(read(OVERRIDES_KEY), DEFAULT_OVERRIDES);
    write(OVERRIDES_KEY, { ...current, [clubId]: { ...current[clubId], ...data } });
  }, []);

  return {
    loaded,
    profilePrefs,
    saveProfilePrefs,
    followedClubIds,
    toggleFollowClub,
    clubOverrides,
    saveClubOverride,
  };
}