"use client";
import { createContext, useContext } from "react";
import { kindOf, waLink, type Details } from "@/lib/details";
import { Icon } from "./ui";

const Ctx = createContext<Details | null>(null);
export const DetailsProvider = ({ value, children }: { value: Details; children: React.ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
export const useDetails = () => useContext(Ctx)!;
export const useKind = () => kindOf(useDetails());
export const ShopName = () => useDetails().name;
/** Opens a WhatsApp chat with the shop, with the message already typed when there is one. It starts with "Hi" and the shop's name. */
export const WaLink = ({ text, ...rest }: { text?: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => { const d = useDetails(); return <a {...rest} href={waLink(d, text && `Hi ${d.name}, ${text}`)} target="_blank" rel="noopener" />; };
export const AskUs = ({ ask, title, text, style }: { ask?: string; title: string; text: string; style?: React.CSSProperties }) => (
  <WaLink className="ask" text={ask} style={style}><Icon n="chat" /><span><b>{title}</b>{text}</span><Icon n="right" /></WaLink>
);
