"use client";

import { Download, Printer, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface ChequeProps {
  name: string;
  reward: string;
  hostName: string;
  photo?: string | null;
  levelReached: number;
  onClose: () => void;
}

const W = 1400;
const H = 640;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

async function drawCheque(canvas: HTMLCanvasElement, p: Omit<ChequeProps, "onClose">) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = W;
  canvas.height = H;

  // Paper
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#fdf6e3");
  bg.addColorStop(0.5, "#f7ecd0");
  bg.addColorStop(1, "#efe0b8");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Guilloche pattern
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = "#2536a8";
  for (let i = 0; i < 60; i++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const y = H / 2 + Math.sin(x / 60 + i * 0.35) * (40 + i * 4) * Math.cos(i * 0.2);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Header band
  const band = ctx.createLinearGradient(0, 0, W, 0);
  band.addColorStop(0, "#0a0f3d");
  band.addColorStop(0.6, "#2e0f57");
  band.addColorStop(1, "#1a2780");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, 110);
  ctx.fillStyle = "#e9b73b";
  ctx.fillRect(0, 110, W, 6);

  // Logo coin
  ctx.beginPath();
  ctx.arc(80, 55, 38, 0, Math.PI * 2);
  const coin = ctx.createRadialGradient(70, 45, 5, 80, 55, 40);
  coin.addColorStop(0, "#fff1c1");
  coin.addColorStop(1, "#c8941c");
  ctx.fillStyle = coin;
  ctx.fill();
  ctx.fillStyle = "#1d0838";
  ctx.font = "900 30px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("₹?", 80, 57);

  ctx.textAlign = "left";
  ctx.fillStyle = "#f8d46b";
  ctx.font = "900 40px 'Trebuchet MS', sans-serif";
  ctx.fillText("HOT SEAT QUIZ BANK", 140, 46);
  ctx.fillStyle = "#c4b5fd";
  ctx.font = "500 18px 'Trebuchet MS', sans-serif";
  ctx.fillText("Studio Branch • IFSC: QUIZ0000001 • Non-negotiable souvenir cheque", 140, 80);

  // Date box
  const date = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" });
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#2536a8";
  ctx.lineWidth = 2;
  ctx.fillRect(W - 330, 140, 290, 52);
  ctx.strokeRect(W - 330, 140, 290, 52);
  ctx.fillStyle = "#0a0f3d";
  ctx.font = "600 16px 'Trebuchet MS', sans-serif";
  ctx.fillText("DATE", W - 320, 130);
  ctx.font = "700 28px 'Courier New', monospace";
  ctx.fillText(date, W - 310, 168);

  // Photo
  let textLeft = 60;
  if (p.photo) {
    const img = await loadImage(p.photo);
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(130, 300, 72, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, 58, 228, 144, 144);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(130, 300, 74, 0, Math.PI * 2);
      ctx.strokeStyle = "#c8941c";
      ctx.lineWidth = 6;
      ctx.stroke();
      textLeft = 240;
    }
  }

  // Pay line
  ctx.fillStyle = "#0a0f3d";
  ctx.font = "600 22px 'Trebuchet MS', sans-serif";
  ctx.fillText("PAY", textLeft, 255);
  ctx.font = "700 italic 44px Georgia, serif";
  ctx.fillStyle = "#1d0838";
  ctx.fillText(p.name, textLeft + 70, 255);
  ctx.strokeStyle = "#0a0f3d";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(textLeft + 60, 268);
  ctx.lineTo(W - 60, 268);
  ctx.stroke();

  // Reward line
  ctx.fillStyle = "#0a0f3d";
  ctx.font = "600 22px 'Trebuchet MS', sans-serif";
  ctx.fillText("THE REWARD OF", textLeft, 330);
  ctx.font = "700 italic 34px Georgia, serif";
  ctx.fillStyle = "#1d0838";
  const lines = wrap(ctx, p.reward, W - textLeft - 520);
  lines.forEach((l, i) => ctx.fillText(l, textLeft + 200, 330 + i * 42));
  ctx.beginPath();
  ctx.moveTo(textLeft + 190, 343);
  ctx.lineTo(W - 400, 343);
  ctx.stroke();

  // Amount box
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#c8941c";
  ctx.lineWidth = 4;
  ctx.fillRect(W - 360, 290, 320, 90);
  ctx.strokeRect(W - 360, 290, 320, 90);
  ctx.fillStyle = "#1d0838";
  ctx.textAlign = "center";
  ctx.font = "900 26px 'Trebuchet MS', sans-serif";
  const boxLines = wrap(ctx, p.reward, 290);
  boxLines.forEach((l, i) => ctx.fillText(l, W - 200, 335 + (i - (boxLines.length - 1) / 2) * 30));
  ctx.textAlign = "left";

  ctx.fillStyle = "#4a1a85";
  ctx.font = "600 20px 'Trebuchet MS', sans-serif";
  ctx.fillText(`For answering ${p.levelReached} question${p.levelReached === 1 ? "" : "s"} correctly in the Hot Seat`, textLeft, 430);

  // Signature
  ctx.textAlign = "center";
  ctx.fillStyle = "#1a2780";
  ctx.font = "italic 48px 'Brush Script MT', 'Segoe Script', cursive";
  ctx.fillText(p.hostName, W - 230, 500);
  ctx.strokeStyle = "#0a0f3d";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W - 400, 515);
  ctx.lineTo(W - 60, 515);
  ctx.stroke();
  ctx.fillStyle = "#0a0f3d";
  ctx.font = "600 16px 'Trebuchet MS', sans-serif";
  ctx.fillText("AUTHORISED SIGNATORY (HOST)", W - 230, 540);
  ctx.textAlign = "left";

  // MICR line
  ctx.fillStyle = "#0a0f3d";
  ctx.font = "700 26px 'Courier New', monospace";
  const serial = String(Date.now()).slice(-6);
  ctx.fillText(`⑆${serial}⑆  ${"110".padStart(3, "0")}QUIZ${p.levelReached.toString().padStart(2, "0")}⑈  000015⑉`, 60, H - 40);

  // Border
  ctx.strokeStyle = "#c8941c";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);
}

export function ChequeModal(props: ChequeProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const { name, reward, hostName, photo, levelReached, onClose } = props;

  useEffect(() => {
    let alive = true;
    const c = ref.current;
    if (!c) return;
    void drawCheque(c, { name, reward, hostName, photo, levelReached }).then(() => {
      if (alive) setUrl(c.toDataURL("image/png"));
    });
    return () => {
      alive = false;
    };
  }, [name, reward, hostName, photo, levelReached]);

  const download = () => {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `hot-seat-cheque-${name.replace(/\s+/g, "-").toLowerCase()}.png`;
    a.click();
  };

  const print = () => {
    if (!url) return;
    const w = window.open("", "_blank", "width=1000,height=600");
    if (!w) return;
    w.document.write(
      `<html><head><title>Cheque – ${name.replace(/</g, "")}</title><style>@page{size:landscape;margin:10mm}body{margin:0;display:grid;place-items:center}img{width:100%}</style></head><body><img src="${url}" onload="setTimeout(()=>{window.print();},200)"/></body></html>`,
    );
    w.document.close();
  };

  return (
    <div className="fixed inset-0 z-[66] grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="panel w-full max-w-4xl animate-pop rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-black gold-text">Winner&apos;s Cheque</h3>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-violet-200 hover:text-white" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <canvas ref={ref} className="h-auto w-full rounded-lg shadow-2xl" />
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={print} disabled={!url} className="btn-ghost flex items-center gap-2 rounded-full px-4 py-2 text-sm">
            <Printer className="h-4 w-4" /> Print / Save PDF
          </button>
          <button type="button" onClick={download} disabled={!url} className="btn-gold flex items-center gap-2 rounded-full px-4 py-2 text-sm">
            <Download className="h-4 w-4" /> Download PNG
          </button>
        </div>
      </div>
    </div>
  );
}
