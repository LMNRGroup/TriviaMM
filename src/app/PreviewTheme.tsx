"use client";
import { useEffect } from "react";

function rgb(hex: string) { return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); }
function luminance(channels: number[]) {
  return channels.map((v) => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
}
function readableAccent(hex: string, base: number[], lightText: boolean) {
  const original = rgb(hex), target = lightText ? 255 : 0, bg = luminance(base);
  for (let step = 0; step <= 20; step++) {
    const candidate = original.map((v) => Math.round(v + (target - v) * step / 20));
    const l = luminance(candidate), ratio = (Math.max(l, bg) + .05) / (Math.min(l, bg) + .05);
    if (ratio >= 4.5) return `#${candidate.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  }
  return lightText ? "#ffffff" : "#10131a";
}
export function PreviewTheme() {
  useEffect(() => {
    const style = document.createElement("style"); document.head.appendChild(style);
    const apply = (data: {start:string;end:string;accent:string}) => {
      const { start, end, accent } = data;
      if (![start, end, accent].every((v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v))) return;
      const startRgb = rgb(start), endRgb = rgb(end);
      const dark = (luminance(startRgb) + luminance(endRgb)) / 2 < .36;
      const overlay = dark ? "rgba(0,0,0,.62)" : "rgba(255,255,255,.75)";
      const color = dark ? "#ffffff" : "#111827";
      const panel = endRgb.map((v) => Math.round(dark ? v * .38 : v * .25 + 255 * .75));
      const safeAccent = readableAccent(accent, panel, dark);
      const onAccent = luminance(rgb(safeAccent)) > .18 ? "#111827" : "#ffffff";
      style.textContent = `
        :root {--foreground:${color};--muted:${color};--accent:${safeAccent};--accent-strong:${safeAccent};--accent-cool:${safeAccent};--panel:rgb(${panel.join(",")});--panel-strong:rgb(${panel.join(",")});background:linear-gradient(${overlay},${overlay}),linear-gradient(145deg,${start},${end}) !important;}
        .display-frame {background:linear-gradient(${overlay},${overlay}),linear-gradient(145deg,${start},${end}) !important;}
        .player-shell {background:rgb(${panel.join(",")}) !important;}
        .display-title {text-shadow:0 0 22px color-mix(in srgb, ${safeAccent} 25%, transparent) !important;}
        .display-title-brand {text-shadow:0 0 18px color-mix(in srgb, ${safeAccent} 36%, transparent),0 0 38px color-mix(in srgb, ${safeAccent} 18%, transparent) !important;}
        .display-qr-shell {background:color-mix(in srgb, ${safeAccent} 24%, rgb(${panel.join(",")})) !important; border-color:color-mix(in srgb, ${safeAccent} 55%, transparent) !important;}
        .display-qr-frame {background:#15231a !important;}

        body,.text-white, .player-legal, input, select, textarea {color:${color} !important;}
        input::placeholder, textarea::placeholder {color:${color};opacity:.7;}
        button[style*="var(--accent)"], .text-slate-950 {color:${onAccent} !important;}
      `;
    };
    let previewReceived = false;
    const listener = (event: MessageEvent) => {
      const trusted=event.origin === "https://mayaguez.luminarapps.com" || (process.env.NODE_ENV !== "production" && ["http://127.0.0.1:18782", "http://127.0.0.1:18812"].includes(event.origin));
      if (!trusted || event.data?.type !== "luminar-preview-theme") return;
      previewReceived = true;
      apply(event.data);
    };
    window.addEventListener("message", listener);
    fetch('/api/appearance',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{if(!previewReceived&&data?.data?.appearance)apply(data.data.appearance)}).catch(()=>{});
    window.parent.postMessage({ type: "luminar-preview-ready" }, "https://mayaguez.luminarapps.com");
    if (process.env.NODE_ENV !== "production") window.parent.postMessage({ type: "luminar-preview-ready" }, "http://127.0.0.1:18812");
    return () => { window.removeEventListener("message", listener); style.remove(); };
  }, []);
  return null;
}
