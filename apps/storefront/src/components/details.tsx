"use client";
import { createContext, useContext } from "react";
import { waLink, type Details } from "@/lib/details";
import { Icon } from "./ui";

const Ctx = createContext<Details | null>(null);
export const DetailsProvider = ({ value, children }: { value: Details; children: React.ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
export const useDetails = () => useContext(Ctx)!;
/** Opens a WhatsApp chat with the shop, with the message already typed when there is one. */
export const WaLink = ({ text, ...rest }: { text?: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...rest} href={waLink(useDetails(), text)} target="_blank" rel="noopener" />;
export const AskUs = ({ ask, title, text, style }: { ask?: string; title: string; text: string; style?: React.CSSProperties }) => (
  <WaLink className="ask" text={ask} style={style}><Icon n="chat" /><span><b>{title}</b>{text}</span><Icon n="right" /></WaLink>
);
