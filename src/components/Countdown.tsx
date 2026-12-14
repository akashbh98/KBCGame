"use client";

import { Infinity as InfinityIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/sound";

interface Props {
  total: number;
  endsAt: number | null;
  remaining: number | null;
  /** ms to add to local Date.now() to get the host's clock. */
  offset?: number;
  size?: number;
  tick?: boolean;
  onExpire?: () => void;
  label?: string;
}

export function Countdown({ total, endsAt, remaining, offset = 0, size = 88, tick = false, onExpire, label }: Props) {
  const [now, setNow] = useState(0);
  const fired = useRef<number | null>(null);
  const lastSec = useRef<number | null>(null);

  useEffect(() => {
    if (endsAt === null) return;
    const update = () => setNow(Date.now() + offset);
    const first = window.setTimeout(update, 0);
    const id = window.setInterval(update, 200);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [endsAt, offset]);

  const ms = !total ? null : endsAt !== null ? (now ? Math.min(total * 1000, Math.max(0, endsAt - now)) : (remaining ?? total * 1000)) : (remaining ?? total * 1000);
  const secs = ms === null ? null : Math.ceil(ms / 1000);

  useEffect(() => {
    if (secs === null || endsAt === null) return;
    if (tick && secs !== lastSec.current && secs > 0 && secs <= 10) sfx().tick();
    lastSec.current = secs;
    if (secs === 0 && onExpire && fired.current !== endsAt) {
      fired.current = endsAt;
      onExpire();
    }
  }, [secs, endsAt, tick, onExpire]);

  const frac = ms === null ? 1 : ms / (total * 1000);
  const r = size / 2 - 6;
  const circ = 2 * Math.PI * r;
  const danger = secs !== null && secs <= 10;

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(255 255 255 / 0.12)" strokeWidth={6} fill="rgb(5 8 38 / 0.85)" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={danger ? "#ef4444" : "#f8d46b"}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - frac)}
          style={{ transition: "stroke-dashoffset 0.25s linear, stroke 0.3s" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        {secs === null ? (
          <InfinityIcon className="text-gold-300" style={{ width: size * 0.4, height: size * 0.4 }} />
        ) : (
          <span className={`font-black tabular-nums ${danger ? "text-red-400" : "text-gold-300"}`} style={{ fontSize: size * 0.34 }}>
            {secs}
          </span>
        )}
        {label && <span className="absolute bottom-[18%] text-[9px] uppercase tracking-widest text-violet-200/70">{label}</span>}
      </div>
    </div>
  );
}
