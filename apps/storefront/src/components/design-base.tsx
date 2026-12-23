"use client";
import { useEffect } from "react";
import { cleanDesign, type Design } from "@/lib/design";
import { Base, tryDesign } from "@/lib/use-design";

/** Gives the saved design to the page. Inside the Design page of the admin it also shows unsaved choices: only messages from the admin's own address are read. */
export function DesignBase({ base, admin, children }: { base: Design; admin: string; children: React.ReactNode }) {
  useEffect(() => {
    if (window.parent === window) return;
    let last = "top";
    const f = (e: MessageEvent) => { if (e.origin === admin && e.source === window.parent && e.data?.type === "etzin-design") {
      // The shop design changes whole pages, so it shows once it is saved.
      tryDesign({ ...cleanDesign(e.data.design), style: base.style });
      // Go to the part being changed once, when its choices open, and stay put while other choices are tried.
      const at = e.data.at === "foot" ? "foot" : "top"; if (at === last) return; last = at; requestAnimationFrame(() => scrollTo({ top: at === "foot" ? document.documentElement.scrollHeight : 0 }));
    } };
    addEventListener("message", f); window.parent.postMessage({ type: "etzin-ready" }, admin);
    return () => removeEventListener("message", f);
  }, [admin, base.style]);
  return <Base.Provider value={base}>{children}</Base.Provider>;
}
