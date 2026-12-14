"use client";

import { Check, Crown, Delete, Timer, X, Zap } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Confetti } from "./Confetti";
import { Countdown } from "./Countdown";
import { FaceBadge } from "./FaceBadge";
import { formatMs } from "@/lib/client";
import { sfx } from "@/lib/sound";
import type { FFFAnswer, FFFResult, FFFState, Player } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D"];

/* ------------------------------ Host live view ------------------------------ */

export function FFFHostView({
  fff,
  live,
  players,
  photos,
  onFinish,
  offset = 0,
}: {
  fff: FFFState;
  live: FFFResult[];
  players: Player[];
  photos: Record<string, string>;
  onFinish: () => void;
  offset?: number;
}) {
  const total = fff.questions.length * fff.perQuestionSec + 5;
  const byId = new Map(live.map((r) => [r.playerId, r]));
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-10">
      <div className="text-center">
        <p className="flex items-center justify-center gap-2 text-sm uppercase tracking-[0.35em] text-gold-400">
          <Zap className="h-4 w-4" /> Round {fff.round}
        </p>
        <h1 className="text-4xl font-black gold-text sm:text-5xl">Fastest Finger First</h1>
        <p className="mt-1 text-violet-200/80">Contestants are ordering answers on their phones — fastest accurate player takes the Hot Seat!</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {fff.questions.map((q, i) => (
            <div key={q.id} className="panel rounded-2xl p-4">
              <p className="mb-2 text-xs uppercase tracking-widest text-gold-400">Question {i + 1}</p>
              <p className="font-bold sm:text-lg">{q.q}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {q.items.map((it, j) => (
                  <div key={j} className="hex hex-frame">
                    <div className="hex hex-inner px-6 py-2 text-sm">
                      <span className="font-black text-gold-400">{LETTERS[j]}:</span> {it}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="panel space-y-4 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-widest text-gold-400">Live board</span>
            <Countdown total={total} endsAt={fff.startedAt + total * 1000} remaining={null} offset={offset} size={64} tick />
          </div>
          <ul className="space-y-2">
            {players.map((p) => {
              const r = byId.get(p.id);
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-xl bg-royal-950/60 p-2">
                  <FaceBadge photo={photos[p.id]} name={p.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{p.name}</p>
                    <div className="flex gap-1.5 text-[11px] tabular-nums text-violet-200/80">
                      {fff.questions.map((_, i) => (
                        <span key={i} className={`rounded px-1.5 ${r?.perQ[i] && i < (r?.perQ.length ?? 0) && r.perQ[i].order ? "bg-royal-700" : "bg-white/5"}`}>
                          {r && r.perQ[i]?.order ? formatMs(r.perQ[i].ms) : "…"}
                        </span>
                      ))}
                    </div>
                  </div>
                  {r?.done ? <Check className="h-5 w-5 text-emerald-400" /> : <Timer className="h-4 w-4 animate-pulse text-gold-400" />}
                </li>
              );
            })}
            {!players.length && <li className="text-sm text-violet-200/70">No contestants connected.</li>}
          </ul>
          <button type="button" onClick={onFinish} className="btn-gold w-full rounded-full py-3">
            Reveal results
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Results ------------------------------ */

export function FFFResultsView({
  fff,
  results,
  photos,
  winnerId,
  meId,
  onStart,
  onRerun,
  onBack,
  excluded = [],
}: {
  fff: FFFState;
  results: FFFResult[];
  photos: Record<string, string>;
  winnerId: string | null;
  meId?: string;
  onStart?: (playerId: string) => void;
  onRerun?: () => void;
  onBack?: () => void;
  excluded?: string[];
}) {
  const winner = results.find((r) => r.playerId === winnerId);
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-10">
      {winner && <Confetti fireKey={`fff-${fff.round}-${winner.playerId}`} />}
      <div className="text-center">
        <p className="text-sm uppercase tracking-[0.35em] text-gold-400">Fastest Finger First • Round {fff.round}</p>
        <h1 className="text-3xl font-black gold-text sm:text-4xl">Results</h1>
      </div>

      {winner ? (
        <div className="panel mx-auto flex max-w-xl animate-pop flex-col items-center gap-3 rounded-3xl p-6 pt-14 text-center">
          <FaceBadge photo={photos[winner.playerId]} name={winner.name} size={120} crown />
          <p className="text-xs uppercase tracking-[0.3em] text-gold-400">Fastest accurate player</p>
          <p className="text-3xl font-black">{winner.name}</p>
          <p className="text-violet-200">
            {winner.city && `${winner.city} • `}
            {winner.correct}/{fff.questions.length} correct in {formatMs(winner.totalMs)}
          </p>
          {meId === winner.playerId && <p className="font-bold text-gold-300 animate-pulse">That&apos;s you! Head to the Hot Seat 🎉</p>}
          {onStart && (
            <button type="button" onClick={() => onStart(winner.playerId)} className="btn-gold mt-2 rounded-full px-6 py-3">
              Send {winner.name} to the Hot Seat
            </button>
          )}
        </div>
      ) : (
        <p className="panel mx-auto max-w-xl rounded-2xl p-5 text-center text-violet-100">
          Nobody got an order right this time. Run another round!
        </p>
      )}

      <div className="panel overflow-x-auto rounded-2xl p-3">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-widest text-gold-400">
              <th className="p-2">#</th>
              <th className="p-2">Player</th>
              {fff.questions.map((q, i) => (
                <th key={q.id} className="p-2">
                  Q{i + 1} <span className="font-mono text-violet-200/70">{q.answer}</span>
                </th>
              ))}
              <th className="p-2">Total</th>
              {onStart && <th className="p-2" />}
            </tr>
          </thead>
          <tbody>
            {results.map((r, idx) => (
              <tr key={r.playerId} className={`border-t border-white/5 ${r.playerId === winnerId ? "bg-gold-500/10" : ""} ${r.playerId === meId ? "outline outline-1 outline-gold-400/50" : ""}`}>
                <td className="p-2 font-bold text-gold-300">{idx + 1}</td>
                <td className="p-2">
                  <div className="flex items-center gap-2">
                    <FaceBadge photo={photos[r.playerId]} name={r.name} size={28} />
                    <span className="font-semibold">{r.name}</span>
                    {r.playerId === winnerId && <Crown className="h-4 w-4 text-gold-400" />}
                    {excluded.includes(r.playerId) && <span className="text-[10px] text-violet-300/70">(played)</span>}
                  </div>
                </td>
                {r.perQ.map((a, i) => (
                  <td key={i} className="p-2 tabular-nums">
                    <span className={`inline-flex items-center gap-1 ${a.correct ? "text-emerald-300" : "text-red-300"}`}>
                      {a.correct ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                      <span className="font-mono">{a.order || "—"}</span>
                    </span>
                    <span className="block text-[11px] text-violet-200/70">{formatMs(a.ms)}</span>
                  </td>
                ))}
                <td className="p-2 font-bold tabular-nums">
                  {r.correct}✓ • {formatMs(r.totalMs)}
                </td>
                {onStart && (
                  <td className="p-2">
                    <button type="button" onClick={() => onStart(r.playerId)} className="btn-ghost rounded-full px-2.5 py-1 text-xs">
                      Hot Seat
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!results.length && <p className="p-4 text-center text-violet-200/70">No answers were received.</p>}
      </div>

      {(onRerun || onBack) && (
        <div className="flex justify-center gap-3">
          {onRerun && (
            <button type="button" onClick={onRerun} className="btn-ghost flex items-center gap-2 rounded-full px-5 py-2.5">
              <Zap className="h-4 w-4" /> Run another round
            </button>
          )}
          {onBack && (
            <button type="button" onClick={onBack} className="btn-ghost rounded-full px-5 py-2.5">
              Back to lobby
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Winner = best result with at least one correct order who hasn't already played. */
export function pickFFFWinner(results: FFFResult[], excluded: string[]): string | null {
  const eligible = results.find((r) => r.correct > 0 && !excluded.includes(r.playerId));
  return eligible?.playerId ?? null;
}

/* ------------------------------ Guest answering ------------------------------ */

export function FFFPlayer({
  fff,
  onProgress,
}: {
  fff: FFFState;
  onProgress: (answers: FFFAnswer[], done: boolean) => void;
}) {
  const [index, setIndex] = useState(0);
  const [order, setOrder] = useState<number[]>([]);
  const [answers, setAnswers] = useState<FFFAnswer[]>([]);
  const [msLeft, setMsLeft] = useState(fff.perQuestionSec * 1000);
  const startRef = useRef(0);

  const q = fff.questions[index];
  const done = index >= fff.questions.length;

  const commit = (finalOrder: number[], timedOut = false) => {
    const ms = timedOut ? fff.perQuestionSec * 1000 : Math.round(performance.now() - startRef.current);
    const next = [...answers, { order: finalOrder.map((i) => LETTERS[i]).join(""), ms }];
    setAnswers(next);
    setOrder([]);
    setMsLeft(fff.perQuestionSec * 1000);
    onProgress(next, next.length >= fff.questions.length);
    sfx().lock();
    setIndex((i) => i + 1);
  };

  const onTimeout = useEffectEvent(() => commit([], true));

  // Start the stopwatch the moment each question is shown; enforce the per-question limit.
  useEffect(() => {
    if (done) return;
    startRef.current = performance.now();
    const id = window.setInterval(() => {
      const left = fff.perQuestionSec * 1000 - (performance.now() - startRef.current);
      setMsLeft(Math.max(0, left));
      if (left <= 0) {
        window.clearInterval(id);
        onTimeout();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [index, done, fff.perQuestionSec]);

  if (done) {
    return (
      <div className="panel mx-auto max-w-md animate-pop rounded-2xl p-6 text-center">
        <Check className="mx-auto h-12 w-12 text-emerald-400" />
        <p className="mt-2 text-xl font-black">All answers locked!</p>
        <p className="mt-1 text-violet-200/80">
          Total time: <span className="font-bold text-gold-300">{formatMs(answers.reduce((a, b) => a + b.ms, 0))}</span>
        </p>
        <p className="mt-3 text-sm text-violet-200/70">Waiting for the host to reveal results…</p>
      </div>
    );
  }

  const tap = (i: number) => {
    if (order.includes(i)) return;
    sfx().tick();
    const next = [...order, i];
    if (next.length === 4) commit(next);
    else setOrder(next);
  };

  return (
    <div className="mx-auto max-w-md space-y-4 px-1">
      <div className="flex items-center justify-between text-xs uppercase tracking-widest text-gold-400">
        <span>
          Fastest Finger • {index + 1}/{fff.questions.length}
        </span>
        <span className={`tabular-nums ${msLeft < 5000 ? "text-red-400" : ""}`}>{(msLeft / 1000).toFixed(1)}s</span>
      </div>
      <div className="hex hex-frame">
        <div className="hex hex-inner px-8 py-4 text-center font-bold">{q.q}</div>
      </div>
      <div className="flex justify-center gap-2">
        {[0, 1, 2, 3].map((slot) => (
          <div
            key={slot}
            className={`grid h-12 w-12 place-items-center rounded-xl border-2 text-xl font-black ${
              order[slot] !== undefined ? "border-gold-400 bg-gold-500 text-royal-950" : "border-dashed border-gold-500/40 text-gold-500/40"
            }`}
          >
            {order[slot] !== undefined ? LETTERS[order[slot]] : slot + 1}
          </div>
        ))}
      </div>
      <div className="grid gap-3">
        {q.items.map((it, i) => (
          <button
            key={i}
            type="button"
            onClick={() => tap(i)}
            disabled={order.includes(i)}
            className={`hex hex-frame block w-full text-left transition-all active:scale-95 ${order.includes(i) ? "opacity-30" : ""}`}
          >
            <span className="hex hex-inner flex items-center gap-3 px-8 py-4 text-lg">
              <span className="font-black text-gold-400">{LETTERS[i]}</span> {it}
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setOrder([])}
        disabled={!order.length}
        className="btn-ghost mx-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm"
      >
        <Delete className="h-4 w-4" /> Clear
      </button>
      <p className="text-center text-xs text-violet-200/60">Tap all four in the correct order — your answer locks on the 4th tap.</p>
    </div>
  );
}
