"use client";

import Link from "next/link";
import { Award, ArrowRight, BookmarkCheck } from "lucide-react";
import type { Lang } from "../context/AppSettingsContext";

export interface EventCardItem {
  id: string;
  title: string;
  description: string;
  event_date: string;
  club_id?: string | null;
}

interface EventCardProps {
  event: EventCardItem;
  nowMs: number | null;
  isRegistered: boolean;
  lang: Lang;
  cardSurface: string;
  mutedText: string;
}

export default function EventCard({
  event,
  nowMs,
  isRegistered,
  lang,
  cardSurface,
  mutedText,
}: EventCardProps) {
  const startMs = new Date(event.event_date).getTime();
  const openMs = startMs - 15 * 60 * 1000;
  const closeMs = startMs + 2 * 60 * 60 * 1000;
  const isLive = nowMs !== null && nowMs >= openMs && nowMs <= closeMs;
  const isUpcoming = nowMs === null || nowMs < openMs;

  return (
    <div
      className={`border rounded-2xl p-5 flex flex-col justify-between transition hover:border-purple-500/40 ${cardSurface}`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-purple-400 font-medium">
            {new Date(event.event_date).toLocaleString(lang === "tr" ? "tr-TR" : "en-US", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </span>

          <div className="flex items-center gap-1.5">
            {isRegistered && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                <BookmarkCheck className="w-3 h-3" />
                <span>{lang === "tr" ? "Kayıtlısın" : "Registered"}</span>
              </span>
            )}

            {isLive ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                {lang === "tr" ? "Yoklama Aktif" : "Open"}
              </span>
            ) : isUpcoming ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400">
                {lang === "tr" ? "Yaklaşan" : "Upcoming"}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/20 text-slate-400">
                {lang === "tr" ? "Tamamlandı" : "Ended"}
              </span>
            )}
          </div>
        </div>

        <Link href={`/events/${encodeURIComponent(event.id)}`}>
          <h3 className="text-lg font-semibold mt-1.5 hover:text-purple-400 transition">
            {event.title}
          </h3>
        </Link>
        <p className={`text-sm mt-2 line-clamp-2 ${mutedText}`}>{event.description}</p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-700/20 flex items-center justify-between gap-2">
        <Link
          href={`/events/${encodeURIComponent(event.id)}`}
          className={`text-xs font-semibold hover:text-purple-400 transition ${mutedText}`}
        >
          {lang === "tr" ? "Detayları Gör" : "View Details"}
        </Link>

        <Link
          href={`/claim?event=${encodeURIComponent(event.id)}&name=${encodeURIComponent(event.title)}`}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-purple-400 hover:text-purple-300"
        >
          <Award className="w-4 h-4" />
          <span>{lang === "tr" ? "Etkinliğe Katıl / Rozet Al" : "Join Event / Claim Badge"}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
