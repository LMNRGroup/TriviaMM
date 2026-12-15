"use client";
import { useEffect, useState } from "react";
function useTriviaTitle() {
  const [title, setTitle] = useState({ titleTop: "MAYAGUEZ", titleBottom: "TRIVIA" });
  useEffect(() => {
    let previewReceived = false;
    const handle = (event: MessageEvent) => {
      const trusted=event.origin === "https://mayaguez.luminarapps.com" || (process.env.NODE_ENV !== "production" && ["http://127.0.0.1:18782", "http://127.0.0.1:18812"].includes(event.origin));
      if (!trusted || event.data?.type !== "luminar-preview-theme") return;
      previewReceived = true;
      const titleTop = typeof event.data.titleTop === "string" ? event.data.titleTop.slice(0, 24) : "MAYAGUEZ";
      const titleBottom = typeof event.data.titleBottom === "string" ? event.data.titleBottom.slice(0, 24) : "TRIVIA";
      setTitle({ titleTop: titleTop || "MAYAGUEZ", titleBottom: titleBottom || "TRIVIA" });
    };
    window.addEventListener("message", handle);
    fetch('/api/appearance',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{const value=data?.data?.appearance;if(!previewReceived&&value)setTitle({titleTop:value.titleTop,titleBottom:value.titleBottom})}).catch(()=>{});
    window.parent.postMessage({ type: "luminar-preview-ready" }, "https://mayaguez.luminarapps.com");
    if (process.env.NODE_ENV !== "production") window.parent.postMessage({ type: "luminar-preview-ready" }, "http://127.0.0.1:18812");
    return () => window.removeEventListener("message", handle);
  }, []);
  return title;
}
export function LiveTitleText() { const title=useTriviaTitle(); return <>{title.titleTop} {title.titleBottom}</>; }
export function PreviewTitle() {
  const title=useTriviaTitle();
  const size = (text: string) => `${Math.min(8.5, 50 / Math.max(text.length, 6))}rem`;
  return <h1 className="display-title font-display font-black uppercase leading-[0.9] tracking-[0.08em] text-[color:var(--foreground)]" style={{alignSelf:"stretch",alignItems:"flex-start",textAlign:"left",maxWidth:"100%",width:"100%"}}>
    <span className="display-title-line" style={{fontSize:size(title.titleTop),whiteSpace:"nowrap"}}>{title.titleTop}</span>
    <span className="display-title-line display-title-brand block" style={{fontSize:size(title.titleBottom),whiteSpace:"nowrap"}}>{title.titleBottom}</span>
  </h1>;
}
