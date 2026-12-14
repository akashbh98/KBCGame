import type { FFFSubmission, GameState, HotSeatIntent, Player } from "./types";

/**
 * Zero-config room store.
 *
 * - If Upstash / Vercel KV REST credentials are present (KV_REST_API_URL + KV_REST_API_TOKEN,
 *   or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN) rooms live in Redis via plain fetch()
 *   — reliable across serverless instances, no SDK needed.
 * - Otherwise rooms live in process memory: perfect for `npm run dev`, a single `next start`
 *   server, or a quick demo deployment.
 *
 * Each writer owns its own key/field so concurrent guests never overwrite each other:
 * the host writes `state`, each guest writes their own field in `players` / `answers`.
 */

const TTL_SECONDS = 60 * 60 * 8;
const MAX_PLAYERS = 40;

export interface StoredPlayer extends Player {
  photo?: string;
}

export interface RoomData {
  state: GameState | null;
  hostKey: string | null;
  players: Record<string, StoredPlayer>;
  answers: Record<string, FFFSubmission>;
  intent: HotSeatIntent | null;
}

interface Backend {
  name: "redis" | "memory";
  read(code: string): Promise<RoomData>;
  readPhoto(code: string, id: string): Promise<string | null>;
  writeState(code: string, state: GameState, hostKey: string): Promise<boolean>;
  writePlayer(code: string, p: StoredPlayer): Promise<boolean>;
  writeAnswer(code: string, playerId: string, sub: FFFSubmission): Promise<void>;
  writeIntent(code: string, intent: HotSeatIntent): Promise<void>;
  clearAnswers(code: string, hostKey: string): Promise<void>;
  removePlayer(code: string, id: string, hostKey: string): Promise<void>;
}

/* ------------------------------ memory ------------------------------ */

interface MemRoom extends RoomData {
  touched: number;
}

const g = globalThis as unknown as { __kbcRooms?: Map<string, MemRoom> };
const rooms = (g.__kbcRooms ??= new Map<string, MemRoom>());

function memRoom(code: string): MemRoom {
  const now = Date.now();
  // Lazy GC of stale rooms.
  for (const [k, r] of rooms) if (now - r.touched > TTL_SECONDS * 1000) rooms.delete(k);
  let r = rooms.get(code);
  if (!r) {
    r = { state: null, hostKey: null, players: {}, answers: {}, intent: null, touched: now };
    rooms.set(code, r);
  }
  r.touched = now;
  return r;
}

const memory: Backend = {
  name: "memory",
  async read(code) {
    const r = memRoom(code);
    return { state: r.state, hostKey: r.hostKey, players: r.players, answers: r.answers, intent: r.intent };
  },
  async readPhoto(code, id) {
    return memRoom(code).players[id]?.photo ?? null;
  },
  async writeState(code, state, hostKey) {
    const r = memRoom(code);
    if (r.hostKey && r.hostKey !== hostKey) return false;
    r.hostKey = hostKey;
    r.state = state;
    return true;
  },
  async writePlayer(code, p) {
    const r = memRoom(code);
    if (!r.players[p.id] && Object.keys(r.players).length >= MAX_PLAYERS) return false;
    r.players[p.id] = p;
    return true;
  },
  async writeAnswer(code, playerId, sub) {
    memRoom(code).answers[playerId] = sub;
  },
  async writeIntent(code, intent) {
    memRoom(code).intent = intent;
  },
  async clearAnswers(code, hostKey) {
    const r = memRoom(code);
    if (r.hostKey && r.hostKey !== hostKey) return;
    r.answers = {};
  },
  async removePlayer(code, id, hostKey) {
    const r = memRoom(code);
    if (r.hostKey && r.hostKey !== hostKey) return;
    delete r.players[id];
    delete r.answers[id];
  },
};

/* ------------------------------ redis (REST) ------------------------------ */

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";

async function pipeline(cmds: (string | number)[][]): Promise<unknown[]> {
  const res = await fetch(`${REDIS_URL.replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Redis error ${res.status}`);
  const json = (await res.json()) as { result?: unknown; error?: string }[];
  return json.map((j) => {
    if (j.error) throw new Error(j.error);
    return j.result;
  });
}

const k = (code: string, part: string) => `kbc:${code}:${part}`;

function hashToObject(flat: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (Array.isArray(flat)) for (let i = 0; i < flat.length; i += 2) out[String(flat[i])] = String(flat[i + 1]);
  return out;
}

function safeParse<T>(s: unknown): T | null {
  if (typeof s !== "string") return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}

const redis: Backend = {
  name: "redis",
  async read(code) {
    const [state, hostKey, players, answers, intent] = await pipeline([
      ["GET", k(code, "state")],
      ["GET", k(code, "host")],
      ["HGETALL", k(code, "players")],
      ["HGETALL", k(code, "answers")],
      ["GET", k(code, "intent")],
    ]);
    const p: Record<string, StoredPlayer> = {};
    for (const [id, v] of Object.entries(hashToObject(players))) {
      const parsed = safeParse<StoredPlayer>(v);
      if (parsed) p[id] = { ...parsed, photo: undefined };
    }
    const a: Record<string, FFFSubmission> = {};
    for (const [id, v] of Object.entries(hashToObject(answers))) {
      const parsed = safeParse<FFFSubmission>(v);
      if (parsed) a[id] = parsed;
    }
    return {
      state: safeParse<GameState>(state),
      hostKey: typeof hostKey === "string" ? hostKey : null,
      players: p,
      answers: a,
      intent: safeParse<HotSeatIntent>(intent),
    };
  },
  async readPhoto(code, id) {
    const [photo] = await pipeline([["HGET", k(code, "photos"), id]]);
    return typeof photo === "string" ? photo : null;
  },
  async writeState(code, state, hostKey) {
    const [set, existing] = await pipeline([
      ["SET", k(code, "host"), hostKey, "NX", "EX", TTL_SECONDS],
      ["GET", k(code, "host")],
    ]);
    void set;
    if (existing !== hostKey) return false;
    await pipeline([
      ["SET", k(code, "state"), JSON.stringify(state), "EX", TTL_SECONDS],
      ["EXPIRE", k(code, "host"), TTL_SECONDS],
    ]);
    return true;
  },
  async writePlayer(code, p) {
    const { photo, ...rest } = p;
    const [count, exists] = await pipeline([
      ["HLEN", k(code, "players")],
      ["HEXISTS", k(code, "players"), p.id],
    ]);
    if (!exists && Number(count) >= MAX_PLAYERS) return false;
    const cmds: (string | number)[][] = [
      ["HSET", k(code, "players"), p.id, JSON.stringify(rest)],
      ["EXPIRE", k(code, "players"), TTL_SECONDS],
    ];
    if (photo) cmds.push(["HSET", k(code, "photos"), p.id, photo], ["EXPIRE", k(code, "photos"), TTL_SECONDS]);
    await pipeline(cmds);
    return true;
  },
  async writeAnswer(code, playerId, sub) {
    await pipeline([
      ["HSET", k(code, "answers"), playerId, JSON.stringify(sub)],
      ["EXPIRE", k(code, "answers"), TTL_SECONDS],
    ]);
  },
  async writeIntent(code, intent) {
    await pipeline([["SET", k(code, "intent"), JSON.stringify(intent), "EX", TTL_SECONDS]]);
  },
  async clearAnswers(code, hostKey) {
    const [hk] = await pipeline([["GET", k(code, "host")]]);
    if (hk && hk !== hostKey) return;
    await pipeline([["DEL", k(code, "answers")]]);
  },
  async removePlayer(code, id, hostKey) {
    const [hk] = await pipeline([["GET", k(code, "host")]]);
    if (hk && hk !== hostKey) return;
    await pipeline([
      ["HDEL", k(code, "players"), id],
      ["HDEL", k(code, "photos"), id],
      ["HDEL", k(code, "answers"), id],
    ]);
  },
};

export const store: Backend = REDIS_URL && REDIS_TOKEN ? redis : memory;
