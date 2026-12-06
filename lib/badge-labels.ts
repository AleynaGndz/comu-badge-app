export interface BadgeLabelEntry {
  trTitle: string;
  enTitle: string;
  trDesc: string;
  enDesc: string;
}

export const BADGE_LABELS: Record<string, BadgeLabelEntry> = {
  dev3pack: {
    trTitle: "Dev3pack Build Station",
    enTitle: "Dev3pack Build Station",
    trDesc: "Solana & Web3 Geliştirici Katılım Rozeti",
    enDesc: "Solana & Web3 Developer Attendance Badge",
  },
  movie_night: {
    trTitle: "Kampüs Film Gecesi",
    enTitle: "Campus Movie Night",
    trDesc: "Topluluk Sosyal Etkinlik Rozeti",
    enDesc: "Community Social Event Badge",
  },
  android: {
    trTitle: "Android Geliştirme Atölyesi",
    enTitle: "Android Development Workshop",
    trDesc: "Mobil Teknoloji Eğitim Rozeti",
    enDesc: "Mobile Tech Training Badge",
  },
  muhendislergunu: {
    trTitle: "Mühendisler Günü",
    enTitle: "Engineers' Day",
    trDesc: "Mühendislik Topluluğu Özel Rozeti",
    enDesc: "Engineering Community Special Badge",
  },
  "Tıpta Dijitalleşme": {
    trTitle: "Tıpta Dijitalleşme",
    enTitle: "Digitalization in Medicine",
    trDesc: "Sağlık Teknolojileri ve İnovasyon Rozeti",
    enDesc: "Health Technologies & Innovation Badge",
  },
  CoffeeTalk: {
    trTitle: "CoffeeTalk",
    enTitle: "CoffeeTalk",
    trDesc: "Kampüs Networking ve Sohbet Rozeti",
    enDesc: "Campus Networking & Meetup Badge",
  },
};

export function resolveBadgeText(
  badgeKey: string,
  lang: "tr" | "en",
  overrides?: {
    tr_title?: string | null;
    en_title?: string | null;
    tr_desc?: string | null;
    en_desc?: string | null;
  }
) {
  const fb = BADGE_LABELS[badgeKey];
  const title =
    lang === "tr"
      ? overrides?.tr_title || fb?.trTitle || badgeKey
      : overrides?.en_title || fb?.enTitle || badgeKey;
  const desc =
    lang === "tr"
      ? overrides?.tr_desc || fb?.trDesc || "UniBadge Kampüs Katılım Rozeti"
      : overrides?.en_desc || fb?.enDesc || "UniBadge Campus Attendance Badge";
  return { title, desc };
}
