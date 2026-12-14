"use client";

import { Check, Inbox, X } from "lucide-react";
import type { Suggestion } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D"];
const TIER_LABEL = ["", "Class 5", "Class 6–7", "Class 8", "Class 9", "Class 10"];

/** Host review queue for questions suggested by guests. */
export function SuggestionsModal({
  suggestions,
  onApprove,
  onReject,
  onClose,
}: {
  suggestions: Suggestion[];
  onApprove: (s: Suggestion) => void;
  onReject: (s: Suggestion) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[67] grid place-items-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm" onClick={onClose}>
      <div className="panel my-6 w-full max-w-2xl animate-pop rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-black gold-text">
            <Inbox className="h-5 w-5 text-gold-400" /> Suggested questions
          </h3>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-violet-200 hover:text-white" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mb-4 text-sm text-violet-200/80">
          Approved questions join your question pool on this device (credited to the friend who wrote them) and stay for future games.
        </p>
        {!suggestions.length && <p className="py-8 text-center text-violet-200/70">No suggestions waiting.</p>}
        <ul className="space-y-3">
          {suggestions.map((s) => (
            <li key={s.id} className="rounded-xl bg-royal-950/70 p-3">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-widest text-gold-400">
                <span>by {s.by}</span>
                <span>•</span>
                <span>{TIER_LABEL[s.question.tier]}</span>
                <span>•</span>
                <span>{s.question.category}</span>
              </div>
              <p className="font-bold">{s.question.q}</p>
              <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                {s.question.options.map((o, i) => (
                  <li key={i} className={i === s.question.answer ? "font-bold text-emerald-300" : "text-violet-100"}>
                    {LETTERS[i]}: {o} {i === s.question.answer && "✓"}
                  </li>
                ))}
              </ul>
              {s.question.fact && <p className="mt-1 text-xs text-violet-200/70">Fact: {s.question.fact}</p>}
              <div className="mt-3 flex justify-end gap-2">
                <button type="button" onClick={() => onReject(s)} className="btn-ghost flex items-center gap-1 rounded-full px-3 py-1.5 text-xs text-red-200">
                  <X className="h-3.5 w-3.5" /> Reject
                </button>
                <button type="button" onClick={() => onApprove(s)} className="btn-gold flex items-center gap-1 rounded-full px-3 py-1.5 text-xs">
                  <Check className="h-3.5 w-3.5" /> Approve
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
