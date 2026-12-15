export type Category =
  | "Science"
  | "History"
  | "Geography"
  | "Civics"
  | "Pop Culture"
  | "General"
  | "Sports"
  | "Mythology"
  | "Arts & Culture"
  | "Local"
  | "Custom";

export type Tier = 1 | 2 | 3 | 4 | 5;

export type RegionId =
  | "general"
  | "varanasi"
  | "muzaffarnagar"
  | "chandigarh"
  | "delhi"
  | "jaipur"
  | "mumbai"
  | "lucknow"
  | "kolkata"
  | "bengaluru"
  | "hyderabad";

export interface Question {
  id: string;
  tier: Tier;
  category: Category;
  q: string;
  options: [string, string, string, string];
  /** Index of the correct option. -1 when hidden from guests. */
  answer: number;
  fact?: string;
  region?: RegionId;
  /** Name of the friend who suggested this question. */
  by?: string;
}

/** A question proposed by a guest, waiting for the host's approval. */
export interface Suggestion {
  id: string;
  playerId: string;
  by: string;
  at: number;
  question: Question;
}

export interface FFFQuestion {
  id: string;
  q: string;
  items: [string, string, string, string];
  /** Correct order as letters, e.g. "BDAC". Empty string when hidden from guests. */
  answer: string;
}

export type Mode = "multiplayer" | "hotseat";
export type Phase = "lobby" | "fff" | "fff-results" | "playing" | "ended";
export type TimerSetting = "auto" | "30" | "45" | "off";

export interface Settings {
  levels: 12 | 15;
  region: RegionId;
  timer: TimerSetting;
  askRoomSeconds: 30 | 45 | 0;
  rewards: string[];
  safeHavens: number[];
  hostName: string;
}

export interface Contestant {
  id: string;
  name: string;
  city: string;
  /** Inline photo (hot-seat mode). In multiplayer the photo is fetched by id. */
  photo?: string;
}

export interface Player {
  id: string;
  name: string;
  city: string;
  hasPhoto: boolean;
  joinedAt: number;
}

export interface Lifelines {
  fifty: boolean;
  flip: boolean;
  doubleDip: boolean;
  askRoom: boolean;
}

export type QStatus = "open" | "locked" | "correct" | "wrong";

export interface QState {
  question: Question;
  level: number;
  selected: number | null;
  status: QStatus;
  eliminated: number[];
  wrongTries: number[];
  doubleDipActive: boolean;
}

export interface TimerState {
  /** Seconds; 0 = unlimited. */
  total: number;
  endsAt: number | null;
  /** Remaining ms while paused. */
  remaining: number | null;
  expired: boolean;
}

export interface AskRoomState {
  active: boolean;
  total: number;
  endsAt: number | null;
  hint: string;
}

export interface FFFState {
  round: number;
  questions: FFFQuestion[];
  startedAt: number;
  perQuestionSec: number;
}

export interface FFFAnswer {
  order: string;
  ms: number;
}

export interface FFFSubmission {
  round: number;
  answers: FFFAnswer[];
  done: boolean;
}

export interface FFFResult {
  playerId: string;
  name: string;
  city: string;
  correct: number;
  totalMs: number;
  perQ: (FFFAnswer & { correct: boolean })[];
  done: boolean;
}

export interface Outcome {
  kind: "won" | "walked" | "lost";
  prize: string;
  levelReached: number;
}

export interface Celebration {
  kind: "checkpoint" | "win" | "payout";
  at: number;
  text: string;
}

export interface GameState {
  v: number;
  code: string;
  mode: Mode;
  phase: Phase;
  settings: Settings;
  contestant: Contestant | null;
  q: QState | null;
  usedIds: string[];
  lifelines: Lifelines;
  timer: TimerState;
  askRoom: AskRoomState;
  fff: FFFState | null;
  fffResults: FFFResult[] | null;
  pastContestants: string[];
  outcome: Outcome | null;
  celebration: Celebration | null;
  publishedAt: number;
  /** Host clock minus server clock (ms), so guests can mirror timers accurately. */
  clockSkew: number;
}

export interface HotSeatIntent {
  nonce: string;
  qid: string;
  option: number;
  playerId: string;
}

export interface RoomSnapshot {
  state: GameState | null;
  players: Player[];
  answers: Record<string, FFFSubmission>;
  intent: HotSeatIntent | null;
  /** Only returned to the host. */
  suggestions?: Suggestion[];
  now: number;
  backend: "redis" | "memory";
}
