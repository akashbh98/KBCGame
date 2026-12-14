"use client";

import { ShieldCheck, Sparkles, Trophy, X } from "lucide-react";
import { Confetti } from "./Confetti";
import { FaceBadge } from "./FaceBadge";
import type { Celebration as C } from "@/lib/types";

/** Face-cutout celebration for checkpoints and wins. */
export function CelebrationOverlay({
  celebration,
  name,
  photo,
  onClose,
}: {
  celebration: C;
  name: string;
  photo?: string | null;
  onClose?: () => void;
}) {
  const win = celebration.kind === "win";
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-royal-950/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <Confetti fireKey={celebration.at} pieces={win ? 260 : 160} />
      <div className="relative w-full max-w-md animate-pop text-center" onClick={(e) => e.stopPropagation()}>
        {onClose && (
          <button type="button" onClick={onClose} className="absolute -top-2 right-0 rounded-full p-2 text-violet-200 hover:text-white" aria-label="Close">
            <X className="h-6 w-6" />
          </button>
        )}
        <div className="relative mx-auto mb-6 mt-16 w-fit">
          <div className="absolute inset-[-40px] rounded-full bg-[conic-gradient(from_0deg,transparent,rgba(248,212,107,0.35),transparent_30%)] animate-spin-slow" />
          <FaceBadge photo={photo} name={name} size={168} crown />
          <div className="absolute -bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-b from-gold-300 to-gold-600 px-4 py-1 text-xs font-black uppercase tracking-widest text-royal-950 shadow-lg">
            {win ? <Trophy className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            {win ? "Champion" : "Checkpoint"}
          </div>
        </div>
        <h2 className="text-3xl font-black gold-text sm:text-4xl">{win ? `Congratulations, ${name}!` : "Safe Haven Reached!"}</h2>
        <p className="mt-3 flex items-center justify-center gap-2 text-lg text-violet-100">
          <Sparkles className="h-5 w-5 text-gold-300" />
          {win ? "You win" : "Guaranteed reward"}: <span className="font-bold text-gold-300">{celebration.text}</span>
        </p>
      </div>
    </div>
  );
}
