import { randomUUID } from "node:crypto";
import { apiError, ApiError, json, requireUser } from "@/lib/api";
import { BADGE_ASSETS_BUCKET, badgeCatalog, CATALOG_COLUMNS, listBadges } from "@/lib/badge-catalog";
import { assetUri, badgeBody, imageInput } from "@/lib/badge-assets";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET() {
  try { return json({ success: true, badges: await listBadges() }); }
  catch (error) { return apiError(error); }
}

function text(value: unknown, name: string, max: number) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || value.length > max) throw new ApiError(`Invalid ${name}`, 400);
  return value.trim() || null;
}

export async function POST(request: Request) {
  const uploaded: string[] = [];
  let saved = false;
  try {
    const admin = await requireUser("admin");
    const input = await badgeBody(request);
    const key = input.badge_key;
    if (typeof key !== "string" || !/^[a-z][a-z0-9_]{0,63}$/.test(key)) {
      throw new ApiError("badge_key must start with a lowercase letter and contain at most 64 lowercase letters, digits or underscores", 400);
    }
    if (Object.hasOwn(badgeCatalog, key)) throw new ApiError("badge_key already exists", 409);
    const fields = {
      tr_title: text(input.tr_title, "tr_title", 150), en_title: text(input.en_title, "en_title", 150),
      tr_desc: text(input.tr_desc, "tr_desc", 2000), en_desc: text(input.en_desc, "en_desc", 2000),
    };
    const image = imageInput(input.image_url);
    let metadataUri = assetUri(input.metadata_uri, "metadata_uri", 200);
    if (!image.url && !image.bytes && !metadataUri) throw new ApiError("image_url or metadata_uri is required", 400);
    const { data: existing, error: lookupError } = await supabase.from("badge_catalog")
      .select("badge_key").eq("badge_key", key).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) throw new ApiError("badge_key already exists", 409);

    const storage = supabase.storage.from(BADGE_ASSETS_BUCKET);
    const prefix = `${key}/${randomUUID()}`;
    async function upload(path: string, bytes: Uint8Array, contentType: string) {
      const { error } = await storage.upload(path, bytes, { contentType, upsert: false, cacheControl: "31536000" });
      if (error) throw new ApiError("Badge asset upload failed", 502);
      uploaded.push(path);
      return storage.getPublicUrl(path).data.publicUrl;
    }
    let imageUrl = image.url;
    if (image.bytes) imageUrl = await upload(`${prefix}.${image.extension}`, image.bytes, image.contentType!);
    if (!metadataUri) {
      const metadata = {
        name: fields.en_title || fields.tr_title || key,
        description: fields.en_desc || fields.tr_desc || "", image: imageUrl,
        properties: { category: "image", files: [{ uri: imageUrl, ...(image.contentType ? { type: image.contentType } : {}) }] },
        attributes: [{ trait_type: "badge_key", value: key }],
        localization: { tr: { name: fields.tr_title, description: fields.tr_desc }, en: { name: fields.en_title, description: fields.en_desc } },
      };
      metadataUri = await upload(`${prefix}.json`, Buffer.from(JSON.stringify(metadata)), "application/json");
      if (Buffer.byteLength(metadataUri) > 200) throw new ApiError("Generated metadata URI exceeds NFT limits", 500);
    }
    const { data: badge, error } = await supabase.from("badge_catalog").insert({
      badge_key: key, image_url: imageUrl, metadata_uri: metadataUri, ...fields, created_by: admin.id,
    }).select(CATALOG_COLUMNS).single();
    if (error?.code === "23505") throw new ApiError("badge_key already exists", 409);
    if (error) throw error;
    saved = true;
    return json({ success: true, badge }, 201);
  } catch (error) { return apiError(error); }
  finally {
    // Each request owns unique object paths, so a duplicate race cannot delete the winner's assets.
    if (!saved && uploaded.length) {
      try { await supabase.storage.from(BADGE_ASSETS_BUCKET).remove(uploaded); }
      catch { /* Keep the original error if best-effort cleanup also fails. */ }
    }
  }
}

function existingKey(value: unknown): string {
  // Existing Unicode/legacy keys remain editable; this does not rename a key.
  if (typeof value !== "string" || !value || value.length > 150 || value !== value.trim()) {
    throw new ApiError("Invalid badge_key", 400);
  }
  return value;
}

export async function PATCH(request: Request) {
  try {
    await requireUser("admin");
    const input = await badgeBody(request);
    const key = existingKey(input.badge_key);
    const allowed = new Set(["badge_key", "tr_title", "en_title", "tr_desc", "en_desc"]);
    if (Object.keys(input).some(field => !allowed.has(field))) {
      throw new ApiError("Only badge language text fields can be updated", 400);
    }
    const updates: Record<string, string | null> = {};
    for (const [field, max] of [["tr_title", 150], ["en_title", 150], ["tr_desc", 2000], ["en_desc", 2000]] as const) {
      if (Object.hasOwn(input, field)) updates[field] = text(input[field], field, max);
    }
    if (!Object.keys(updates).length) throw new ApiError("Provide at least one text field to update", 400);
    const { data: badge, error } = await supabase.from("badge_catalog")
      .update(updates).eq("badge_key", key).select(CATALOG_COLUMNS).maybeSingle();
    if (error) throw error;
    if (!badge) throw new ApiError("Badge not found", 404);
    return json({ success: true, badge });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: Request) {
  try {
    const admin = await requireUser("admin");
    const key = existingKey(new URL(request.url).searchParams.get("badge_key"));
    const { data, error } = await supabase.rpc("delete_catalog_badge", {
      p_admin_id: admin.id, p_badge_key: key,
    });
    if (error) throw error;
    return json({ success: true, badge_key: data.badge_key });
  } catch (error) { return apiError(error); }
}
