import type { FFFSubmission, GameState, HotSeatIntent, Player, Suggestion } from "./types";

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
export const MAX_SUGGESTIONS = 30;
export const MAX_SUGGESTIONS_PER_PLAYER = 5;

export interface StoredPlayer extends Player {
  photo?: string;
}

export interface RoomData {
  state: GameState | null;
  hostKey: string | null;
  players: Record<string, StoredPlayer>;
  answers: Record<string, FFFSubmission>;
  intent: HotSeatIntent | null;
  suggestions: Record<string, Suggestion>;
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
  /** Returns false when the room or player has reached the suggestion cap. */
  writeSuggestion(code: string, sug: Suggestion): Promise<boolean>;
  deleteSuggestion(code: string, id: string, hostKey: string): Promise<void>;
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
    r = { state: null, hostKey: null, players: {}, answers: {}, intent: null, suggestions: {}, touched: now };
    rooms.set(code, r);
  }
  r.touched = now;
  return r;
}

const memory: Backend = {
  name: "memory",
  async read(code) {
    const r = memRoom(code);
    return { state: r.state, hostKey: r.hostKey, players: r.players, answers: r.answers, intent: r.intent, suggestions: r.suggestions };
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
  async writeSuggestion(code, sug) {
    const r = memRoom(code);
    const all = Object.values(r.suggestions);
    if (all.length >= MAX_SUGGESTIONS) return false;
    if (all.filter((x) => x.playerId === sug.playerId).length >= MAX_SUGGESTIONS_PER_PLAYER) return false;
    r.suggestions[sug.id] = sug;
    return true;
  },
  async deleteSuggestion(code, id, hostKey) {
    const r = memRoom(code);
    if (r.hostKey && r.hostKey !== hostKey) return;
    delete r.suggestions[id];
  },
};

/* ------------------------------ redis (REST) ------------------------------ */
/*
 * Free-tier friendly layout: one hash per room, so a poll is ONE command (HGETALL).
 *   kbc:{code}     fields: state, host, intent, p:{playerId}, a:{playerId}, s:{suggestionId}
 *   kbc:{code}:ph  field per player id -> selfie (fetched once, never polled)
 * Multi-step writes run as a single EVAL script (one command each).
 */

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";

async function cmd(args: (string | number)[]): Promise<unknown> {
  const res = await fetch(REDIS_URL.replace(/\/$/, ""), {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { result?: unknown; error?: string };
  if (!res.ok || json.error) throw new Error(json.error || `Redis error ${res.status}`);
  return json.result;
}

const roomKey = (code: string) => `kbc:${code}`;
const photoKey = (code: string) => `kbc:${code}:ph`;

const LUA_WRITE_STATE = `
local h = redis.call('HGET', KEYS[1], 'host')
if h and h ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'host', ARGV[1], 'state', ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[3])
redis.call('EXPIRE', KEYS[2], ARGV[3])
return 1`;

const LUA_WRITE_PLAYER = `
local f = 'p:' .. ARGV[1]
if redis.call('HEXISTS', KEYS[1], f) == 0 then
  local n = 0
  for _, k in ipairs(redis.call('HKEYS', KEYS[1])) do
    if string.sub(k, 1, 2) == 'p:' then n = n + 1 end
  end
  if n >= tonumber(ARGV[4]) then return 0 end
end
redis.call('HSET', KEYS[1], f, ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[5])
if ARGV[3] ~= '' then
  redis.call('HSET', KEYS[2], ARGV[1], ARGV[3])
  redis.call('EXPIRE', KEYS[2], ARGV[5])
end
return 1`;

const LUA_CLEAR_ANSWERS = `
local h = redis.call('HGET', KEYS[1], 'host')
if h and h ~= ARGV[1] then return 0 end
for _, k in ipairs(redis.call('HKEYS', KEYS[1])) do
  if string.sub(k, 1, 2) == 'a:' then redis.call('HDEL', KEYS[1], k) end
end
return 1`;

const LUA_REMOVE_PLAYER = `
local h = redis.call('HGET', KEYS[1], 'host')
if h and h ~= ARGV[1] then return 0 end
redis.call('HDEL', KEYS[1], 'p:' .. ARGV[2], 'a:' .. ARGV[2])
redis.call('HDEL', KEYS[2], ARGV[2])
return 1`;

// ARGV: id, json, playerId, roomCap, playerCap, ttl
const LUA_WRITE_SUGGESTION = `
local total, mine = 0, 0
local needle = '"playerId":' .. cjson.encode(ARGV[3])
for i, v in ipairs(redis.call('HGETALL', KEYS[1])) do
  if i % 2 == 1 and string.sub(v, 1, 2) == 's:' then total = total + 1 end
  if i % 2 == 0 and string.find(v, needle, 1, true) and string.find(v, '"question":', 1, true) then mine = mine + 1 end
end
if total >= tonumber(ARGV[4]) or mine >= tonumber(ARGV[5]) then return 0 end
redis.call('HSET', KEYS[1], 's:' .. ARGV[1], ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[6])
return 1`;

const LUA_DELETE_SUGGESTION = `
local h = redis.call('HGET', KEYS[1], 'host')
if h and h ~= ARGV[1] then return 0 end
redis.call('HDEL', KEYS[1], 's:' .. ARGV[2])
return 1`;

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
    const flat = await cmd(["HGETALL", roomKey(code)]);
    const data: RoomData = { state: null, hostKey: null, players: {}, answers: {}, intent: null, suggestions: {} };
    if (!Array.isArray(flat)) return data;
    for (let i = 0; i < flat.length; i += 2) {
      const field = String(flat[i]);
      const value = flat[i + 1];
      if (field === "state") data.state = safeParse<GameState>(value);
      else if (field === "host") data.hostKey = typeof value === "string" ? value : null;
      else if (field === "intent") data.intent = safeParse<HotSeatIntent>(value);
      else if (field.startsWith("p:")) {
        const p = safeParse<StoredPlayer>(value);
        if (p) data.players[field.slice(2)] = p;
      } else if (field.startsWith("a:")) {
        const a = safeParse<FFFSubmission>(value);
        if (a) data.answers[field.slice(2)] = a;
      } else if (field.startsWith("s:")) {
        const sg = safeParse<Suggestion>(value);
        if (sg) data.suggestions[field.slice(2)] = sg;
      }
    }
    return data;
  },
  async readPhoto(code, id) {
    const photo = await cmd(["HGET", photoKey(code), id]);
    return typeof photo === "string" ? photo : null;
  },
  async writeState(code, state, hostKey) {
    const ok = await cmd(["EVAL", LUA_WRITE_STATE, 2, roomKey(code), photoKey(code), hostKey, JSON.stringify(state), TTL_SECONDS]);
    return Number(ok) === 1;
  },
  async writePlayer(code, p) {
    const { photo, ...rest } = p;
    const ok = await cmd([
      "EVAL", LUA_WRITE_PLAYER, 2, roomKey(code), photoKey(code),
      p.id, JSON.stringify(rest), photo ?? "", MAX_PLAYERS, TTL_SECONDS,
    ]);
    return Number(ok) === 1;
  },
  async writeAnswer(code, playerId, sub) {
    await cmd(["HSET", roomKey(code), `a:${playerId}`, JSON.stringify(sub)]);
  },
  async writeIntent(code, intent) {
    await cmd(["HSET", roomKey(code), "intent", JSON.stringify(intent)]);
  },
  async clearAnswers(code, hostKey) {
    await cmd(["EVAL", LUA_CLEAR_ANSWERS, 1, roomKey(code), hostKey]);
  },
  async removePlayer(code, id, hostKey) {
    await cmd(["EVAL", LUA_REMOVE_PLAYER, 2, roomKey(code), photoKey(code), hostKey, id]);
  },
  async writeSuggestion(code, sug) {
    const ok = await cmd([
      "EVAL", LUA_WRITE_SUGGESTION, 1, roomKey(code),
      sug.id, JSON.stringify(sug), sug.playerId, MAX_SUGGESTIONS, MAX_SUGGESTIONS_PER_PLAYER, TTL_SECONDS,
    ]);
    return Number(ok) === 1;
  },
  async deleteSuggestion(code, id, hostKey) {
    await cmd(["EVAL", LUA_DELETE_SUGGESTION, 1, roomKey(code), hostKey, id]);
  },
};

export const store: Backend = REDIS_URL && REDIS_TOKEN ? redis : memory;
