"use client";

import type { Category, FFFSubmission, GameState, HotSeatIntent, RoomSnapshot, Tier } from "./types";

/** A question as typed into the add/suggest form. */
export interface QuestionDraft {
  q: string;
  options: [string, string, string, string];
  answer: number;
  tier: Tier;
  category: Category;
  fact?: string;
}

export function randomId(len = 10): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join("");
}

export function newRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const arr = new Uint8Array(5);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join("");
}

export function load<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota exceeded – ignore */
  }
}

async function post(code: string, body: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/room/${code}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    return { ok: res.ok, error: json.error };
  } catch {
    return { ok: false, error: "Network error" };
  }
}

export const api = {
  async snapshot(code: string, hostKey?: string): Promise<RoomSnapshot | null> {
    try {
      const qs = hostKey ? `?host=${encodeURIComponent(hostKey)}` : "";
      const res = await fetch(`/api/room/${code}${qs}`, { cache: "no-store" });
      if (!res.ok) return null;
      return (await res.json()) as RoomSnapshot;
    } catch {
      return null;
    }
  },
  async photo(code: string, id: string): Promise<string | null> {
    try {
      const res = await fetch(`/api/room/${code}?photo=${encodeURIComponent(id)}`);
      if (!res.ok) return null;
      return ((await res.json()) as { photo: string | null }).photo;
    } catch {
      return null;
    }
  },
  publish: (code: string, hostKey: string, state: GameState) => post(code, { type: "state", hostKey, state }),
  join: (code: string, player: { id: string; name: string; city: string; photo?: string }) =>
    post(code, { type: "join", player }),
  fff: (code: string, playerId: string, submission: FFFSubmission) => post(code, { type: "fff", playerId, submission }),
  intent: (code: string, intent: HotSeatIntent) => post(code, { type: "intent", intent }),
  clearAnswers: (code: string, hostKey: string) => post(code, { type: "clear-answers", hostKey }),
  kick: (code: string, hostKey: string, playerId: string) => post(code, { type: "kick", hostKey, playerId }),
  suggest: (code: string, playerId: string, by: string, question: QuestionDraft) =>
    post(code, { type: "suggest", playerId, by, question }),
  suggestionDone: (code: string, hostKey: string, id: string) => post(code, { type: "suggestion-done", hostKey, id }),
};

/** Downscale an image file to a small square-ish JPEG data URL (default 160px). */
export function fileToSmallDataUrl(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image"));
      img.onload = () => {
        const s = Math.min(img.width, img.height);
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function formatMs(ms: number): string {
  return `${(ms / 1000).toFixed(2)}s`;
}
