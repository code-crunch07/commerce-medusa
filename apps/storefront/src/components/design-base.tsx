"use client";
import { useEffect } from "react";
import { cleanDesign, type Design } from "@/lib/design";
import { Base, tryDesign } from "@/lib/use-design";

/** Gives the saved design to the page. Inside the Design page of the admin it also shows unsaved choices: only messages from the admin's own address are read. */
export function DesignBase({ base, admin, children }: { base: Design; admin: string; children: React.ReactNode }) {
  useEffect(() => {
    if (window.parent === window) return;
    const f = (e: MessageEvent) => { if (e.origin === admin && e.source === window.parent && e.data?.type === "etzin-design") tryDesign(cleanDesign(e.data.design)); };
    addEventListener("message", f); window.parent.postMessage({ type: "etzin-ready" }, admin);
    return () => removeEventListener("message", f);
  }, [admin]);
  return <Base.Provider value={base}>{children}</Base.Provider>;
}
