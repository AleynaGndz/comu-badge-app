"use client";

import { Award, Gift, Loader2, Lock, Unlock } from "lucide-react";
import type { Lang } from "../context/AppSettingsContext";
import { resolveBadgeText } from "../lib/badge-labels";

export interface RewardCampaignItem {
  id: string;
  title: string;
  description?: string | null;
  required_badges: number;
  required_badge_key?: string | null;
  has_required_badge?: boolean;
  expires_at?: string | null;
}

export interface StudentCouponItem {
  id: string;
  reward_id: string;
  code: string;
  status?: string;
  used_at?: string | null;
  badge_cost?: number;
}

interface RewardCardProps {
  reward: RewardCampaignItem;
  badgeCount: number;
  existingCoupon?: StudentCouponItem;
  isLoading: boolean;
  isDark: boolean;
  lang: Lang;
  cardSurface: string;
  mutedText: string;
  onClaim: (rewardId: string) => void;
}

export default function RewardCard({
  reward,
  badgeCount,
  existingCoupon,
  isLoading,
  isDark,
  lang,
  cardSurface,
  mutedText,
  onClaim,
}: RewardCardProps) {
  const requiresSpecificBadge = Boolean(reward.required_badge_key);
  const hasSpecificBadge = requiresSpecificBadge ? Boolean(reward.has_required_badge) : true;
  const isUnlocked = badgeCount >= reward.required_badges && hasSpecificBadge;
  const missing = Math.max(0, reward.required_badges - badgeCount);
  const progressPct = Math.min(100, Math.round((badgeCount / Math.max(1, reward.required_badges)) * 100));
  const isUsed = existingCoupon?.status === "used" || Boolean(existingCoupon?.used_at);
  const specificBadgeLabel = reward.required_badge_key
    ? resolveBadgeText(reward.required_badge_key, lang).title
    : null;

  const badgeUnit = lang === "tr" ? "Rozet" : "Badges";

  return (
    <div className={`rounded-2xl p-5 border flex flex-col justify-between transition ${cardSurface}`}>
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400">
            <Gift className="w-5 h-5" />
          </div>
          <span
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full inline-flex items-center gap-1 ${
              isUnlocked || existingCoupon
                ? "bg-emerald-500/20 text-emerald-400"
                : isDark
                ? "bg-slate-800 text-slate-400"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {isUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
            <span>
              {reward.required_badges} {badgeUnit}
              {isUnlocked && !existingCoupon
                ? ` • ${lang === "tr" ? "Kilit Açıldı" : "Unlocked"}`
                : ""}
            </span>
          </span>
        </div>

        {specificBadgeLabel && (
          <div className="mb-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30">
              <Award className="w-3 h-3" />
              <span>
                {lang === "tr" ? "Özel Şart" : "Special Req"}: {specificBadgeLabel}
              </span>
            </span>
          </div>
        )}

        <h3 className="text-base font-bold">{reward.title}</h3>
        {reward.description && (
          <p className={`text-xs mt-2 leading-relaxed ${mutedText}`}>{reward.description}</p>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-slate-700/20">
        {existingCoupon ? (
          <div className="p-2.5 border border-emerald-500/40 bg-emerald-500/10 rounded-lg text-center">
            <span
              className={`font-mono font-bold text-sm select-all ${
                isUsed ? "line-through opacity-50" : ""
              }`}
            >
              {existingCoupon.code}
            </span>
          </div>
        ) : isUnlocked ? (
          <button
            type="button"
            onClick={() => onClaim(reward.id)}
            disabled={isLoading}
            className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold py-2.5 rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{lang === "tr" ? "Kupon Oluşturuluyor..." : "Generating Coupon..."}</span>
              </>
            ) : (
              <span>{lang === "tr" ? "Kupon Kodumu Oluştur" : "Generate My Coupon Code"}</span>
            )}
          </button>
        ) : (
          <div className="space-y-1.5">
            <div className={`flex justify-between text-[11px] ${mutedText}`}>
              <span>{lang === "tr" ? "İlerleme" : "Progress"}</span>
              <span>
                {badgeCount}/{reward.required_badges} ({missing}{" "}
                {lang === "tr" ? "rozet daha" : "more badges"})
              </span>
            </div>
            <div
              className={`w-full h-1.5 rounded-full overflow-hidden ${
                isDark ? "bg-slate-800" : "bg-slate-200"
              }`}
            >
              <div
                className="h-full bg-purple-500 rounded-full transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
