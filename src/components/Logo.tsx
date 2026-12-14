import Link from "next/link";

export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dims = size === "lg" ? "h-28 w-28 text-4xl" : size === "md" ? "h-12 w-12 text-lg" : "h-9 w-9 text-sm";
  return (
    <Link href="/" className="flex items-center gap-3">
      <span
        className={`${dims} relative grid shrink-0 place-items-center rounded-full font-black text-royal-950 animate-glow`}
        style={{
          background: "conic-gradient(from 0deg, #c8941c, #fff1c1, #e9b73b, #c8941c, #fff1c1, #c8941c)",
        }}
      >
        <span className="grid h-[86%] w-[86%] place-items-center rounded-full bg-gradient-to-b from-royal-700 to-plum-900 text-gold-300">
          ₹?
        </span>
      </span>
      {size !== "lg" && (
        <span className="leading-tight">
          <span className="block text-sm font-black tracking-widest gold-text">HOT SEAT</span>
          <span className="block text-[10px] uppercase tracking-[0.3em] text-violet-200/70">Quiz Night</span>
        </span>
      )}
    </Link>
  );
}
