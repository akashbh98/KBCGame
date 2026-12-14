"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";

const HostApp = dynamic(() => import("@/components/HostApp"), {
  ssr: false,
  loading: () => <p className="p-10 text-center text-violet-200">Opening the studio…</p>,
});

export default function HostPage() {
  const params = useParams<{ code: string }>();
  const code = String(params.code ?? "").toUpperCase();
  return <HostApp key={code} code={code} mode="multiplayer" />;
}
