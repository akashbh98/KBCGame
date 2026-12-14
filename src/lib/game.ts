import { pickFFF, pickQuestion } from "./questions";
import { defaultRewards, defaultSafeHavens, prizeOnWalk, prizeOnWrong } from "./rewards";
import type {
  Contestant,
  FFFResult,
  FFFSubmission,
  GameState,
  Mode,
  Player,
  Question,
  Settings,
  TimerSetting,
} from "./types";

/** What the question engine needs from the host device: custom questions + history of shown ids. */
export interface QuestionCtx {
  custom: Question[];
  seen: string[];
}

export const FFF_COUNT = 3;
export const FFF_SECONDS_PER_Q = 25;

export function defaultSettings(): Settings {
  return {
    levels: 15,
    region: "general",
    timer: "auto",
    askRoomSeconds: 30,
    rewards: defaultRewards(15),
    safeHavens: defaultSafeHavens(15),
    hostName: "Quiz Master",
  };
}

export function initialState(code: string, mode: Mode, settings?: Settings): GameState {
  return {
    v: 1,
    code,
    mode,
    phase: "lobby",
    settings: settings ?? defaultSettings(),
    contestant: null,
    q: null,
    usedIds: [],
    lifelines: { fifty: false, flip: false, doubleDip: false, askRoom: false },
    timer: { total: 0, endsAt: null, remaining: null, expired: false },
    askRoom: { active: false, total: 30, endsAt: null, hint: "" },
    fff: null,
    fffResults: null,
    pastContestants: [],
    outcome: null,
    celebration: null,
    publishedAt: 0,
    clockSkew: 0,
  };
}

const bump = (s: GameState): GameState => ({ ...s, v: s.v + 1 });

export function timerSecondsFor(setting: TimerSetting, level: number, levels: number): number {
  if (setting === "off") return 0;
  if (setting === "30") return 30;
  if (setting === "45") return 45;
  // auto: strict 30s early, 45s mid-game, untimed "dramatic pause" for the final third.
  const third = levels / 3;
  if (level < third) return 30;
  if (level < third * 2) return 45;
  return 0;
}

function freshTimer(total: number) {
  return { total, endsAt: total ? Date.now() + total * 1000 : null, remaining: null, expired: false };
}

function withQuestion(s: GameState, question: Question, level: number): GameState {
  return {
    ...s,
    q: { question, level, selected: null, status: "open", eliminated: [], wrongTries: [], doubleDipActive: false },
    usedIds: s.usedIds.includes(question.id) ? s.usedIds : [...s.usedIds, question.id],
    timer: freshTimer(timerSecondsFor(s.settings.timer, level, s.settings.levels)),
    askRoom: { ...s.askRoom, active: false, endsAt: null, hint: "" },
    celebration: null,
  };
}

export function startGame(s: GameState, contestant: Contestant, ctx: QuestionCtx): GameState {
  const base: GameState = {
    ...s,
    phase: "playing",
    contestant,
    lifelines: { fifty: false, flip: false, doubleDip: false, askRoom: false },
    outcome: null,
    pastContestants: s.pastContestants.includes(contestant.id) ? s.pastContestants : [...s.pastContestants, contestant.id],
  };
  const q = pickQuestion({ level: 0, totalLevels: s.settings.levels, region: s.settings.region, used: s.usedIds, ...ctx });
  return bump(withQuestion(base, q, 0));
}

export function nextQuestion(s: GameState, ctx: QuestionCtx): GameState {
  if (!s.q) return s;
  const level = s.q.level + 1;
  if (level >= s.settings.levels) return s;
  const q = pickQuestion({ level, totalLevels: s.settings.levels, region: s.settings.region, used: s.usedIds, ...ctx });
  return bump(withQuestion(s, q, level));
}

export function selectOption(s: GameState, option: number): GameState {
  if (!s.q || (s.q.status !== "open" && s.q.status !== "locked")) return s;
  if (s.q.eliminated.includes(option) || s.q.wrongTries.includes(option)) return s;
  return bump({ ...s, q: { ...s.q, selected: option, status: "locked" }, timer: pauseTimer(s.timer) });
}

export function unlock(s: GameState): GameState {
  if (!s.q || s.q.status !== "locked") return s;
  return bump({ ...s, q: { ...s.q, selected: null, status: "open" }, timer: resumeTimer(s.timer) });
}

export type RevealResult = "correct" | "wrong" | "retry" | "win" | null;

export function reveal(s: GameState): { state: GameState; result: RevealResult; checkpoint: boolean } {
  const q = s.q;
  if (!q || q.status !== "locked" || q.selected === null) return { state: s, result: null, checkpoint: false };
  const { settings } = s;
  if (q.selected === q.question.answer) {
    const isLast = q.level === settings.levels - 1;
    const checkpoint = settings.safeHavens.includes(q.level);
    const reward = settings.rewards[q.level];
    let next: GameState = { ...s, q: { ...q, status: "correct" }, timer: pauseTimer(s.timer) };
    if (isLast) {
      next = {
        ...next,
        phase: "ended",
        outcome: { kind: "won", prize: reward, levelReached: q.level + 1 },
        celebration: { kind: "win", at: Date.now(), text: reward },
      };
    } else if (checkpoint) {
      next = { ...next, celebration: { kind: "checkpoint", at: Date.now(), text: reward } };
    }
    return { state: bump(next), result: isLast ? "win" : "correct", checkpoint };
  }
  if (q.doubleDipActive && q.wrongTries.length === 0) {
    return {
      state: bump({
        ...s,
        q: { ...q, status: "open", selected: null, wrongTries: [q.selected] },
        timer: resumeTimer(s.timer),
      }),
      result: "retry",
      checkpoint: false,
    };
  }
  const prize = prizeOnWrong(q.level, settings.rewards, settings.safeHavens);
  return {
    state: bump({
      ...s,
      q: { ...q, status: "wrong" },
      timer: pauseTimer(s.timer),
      outcome: { kind: "lost", prize: prize ?? "", levelReached: q.level },
    }),
    result: "wrong",
    checkpoint: false,
  };
}

/** Time ran out and the host rules it as a wrong answer. */
export function forfeit(s: GameState): GameState {
  if (!s.q) return s;
  const prize = prizeOnWrong(s.q.level, s.settings.rewards, s.settings.safeHavens);
  return bump({
    ...s,
    q: { ...s.q, status: "wrong", selected: null },
    askRoom: { ...s.askRoom, active: false, endsAt: null },
    outcome: { kind: "lost", prize: prize ?? "", levelReached: s.q.level },
  });
}

export function endAfterWrong(s: GameState): GameState {
  return bump({ ...s, phase: "ended" });
}

export function walkAway(s: GameState): GameState {
  if (!s.q) return s;
  const level = s.q.status === "correct" ? s.q.level + 1 : s.q.level;
  const prize = prizeOnWalk(level, s.settings.rewards);
  return bump({
    ...s,
    phase: "ended",
    timer: pauseTimer(s.timer),
    outcome: { kind: "walked", prize: prize ?? "", levelReached: level },
    celebration: prize ? { kind: "win", at: Date.now(), text: prize } : null,
  });
}

/* ------------------------------ lifelines ------------------------------ */

const lifelinesLocked = (s: GameState) => !s.q || s.q.status !== "open" || s.q.doubleDipActive;

export function fiftyFifty(s: GameState): GameState {
  if (lifelinesLocked(s) || s.lifelines.fifty || !s.q) return s;
  const wrong = [0, 1, 2, 3].filter((i) => i !== s.q!.question.answer).sort(() => Math.random() - 0.5);
  return bump({ ...s, lifelines: { ...s.lifelines, fifty: true }, q: { ...s.q, eliminated: wrong.slice(0, 2) } });
}

export function flipQuestion(s: GameState, ctx: QuestionCtx): GameState {
  if (lifelinesLocked(s) || s.lifelines.flip || !s.q) return s;
  const cur = s.q.question;
  const q = pickQuestion({
    level: s.q.level,
    totalLevels: s.settings.levels,
    region: s.settings.region,
    used: s.usedIds,
    ...ctx,
    excludeId: cur.id,
    preferRegional: Boolean(cur.region),
  });
  return bump(withQuestion({ ...s, lifelines: { ...s.lifelines, flip: true } }, q, s.q.level));
}

export function doubleDip(s: GameState): GameState {
  if (lifelinesLocked(s) || s.lifelines.doubleDip || !s.q) return s;
  return bump({ ...s, lifelines: { ...s.lifelines, doubleDip: true }, q: { ...s.q, doubleDipActive: true } });
}

export function startAskRoom(s: GameState, seconds: number): GameState {
  if (lifelinesLocked(s) || s.lifelines.askRoom) return s;
  return bump({
    ...s,
    lifelines: { ...s.lifelines, askRoom: true },
    askRoom: { active: true, total: seconds, endsAt: seconds ? Date.now() + seconds * 1000 : null, hint: "" },
    timer: pauseTimer(s.timer),
  });
}

export function setHint(s: GameState, hint: string): GameState {
  return bump({ ...s, askRoom: { ...s.askRoom, hint } });
}

export function endAskRoom(s: GameState): GameState {
  if (!s.askRoom.active) return s;
  return bump({ ...s, askRoom: { ...s.askRoom, active: false, endsAt: null }, timer: resumeTimer(s.timer) });
}

/* ------------------------------ timer ------------------------------ */

function pauseTimer(t: GameState["timer"]): GameState["timer"] {
  if (!t.total || t.endsAt === null) return t;
  return { ...t, remaining: Math.max(0, t.endsAt - Date.now()), endsAt: null };
}

function resumeTimer(t: GameState["timer"]): GameState["timer"] {
  if (!t.total || t.remaining === null || t.expired) return t;
  return { ...t, endsAt: Date.now() + t.remaining, remaining: null };
}

export function setTimerMode(s: GameState, total: number): GameState {
  if (!s.q) return s;
  const running = s.q.status === "open" && !s.askRoom.active;
  const t = { total, endsAt: null as number | null, remaining: null as number | null, expired: false };
  if (total) {
    if (running) t.endsAt = Date.now() + total * 1000;
    else t.remaining = total * 1000;
  }
  return bump({ ...s, timer: t });
}

export function expireTimer(s: GameState): GameState {
  if (s.timer.expired) return s;
  return bump({ ...s, timer: { ...s.timer, expired: true, endsAt: null, remaining: 0 } });
}

/* ------------------------------ FFF ------------------------------ */

export function startFFF(s: GameState, usedFFF: string[], seenFFF: string[] = []): GameState {
  return bump({
    ...s,
    phase: "fff",
    fff: {
      round: (s.fff?.round ?? 0) + 1,
      questions: pickFFF(FFF_COUNT, usedFFF, seenFFF),
      startedAt: Date.now(),
      perQuestionSec: FFF_SECONDS_PER_Q,
    },
    fffResults: null,
    q: null,
    outcome: null,
    celebration: null,
  });
}

export function computeFFFResults(s: GameState, players: Player[], answers: Record<string, FFFSubmission>): FFFResult[] {
  if (!s.fff) return [];
  const fff = s.fff;
  const out: FFFResult[] = [];
  for (const p of players) {
    const sub = answers[p.id];
    if (!sub || sub.round !== fff.round) continue;
    const perQ = fff.questions.map((q, i) => {
      const a = sub.answers[i];
      return a ? { ...a, correct: a.order === q.answer } : { order: "", ms: fff.perQuestionSec * 1000, correct: false };
    });
    out.push({
      playerId: p.id,
      name: p.name,
      city: p.city,
      correct: perQ.filter((x) => x.correct).length,
      totalMs: perQ.reduce((a, b) => a + b.ms, 0),
      perQ,
      done: sub.done,
    });
  }
  return out.sort((a, b) => b.correct - a.correct || a.totalMs - b.totalMs);
}

export function finishFFF(s: GameState, results: FFFResult[]): GameState {
  return bump({ ...s, phase: "fff-results", fffResults: results, celebration: null });
}

export function backToLobby(s: GameState): GameState {
  return bump({
    ...s,
    phase: "lobby",
    q: null,
    contestant: null,
    outcome: null,
    celebration: null,
    fffResults: null,
    timer: { total: 0, endsAt: null, remaining: null, expired: false },
    askRoom: { active: false, total: 30, endsAt: null, hint: "" },
  });
}

export function celebrate(s: GameState, kind: "payout" | "checkpoint" | "win", text: string): GameState {
  return bump({ ...s, celebration: { kind, at: Date.now(), text } });
}

export function clearCelebration(s: GameState): GameState {
  return s.celebration ? bump({ ...s, celebration: null }) : s;
}

/** Strip secrets (correct answers) before sending state to guests. */
export function sanitize(s: GameState): GameState {
  const revealed = s.q && (s.q.status === "correct" || s.q.status === "wrong");
  return {
    ...s,
    contestant: s.contestant ? { ...s.contestant, photo: undefined } : null,
    q: s.q ? { ...s.q, question: { ...s.q.question, answer: revealed ? s.q.question.answer : -1 } } : null,
    fff: s.fff
      ? {
          ...s.fff,
          questions: s.fff.questions.map((q) => ({ ...q, answer: s.phase === "fff-results" ? q.answer : "" })),
        }
      : null,
  };
}
