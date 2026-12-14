import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hot Seat Quiz Night",
  description: "A studio-style millionaire quiz game for parties, classrooms and family nights — with Fastest Finger First, lifelines and funny prizes.",
};

export const viewport: Viewport = {
  themeColor: "#050826",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <div className="studio-rays" aria-hidden />
        <div className="relative z-10 min-h-screen overflow-x-clip">{children}</div>
      </body>
    </html>
  );
}
