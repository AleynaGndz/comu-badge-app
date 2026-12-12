"use client";

export function EventGridSkeleton({ count = 4, isDark = true }: { count?: number; isDark?: boolean }) {
  const card = isDark
    ? "bg-slate-900/75 border-slate-800"
    : "bg-white/90 border-slate-200";
  const bar = isDark ? "bg-slate-800" : "bg-slate-200";

  return (
    <div className="grid md:grid-cols-2 gap-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className={`border rounded-2xl p-5 space-y-4 animate-pulse ${card}`}>
          <div className="flex items-center justify-between gap-2">
            <div className={`h-3 w-32 rounded-full ${bar}`} />
            <div className={`h-5 w-20 rounded-full ${bar}`} />
          </div>
          <div className="space-y-2">
            <div className={`h-5 w-3/4 rounded-lg ${bar}`} />
            <div className={`h-3 w-full rounded ${bar}`} />
            <div className={`h-3 w-2/3 rounded ${bar}`} />
          </div>
          <div className="pt-3 border-t border-slate-700/20 flex items-center justify-between">
            <div className={`h-3 w-20 rounded ${bar}`} />
            <div className={`h-4 w-32 rounded ${bar}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RewardGridSkeleton({ count = 3, isDark = true }: { count?: number; isDark?: boolean }) {
  const card = isDark
    ? "bg-slate-900/75 border-slate-800"
    : "bg-white/90 border-slate-200";
  const bar = isDark ? "bg-slate-800" : "bg-slate-200";

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className={`border rounded-2xl p-5 space-y-4 animate-pulse ${card}`}>
          <div className="flex items-center justify-between gap-2">
            <div className={`h-6 w-28 rounded-full ${bar}`} />
            <div className={`h-4 w-16 rounded-full ${bar}`} />
          </div>
          <div className="space-y-2">
            <div className={`h-5 w-4/5 rounded-lg ${bar}`} />
            <div className={`h-3 w-full rounded ${bar}`} />
            <div className={`h-3 w-3/4 rounded ${bar}`} />
          </div>
          <div className="pt-4 border-t border-slate-700/20">
            <div className={`h-9 w-full rounded-xl ${bar}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function BadgeGridSkeleton({ count = 8, isDark = true }: { count?: number; isDark?: boolean }) {
  const card = isDark
    ? "bg-slate-900/75 border-slate-800"
    : "bg-white/90 border-slate-200";
  const bar = isDark ? "bg-slate-800" : "bg-slate-200";

  return (
    <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`border rounded-2xl p-5 flex flex-col items-center text-center space-y-3 animate-pulse ${card}`}
        >
          <div className={`w-28 h-28 rounded-full ${bar}`} />
          <div className={`h-4 w-3/4 rounded ${bar}`} />
          <div className={`h-3 w-full rounded ${bar}`} />
          <div className={`h-3 w-2/3 rounded ${bar}`} />
        </div>
      ))}
    </div>
  );
}
