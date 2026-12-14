"use client";

import dynamic from "next/dynamic";

const HostApp = dynamic(() => import("@/components/HostApp"), {
  ssr: false,
  loading: () => <p className="p-10 text-center text-violet-200">Opening the studio…</p>,
});

export default function HotSeatPage() {
  return <HostApp code="LOCAL" mode="hotseat" />;
}
