"use client";

import { Check, Loader2, X } from "lucide-react";
import { useState } from "react";
import type { QuestionDraft } from "@/lib/client";
import type { Category, Tier } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D"];
const TIERS: { tier: Tier; label: string }[] = [
  { tier: 1, label: "Easy (Class 5)" },
  { tier: 2, label: "Class 6–7" },
  { tier: 3, label: "Medium (Class 8)" },
  { tier: 4, label: "Class 9" },
  { tier: 5, label: "Hard (Class 10)" },
];
const CATEGORIES: Category[] = ["General", "Science", "History", "Geography", "Civics", "Pop Culture", "Sports", "Mythology", "Arts & Culture", "Local"];

export function validateDraft(d: QuestionDraft): string | null {
  if (d.q.trim().length < 8) return "Write a slightly longer question.";
  if (d.options.some((o) => !o.trim())) return "Fill in all four options.";
  if (new Set(d.options.map((o) => o.trim().toLowerCase())).size < 4) return "The four options must be different.";
  return null;
}

/** Form for writing a question — used by guests (suggest) and the host (add directly). */
export function QuestionForm({
  title,
  intro,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  title: string;
  intro?: string;
  submitLabel: string;
  /** Resolve with an error message, or null on success. */
  onSubmit: (d: QuestionDraft) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [d, setD] = useState<QuestionDraft>({ q: "", options: ["", "", "", ""], answer: 0, tier: 2, category: "General", fact: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateDraft(d);
    if (v) return setError(v);
    setBusy(true);
    setError(null);
    const err = await onSubmit({ ...d, q: d.q.trim(), options: d.options.map((o) => o.trim()) as QuestionDraft["options"], fact: d.fact?.trim() || undefined });
    setBusy(false);
    if (err) setError(err);
    else setDone(true);
  };

  const another = () => {
    setD((x) => ({ ...x, q: "", options: ["", "", "", ""], answer: 0, fact: "" }));
    setDone(false);
  };

  return (
    <div className="fixed inset-0 z-[67] grid place-items-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm" onClick={onCancel}>
      <div className="panel my-6 w-full max-w-lg animate-pop rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-black gold-text">{title}</h3>
          <button type="button" onClick={onCancel} className="rounded-full p-1 text-violet-200 hover:text-white" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {done ? (
          <div className="space-y-4 py-4 text-center">
            <Check className="mx-auto h-12 w-12 text-emerald-400" />
            <p className="font-bold">Thank you! Question saved.</p>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={another} className="btn-ghost rounded-full px-4 py-2 text-sm">
                Add another
              </button>
              <button type="button" onClick={onCancel} className="btn-gold rounded-full px-4 py-2 text-sm">
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            {intro && <p className="text-sm text-violet-200/80">{intro}</p>}
            <textarea
              className="field min-h-[70px] resize-y"
              placeholder="Your question…"
              maxLength={200}
              value={d.q}
              onChange={(e) => setD((x) => ({ ...x, q: e.target.value }))}
            />
            <p className="text-xs text-violet-200/70">Tap the letter of the correct answer.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {d.options.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setD((x) => ({ ...x, answer: i }))}
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-black ${d.answer === i ? "bg-emerald-500 text-white" : "btn-ghost text-gold-300"}`}
                    aria-label={`Mark ${LETTERS[i]} as correct`}
                  >
                    {d.answer === i ? <Check className="h-4 w-4" /> : LETTERS[i]}
                  </button>
                  <input
                    className="field !py-2 text-sm"
                    placeholder={`Option ${LETTERS[i]}`}
                    maxLength={80}
                    value={o}
                    onChange={(e) =>
                      setD((x) => {
                        const options = [...x.options] as QuestionDraft["options"];
                        options[i] = e.target.value;
                        return { ...x, options };
                      })
                    }
                  />
                </div>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <select className="field text-sm" value={d.tier} onChange={(e) => setD((x) => ({ ...x, tier: Number(e.target.value) as Tier }))}>
                {TIERS.map((t) => (
                  <option key={t.tier} value={t.tier}>
                    {t.label}
                  </option>
                ))}
              </select>
              <select className="field text-sm" value={d.category} onChange={(e) => setD((x) => ({ ...x, category: e.target.value as Category }))}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <input
              className="field text-sm"
              placeholder="Fun fact shown after the answer (optional)"
              maxLength={200}
              value={d.fact}
              onChange={(e) => setD((x) => ({ ...x, fact: e.target.value }))}
            />
            {error && <p className="text-sm text-red-300">{error}</p>}
            <button type="submit" disabled={busy} className="btn-gold flex w-full items-center justify-center gap-2 rounded-full py-3">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} {submitLabel}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
