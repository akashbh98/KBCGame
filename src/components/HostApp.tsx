"use client";

import {
  Camera,
  Check,
  Cloud,
  CloudOff,
  Copy,
  Inbox,
  Mail,
  Settings2,
  Trash2,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CelebrationOverlay } from "./Celebration";
import { ChequeModal } from "./Cheque";
import { EndScreen } from "./EndScreen";
import { FFFHostView, FFFResultsView, pickFFFWinner } from "./FFF";
import { FaceBadge } from "./FaceBadge";
import { GameStage, type HostControls } from "./GameStage";
import { Logo } from "./Logo";
import { QuestionForm } from "./QuestionForm";
import { SettingsPanel } from "./SettingsPanel";
import { SuggestionsModal } from "./Suggestions";
import { SoundControls } from "./SoundControls";
import { UpiOverlay } from "./UpiOverlay";
import { api, fileToSmallDataUrl, load, randomId, save, type QuestionDraft } from "@/lib/client";
import * as G from "@/lib/game";
import { rememberSeen } from "@/lib/questions";
import { regionLabel } from "@/lib/regions";
import { sfx } from "@/lib/sound";
import type { FFFSubmission, GameState, Lifelines, Mode, Player, Question, RoomSnapshot, Suggestion } from "@/lib/types";

const CUSTOM_KEY = "kbc-custom-questions";
const SETTINGS_KEY = "kbc-last-settings";
const SEEN_KEY = "kbc-seen-questions";
const SEEN_FFF_KEY = "kbc-seen-fff";

/** How long the host waits between polls (ms) in each phase. */
function hostPollDelay(g: GameState): number {
  switch (g.phase) {
    case "lobby":
      return 2000; // see joiners appear
    case "fff":
      return 1500; // live leaderboard
    case "playing":
      // Remote contestant may lock answers from their phone; otherwise we only need occasional checks.
      return g.contestant && !g.contestant.id.startsWith("local-") ? 1000 : 3000;
    default:
      return 4000;
  }
}

export default function HostApp({ code, mode }: { code: string; mode: Mode }) {
  const stateKey = `kbc-host-${code}`;
  const sync = mode === "multiplayer";

  const [game, setGame] = useState<GameState>(() => {
    const saved = load<GameState | null>(stateKey, null);
    if (saved && saved.code === code) return { ...G.initialState(code, mode), ...saved };
    return G.initialState(code, mode, load(SETTINGS_KEY, G.defaultSettings()));
  });
  const gameRef = useRef(game);
  const [hostKey] = useState(() => {
    const k = load<string | null>(`kbc-hostkey-${code}`, null) ?? randomId(24);
    save(`kbc-hostkey-${code}`, k);
    return k;
  });
  const [custom, setCustom] = useState<Question[]>(() => load(CUSTOM_KEY, []));
  const [seen, setSeen] = useState<string[]>(() => load(SEEN_KEY, []));
  const [seenFFF, setSeenFFF] = useState<string[]>(() => load(SEEN_FFF_KEY, []));
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [addingQuestion, setAddingQuestion] = useState(false);
  const handledSuggestions = useRef(new Set<string>());
  const suggestionCount = useRef(0);
  const [players, setPlayers] = useState<Player[]>([]);
  const [answers, setAnswers] = useState<Record<string, FFFSubmission>>({});
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [backend, setBackend] = useState<RoomSnapshot["backend"] | "offline" | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(!sync);
  const [skipFFF, setSkipFFF] = useState(!sync);
  const [cheque, setCheque] = useState(false);
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState({ name: "", city: "", photo: "" });
  const [origin, setOrigin] = useState("");

  const lastIntent = useRef<string | null | undefined>(undefined);
  const knownPlayers = useRef(0);
  const fetchingPhotos = useRef(new Set<string>());

  /** Apply a pure transition to the latest game state. */
  const update = useCallback((fn: (s: GameState) => GameState) => {
    const next = fn(gameRef.current);
    if (next === gameRef.current) return next;
    gameRef.current = next;
    setGame(next);
    return next;
  }, []);

  // Persist locally.
  useEffect(() => {
    save(stateKey, game);
    save(SETTINGS_KEY, game.settings);
  }, [game, stateKey]);
  useEffect(() => save(CUSTOM_KEY, custom), [custom]);
  useEffect(() => save(SEEN_KEY, seen), [seen]);
  useEffect(() => save(SEEN_FFF_KEY, seenFFF), [seenFFF]);
  useEffect(() => {
    const t = window.setTimeout(() => setOrigin(window.location.origin), 0);
    return () => window.clearTimeout(t);
  }, []);

  // Publish to guests (debounced).
  useEffect(() => {
    if (!sync) return;
    const t = window.setTimeout(() => {
      void api.publish(code, hostKey, G.sanitize(game)).then((r) => setSyncError(r.ok ? null : (r.error ?? "Sync failed")));
    }, 80);
    return () => window.clearTimeout(t);
  }, [game, sync, code, hostKey]);

  const selectOption = useCallback(
    (i: number) => {
      const before = gameRef.current;
      const after = update((s) => G.selectOption(s, i));
      if (after !== before) sfx().lock();
    },
    [update],
  );

  // Poll the room for players, FFF answers and hot-seat lock intents.
  useEffect(() => {
    if (!sync) return;
    let alive = true;
    const poll = async () => {
      const t0 = Date.now();
      const snap = await api.snapshot(code, hostKey);
      if (!alive) return;
      if (!snap) {
        setBackend("offline");
        return;
      }
      setBackend(snap.backend);
      setPlayers(snap.players);
      setAnswers(snap.answers);
      const sugs = (snap.suggestions ?? []).filter((x) => !handledSuggestions.current.has(x.id));
      if (sugs.length > suggestionCount.current) sfx().join();
      suggestionCount.current = sugs.length;
      setSuggestions(sugs);

      const cur = gameRef.current;
      const skew = Math.round((t0 + Date.now()) / 2 - snap.now);
      if (Math.abs(skew - cur.clockSkew) > 600) update((s) => ({ ...s, clockSkew: skew, v: s.v + 1 }));
      // Re-publish if the store lost our state (e.g. a cold serverless instance).
      if (!snap.state || snap.state.v !== gameRef.current.v) {
        void api.publish(code, hostKey, G.sanitize(gameRef.current));
      }

      if (snap.players.length > knownPlayers.current && knownPlayers.current > 0) sfx().join();
      knownPlayers.current = snap.players.length;

      for (const p of snap.players) {
        if (p.hasPhoto && !fetchingPhotos.current.has(p.id)) {
          fetchingPhotos.current.add(p.id);
          void api.photo(code, p.id).then((ph) => {
            if (ph) setPhotos((prev) => ({ ...prev, [p.id]: ph }));
          });
        }
      }

      // Hot-seat contestant locked an answer on their phone.
      const intent = snap.intent;
      if (lastIntent.current === undefined) lastIntent.current = intent?.nonce ?? null;
      else if (intent && intent.nonce !== lastIntent.current) {
        lastIntent.current = intent.nonce;
        const g = gameRef.current;
        if (g.phase === "playing" && g.q && g.q.question.id === intent.qid && g.contestant?.id === intent.playerId) {
          selectOption(intent.option);
        }
      }

      // Auto-finish FFF when everyone is done or time is up.
      const g = gameRef.current;
      if (g.phase === "fff" && g.fff) {
        const limit = g.fff.startedAt + (g.fff.questions.length * g.fff.perQuestionSec + 5) * 1000;
        const subs = snap.players.map((p) => snap.answers[p.id]).filter((a) => a && a.round === g.fff!.round);
        const allDone = snap.players.length > 0 && subs.length === snap.players.length && subs.every((a) => a!.done);
        if (allDone || Date.now() > limit) {
          const results = G.computeFFFResults(g, snap.players, snap.answers);
          update((s) => G.finishFFF(s, results));
          if (pickFFFWinner(results, g.pastContestants)) sfx().fanfare();
        }
      }
    };
    // Adaptive polling keeps free-tier usage low: fast only when something can change quickly.
    let timer = 0;
    const loop = async () => {
      await poll();
      if (alive) timer = window.setTimeout(() => void loop(), hostPollDelay(gameRef.current));
    };
    void loop();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [sync, code, hostKey, update, selectOption]);

  /* ------------------------------ handlers ------------------------------ */

  const contestantPhoto = game.contestant ? (game.contestant.photo ?? photos[game.contestant.id] ?? null) : null;

  const ctx: G.QuestionCtx = { custom, seen };
  /** Remember every question shown so later games on this device prefer fresh ones. */
  const markSeen = (st: GameState) => {
    const id = st.q?.question.id;
    if (id) setSeen((prev) => (prev[prev.length - 1] === id ? prev : rememberSeen(prev, [id])));
  };

  const startWith = (c: { id: string; name: string; city: string; photo?: string }) => {
    sfx().unlock();
    markSeen(update((s) => G.startGame(s, c, ctx)));
    sfx().join();
  };

  const startManual = () => {
    if (!manual.name.trim()) return;
    startWith({ id: `local-${randomId(6)}`, name: manual.name.trim(), city: manual.city.trim(), photo: manual.photo || undefined });
  };

  const startFFF = async () => {
    sfx().unlock();
    await api.clearAnswers(code, hostKey);
    const usedFFF = gameRef.current.fff?.questions.map((q) => q.id) ?? [];
    const next = update((s) => G.startFFF(s, usedFFF, seenFFF));
    const ids = next.fff?.questions.map((q) => q.id) ?? [];
    setSeenFFF((prev) => rememberSeen(prev, ids, 200));
    sfx().fanfare();
  };

  const finishFFF = () => {
    const results = G.computeFFFResults(gameRef.current, players, answers);
    update((s) => G.finishFFF(s, results));
    if (pickFFFWinner(results, gameRef.current.pastContestants)) sfx().fanfare();
  };

  const startFromPlayer = (id: string) => {
    const p = players.find((x) => x.id === id) ?? game.fffResults?.find((r) => r.playerId === id);
    if (!p) return;
    startWith({ id, name: p.name, city: p.city });
  };

  const host: HostControls = {
    onSelect: selectOption,
    onLifeline: (k: keyof Lifelines) => {
      if (k === "fifty") {
        update(G.fiftyFifty);
        sfx().whoosh();
      } else if (k === "flip") {
        markSeen(update((s) => G.flipQuestion(s, ctx)));
        sfx().flip();
      } else if (k === "doubleDip") {
        update(G.doubleDip);
        sfx().join();
      } else {
        update((s) => G.startAskRoom(s, s.settings.askRoomSeconds));
        sfx().tick();
      }
    },
    onReveal: () => {
      const { state, result, checkpoint } = G.reveal(gameRef.current);
      update(() => state);
      if (result === "win") {
        sfx().correct();
        window.setTimeout(() => sfx().fanfare(), 700);
      } else if (result === "correct") {
        sfx().correct();
        if (checkpoint) window.setTimeout(() => sfx().fanfare(), 700);
      } else if (result === "wrong" || result === "retry") sfx().wrong();
    },
    onUnlock: () => update(G.unlock),
    onNext: () => markSeen(update((s) => G.nextQuestion(s, ctx))),
    onWalk: () => {
      update(G.walkAway);
      if (gameRef.current.outcome?.prize) sfx().fanfare();
    },
    onShowResult: () => update(G.endAfterWrong),
    onForfeit: () => {
      update(G.forfeit);
      sfx().wrong();
    },
    onTimer: (sec) => update((s) => G.setTimerMode(s, sec)),
    onTimerExpire: () => {
      update(G.expireTimer);
      sfx().timeUp();
    },
    onAskRoomEnd: () => update(G.endAskRoom),
    onHint: (h) => update((s) => G.setHint(s, h)),
  };

  const resolveSuggestion = (sg: Suggestion, approve: boolean) => {
    handledSuggestions.current.add(sg.id);
    setSuggestions((prev) => prev.filter((x) => x.id !== sg.id));
    if (approve) setCustom((prev) => [...prev.filter((q) => q.id !== sg.question.id), { ...sg.question, by: sg.by }]);
    void api.suggestionDone(code, hostKey, sg.id);
  };

  const addOwnQuestion = async (d: QuestionDraft): Promise<string | null> => {
    const q: Question = { id: `custom-${randomId(8)}`, ...d, by: game.settings.hostName || undefined };
    setCustom((prev) => [...prev, q]);
    return null;
  };

  const distribute = () => {
    const o = gameRef.current.outcome;
    if (!o?.prize) return;
    update((s) => G.celebrate(s, "payout", o.prize));
  };

  const closeCelebration = () => {
    setDismissed(game.celebration?.at ?? null);
    update(G.clearCelebration);
  };

  const inviteUrl = origin ? `${origin}/play/${code}` : "";
  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this invite link:", inviteUrl);
    }
  };
  const mailto = `mailto:?subject=${encodeURIComponent("Join my Hot Seat Quiz Night!")}&body=${encodeURIComponent(
    `You're invited to play Fastest Finger First!\n\nJoin here: ${inviteUrl}\nRoom code: ${code}\n\nBring your quickest fingers 🔥`,
  )}`;

  /* ------------------------------ render ------------------------------ */

  const celeb = game.celebration && game.celebration.at !== dismissed ? game.celebration : null;

  return (
    <div className="min-h-screen pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
        <Logo size="sm" />
        <div className="flex flex-wrap items-center gap-2">
          {sync && (
            <span
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs ${
                syncError || backend === "offline" ? "bg-red-900/60 text-red-200" : "bg-royal-800/70 text-violet-100"
              }`}
              title={
                backend === "memory"
                  ? "In-memory sync: great for local/LAN play and small Vercel demos. Add Upstash Redis env vars for guaranteed multi-device sync."
                  : backend === "redis"
                    ? "Redis-backed realtime sync"
                    : (syncError ?? "Connecting…")
              }
            >
              {syncError || backend === "offline" ? <CloudOff className="h-3.5 w-3.5" /> : <Cloud className="h-3.5 w-3.5" />}
              Room <b className="tracking-widest text-gold-300">{code}</b>
              <span className="hidden opacity-70 sm:inline">• {backend ?? "…"}</span>
              <span className="opacity-70">• {players.length} online</span>
            </span>
          )}
          {sync && suggestions.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSuggestions(true)}
              className="btn-gold flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs"
              title="Questions suggested by your friends"
            >
              <Inbox className="h-3.5 w-3.5" /> {suggestions.length} suggested
            </button>
          )}
          {game.phase !== "lobby" && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("End this game and return to the lobby?")) update(G.backToLobby);
              }}
              className="btn-ghost rounded-full px-3 py-1.5 text-xs"
            >
              Lobby
            </button>
          )}
          <SoundControls />
        </div>
      </header>

      {syncError && <p className="mx-auto mb-2 max-w-xl rounded-lg bg-red-900/50 px-3 py-2 text-center text-sm text-red-100">{syncError}</p>}

      {game.phase === "lobby" && (
        <main className="mx-auto grid max-w-6xl gap-6 px-4 lg:grid-cols-[1fr_380px]">
          <section className="space-y-6">
            <div className="panel rounded-3xl p-5 sm:p-7">
              <h1 className="text-3xl font-black gold-text sm:text-4xl">Host Dashboard</h1>
              <p className="mt-1 text-violet-200/80">
                {regionLabel(game.settings.region)} • {game.settings.levels} levels •{" "}
                {game.settings.timer === "auto" ? "auto timer" : game.settings.timer === "off" ? "untimed" : `${game.settings.timer}s timer`}
              </p>

              {sync && (
                <div className="mt-5 space-y-3">
                  <p className="text-xs uppercase tracking-widest text-gold-400">Invite contestants</p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input readOnly value={inviteUrl} className="field font-mono text-sm" onFocus={(e) => e.target.select()} />
                    <div className="flex gap-2">
                      <button type="button" onClick={copyInvite} className="btn-gold flex items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-sm">
                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy link"}
                      </button>
                      <a href={mailto} className="btn-ghost flex items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-sm">
                        <Mail className="h-4 w-4" /> Email
                      </a>
                    </div>
                  </div>
                  <p className="text-sm text-violet-200/80">
                    Or open <b>{origin.replace(/^https?:\/\//, "")}</b> on a phone and enter code{" "}
                    <b className="tracking-[0.3em] text-gold-300">{code}</b>
                  </p>
                </div>
              )}

              {sync && (
                <div className="mt-6 flex rounded-full bg-royal-950/70 p-1">
                  <button
                    type="button"
                    onClick={() => setSkipFFF(false)}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-bold ${!skipFFF ? "btn-gold" : "text-violet-200"}`}
                  >
                    <Zap className="h-4 w-4" /> Fastest Finger First
                  </button>
                  <button
                    type="button"
                    onClick={() => setSkipFFF(true)}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-bold ${skipFFF ? "btn-gold" : "text-violet-200"}`}
                  >
                    <UserPlus className="h-4 w-4" /> Direct Hot Seat
                  </button>
                </div>
              )}

              {!skipFFF && sync ? (
                <div className="mt-5 space-y-3">
                  <p className="text-sm text-violet-200/80">
                    3 rapid-fire ordering questions on every phone. The fastest fully-accurate player is crowned and sent to the Hot Seat.
                  </p>
                  <button
                    type="button"
                    disabled={!players.length}
                    onClick={() => void startFFF()}
                    className="btn-gold flex w-full items-center justify-center gap-2 rounded-full py-4 text-lg"
                  >
                    <Zap className="h-5 w-5" /> Start Fastest Finger First {players.length ? `(${players.length})` : ""}
                  </button>
                  {!players.length && <p className="text-center text-xs text-violet-200/60">Waiting for at least one contestant to join…</p>}
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  <p className="text-sm text-violet-200/80">
                    In-person mode: type the contestant&apos;s details, read questions aloud and lock their verbal answers on this screen.
                  </p>
                  <div className="flex items-center gap-4">
                    <label className="relative cursor-pointer">
                      <FaceBadge photo={manual.photo || null} name={manual.name} size={72} />
                      <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-gold-500 text-royal-950">
                        <Camera className="h-4 w-4" />
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="user"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) setManual((m) => ({ ...m, photo: "" }));
                          if (f) {
                            const url = await fileToSmallDataUrl(f, 200).catch(() => "");
                            setManual((m) => ({ ...m, photo: url }));
                          }
                        }}
                      />
                    </label>
                    <div className="grid flex-1 gap-2 sm:grid-cols-2">
                      <input
                        className="field"
                        placeholder="Contestant name"
                        value={manual.name}
                        maxLength={30}
                        onChange={(e) => setManual((m) => ({ ...m, name: e.target.value }))}
                      />
                      <input
                        className="field"
                        placeholder="City / State"
                        value={manual.city}
                        maxLength={40}
                        onChange={(e) => setManual((m) => ({ ...m, city: e.target.value }))}
                      />
                    </div>
                  </div>
                  <button type="button" disabled={!manual.name.trim()} onClick={startManual} className="btn-gold w-full rounded-full py-4 text-lg">
                    Take the Hot Seat →
                  </button>
                </div>
              )}
            </div>

            <div className="panel rounded-3xl p-5 sm:p-7">
              <button
                type="button"
                onClick={() => setShowSettings((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="flex items-center gap-2 text-lg font-black">
                  <Settings2 className="h-5 w-5 text-gold-400" /> Game settings & rewards
                </span>
                <span className="text-sm text-gold-300">{showSettings ? "Hide" : "Show"}</span>
              </button>
              {showSettings && (
                <div className="mt-5">
                  <SettingsPanel
                    settings={game.settings}
                    onChange={(st) => update((s) => ({ ...s, settings: st, v: s.v + 1 }))}
                    custom={custom}
                    onCustom={setCustom}
                    seen={seen}
                    onResetSeen={() => {
                      setSeen([]);
                      setSeenFFF([]);
                    }}
                    onAddQuestion={() => setAddingQuestion(true)}
                  />
                </div>
              )}
            </div>
          </section>

          {sync && (
            <aside className="panel h-fit rounded-3xl p-5">
              <p className="mb-3 flex items-center gap-2 font-black">
                <Users className="h-5 w-5 text-gold-400" /> Contestants ({players.length})
              </p>
              <ul className="space-y-2">
                {players.map((p) => (
                  <li key={p.id} className="flex animate-rise items-center gap-3 rounded-xl bg-royal-950/60 p-2">
                    <FaceBadge photo={photos[p.id]} name={p.name} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{p.name}</p>
                      <p className="truncate text-xs text-violet-200/70">{p.city || "—"}</p>
                    </div>
                    {game.pastContestants.includes(p.id) && <span className="text-[10px] text-violet-300/70">played</span>}
                    {skipFFF && (
                      <button type="button" onClick={() => startFromPlayer(p.id)} className="btn-ghost rounded-full px-2.5 py-1 text-xs">
                        Hot Seat
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void api.kick(code, hostKey, p.id)}
                      className="rounded-full p-1.5 text-violet-200/50 hover:text-red-300"
                      title="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
              {!players.length && (
                <p className="rounded-xl border border-dashed border-gold-500/30 p-6 text-center text-sm text-violet-200/70">
                  Share the link — players appear here as they join.
                </p>
              )}
              <p className="mt-4 flex items-start gap-2 text-xs text-violet-200/60">
                <Inbox className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-400" />
                Friends can tap “Suggest a question” on their phones. You approve each one before it enters your pool.
              </p>
            </aside>
          )}
        </main>
      )}

      {game.phase === "fff" && game.fff && (
        <FFFHostView
          fff={game.fff}
          live={G.computeFFFResults(game, players, answers)}
          players={players}
          photos={photos}
          onFinish={finishFFF}
          offset={0}
        />
      )}

      {game.phase === "fff-results" && game.fff && (
        <FFFResultsView
          fff={game.fff}
          results={game.fffResults ?? []}
          photos={photos}
          winnerId={pickFFFWinner(game.fffResults ?? [], game.pastContestants)}
          excluded={game.pastContestants}
          onStart={startFromPlayer}
          onRerun={() => void startFFF()}
          onBack={() => update(G.backToLobby)}
        />
      )}

      {game.phase === "playing" && <GameStage state={game} photo={contestantPhoto} host={host} />}

      {game.phase === "ended" && (
        <EndScreen
          state={game}
          photo={contestantPhoto}
          onDistribute={distribute}
          onCheque={() => setCheque(true)}
          onLobby={() => update(G.backToLobby)}
          onNewFFF={sync && players.length ? () => void startFFF() : undefined}
        />
      )}

      {celeb && celeb.kind !== "payout" && game.contestant && (
        <CelebrationOverlay celebration={celeb} name={game.contestant.name} photo={contestantPhoto} onClose={closeCelebration} />
      )}
      {celeb && celeb.kind === "payout" && game.contestant && (
        <UpiOverlay
          at={celeb.at}
          name={game.contestant.name}
          reward={celeb.text}
          photo={contestantPhoto}
          hostName={game.settings.hostName}
          onClose={closeCelebration}
        />
      )}
      {showSuggestions && (
        <SuggestionsModal
          suggestions={suggestions}
          onApprove={(sg) => resolveSuggestion(sg, true)}
          onReject={(sg) => resolveSuggestion(sg, false)}
          onClose={() => setShowSuggestions(false)}
        />
      )}
      {addingQuestion && (
        <QuestionForm
          title="Add your own question"
          intro="Saved to the question pool on this device and mixed into future games at the difficulty you pick."
          submitLabel="Add to my question pool"
          onSubmit={addOwnQuestion}
          onCancel={() => setAddingQuestion(false)}
        />
      )}
      {cheque && game.contestant && game.outcome && (
        <ChequeModal
          name={game.contestant.name}
          reward={game.outcome.prize}
          hostName={game.settings.hostName}
          photo={contestantPhoto}
          levelReached={game.outcome.levelReached}
          onClose={() => setCheque(false)}
        />
      )}
    </div>
  );
}
