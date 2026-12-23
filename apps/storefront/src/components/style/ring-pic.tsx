"use client";
import { useEffect, useRef, useState } from "react";
import { readRing, ringCode, START, stills, type Cam, type Ring } from "@/lib/ring";

/* eslint-disable @next/next/no-img-element */
/** Draws rings once they come near the screen. */
export function useStills(rings: Ring[], cam: Cam, size: number) {
  const box = useRef<HTMLDivElement>(null), [l, setL] = useState<string[]>([]), key = rings.map(ringCode).join();
  useEffect(() => { let on = true; const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; o.disconnect(); void stills(rings, cam, size).then((x) => on && setL(x)); }, { rootMargin: "500px" }); o.observe(box.current!); return () => { on = false; o.disconnect(); }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { box, l };
}
/** The picture of a ring in the cart, on orders and at checkout. */
export function RingPic({ code }: { code: string }) {
  const r = readRing(code) ?? START, { box, l } = useStills([r], { yaw: 0.45, pitch: 0.62, zoom: 1.05 }, 240);
  return <span ref={box} style={{ display: "block", width: "100%", height: "100%" }}>{l[0] && <img src={l[0]} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />}</span>;
}
