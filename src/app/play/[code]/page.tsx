"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";

const PlayApp = dynamic(() => import("@/components/PlayApp"), {
  ssr: false,
  loading: () => <p className="p-10 text-center text-violet-200">Connecting…</p>,
});

export default function PlayPage() {
  const params = useParams<{ code: string }>();
  const code = String(params.code ?? "").toUpperCase();
  return <PlayApp key={code} code={code} />;
}
