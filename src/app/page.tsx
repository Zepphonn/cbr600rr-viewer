"use client";
import dynamic from "next/dynamic";

const Viewer = dynamic(() => import("@/components/Viewer"), {
  ssr: false,
  loading: () => <div className="flex h-screen items-center justify-center bg-[#0b0f14] text-sm text-slate-400">Loading PC40 CAD…</div>,
});

export default function Page() {
  return <Viewer />;
}
