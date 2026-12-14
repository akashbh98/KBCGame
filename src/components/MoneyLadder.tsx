import { ShieldCheck } from "lucide-react";

interface Props {
  rewards: string[];
  levels: number;
  safeHavens: number[];
  /** 0-based index of the current question; -1 before start. */
  current: number;
  /** Highest level already won (0-based) or -1. */
  won: number;
  compact?: boolean;
}

export function MoneyLadder({ rewards, levels, safeHavens, current, won, compact = false }: Props) {
  const rows = Array.from({ length: levels }, (_, i) => levels - 1 - i);
  return (
    <div className={`panel rounded-2xl ${compact ? "p-2" : "p-3"}`}>
      <div className="mb-2 flex items-center justify-between px-2 text-[10px] uppercase tracking-[0.25em] text-gold-400/80">
        <span>Reward Ladder</span>
        <span className="flex items-center gap-1">
          <ShieldCheck className="h-3 w-3" /> Safe
        </span>
      </div>
      <ol className="space-y-0.5">
        {rows.map((lvl) => {
          const isCurrent = lvl === current;
          const isWon = lvl <= won;
          const safe = safeHavens.includes(lvl);
          return (
            <li
              key={lvl}
              className={`flex items-center gap-2 rounded-md px-2 ${compact ? "py-0.5 text-[11px]" : "py-1 text-xs sm:text-sm"} transition-all duration-300 ${
                isCurrent
                  ? "scale-[1.03] bg-gradient-to-r from-gold-500 to-gold-300 font-bold text-royal-950 shadow-[0_0_18px_rgba(233,183,59,0.6)]"
                  : isWon
                    ? "text-emerald-300"
                    : safe
                      ? "text-white"
                      : "text-gold-400/90"
              }`}
            >
              <span className="w-6 text-right tabular-nums opacity-80">{lvl + 1}</span>
              <span className={`${isCurrent ? "text-royal-950" : "text-gold-500"}`}>◆</span>
              <span className={`flex-1 truncate ${safe && !isCurrent ? "font-bold" : ""}`} title={rewards[lvl]}>
                {rewards[lvl] || `Level ${lvl + 1}`}
              </span>
              {safe && <ShieldCheck className={`h-3.5 w-3.5 shrink-0 ${isCurrent ? "text-royal-950" : "text-gold-300"}`} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ProgressBar({ levels, current, safeHavens }: { levels: number; current: number; safeHavens: number[] }) {
  return (
    <div className="flex w-full items-center gap-1">
      {Array.from({ length: levels }, (_, i) => (
        <div
          key={i}
          className={`h-2 flex-1 rounded-full transition-colors duration-500 ${
            i < current ? "bg-emerald-400" : i === current ? "bg-gold-400 animate-pulse" : "bg-white/15"
          } ${safeHavens.includes(i) ? "ring-2 ring-gold-300/70" : ""}`}
        />
      ))}
    </div>
  );
}
