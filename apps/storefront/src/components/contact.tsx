"use client";
import { hoursLine, kindOf, telLink, waLink } from "@/lib/details";
import { useDetails } from "./details";
import { Icon } from "./ui";
export const Contact = () => { const d = useDetails(); return <div className="chs" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}><a href={waLink(d)} target="_blank" rel="noopener"><Icon n="chat" /><b>WhatsApp</b><span>{d.whatsapp}</span><em>{kindOf(d).ask.photos}</em></a><a href={telLink(d)}><Icon n="phone" /><b>Call</b><span>{d.phone}</span><em>{hoursLine(d)}</em></a><a href={`mailto:${d.email}`}><Icon n="mail" /><b>Email</b><span>{d.email}</span><em>We usually reply within 24 hours</em></a></div>; };
