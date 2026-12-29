import React from "react";

export type BadgeTone = "neutral" | "accent" | "solid-accent" | "ink" | "blue";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-surface-muted text-stone-700 border-stone-300",
  accent: "bg-accent-soft text-accent border-accent/30",
  "solid-accent": "bg-accent text-white border-accent",
  ink: "bg-stone-900 text-white border-stone-900",
  blue: "bg-blue-600 text-white border-blue-600",
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-tight tracking-tight ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
