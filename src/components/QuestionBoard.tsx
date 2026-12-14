"use client";

import { MapPin } from "lucide-react";
import type { QState } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D"];

interface Props {
  q: QState;
  onSelect?: (i: number) => void;
  compact?: boolean;
  /** Shows a small marker on the correct answer for the host only (presenter peek). */
  peek?: boolean;
}

export function QuestionBoard({ q, onSelect, compact = false, peek = false }: Props) {
  const revealed = q.status === "correct" || q.status === "wrong";
  const answer = q.question.answer;

  return (
    <div className={`w-full ${compact ? "space-y-3" : "space-y-5"}`}>
      <div className="hex-line">
        <div className="hex hex-frame mx-auto max-w-5xl">
          <div className={`hex hex-inner text-center ${compact ? "px-8 py-4" : "px-10 py-6 sm:px-16 sm:py-8"}`}>
            <div className="mb-2 flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.25em] text-gold-400/80 sm:text-xs">
              <span>Question {q.level + 1}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                {q.question.category === "Local" && <MapPin className="h-3 w-3" />}
                {q.question.category}
              </span>
              {q.question.by && (
                <>
                  <span>•</span>
                  <span className="normal-case tracking-normal text-violet-200">✍️ by {q.question.by}</span>
                </>
              )}
            </div>
            <p className={`font-bold leading-snug ${compact ? "text-base sm:text-lg" : "text-lg sm:text-2xl lg:text-3xl"}`}>
              {q.question.q}
            </p>
          </div>
        </div>
      </div>

      <div className={`mx-auto grid max-w-5xl grid-cols-1 gap-3 md:grid-cols-2 ${compact ? "" : "md:gap-x-6 md:gap-y-4"}`}>
        {q.question.options.map((opt, i) => {
          const gone = q.eliminated.includes(i);
          const triedWrong = q.wrongTries.includes(i);
          let cls = "";
          if (gone) cls = "opt-gone";
          else if (revealed && i === answer) cls = "opt-correct";
          else if (revealed && i === q.selected && q.status === "wrong") cls = "opt-wrong";
          else if (triedWrong) cls = "opt-wrong opacity-60";
          else if (q.selected === i) cls = "opt-locked";
          const blink = revealed && i === answer ? "animate-[blink_0.35s_steps(2,start)_4]" : "";
          const clickable = Boolean(onSelect) && !gone && !triedWrong && (q.status === "open" || q.status === "locked");
          return (
            <div key={i} className={`hex-line ${cls}`}>
              <button
                type="button"
                disabled={!clickable}
                onClick={() => onSelect?.(i)}
                className={`hex hex-frame block w-full text-left transition-transform duration-200 ${clickable ? "cursor-pointer hover:scale-[1.02]" : "cursor-default"} ${blink}`}
              >
                <span className={`hex hex-inner flex items-center gap-3 ${compact ? "px-8 py-3" : "px-10 py-4 sm:py-5"}`}>
                  <span className="font-black text-gold-400 [.opt-locked_&]:text-royal-950">{LETTERS[i]}:</span>
                  <span className={`flex-1 font-semibold ${compact ? "text-sm sm:text-base" : "text-base sm:text-xl"}`}>
                    {gone ? "" : opt}
                  </span>
                  {peek && !revealed && i === answer && !gone && (
                    <span className="h-2 w-2 rounded-full bg-emerald-400/70" title="Correct answer (host only)" />
                  )}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {revealed && q.question.fact && (
        <p className="mx-auto max-w-3xl animate-rise rounded-xl border border-gold-500/30 bg-royal-900/70 px-4 py-2 text-center text-sm text-violet-100">
          <span className="font-bold text-gold-300">Did you know? </span>
          {q.question.fact}
        </p>
      )}
    </div>
  );
}
