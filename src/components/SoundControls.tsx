"use client";

import { Music2, Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import { sfx } from "@/lib/sound";

function useSound() {
  return useSyncExternalStore(
    (cb) => sfx().subscribe(cb),
    () => (sfx().muted ? 1 : 0) + (sfx().suspense ? 2 : 0),
    () => 0,
  );
}

export function SoundControls({ showSuspense = true }: { showSuspense?: boolean }) {
  const bits = useSound();
  const muted = (bits & 1) === 1;
  const suspense = (bits & 2) === 2;
  return (
    <div className="flex items-center gap-2">
      {showSuspense && (
        <button
          type="button"
          onClick={() => sfx().toggleSuspense()}
          className={`btn-ghost flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs ${suspense ? "border-gold-300 text-gold-300" : ""}`}
          title="Toggle suspense background loop"
        >
          <Music2 className={`h-4 w-4 ${suspense ? "animate-pulse" : ""}`} />
          <span className="hidden sm:inline">Suspense {suspense ? "On" : "Off"}</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => sfx().toggleMute()}
        className="btn-ghost flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs"
        title={muted ? "Unmute" : "Mute"}
        aria-label={muted ? "Unmute" : "Mute"}
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        <span className="hidden sm:inline">{muted ? "Muted" : "Sound"}</span>
      </button>
    </div>
  );
}
