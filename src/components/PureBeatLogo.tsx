import React from "react";

interface PureBeatLogoProps {
  size?: "sm" | "md";
}

export function PureBeatLogo({ size = "md" }: PureBeatLogoProps) {
  const cls = size === "sm" ? "w-7 h-7" : "w-8 h-8";
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={`${cls} shrink-0 drop-shadow-md`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="pbLogoGrad"
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="50%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#pbLogoGrad)" />
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="59"
        rx="15.5"
        stroke="#ffffff"
        strokeOpacity="0.18"
      />
      <rect x="15" y="26" width="6" height="16" rx="3" fill="#ffffff" />
      <rect x="25" y="16" width="6" height="32" rx="3" fill="#ffffff" />
      <rect x="35" y="21" width="6" height="24" rx="3" fill="#eef2ff" />
      <rect
        x="45"
        y="29"
        width="5"
        height="11"
        rx="2.5"
        fill="#e0e7ff"
        fillOpacity="0.92"
      />
    </svg>
  );
}
