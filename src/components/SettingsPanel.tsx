"use client";

import { Download, FileJson, History, Plus, RotateCcw, ShieldCheck, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { CUSTOM_TEMPLATE, bankStats, parseCustomQuestions, totalQuestionIds } from "@/lib/questions";
import { REGIONS } from "@/lib/regions";
import { CASH_REWARDS_12, CASH_REWARDS_15, REWARD_PRESETS, defaultRewards, defaultSafeHavens } from "@/lib/rewards";
import type { Question, Settings } from "@/lib/types";

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  custom: Question[];
  onCustom: (q: Question[]) => void;
  locked?: boolean;
  seen: string[];
  onResetSeen: () => void;
  onAddQuestion: () => void;
}

export function SettingsPanel({ settings, onChange, custom, onCustom, locked = false, seen, onResetSeen, onAddQuestion }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const stats = bankStats();
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });

  const setLevels = (levels: 12 | 15) =>
    set({ levels, rewards: defaultRewards(levels), safeHavens: defaultSafeHavens(levels) });

  const setReward = (i: number, v: string) => {
    const rewards = [...settings.rewards];
    rewards[i] = v;
    set({ rewards });
  };

  const toggleSafe = (i: number) =>
    set({
      safeHavens: settings.safeHavens.includes(i)
        ? settings.safeHavens.filter((s) => s !== i)
        : [...settings.safeHavens, i].sort((a, b) => a - b),
    });

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const qs = parseCustomQuestions(await f.text());
      onCustom([...custom, ...qs]);
      setMsg(`Added ${qs.length} custom question${qs.length === 1 ? "" : "s"}.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not read file");
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const downloadJson = (text: string, name: string) => {
    const blob = new Blob([text], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const downloadTemplate = () => downloadJson(CUSTOM_TEMPLATE, "hot-seat-questions-template.json");
  const exportPool = () =>
    downloadJson(
      JSON.stringify(custom.map(({ q, options, answer, tier, category, fact, by }) => ({ q, options, answer, tier, category, fact, by })), null, 2),
      "hot-seat-my-questions.json",
    );

  const all = totalQuestionIds(custom);
  const seenSet = new Set(seen);
  const fresh = all.filter((id) => !seenSet.has(id)).length;

  return (
    <fieldset disabled={locked} className="space-y-6 disabled:opacity-60">
      <datalist id="reward-presets">
        {REWARD_PRESETS.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-xs uppercase tracking-widest text-gold-400">Host name (cheque signature)</span>
          <input className="field" value={settings.hostName} maxLength={30} onChange={(e) => set({ hostName: e.target.value })} />
        </label>
        <div className="space-y-1.5">
          <span className="text-xs uppercase tracking-widest text-gold-400">Number of levels</span>
          <div className="flex gap-2">
            {([12, 15] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setLevels(n)}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold ${settings.levels === n ? "btn-gold" : "btn-ghost"}`}
              >
                {n} questions
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs uppercase tracking-widest text-gold-400">Contestant region / local trivia</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => set({ region: r.id })}
              className={`rounded-lg px-3 py-2 text-left text-sm ${settings.region === r.id ? "btn-gold" : "btn-ghost"}`}
            >
              <span className="block font-bold">{r.label}</span>
              <span className={`block text-[11px] ${settings.region === r.id ? "text-royal-900" : "text-violet-200/70"}`}>{r.blurb}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-violet-200/70">Local questions are mixed into every 3rd level (2, 5, 8…) at a matching difficulty.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <span className="text-xs uppercase tracking-widest text-gold-400">Question timer</span>
          <select className="field" value={settings.timer} onChange={(e) => set({ timer: e.target.value as Settings["timer"] })}>
            <option value="auto">Auto — 30s early, 45s middle, untimed finale</option>
            <option value="30">Strict 30 seconds</option>
            <option value="45">45 seconds</option>
            <option value="off">Untimed (dramatic pause)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <span className="text-xs uppercase tracking-widest text-gold-400">Ask the Room countdown</span>
          <div className="flex gap-2">
            {([30, 45, 0] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => set({ askRoomSeconds: n })}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold ${settings.askRoomSeconds === n ? "btn-gold" : "btn-ghost"}`}
              >
                {n ? `${n}s` : "Unlimited"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs uppercase tracking-widest text-gold-400">Reward ladder (click shield = safe haven)</span>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost rounded-full px-3 py-1 text-xs" onClick={() => set({ rewards: defaultRewards(settings.levels) })}>
              <RotateCcw className="mr-1 inline h-3 w-3" /> Fun prizes
            </button>
            <button
              type="button"
              className="btn-ghost rounded-full px-3 py-1 text-xs"
              onClick={() => set({ rewards: settings.levels === 15 ? [...CASH_REWARDS_15] : [...CASH_REWARDS_12] })}
            >
              ₹ Cash ladder
            </button>
          </div>
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {Array.from({ length: settings.levels }, (_, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-6 text-right text-xs tabular-nums text-gold-400">{i + 1}</span>
              <input
                className="field !py-1.5 text-sm"
                list="reward-presets"
                value={settings.rewards[i] ?? ""}
                maxLength={60}
                onChange={(e) => setReward(i, e.target.value)}
              />
              <button
                type="button"
                onClick={() => toggleSafe(i)}
                className={`rounded-md p-1.5 ${settings.safeHavens.includes(i) ? "bg-gold-500 text-royal-950" : "text-violet-200/40 hover:text-gold-300"}`}
                title="Toggle safe haven"
              >
                <ShieldCheck className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-dashed border-gold-500/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs uppercase tracking-widest text-gold-400">Question bank</span>
          <span className="text-xs text-violet-200/70">
            {stats.general} curated • {stats.regional} local • {stats.fff} fastest-finger • {custom.length} custom
          </span>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-violet-200/80">
          <History className="h-3.5 w-3.5 text-gold-400" />
          {fresh} of {all.length} questions not yet played on this device — fresh ones are picked first.
          {seen.length > 0 && (
            <button type="button" onClick={onResetSeen} className="ml-1 text-gold-300 underline">
              Reset history
            </button>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onAddQuestion} className="btn-gold flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" /> Add a question
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs">
            <Upload className="h-3.5 w-3.5" /> Upload custom JSON
          </button>
          <button type="button" onClick={downloadTemplate} className="btn-ghost flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs">
            <FileJson className="h-3.5 w-3.5" /> Template
          </button>
          {custom.length > 0 && (
            <button type="button" onClick={exportPool} className="btn-ghost flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs">
              <Download className="h-3.5 w-3.5" /> Export my questions
            </button>
          )}
          {custom.length > 0 && (
            <button type="button" onClick={() => onCustom([])} className="btn-ghost rounded-full px-3 py-1.5 text-xs text-red-300">
              Clear custom
            </button>
          )}
        </div>
        {msg && <p className="text-xs text-gold-300">{msg}</p>}
      </div>
    </fieldset>
  );
}
