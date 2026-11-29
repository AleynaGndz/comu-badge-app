import "server-only";
import { ApiError, UUID } from "@/lib/api";
import { supabase } from "@/lib/supabase";

export const UNIVERSITY_SELECT = "id,slug,short_name,name_tr,name_en,city,desc_tr,desc_en,accent_color,clubs(id,name,name_tr,name_en,desc_tr,desc_en)";
export interface UniversityClubRecord {
  id: string;
  name: string;
  name_tr: string | null;
  name_en: string | null;
  desc_tr: string;
  desc_en: string;
}
export interface UniversityRecord {
  id: string;
  slug: string;
  short_name: string;
  name_tr: string;
  name_en: string;
  city: string;
  desc_tr: string;
  desc_en: string;
  accent_color: string | null;
  clubs: UniversityClubRecord[] | null;
}

function publicUniversity(university: UniversityRecord) {
  return {
    id: university.id, slug: university.slug, short_name: university.short_name,
    name_tr: university.name_tr, name_en: university.name_en, city: university.city,
    desc_tr: university.desc_tr, desc_en: university.desc_en, accent_color: university.accent_color,
    clubs: (university.clubs ?? []).map((club) => ({
      id: club.id, name_tr: club.name_tr || club.name, name_en: club.name_en || club.name_tr || club.name,
      desc_tr: club.desc_tr, desc_en: club.desc_en,
    })).sort((a, b) => a.name_tr.localeCompare(b.name_tr, "tr") || a.id.localeCompare(b.id)),
  };
}

function activeQuery() {
  // The left embedding preserves active universities with zero active clubs.
  return supabase.from("universities").select(UNIVERSITY_SELECT)
    .eq("is_active", true).eq("clubs.is_active", true);
}
export async function listUniversities() {
  const { data, error } = await activeQuery().order("name_tr", { ascending: true }).order("id", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as UniversityRecord[]).map(publicUniversity);
}
export async function universityById(value: string) {
  if (!UUID.test(value) && !/^[a-z][a-z0-9-]{0,63}$/.test(value)) {
    throw new ApiError("University not found", 404);
  }
  const { data, error } = await activeQuery().eq(UUID.test(value) ? "id" : "slug", value).maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError("University not found", 404);
  return publicUniversity(data as UniversityRecord);
}
