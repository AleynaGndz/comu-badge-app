import "server-only";
import catalog from "@/badges.json";
import { ApiError } from "@/lib/api";
import { supabase } from "@/lib/supabase";

export const badgeCatalog: Record<string, string> = catalog;
export const CATALOG_COLUMNS = "badge_key,image_url,metadata_uri,tr_title,en_title,tr_desc,en_desc,created_at";
export const BADGE_ASSETS_BUCKET = "badge-assets";

export async function metadataForBadge(value: unknown): Promise<string> {
  if (typeof value !== "string" || !value || value.length > 150) {
    throw new ApiError("Select a valid badge_key", 400);
  }
  // Preserve existing on-chain metadata and legacy keys, including Unicode keys.
  if (Object.hasOwn(badgeCatalog, value)) return badgeCatalog[value];
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(value)) throw new ApiError("Select a valid badge_key", 400);
  const { data, error } = await supabase.from("badge_catalog")
    .select("metadata_uri").eq("badge_key", value).maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError("Select a valid badge_key", 400);
  return data.metadata_uri;
}

export async function listBadges() {
  const { data, error } = await supabase.from("badge_catalog")
    .select(CATALOG_COLUMNS).order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
