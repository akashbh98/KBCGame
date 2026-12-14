"use client";

import { FileText, Home, RotateCcw, Send, Zap } from "lucide-react";
import { FaceBadge } from "./FaceBadge";
import type { GameState } from "@/lib/types";

interface Props {
  state: GameState;
  photo?: string | null;
  /** Host actions; omitted on guest screens. */
  onDistribute?: () => void;
  onCheque?: () => void;
  onLobby?: () => void;
  onNewFFF?: () => void;
}

export function EndScreen({ state, photo, onDistribute, onCheque, onLobby, onNewFFF }: Props) {
  const o = state.outcome;
  const name = state.contestant?.name ?? "Contestant";
  if (!o) return null;
  const hasPrize = Boolean(o.prize);
  const headline =
    o.kind === "won" ? "Champion of the Night!" : o.kind === "walked" ? "A wise walk away!" : hasPrize ? "Saved by the Safe Haven!" : "Game Over";
  const sub =
    o.kind === "won"
      ? `${name} answered all ${state.settings.levels} questions!`
      : o.kind === "walked"
        ? `${name} walked away after ${o.levelReached} correct answer${o.levelReached === 1 ? "" : "s"}.`
        : `${name} answered ${o.levelReached} question${o.levelReached === 1 ? "" : "s"} correctly.`;

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-8 text-center">
      <div className="mt-10">
        <FaceBadge photo={photo} name={name} size={150} crown={hasPrize} />
      </div>
      <h1 className="mt-6 text-4xl font-black gold-text sm:text-5xl">{headline}</h1>
      <p className="mt-2 text-violet-100">{sub}</p>
      <div className="panel mt-6 w-full rounded-2xl p-5">
        <p className="text-xs uppercase tracking-[0.3em] text-gold-400">{hasPrize ? "Reward won" : "Reward"}</p>
        <p className="mt-1 text-2xl font-black sm:text-3xl">{hasPrize ? o.prize : "Better luck next time!"}</p>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {hasPrize && onDistribute && (
          <button type="button" onClick={onDistribute} className="btn-gold flex items-center gap-2 rounded-full px-5 py-3">
            <Send className="h-4 w-4" /> Distribute reward
          </button>
        )}
        {hasPrize && onCheque && (
          <button type="button" onClick={onCheque} className="btn-ghost flex items-center gap-2 rounded-full px-5 py-3">
            <FileText className="h-4 w-4" /> {onLobby ? "Generate cheque" : "Get my cheque"}
          </button>
        )}
        {onNewFFF && (
          <button type="button" onClick={onNewFFF} className="btn-ghost flex items-center gap-2 rounded-full px-5 py-3">
            <Zap className="h-4 w-4" /> Next Fastest Finger round
          </button>
        )}
        {onLobby && (
          <button type="button" onClick={onLobby} className="btn-ghost flex items-center gap-2 rounded-full px-5 py-3">
            {onNewFFF ? <Home className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />} {onNewFFF ? "Back to lobby" : "New contestant"}
          </button>
        )}
      </div>
    </div>
  );
}
