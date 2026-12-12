"use client";

import type { CSSProperties } from "react";

interface Particle {
  dx: string;
  dy: string;
  rot: string;
  delay: string;
  color: string;
  size: string;
}

const PARTICLES: Particle[] = [
  { dx: "-110px", dy: "-75px", rot: "-140deg", delay: "0ms", color: "#a855f7", size: "8px" },
  { dx: "-85px", dy: "-105px", rot: "90deg", delay: "40ms", color: "#34d399", size: "7px" },
  { dx: "-55px", dy: "-115px", rot: "-60deg", delay: "80ms", color: "#fbbf24", size: "9px" },
  { dx: "-20px", dy: "-120px", rot: "120deg", delay: "20ms", color: "#818cf8", size: "6px" },
  { dx: "22px", dy: "-118px", rot: "-95deg", delay: "60ms", color: "#f472b6", size: "8px" },
  { dx: "58px", dy: "-110px", rot: "150deg", delay: "30ms", color: "#34d399", size: "7px" },
  { dx: "90px", dy: "-95px", rot: "-110deg", delay: "90ms", color: "#fbbf24", size: "9px" },
  { dx: "115px", dy: "-65px", rot: "85deg", delay: "50ms", color: "#a855f7", size: "7px" },
  { dx: "-125px", dy: "-20px", rot: "170deg", delay: "70ms", color: "#38bdf8", size: "6px" },
  { dx: "125px", dy: "-15px", rot: "-160deg", delay: "45ms", color: "#38bdf8", size: "6px" },
  { dx: "-95px", dy: "35px", rot: "-80deg", delay: "100ms", color: "#f472b6", size: "7px" },
  { dx: "98px", dy: "40px", rot: "130deg", delay: "110ms", color: "#818cf8", size: "7px" },
  { dx: "-60px", dy: "-45px", rot: "45deg", delay: "120ms", color: "#34d399", size: "6px" },
  { dx: "62px", dy: "-50px", rot: "-55deg", delay: "15ms", color: "#fbbf24", size: "6px" },
  { dx: "-35px", dy: "-85px", rot: "115deg", delay: "95ms", color: "#c084fc", size: "8px" },
  { dx: "36px", dy: "-80px", rot: "-125deg", delay: "65ms", color: "#4ade80", size: "8px" },
];

export default function ClaimCelebration() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-24 flex items-center justify-center overflow-visible z-20"
    >
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="claim-confetti-particle absolute rounded-xs"
          style={
            {
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              "--dx": p.dx,
              "--dy": p.dy,
              "--rot": p.rot,
              animationDelay: p.delay,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
