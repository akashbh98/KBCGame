"use client";

import { AlarmClock, ChevronRight, Eye, EyeOff, Flag, Lock, LogOut, MapPin, Timer, Undo2, Users } from "lucide-react";
import { useState } from "react";
import { Countdown } from "./Countdown";
import { FaceBadge } from "./FaceBadge";
import { LifelineBar } from "./LifelineBar";
import { MoneyLadder, ProgressBar } from "./MoneyLadder";
import { QuestionBoard } from "./QuestionBoard";
import { prizeOnWalk } from "@/lib/rewards";
import type { GameState, Lifelines } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D"];

export interface HostControls {
  onSelect: (i: number) => void;
  onLifeline: (k: keyof Lifelines) => void;
  onReveal: () => void;
  onUnlock: () => void;
  onNext: () => void;
  onWalk: () => void;
  onShowResult: () => void;
  onForfeit: () => void;
  onTimer: (seconds: number) => void;
  onTimerExpire: () => void;
  onAskRoomEnd: () => void;
  onHint: (h: string) => void;
}

interface Props {
  state: GameState;
  photo?: string | null;
  offset?: number;
  host?: HostControls;
  /** Guest who is in the hot seat may lock answers from their phone. */
  onGuestLock?: (i: number) => void;
  isContestant?: boolean;
}

export function GameStage({ state, photo, offset = 0, host, onGuestLock, isContestant = false }: Props) {
  const q = state.q;
  const [peek, setPeek] = useState(false);
  const [confirm, setConfirm] = useState<number | null>(null);
  if (!q) return null;
  const { settings } = state;
  const wonLevel = q.status === "correct" ? q.level : q.level - 1;
  const lifelinesDisabled = q.status !== "open" || q.doubleDipActive || state.askRoom.active;
  const isLast = q.level === settings.levels - 1;
  const walkPrize = prizeOnWalk(q.status === "correct" ? q.level + 1 : q.level, settings.rewards);
  const compact = !host;

  const guestSelect =
    onGuestLock && isContestant && q.status === "open" && !state.askRoom.active ? (i: number) => setConfirm(i) : undefined;

  return (
    <div className="mx-auto grid w-full max-w-[1500px] gap-4 px-3 pb-6 lg:grid-cols-[1fr_300px] lg:gap-6 lg:px-6">
      <div className="min-w-0 space-y-4 sm:space-y-6">
        {/* Header strip */}
        <div className="panel flex flex-wrap items-center gap-3 rounded-2xl p-3 sm:gap-5 sm:p-4">
          <FaceBadge photo={photo} name={state.contestant?.name} size={compact ? 48 : 64} />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.25em] text-gold-400">In the Hot Seat</p>
            <p className="truncate text-lg font-black sm:text-2xl">{state.contestant?.name}</p>
            {state.contestant?.city && (
              <p className="flex items-center gap-1 truncate text-xs text-violet-200/80">
                <MapPin className="h-3 w-3" /> {state.contestant.city}
              </p>
            )}
          </div>
          <div className="hidden min-w-[160px] flex-1 sm:block">
            <p className="mb-1 text-right text-[10px] uppercase tracking-widest text-violet-200/70">
              Playing for <span className="font-bold text-gold-300">{settings.rewards[q.level]}</span>
            </p>
            <ProgressBar levels={settings.levels} current={q.level} safeHavens={settings.safeHavens} />
          </div>
          <Countdown
            total={state.timer.total}
            endsAt={state.timer.endsAt}
            remaining={state.timer.remaining}
            offset={offset}
            size={compact ? 60 : 84}
            tick={Boolean(host)}
            onExpire={host?.onTimerExpire}
          />
        </div>

        <LifelineBar
          lifelines={state.lifelines}
          disabled={lifelinesDisabled}
          doubleDipActive={q.doubleDipActive}
          onUse={host?.onLifeline}
          size={compact ? "sm" : "md"}
        />
        {q.doubleDipActive && (
          <p className="text-center text-sm font-bold text-gold-300 animate-pulse">
            Double Dip active — {q.wrongTries.length ? "last attempt!" : "two attempts on this question"}
          </p>
        )}

        {/* Ask the room */}
        {state.askRoom.active && (
          <div className="panel mx-auto flex max-w-3xl animate-rise flex-col items-center gap-3 rounded-2xl p-4 text-center sm:flex-row sm:text-left">
            <Countdown total={state.askRoom.total} endsAt={state.askRoom.endsAt} remaining={null} offset={offset} size={80} label="room" />
            <div className="flex-1 space-y-2">
              <p className="flex items-center justify-center gap-2 font-black text-gold-300 sm:justify-start">
                <Users className="h-5 w-5" /> Ask the Room — discuss out loud!
              </p>
              {host ? (
                <input
                  className="field text-sm"
                  placeholder="Optional host hint shown on all screens…"
                  value={state.askRoom.hint}
                  maxLength={140}
                  onChange={(e) => host.onHint(e.target.value)}
                />
              ) : state.askRoom.hint ? (
                <p className="rounded-lg bg-royal-900/80 px-3 py-2 text-sm">
                  <span className="font-bold text-gold-300">Host&apos;s hint: </span>
                  {state.askRoom.hint}
                </p>
              ) : null}
            </div>
            {host && (
              <button type="button" onClick={host.onAskRoomEnd} className="btn-gold rounded-full px-4 py-2 text-sm">
                Done
              </button>
            )}
          </div>
        )}

        <QuestionBoard q={q} onSelect={host ? host.onSelect : guestSelect} compact={compact} peek={Boolean(host) && peek} />

        {/* Time's up */}
        {state.timer.expired && q.status === "open" && (
          <div className="mx-auto flex max-w-3xl animate-pop flex-wrap items-center justify-center gap-3 rounded-2xl border border-red-400/60 bg-red-950/60 p-4">
            <AlarmClock className="h-6 w-6 text-red-300" />
            <span className="font-black text-red-200">Time&apos;s up!</span>
            {host && (
              <>
                <button type="button" onClick={host.onWalk} className="btn-ghost rounded-full px-3 py-1.5 text-sm">
                  Walk away{walkPrize ? ` with ${walkPrize}` : ""}
                </button>
                <button type="button" onClick={host.onForfeit} className="btn-ghost rounded-full px-3 py-1.5 text-sm">
                  Treat as wrong
                </button>
                <button type="button" onClick={() => host.onTimer(15)} className="btn-ghost rounded-full px-3 py-1.5 text-sm">
                  +15 seconds
                </button>
              </>
            )}
          </div>
        )}

        {/* Host control deck */}
        {host && (
          <div className="panel mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-2 rounded-2xl p-3">
            {q.status === "open" && (
              <>
                <span className="px-2 text-sm text-violet-200/80">Tap an option to lock the contestant&apos;s answer</span>
                <div className="flex items-center gap-1">
                  {[0, 1, 2, 3].map((i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => host.onSelect(i)}
                      disabled={q.eliminated.includes(i) || q.wrongTries.includes(i)}
                      className="btn-ghost flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold"
                    >
                      <Lock className="h-3 w-3" /> {LETTERS[i]}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={host.onWalk} className="btn-ghost flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm">
                  <LogOut className="h-4 w-4" /> Walk away{walkPrize ? ` (${walkPrize})` : ""}
                </button>
              </>
            )}
            {q.status === "locked" && (
              <>
                <span className="px-2 text-sm font-bold text-gold-300">
                  Locked: option {q.selected !== null ? LETTERS[q.selected] : ""} — final answer?
                </span>
                <button type="button" onClick={host.onUnlock} className="btn-ghost flex items-center gap-1.5 rounded-full px-3 py-2 text-sm">
                  <Undo2 className="h-4 w-4" /> Change
                </button>
                <button type="button" onClick={host.onReveal} className="btn-gold flex items-center gap-1.5 rounded-full px-5 py-2 text-sm">
                  <Flag className="h-4 w-4" /> Reveal answer
                </button>
              </>
            )}
            {q.status === "correct" && !isLast && (
              <>
                <span className="px-2 text-sm font-bold text-emerald-300">Correct! Won: {settings.rewards[q.level]}</span>
                <button type="button" onClick={host.onWalk} className="btn-ghost flex items-center gap-1.5 rounded-full px-3 py-2 text-sm">
                  <LogOut className="h-4 w-4" /> Take reward & quit
                </button>
                <button type="button" onClick={host.onNext} className="btn-gold flex items-center gap-1.5 rounded-full px-5 py-2 text-sm">
                  Next question <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
            {q.status === "wrong" && (
              <>
                <span className="px-2 text-sm font-bold text-red-300">
                  Wrong answer. Correct: {LETTERS[q.question.answer]} — {q.question.options[q.question.answer]}
                </span>
                <button type="button" onClick={host.onShowResult} className="btn-gold rounded-full px-5 py-2 text-sm">
                  See result
                </button>
              </>
            )}
            <div className="ml-auto flex items-center gap-1 border-l border-white/10 pl-2">
              <Timer className="h-4 w-4 text-gold-400" />
              {[30, 45, 0].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => host.onTimer(sec)}
                  disabled={q.status !== "open"}
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${state.timer.total === sec ? "btn-gold" : "btn-ghost"}`}
                  title="Change the timer for this question"
                >
                  {sec ? `${sec}s` : "∞"}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPeek((p) => !p)}
                className="btn-ghost rounded-full p-1.5"
                title="Presenter peek: show a tiny dot on the correct answer (host screen only)"
              >
                {peek ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}

        {/* Guest status line */}
        {!host && (
          <p className="text-center text-sm text-violet-200/80">
            {isContestant && q.status === "open"
              ? "You're in the Hot Seat — tap an option to lock your answer."
              : q.status === "locked"
                ? `Answer ${q.selected !== null ? LETTERS[q.selected] : ""} locked… waiting for the host.`
                : q.status === "correct"
                  ? "Correct answer! 🎉"
                  : q.status === "wrong"
                    ? "Oh no — that was wrong."
                    : "Watch the hot seat…"}
          </p>
        )}
      </div>

      <aside className={compact ? "order-last" : ""}>
        <MoneyLadder
          rewards={settings.rewards}
          levels={settings.levels}
          safeHavens={settings.safeHavens}
          current={q.level}
          won={wonLevel}
          compact={compact}
        />
      </aside>

      {confirm !== null && onGuestLock && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-6" onClick={() => setConfirm(null)}>
          <div className="panel w-full max-w-xs animate-pop rounded-2xl p-5 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-violet-200">Lock your final answer?</p>
            <p className="my-3 text-xl font-black text-gold-300">
              {LETTERS[confirm]}: {q.question.options[confirm]}
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost flex-1 rounded-full py-2" onClick={() => setConfirm(null)}>
                Wait
              </button>
              <button
                type="button"
                className="btn-gold flex-1 rounded-full py-2"
                onClick={() => {
                  onGuestLock(confirm);
                  setConfirm(null);
                }}
              >
                Lock it!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
