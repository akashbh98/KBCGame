"use client";

import { Repeat2, Users } from "lucide-react";
import type { Lifelines } from "@/lib/types";

interface Props {
  lifelines: Lifelines;
  disabled: boolean;
  doubleDipActive: boolean;
  onUse?: (k: keyof Lifelines) => void;
  size?: "sm" | "md";
}

const ITEMS: { key: keyof Lifelines; label: string; title: string }[] = [
  { key: "fifty", label: "50:50", title: "Remove two wrong answers" },
  { key: "flip", label: "Flip", title: "Swap for another question of the same difficulty" },
  { key: "doubleDip", label: "x2", title: "Double Dip: two attempts on this question (other lifelines disabled)" },
  { key: "askRoom", label: "Room", title: "Ask the Room / Host's Hint: timed audience discussion" },
];

export function LifelineBar({ lifelines, disabled, doubleDipActive, onUse, size = "md" }: Props) {
  const dim = size === "md" ? "h-16 w-16 sm:h-[72px] sm:w-[72px]" : "h-11 w-11";
  return (
    <div className="flex items-center justify-center gap-3 sm:gap-4">
      {ITEMS.map(({ key, label, title }) => {
        const used = lifelines[key];
        const active = key === "doubleDip" && doubleDipActive;
        const isDisabled = !onUse || used || disabled;
        return (
          <div key={key} className="flex flex-col items-center gap-1">
            <button
              type="button"
              title={title}
              disabled={isDisabled}
              onClick={() => onUse?.(key)}
              className={`lifeline ${dim} grid place-items-center rounded-full font-black ${used && !active ? "lifeline-used" : ""} ${
                active ? "animate-pulse ring-4 ring-gold-300" : ""
              }`}
            >
              {key === "flip" ? (
                <Repeat2 className={size === "md" ? "h-7 w-7 text-gold-300" : "h-5 w-5 text-gold-300"} />
              ) : key === "askRoom" ? (
                <Users className={size === "md" ? "h-7 w-7 text-gold-300" : "h-5 w-5 text-gold-300"} />
              ) : (
                <span className={`gold-text ${size === "md" ? "text-lg" : "text-xs"}`}>{label}</span>
              )}
            </button>
            {size === "md" && (
              <span className="text-[10px] uppercase tracking-widest text-violet-200/70">
                {key === "fifty" ? "50:50" : key === "flip" ? "Flip" : key === "doubleDip" ? "Double Dip" : "Ask Room"}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
