import { Crown, User } from "lucide-react";

export function FaceBadge({
  photo,
  name,
  size = 96,
  crown = false,
  className = "",
}: {
  photo?: string | null;
  name?: string;
  size?: number;
  crown?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative inline-block ${className}`} style={{ width: size, height: size }}>
      {crown && (
        <Crown
          className="absolute left-1/2 z-10 -translate-x-1/2 text-gold-400 drop-shadow-[0_0_10px_rgba(248,212,107,0.9)] animate-float"
          style={{ top: -size * 0.42, width: size * 0.6, height: size * 0.6 }}
          fill="currentColor"
          strokeWidth={1.2}
        />
      )}
      <div
        className="h-full w-full rounded-full p-[3px] shadow-[0_0_24px_rgba(233,183,59,0.6)]"
        style={{ background: "conic-gradient(#c8941c, #fff1c1, #e9b73b, #c8941c)" }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={name ?? "Contestant"} className="h-full w-full rounded-full object-cover" />
        ) : (
          <div className="grid h-full w-full place-items-center rounded-full bg-gradient-to-b from-royal-700 to-plum-900 font-black text-gold-300">
            {name ? (
              <span style={{ fontSize: size * 0.38 }}>{name.trim().charAt(0).toUpperCase()}</span>
            ) : (
              <User style={{ width: size * 0.5, height: size * 0.5 }} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
