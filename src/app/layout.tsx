import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CBR600RR PC40 · 1:1 CAD teardown",
  description: "Millimetre-scale procedural CAD and disassembly viewer for the 2012 Honda CBR600RR (PC40)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="h-full overflow-hidden bg-[#0b0f14] font-sans">{children}</body>
    </html>
  );
}
