import bank from "@/data/questions.json";
import regional from "@/data/regional.json";
import fffBank from "@/data/fff.json";
import type { Category, FFFQuestion, Question, RegionId, Tier } from "./types";

const CATEGORIES: Category[] = ["Science", "History", "Geography", "Civics", "Pop Culture", "General", "Sports", "Mythology", "Arts & Culture", "Local", "Custom"];

function isTier(n: unknown): n is Tier {
  return n === 1 || n === 2 || n === 3 || n === 4 || n === 5;
}

/** Validate & normalise anything that looks like a question. Returns null when invalid. */
export function normaliseQuestion(raw: unknown, fallbackId: string, region?: RegionId): Question | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const text = typeof r.q === "string" ? r.q : typeof r.question === "string" ? r.question : null;
  const opts = r.options;
  if (!text || !Array.isArray(opts) || opts.length !== 4 || !opts.every((o) => typeof o === "string")) return null;
  let answer = r.answer;
  if (typeof answer === "string") {
    const letter = "ABCD".indexOf(answer.trim().toUpperCase());
    answer = letter >= 0 ? letter : opts.indexOf(answer);
  }
  if (typeof answer !== "number" || answer < 0 || answer > 3) return null;
  const tier = isTier(r.tier) ? r.tier : 3;
  const category = CATEGORIES.includes(r.category as Category) ? (r.category as Category) : "Custom";
  return {
    id: typeof r.id === "string" ? r.id : fallbackId,
    tier,
    category,
    q: text,
    options: [opts[0], opts[1], opts[2], opts[3]] as [string, string, string, string],
    answer,
    fact: typeof r.fact === "string" && r.fact.trim() ? r.fact.slice(0, 200) : undefined,
    region,
    by: typeof r.by === "string" && r.by.trim() ? r.by.slice(0, 30) : undefined,
  };
}

export const GENERAL_BANK: Question[] = (bank as unknown[])
  .map((q, i) => normaliseQuestion(q, `g-${i}`))
  .filter((q): q is Question => q !== null);

export const REGIONAL_BANK: Record<string, Question[]> = Object.fromEntries(
  Object.entries(regional as Record<string, unknown[]>).map(([region, list]) => [
    region,
    list
      .map((q, i) => normaliseQuestion(q, `${region}-${i}`, region as RegionId))
      .filter((q): q is Question => q !== null),
  ]),
);

export const FFF_BANK: FFFQuestion[] = fffBank as FFFQuestion[];

export function parseCustomQuestions(json: string): Question[] {
  const data: unknown = JSON.parse(json);
  const list = Array.isArray(data) ? data : (data as { questions?: unknown[] })?.questions;
  if (!Array.isArray(list)) throw new Error("JSON must be an array of questions (or { questions: [...] }).");
  const out = list
    .map((q, i) => normaliseQuestion(q, `custom-${Date.now().toString(36)}-${i}`))
    .filter((q): q is Question => q !== null);
  if (!out.length) throw new Error("No valid questions found. Each needs q, 4 options and answer (0-3 or A-D).");
  return out;
}

export const CUSTOM_TEMPLATE = JSON.stringify(
  [
    {
      q: "Which is the national bird of India?",
      options: ["Sparrow", "Peacock", "Parrot", "Crow"],
      answer: "B",
      tier: 1,
      category: "General",
      fact: "Optional fun fact shown after the reveal.",
    },
  ],
  null,
  2,
);

/** Maps a 0-based level to a difficulty tier 1..5 (Class 5 → Class 10). */
export function tierFor(level: number, totalLevels: number): Tier {
  const t = 1 + Math.floor((level * 5) / totalLevels);
  return Math.min(5, Math.max(1, t)) as Tier;
}

/** Levels where regional trivia is injected (2nd, 5th, 8th... question). */
export function isRegionalSlot(level: number): boolean {
  return level % 3 === 1;
}

function pickRandom<T>(arr: T[]): T | undefined {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Prefer questions this device has never shown; otherwise pick among the ones shown longest ago.
 * `seen` is ordered oldest → newest.
 */
function preferUnseen<T extends { id: string }>(cands: T[], seen: Map<string, number>): T | undefined {
  if (!cands.length) return undefined;
  const unseen = cands.filter((c) => !seen.has(c.id));
  if (unseen.length) return pickRandom(unseen);
  const oldest = [...cands].sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0));
  return pickRandom(oldest.slice(0, Math.max(1, Math.ceil(oldest.length / 3))));
}

function closestTier(cands: Question[], tier: Tier, seen: Map<string, number>): Question | undefined {
  if (!cands.length) return undefined;
  const best = Math.min(...cands.map((c) => Math.abs(c.tier - tier)));
  return preferUnseen(cands.filter((c) => Math.abs(c.tier - tier) === best), seen);
}

export function seenIndex(seen: string[] = []): Map<string, number> {
  return new Map(seen.map((id, i) => [id, i]));
}

export interface PickOptions {
  level: number;
  totalLevels: number;
  region: RegionId;
  used: string[];
  custom: Question[];
  /** Question ids already shown on this device in earlier games (oldest first). */
  seen?: string[];
  excludeId?: string;
  /** Prefer regional pool (used by Flip to keep a local question local). */
  preferRegional?: boolean;
}

export function pickQuestion(o: PickOptions): Question {
  const tier = tierFor(o.level, o.totalLevels);
  const used = new Set(o.used);
  if (o.excludeId) used.add(o.excludeId);
  const fresh = (q: Question) => !used.has(q.id);
  const seen = seenIndex(o.seen);

  const regionalPool = o.region !== "general" ? REGIONAL_BANK[o.region] ?? [] : [];
  const wantRegional = o.preferRegional ?? isRegionalSlot(o.level);
  if (wantRegional && regionalPool.length) {
    // Regional questions may be at most one tier away so difficulty still scales smoothly.
    const near = regionalPool.filter((q) => fresh(q) && Math.abs(q.tier - tier) <= 1);
    const r = closestTier(near, tier, seen);
    if (r) return r;
  }

  const general = [...GENERAL_BANK, ...o.custom];
  const exact = general.filter((q) => fresh(q) && q.tier === tier);
  // A never-seen question one tier away beats a repeat at the exact tier.
  const exactUnseen = exact.filter((q) => !seen.has(q.id));
  if (exactUnseen.length) return pickRandom(exactUnseen)!;
  const nearUnseen = general.filter((q) => fresh(q) && !seen.has(q.id) && Math.abs(q.tier - tier) === 1);
  if (nearUnseen.length) return pickRandom(nearUnseen)!;
  const exactPick = preferUnseen(exact, seen);
  if (exactPick) return exactPick;
  const near = closestTier(general.filter(fresh), tier, seen);
  if (near) return near;
  // Everything used: allow repeats but never the excluded one.
  return closestTier(general.filter((q) => q.id !== o.excludeId), tier, seen) ?? GENERAL_BANK[0];
}

export function pickFFF(count: number, used: string[], seen: string[] = []): FFFQuestion[] {
  const usedSet = new Set(used);
  let pool = FFF_BANK.filter((q) => !usedSet.has(q.id));
  if (pool.length < count) pool = [...FFF_BANK];
  const idx = seenIndex(seen);
  // Unseen first (random order), then the ones seen longest ago.
  const shuffled = [...pool]
    .sort(() => Math.random() - 0.5)
    .sort((a, b) => (idx.get(a.id) ?? -1) - (idx.get(b.id) ?? -1));
  return shuffled.slice(0, count);
}

/** Total questions available to the engine (curated + local + custom). */
export function totalQuestionIds(custom: Question[]): string[] {
  return [...GENERAL_BANK, ...Object.values(REGIONAL_BANK).flat(), ...custom].map((q) => q.id);
}

/** Remember shown ids (oldest first), de-duplicated and capped. */
export function rememberSeen(seen: string[], ids: string[], cap = 1000): string[] {
  const set = new Set(ids);
  return [...seen.filter((id) => !set.has(id)), ...ids].slice(-cap);
}

export function bankStats() {
  const regionalCount = Object.values(REGIONAL_BANK).reduce((a, b) => a + b.length, 0);
  return { general: GENERAL_BANK.length, regional: regionalCount, fff: FFF_BANK.length };
}
