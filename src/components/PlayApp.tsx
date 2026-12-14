"use client";

import { Camera, Lightbulb, Loader2, LogIn, MapPin, Wifi, WifiOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CelebrationOverlay } from "./Celebration";
import { ChequeModal } from "./Cheque";
import { EndScreen } from "./EndScreen";
import { FFFPlayer, FFFResultsView, pickFFFWinner } from "./FFF";
import { FaceBadge } from "./FaceBadge";
import { GameStage } from "./GameStage";
import { QuestionForm } from "./QuestionForm";
import { Logo } from "./Logo";
import { SoundControls } from "./SoundControls";
import { UpiOverlay } from "./UpiOverlay";
import { api, fileToSmallDataUrl, load, randomId, save, type QuestionDraft } from "@/lib/client";
import { sfx } from "@/lib/sound";
import type { FFFAnswer, Phase, Player, RoomSnapshot } from "@/lib/types";

/** Guest poll interval (ms). FFF timing is measured on the phone, so it doesn't need fast polling. */
function guestPollDelay(phase: Phase | null): number {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return 10000;
  if (phase === "playing") return 1000;
  if (phase === "fff") return 2000;
  return 2500;
}

interface Me {
  id: string;
  name: string;
  city: string;
  photo?: string;
}

export default function PlayApp({ code }: { code: string }) {
  const meKey = `kbc-me-${code}`;
  const [me, setMe] = useState<Me | null>(() => load<Me | null>(meKey, null));
  const [form, setForm] = useState(() => {
    const last = load<{ name: string; city: string; photo?: string } | null>("kbc-me-last", null);
    return { name: last?.name ?? "", city: last?.city ?? "", photo: last?.photo ?? "" };
  });
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snap, setSnap] = useState<RoomSnapshot | null>(null);
  const [offline, setOffline] = useState(false);
  const [offset, setOffset] = useState(0);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [cheque, setCheque] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const fetching = useRef(new Set<string>());
  const lastCeleb = useRef<number | null>(null);
  const lastStatus = useRef<string | null>(null);
  const phaseRef = useRef<Phase | null>(null);

  const join = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!form.name.trim()) return;
    sfx().unlock();
    setJoining(true);
    setError(null);
    const player: Me = { id: me?.id ?? load<Me | null>(meKey, null)?.id ?? randomId(12), name: form.name.trim(), city: form.city.trim(), photo: form.photo || undefined };
    const r = await api.join(code, player);
    setJoining(false);
    if (!r.ok) {
      setError(r.error ?? "Could not join");
      return;
    }
    save(meKey, player);
    save("kbc-me-last", { name: player.name, city: player.city, photo: player.photo });
    setMe(player);
    sfx().join();
  };

  // Poll room state.
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const t0 = Date.now();
      const s = await api.snapshot(code);
      if (!alive) return;
      if (!s) {
        setOffline(true);
        return;
      }
      setOffline(false);
      phaseRef.current = s.state?.phase ?? null;
      setSnap(s);
      setOffset(Math.round(s.now - (t0 + Date.now()) / 2 + (s.state?.clockSkew ?? 0)));
      const cid = s.state?.contestant?.id;
      const wanted = [cid, ...(s.state?.fffResults?.map((r) => r.playerId) ?? [])].filter(Boolean) as string[];
      for (const id of wanted) {
        const p = s.players.find((x) => x.id === id);
        if (p?.hasPhoto && !fetching.current.has(id)) {
          fetching.current.add(id);
          void api.photo(code, id).then((ph) => ph && setPhotos((prev) => ({ ...prev, [id]: ph })));
        }
      }
    };
    // Adaptive polling: 1s only while a question is live, slower otherwise, much slower in a background tab.
    let timer = 0;
    let inFlight = false;
    const loop = async () => {
      inFlight = true;
      await poll();
      inFlight = false;
      if (alive) timer = window.setTimeout(() => void loop(), guestPollDelay(phaseRef.current));
    };
    void loop();
    const wake = () => {
      if (document.visibilityState === "visible" && alive && !inFlight) {
        window.clearTimeout(timer);
        void loop();
      }
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [code]);

  // If the host removed us, re-register automatically (keeps refreshes seamless).
  const registered = snap?.players.some((p) => p.id === me?.id) ?? true;
  const rejoin = useCallback(async () => {
    if (me) await api.join(code, me);
  }, [code, me]);
  useEffect(() => {
    if (me && snap && !registered && snap.state?.phase === "lobby") void rejoin();
  }, [me, snap, registered, rejoin]);

  const state = snap?.state ?? null;

  // Guest-side sound cues mirroring the host screen.
  useEffect(() => {
    const q = state?.q;
    const key = q ? `${q.question.id}:${q.status}:${q.wrongTries.length}` : null;
    if (key && lastStatus.current && key !== lastStatus.current && q) {
      if (q.status === "locked") sfx().lock();
      if (q.status === "correct") sfx().correct();
      if (q.status === "wrong" || (q.status === "open" && q.wrongTries.length)) sfx().wrong();
    }
    lastStatus.current = key;
    const c = state?.celebration;
    if (c && c.at !== lastCeleb.current) {
      if (lastCeleb.current !== null && c.kind !== "payout") sfx().fanfare();
      lastCeleb.current = c.at;
    }
  }, [state]);

  const myPhoto = me?.photo ?? null;
  const contestantPhoto = state?.contestant ? (state.contestant.id === me?.id ? myPhoto : photos[state.contestant.id]) : null;
  const isContestant = Boolean(me && state?.contestant?.id === me.id);

  const onFFFProgress = (answers: FFFAnswer[], done: boolean) => {
    if (!me || !state?.fff) return;
    void api.fff(code, me.id, { round: state.fff.round, answers, done });
  };

  const suggest = async (d: QuestionDraft): Promise<string | null> => {
    if (!me) return "Join the room first";
    const r = await api.suggest(code, me.id, me.name, d);
    return r.ok ? null : (r.error ?? "Could not send — try again");
  };

  const onGuestLock = (option: number) => {
    if (!me || !state?.q) return;
    void api.intent(code, { nonce: randomId(10), qid: state.q.question.id, option, playerId: me.id });
  };

  /* ------------------------------ join screen ------------------------------ */

  if (!me) {
    return (
      <div className="flex min-h-screen flex-col items-center px-4 py-8">
        <Logo size="lg" />
        <h1 className="mt-4 text-3xl font-black gold-text">Join the Game</h1>
        <p className="mt-1 text-violet-200/80">
          Room <b className="tracking-[0.3em] text-gold-300">{code}</b>
        </p>
        <form onSubmit={join} className="panel mt-6 w-full max-w-sm space-y-4 rounded-3xl p-6">
          <label className="mx-auto flex w-fit cursor-pointer flex-col items-center gap-2">
            <span className="relative">
              <FaceBadge photo={form.photo || null} name={form.name} size={96} />
              <span className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full bg-gold-500 text-royal-950">
                <Camera className="h-4 w-4" />
              </span>
            </span>
            <span className="text-xs text-violet-200/70">Snap a selfie (optional)</span>
            <input
              type="file"
              accept="image/*"
              capture="user"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const url = await fileToSmallDataUrl(f, 160).catch(() => "");
                setForm((x) => ({ ...x, photo: url }));
              }}
            />
          </label>
          <input
            className="field"
            placeholder="Your name"
            required
            maxLength={30}
            value={form.name}
            onChange={(e) => setForm((x) => ({ ...x, name: e.target.value }))}
          />
          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gold-400" />
            <input
              className="field !pl-9"
              placeholder="City / State"
              maxLength={40}
              value={form.city}
              onChange={(e) => setForm((x) => ({ ...x, city: e.target.value }))}
            />
          </div>
          {error && <p className="text-center text-sm text-red-300">{error}</p>}
          <button type="submit" disabled={joining || !form.name.trim()} className="btn-gold flex w-full items-center justify-center gap-2 rounded-full py-3 text-lg">
            {joining ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />} Join
          </button>
          <p className="text-center text-[11px] text-violet-200/50">Your photo is only used for in-game animations and expires with the room.</p>
        </form>
      </div>
    );
  }

  /* ------------------------------ in game ------------------------------ */

  const celeb = state?.celebration && state.celebration.at !== dismissed ? state.celebration : null;
  const myResult = state?.fffResults?.find((r) => r.playerId === me.id);
  const mySub = snap?.answers[me.id];
  const fffDone = Boolean(state?.fff && mySub && mySub.round === state.fff.round && mySub.done);

  return (
    <div className="min-h-screen pb-6">
      <header className="flex items-center justify-between gap-2 px-3 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <FaceBadge photo={myPhoto} name={me.name} size={36} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{me.name}</p>
            <p className="flex items-center gap-1 text-[10px] text-violet-200/70">
              {offline ? <WifiOff className="h-3 w-3 text-red-400" /> : <Wifi className="h-3 w-3 text-emerald-400" />}
              Room {code}
            </p>
          </div>
        </div>
        <SoundControls showSuspense={false} />
      </header>

      {!state || state.phase === "lobby" ? (
        <Lobby
          players={snap?.players ?? []}
          meId={me.id}
          hostReady={Boolean(state)}
          onEdit={() => setMe(null)}
          onSuggest={() => setSuggesting(true)}
        />
      ) : state.phase === "fff" && state.fff ? (
        fffDone ? (
          <div className="panel mx-auto mt-10 max-w-md rounded-2xl p-6 text-center">
            <p className="text-xl font-black">Answers locked!</p>
            <p className="mt-2 text-violet-200/70">Waiting for the host to reveal results…</p>
          </div>
        ) : (
          <div className="pt-4">
            <FFFPlayer key={state.fff.round} fff={state.fff} onProgress={onFFFProgress} />
          </div>
        )
      ) : state.phase === "fff-results" && state.fff ? (
        <>
          <FFFResultsView
            fff={state.fff}
            results={state.fffResults ?? []}
            photos={{ ...photos, ...(myPhoto ? { [me.id]: myPhoto } : {}) }}
            winnerId={pickFFFWinner(state.fffResults ?? [], state.pastContestants)}
            meId={me.id}
          />
          {myResult && (
            <p className="text-center text-sm text-violet-200">
              You got {myResult.correct}/{state.fff.questions.length} correct.
            </p>
          )}
        </>
      ) : state.phase === "playing" ? (
        <GameStage state={state} photo={contestantPhoto} offset={offset} onGuestLock={onGuestLock} isContestant={isContestant} />
      ) : state.phase === "ended" ? (
        <>
          <EndScreen state={state} photo={contestantPhoto} onCheque={isContestant ? () => setCheque(true) : undefined} />
          <SuggestButton onClick={() => setSuggesting(true)} />
        </>
      ) : null}
      {state?.phase === "fff-results" && <SuggestButton onClick={() => setSuggesting(true)} />}

      {suggesting && (
        <QuestionForm
          title="Suggest a question"
          intro="Stump your friends! The host reviews it, and if approved it can appear in a future game with your name on it."
          submitLabel="Send to host"
          onSubmit={suggest}
          onCancel={() => setSuggesting(false)}
        />
      )}

      {celeb && celeb.kind !== "payout" && state?.contestant && (
        <CelebrationOverlay celebration={celeb} name={state.contestant.name} photo={contestantPhoto} onClose={() => setDismissed(celeb.at)} />
      )}
      {celeb && celeb.kind === "payout" && state?.contestant && (
        <UpiOverlay
          at={celeb.at}
          name={state.contestant.name}
          reward={celeb.text}
          photo={contestantPhoto}
          hostName={state.settings.hostName}
          onClose={() => setDismissed(celeb.at)}
        />
      )}
      {cheque && state?.contestant && state.outcome && (
        <ChequeModal
          name={state.contestant.name}
          reward={state.outcome.prize}
          hostName={state.settings.hostName}
          photo={contestantPhoto}
          levelReached={state.outcome.levelReached}
          onClose={() => setCheque(false)}
        />
      )}
    </div>
  );
}

function SuggestButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="mt-2 flex justify-center px-4">
      <button type="button" onClick={onClick} className="btn-ghost flex items-center gap-2 rounded-full px-5 py-2.5 text-sm">
        <Lightbulb className="h-4 w-4 text-gold-300" /> Suggest a question
      </button>
    </div>
  );
}

function Lobby({
  players,
  meId,
  hostReady,
  onEdit,
  onSuggest,
}: {
  players: Player[];
  meId: string;
  hostReady: boolean;
  onEdit: () => void;
  onSuggest: () => void;
}) {
  return (
    <div className="mx-auto max-w-md space-y-5 px-4 pt-6 text-center">
      <div className="panel rounded-3xl p-6">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-gold-400" />
        <p className="mt-3 text-xl font-black">You&apos;re in!</p>
        <p className="mt-1 text-violet-200/80">
          {hostReady ? "Get your fingers ready — the host will start Fastest Finger First soon." : "Waiting for the host to open the room…"}
        </p>
        <button type="button" onClick={onEdit} className="mt-3 text-xs text-gold-300 underline">
          Edit my name / photo
        </button>
      </div>
      {hostReady && (
        <button type="button" onClick={onSuggest} className="btn-ghost mx-auto flex items-center gap-2 rounded-full px-5 py-2.5 text-sm">
          <Lightbulb className="h-4 w-4 text-gold-300" /> While you wait: suggest a question
        </button>
      )}
      <div className="panel rounded-3xl p-4 text-left">
        <p className="mb-2 text-xs uppercase tracking-widest text-gold-400">Contestants ({players.length})</p>
        <ul className="flex flex-wrap gap-2">
          {players.map((p) => (
            <li key={p.id} className={`rounded-full px-3 py-1 text-sm ${p.id === meId ? "bg-gold-500 font-bold text-royal-950" : "bg-royal-800/80"}`}>
              {p.name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
