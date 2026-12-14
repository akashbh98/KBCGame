import { NextResponse } from "next/server";
import { normaliseQuestion } from "@/lib/questions";
import { store } from "@/lib/store";
import type { FFFSubmission, GameState, HotSeatIntent, RoomSnapshot, Suggestion } from "@/lib/types";

export const dynamic = "force-dynamic";

const CODE_RE = /^[A-Z0-9]{4,8}$/;
const MAX_PHOTO = 120_000; // ~90 KB of base64 – selfies are downscaled client-side
const noStore = { "Cache-Control": "no-store" };

function bad(msg: string, status = 400) {
  return NextResponse.json({ error: msg }, { status, headers: noStore });
}

function clean(s: unknown, max = 40): string {
  return typeof s === "string" ? s.trim().slice(0, max) : "";
}

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code: raw } = await ctx.params;
  const code = raw.toUpperCase();
  if (!CODE_RE.test(code)) return bad("Invalid room code");
  const url = new URL(req.url);

  const photoId = url.searchParams.get("photo");
  if (photoId) {
    const photo = await store.readPhoto(code, photoId);
    return NextResponse.json({ photo }, { headers: { "Cache-Control": "private, max-age=600" } });
  }

  try {
    const room = await store.read(code);
    const snapshot: RoomSnapshot = {
      state: room.state,
      players: Object.values(room.players)
        .map((p) => ({ id: p.id, name: p.name, city: p.city, hasPhoto: p.hasPhoto, joinedAt: p.joinedAt }))
        .sort((a, b) => a.joinedAt - b.joinedAt),
      answers: room.answers,
      intent: room.intent,
      // Suggested questions contain answers, so only the host gets them.
      suggestions:
        room.hostKey && url.searchParams.get("host") === room.hostKey
          ? Object.values(room.suggestions).sort((a, b) => a.at - b.at)
          : undefined,
      now: Date.now(),
      backend: store.name,
    };
    return NextResponse.json(snapshot, { headers: noStore });
  } catch (e) {
    return bad(e instanceof Error ? e.message : "Store error", 500);
  }
}

type Body =
  | { type: "state"; hostKey: string; state: GameState }
  | { type: "join"; player: { id: string; name: string; city: string; photo?: string } }
  | { type: "fff"; playerId: string; submission: FFFSubmission }
  | { type: "intent"; intent: HotSeatIntent }
  | { type: "clear-answers"; hostKey: string }
  | { type: "kick"; hostKey: string; playerId: string }
  | { type: "suggest"; playerId: string; by: string; question: unknown }
  | { type: "suggestion-done"; hostKey: string; id: string };

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code: raw } = await ctx.params;
  const code = raw.toUpperCase();
  if (!CODE_RE.test(code)) return bad("Invalid room code");

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return bad("Invalid JSON");
  }

  try {
    switch (body.type) {
      case "state": {
        if (!body.hostKey || !body.state) return bad("Missing state");
        const ok = await store.writeState(code, { ...body.state, publishedAt: Date.now() }, body.hostKey);
        if (!ok) return bad("This room is controlled by another host", 403);
        break;
      }
      case "join": {
        const p = body.player;
        const id = clean(p?.id, 32);
        const name = clean(p?.name, 30);
        if (!id || !name) return bad("Name is required");
        let photo = typeof p.photo === "string" && p.photo.startsWith("data:image/") ? p.photo : undefined;
        if (photo && photo.length > MAX_PHOTO) photo = undefined;
        const ok = await store.writePlayer(code, {
          id,
          name,
          city: clean(p.city, 40),
          hasPhoto: Boolean(photo),
          photo,
          joinedAt: Date.now(),
        });
        if (!ok) return bad("Room is full", 409);
        break;
      }
      case "fff": {
        const id = clean(body.playerId, 32);
        const s = body.submission;
        if (!id || !s || !Array.isArray(s.answers)) return bad("Bad submission");
        await store.writeAnswer(code, id, {
          round: Number(s.round) || 0,
          done: Boolean(s.done),
          answers: s.answers.slice(0, 5).map((a) => ({ order: clean(a.order, 4), ms: Math.max(0, Math.round(Number(a.ms) || 0)) })),
        });
        break;
      }
      case "intent": {
        const i = body.intent;
        if (!i || typeof i.option !== "number") return bad("Bad intent");
        await store.writeIntent(code, {
          nonce: clean(i.nonce, 40),
          qid: clean(i.qid, 60),
          option: Math.max(0, Math.min(3, Math.floor(i.option))),
          playerId: clean(i.playerId, 32),
        });
        break;
      }
      case "clear-answers":
        await store.clearAnswers(code, body.hostKey);
        break;
      case "kick":
        await store.removePlayer(code, clean(body.playerId, 32), body.hostKey);
        break;
      case "suggest": {
        const playerId = clean(body.playerId, 32);
        const by = clean(body.by, 30);
        const raw = body.question as Record<string, unknown> | null;
        if (!playerId || !by || !raw || typeof raw !== "object") return bad("Bad suggestion");
        const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const q = normaliseQuestion(
          {
            q: clean(raw.q, 200),
            options: Array.isArray(raw.options) ? raw.options.slice(0, 4).map((o) => clean(o, 80)) : null,
            answer: raw.answer,
            tier: raw.tier,
            category: raw.category,
            fact: clean(raw.fact, 200) || undefined,
            by,
          },
          `sugg-${id}`,
        );
        if (!q || q.q.length < 8 || q.options.some((o) => !o) || new Set(q.options.map((o) => o.toLowerCase())).size < 4) {
          return bad("Please fill in a question and four different options");
        }
        const suggestion: Suggestion = { id, playerId, by, at: Date.now(), question: { ...q, id: `sugg-${id}` } };
        const ok = await store.writeSuggestion(code, suggestion);
        if (!ok) return bad("Suggestion box is full for now — thanks!", 429);
        break;
      }
      case "suggestion-done":
        await store.deleteSuggestion(code, clean(body.id, 40), body.hostKey);
        break;
      default:
        return bad("Unknown action");
    }
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return bad(e instanceof Error ? e.message : "Store error", 500);
  }
}
