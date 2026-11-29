"use client";

import { useState, useEffect } from "react";
import { UNIVERSITIES_DATA, UniversityItem } from "../lib/universities";

interface ApiClub {
  id: string;
  name_tr: string;
  name_en: string;
  desc_tr?: string;
  desc_en?: string;
}

interface ApiUniversity {
  id: string;
  slug: string;
  short_name: string;
  name_tr: string;
  name_en: string;
  city: string;
  desc_tr?: string;
  desc_en?: string;
  accent_color?: string;
  clubs?: ApiClub[];
}

export function useUniversities() {
  const [universities, setUniversities] = useState<UniversityItem[]>(UNIVERSITIES_DATA);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function fetchUniversities() {
      try {
        const res = await fetch("/api/universities");
        const data = await res.json();

        if (active && data?.success && Array.isArray(data.universities) && data.universities.length > 0) {
          const mapped: UniversityItem[] = data.universities.map((u: ApiUniversity) => ({
            id: u.slug || u.id,
            shortName: u.short_name,
            nameTr: u.name_tr,
            nameEn: u.name_en,
            city: u.city,
            descTr: u.desc_tr || "",
            descEn: u.desc_en || "",
            accentColor: u.accent_color || "from-purple-600 to-indigo-600",
            clubs: (u.clubs || []).map((c) => ({
              id: c.id,
              nameTr: c.name_tr,
              nameEn: c.name_en,
              descTr: c.desc_tr || "",
              descEn: c.desc_en || "",
            })),
          }));
          setUniversities(mapped);
        }
      } catch {
        // API erişilemezse lib/universities.ts yedek listesi kullanılır
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchUniversities();
    return () => {
      active = false;
    };
  }, []);

  return { universities, loading };
}