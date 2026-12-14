"use client";

import { Check, X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Confetti } from "./Confetti";
import { FaceBadge } from "./FaceBadge";
import { sfx } from "@/lib/sound";

/** Generic UPI-style "payment successful" animation used when the host distributes the reward. */
export function UpiOverlay({
  at,
  name,
  reward,
  photo,
  hostName,
  onClose,
}: {
  at: number;
  name: string;
  reward: string;
  photo?: string | null;
  hostName: string;
  onClose?: () => void;
}) {
  const ref = useMemo(() => `${String(at).slice(-6)}${(at % 9973).toString().padStart(4, "0")}`, [at]);
  const time = useMemo(() => new Date(at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }), [at]);

  useEffect(() => {
    const t = window.setTimeout(() => sfx().chime(), 450);
    return () => window.clearTimeout(t);
  }, [at]);

  return (
    <div className="fixed inset-0 z-[65] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <Confetti fireKey={`upi-${at}`} pieces={180} />
      <div
        className="relative w-full max-w-sm animate-pop overflow-hidden rounded-3xl bg-white text-slate-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {onClose && (
          <button type="button" onClick={onClose} className="absolute right-3 top-3 z-10 rounded-full p-1 text-white/80 hover:text-white" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        )}
        <div className="bg-gradient-to-b from-[#1a73e8] to-[#1558b0] px-6 pb-14 pt-10 text-center text-white">
          <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-white/15">
            <div className="grid h-20 w-20 animate-pop place-items-center rounded-full bg-white">
              <svg viewBox="0 0 40 40" className="h-12 w-12">
                <path d="M10 21 l7 7 l14 -15" fill="none" stroke="#1a73e8" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" className="check-path" />
              </svg>
            </div>
          </div>
          <p className="mt-4 text-sm font-medium uppercase tracking-widest text-white/80">Payment successful</p>
          <p className="mt-1 text-2xl font-black leading-tight">{reward}</p>
        </div>
        <div className="-mt-10 px-5 pb-6">
          <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-lg ring-1 ring-slate-100">
            <FaceBadge photo={photo} name={name} size={52} />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500">Paid to</p>
              <p className="truncate font-bold">{name}</p>
              <p className="text-xs text-slate-500">from {hostName}</p>
            </div>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-500 text-white">
              <Check className="h-4 w-4" />
            </span>
          </div>
          <dl className="mt-4 space-y-1.5 text-xs text-slate-500">
            <div className="flex justify-between">
              <dt>Quiz UPI Ref. No.</dt>
              <dd className="font-mono text-slate-700">{ref}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Date & time</dt>
              <dd className="text-slate-700">{time}</dd>
            </div>
          </dl>
          <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-700">
            🎉 Reward unlocked — collect it from your host!
          </p>
        </div>
      </div>
    </div>
  );
}
