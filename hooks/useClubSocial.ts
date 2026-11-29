"use client";

import { useState, useEffect, useCallback } from "react";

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

export function useClubSocial() {
  const [profilePrefs, setProfilePrefs] = useState<UserProfilePrefs>({
    name: "",
    department: "",
    bio: "",
    universityId: "comu",
  });
  const [followedClubIds, setFollowedClubIds] = useState<string[]>([]);
  const [clubOverrides, setClubOverrides] = useState<Record<string, ClubAdminOverride>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedPrefs = localStorage.getItem(PREFS_KEY);
      if (savedPrefs) setProfilePrefs(JSON.parse(savedPrefs));

      const savedFollows = localStorage.getItem(FOLLOWS_KEY);
      if (savedFollows) setFollowedClubIds(JSON.parse(savedFollows));

      const savedOverrides = localStorage.getItem(OVERRIDES_KEY);
      if (savedOverrides) setClubOverrides(JSON.parse(savedOverrides));
    } catch {
      // localStorage okuma hatası olursa varsayılan değerlerle devam et
    }
    setLoaded(true);
  }, []);

  const saveProfilePrefs = useCallback((next: UserProfilePrefs) => {
    setProfilePrefs(next);
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  }, []);

  const toggleFollowClub = useCallback((clubId: string) => {
    setFollowedClubIds((prev) => {
      const exists = prev.includes(clubId);
      const next = exists ? prev.filter((id) => id !== clubId) : [...prev, clubId];
      localStorage.setItem(FOLLOWS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const saveClubOverride = useCallback((clubId: string, data: ClubAdminOverride) => {
    setClubOverrides((prev) => {
      const next = { ...prev, [clubId]: { ...prev[clubId], ...data } };
      localStorage.setItem(OVERRIDES_KEY, JSON.stringify(next));
      return next;
    });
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