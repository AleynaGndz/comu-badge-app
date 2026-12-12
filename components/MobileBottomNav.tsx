"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, Home, QrCode, User, Users } from "lucide-react";
import { useAppSettings } from "../context/AppSettingsContext";

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { lang, theme } = useAppSettings();
  const isDark = theme === "dark";

  const items = [
    { href: "/", label: lang === "tr" ? "Ana Sayfa" : "Home", icon: Home },
    { href: "/clubs", label: lang === "tr" ? "Kulüpler" : "Clubs", icon: Users },
    { href: "/scan", label: lang === "tr" ? "QR Okut" : "Scan QR", icon: QrCode, primary: true },
    { href: "/badges", label: lang === "tr" ? "Rozetler" : "Badges", icon: Award },
    { href: "/profile", label: lang === "tr" ? "Profil" : "Profile", icon: User },
  ];

  return (
    <nav
      aria-label={lang === "tr" ? "Mobil alt menü" : "Mobile bottom navigation"}
      className={`md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-lg ${
        isDark
          ? "bg-slate-950/90 border-slate-800/80 text-slate-300"
          : "bg-white/92 border-slate-200 text-slate-700 shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
      }`}
    >
      <div className="grid grid-cols-5 items-center h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          if (item.primary) {
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                className="flex flex-col items-center justify-center -mt-5"
              >
                <span
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition ${
                    isActive
                      ? "bg-gradient-to-br from-purple-500 to-indigo-500 text-white ring-4 ring-purple-500/30"
                      : "bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-purple-500/30"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span className="text-[10px] font-bold text-purple-400 mt-0.5 leading-none">
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-semibold transition ${
                isActive
                  ? "text-purple-400"
                  : isDark
                  ? "text-slate-400 hover:text-slate-200"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[60px]">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
