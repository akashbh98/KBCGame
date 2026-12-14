"use client";

import { ArrowRight, Crown, FileText, MapPin, Mic, Smartphone, Sparkles, Users, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";
import { newRoomCode } from "@/lib/client";
import { sfx } from "@/lib/sound";

const FEATURES = [
  { icon: Zap, title: "Fastest Finger First", text: "3 rapid ordering questions on every phone, timed to the millisecond." },
  { icon: MapPin, title: "Local trivia", text: "10 city packs: Varanasi, Muzaffarnagar, Chandigarh, Delhi, Jaipur, Mumbai, Lucknow, Kolkata, Bengaluru, Hyderabad." },
  { icon: Sparkles, title: "4 lifelines", text: "50:50, Flip the Question, Double Dip and Ask the Room." },
  { icon: Crown, title: "Funny prizes", text: "From a pack of chips to a 100-Year Assurance Platform Subscription." },
  { icon: FileText, title: "Winner's cheque", text: "Printable souvenir cheque + UPI-style payout animation." },
  { icon: Mic, title: "Studio sound", text: "Synthesized suspense, lock-in, fanfare & buzzer — no downloads." },
];

export function Landing() {
  const router = useRouter();
  const [code, setCode] = useState("");

  const host = () => {
    sfx().unlock();
    router.push(`/host/${newRoomCode()}`);
  };

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (c.length >= 4) router.push(`/play/${c}`);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <section className="flex flex-col items-center text-center">
        <Logo size="lg" />
        <h1 className="mt-6 text-5xl font-black tracking-tight sm:text-7xl">
          <span className="gold-text">Hot Seat</span>
          <span className="block text-2xl font-bold tracking-[0.4em] text-violet-200 sm:text-3xl">QUIZ NIGHT</span>
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-violet-100/90">
          A studio-style millionaire quiz for family nights, classrooms and parties. Class 5 → Class 10 general knowledge, 12–15 levels, safe havens and gloriously silly rewards.
        </p>
      </section>

      <section className="mt-10 grid gap-5 md:grid-cols-3">
        <div className="panel flex flex-col rounded-3xl p-6">
          <Users className="h-8 w-8 text-gold-400" />
          <h2 className="mt-3 text-xl font-black">Multiplayer Room</h2>
          <p className="mt-1 flex-1 text-sm text-violet-200/80">
            Create a room, share the link, and let guests race in Fastest Finger First from their phones. The winner takes the Hot Seat.
          </p>
          <button type="button" onClick={host} className="btn-gold mt-5 flex items-center justify-center gap-2 rounded-full py-3">
            Create room <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="panel flex flex-col rounded-3xl p-6">
          <Mic className="h-8 w-8 text-gold-400" />
          <h2 className="mt-3 text-xl font-black">In-Person Hot Seat</h2>
          <p className="mt-1 flex-1 text-sm text-violet-200/80">
            Skip FFF. One shared screen (perfect on a projector): type the contestant&apos;s name, read questions aloud and lock answers yourself.
          </p>
          <Link href="/hotseat" className="btn-gold mt-5 flex items-center justify-center gap-2 rounded-full py-3">
            Start hot seat <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <form onSubmit={join} className="panel flex flex-col rounded-3xl p-6">
          <Smartphone className="h-8 w-8 text-gold-400" />
          <h2 className="mt-3 text-xl font-black">Join a Game</h2>
          <p className="mt-1 text-sm text-violet-200/80">Got a room code from your host? Enter it here.</p>
          <input
            className="field mt-4 text-center font-mono text-2xl uppercase tracking-[0.4em]"
            placeholder="CODE"
            maxLength={8}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^a-z0-9]/gi, ""))}
          />
          <button type="submit" disabled={code.length < 4} className="btn-gold mt-3 flex items-center justify-center gap-2 rounded-full py-3">
            Join <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </section>

      <section className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex gap-3 rounded-2xl border border-gold-500/20 bg-royal-950/40 p-4">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gold-400" />
            <div>
              <p className="font-bold">{title}</p>
              <p className="text-sm text-violet-200/75">{text}</p>
            </div>
          </div>
        ))}
      </section>

      <footer className="mt-12 text-center text-xs text-violet-200/50">
        An original fan-made quiz game. Rewards are for fun — the cheque is not legal tender!
      </footer>
    </main>
  );
}
