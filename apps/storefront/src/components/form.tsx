"use client";
import { useCallback, useRef, useState } from "react";
import { clean, placeOf, pinState, RULES } from "@/lib/checkout";

type Values = Record<string, string>;
/** Small form helper: values, checks on leaving a field, and focus on the first problem. */
export function useForm<T extends Values>(start: T, optional: (keyof T)[] = [], loose: (keyof T)[] = []) {
  const [v, setV] = useState<T>(start), [bad, setBad] = useState<Values>({}), ref = useRef<HTMLFormElement>(null);
  const check = (k: string, x: T) => { const s = k === "password" ? x[k] : x[k].trim(); return !s ? (optional.includes(k) ? "" : "This field is required.") : RULES[k] && !loose.includes(k) && !RULES[k][0].test(s) ? RULES[k][1] : ""; };
  const set = (k: string, x: string) => {
    const n = { ...v, [k]: clean(k, x) }; if (k === "pin" && "state" in n) { const s = pinState(n.pin); if (s) (n as Values).state = s; }
    // The town comes a moment later, and only fills an empty box.
    if (k === "pin" && "city" in n) placeOf(n.pin).then((p) => p && setV((c) => (c.pin === n.pin && !c.city.trim() ? { ...c, city: p.city, ...("state" in c && p.state ? { state: p.state } : {}) } : c)));
    setV(n); setBad((b) => Object.fromEntries(Object.keys(b).map((i) => [i, check(i, n)]).filter(([, m]) => m)));
  };
  const valid = () => {
    const errs = Object.fromEntries(Object.keys(v).map((k) => [k, check(k, v)]).filter(([, m]) => m)); setBad(errs);
    const el = [...(ref.current?.elements ?? [])].find((e) => errs[(e as HTMLInputElement).name]) as HTMLElement | undefined; el?.focus(); return !Object.keys(errs).length;
  };
  /** Puts saved details into fields that are still empty. */
  const fill = useCallback((x: Partial<T>) => setV((o) => ({ ...o, ...Object.fromEntries(Object.entries(x).filter(([k, s]) => s && !o[k])) })), []);
  const field = (label: string, k: string, o: React.InputHTMLAttributes<HTMLInputElement> = {}, cls = "", help = "") => <label className={cls}>{label}<input name={k} value={v[k]} required={!optional.includes(k)} aria-invalid={!!bad[k]} onChange={(e) => set(k, e.target.value)} onBlur={() => v[k] && setBad((b) => { const m = check(k, v), n = { ...b }; if (m) n[k] = m; else delete n[k]; return n; })} {...o} />{help && !bad[k] && <small className="hp">{help}</small>}{bad[k] && <span className="err">{bad[k]}</span>}</label>;
  return { v, set, fill, valid, field, bad, ref };
}
