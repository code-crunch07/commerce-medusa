// @ts-nocheck: compact rule tables, typed at the exported function
import "server-only";
import { byRank, sellable } from "./catalogue";
import { qs } from "./format";
import { connections, exactDirection } from "./search";
import type { Product } from "./types";

export type Answer = { title: string; text: string; products: Product[]; href: string };
export type Check = { title: string; label: string; image: Product | undefined; questions: [string, string, [string, string][]][]; answers: Record<string, Answer> };

const cache = new WeakMap<Product[], Record<string, Check>>();
/** Two-question finders for each guide, with the answer to every combination worked out up front. */
export function guideChecks(products: Product[]): Record<string, Check> {
  if (cache.has(products)) return cache.get(products);
  const pairs = connections(products), by = Object.fromEntries(products.map((p) => [p.id, p]));
  const dir = (f, t) => exactDirection(pairs, f, t);
  const sP = (c, re, x) => products.filter((p) => (!c || p.category == c) && re.test(p.type) && (!x || x.test(p.fullName)) && sellable(p)).sort(byRank);
  const pk = (ids) => ids.map((i) => by[i]).filter((p) => p && !p.soldOut);
  const CHK = {
'hdmi-versions':{t:'Find your HDMI cable',b:'Cable finder',min:2,p:'b684c649',q:[['res','What will you watch or play?',[['a','1080p, or 4K at 30Hz'],['b','4K at 60Hz'],['c','4K at 120Hz, or 8K']]],['len','How long is the cable run?',[['s','Up to 5 m'],['m','5 to 15 m'],['l','More than 15 m']]]],r:v=>{const ver={a:'HDMI 1.4 or newer',b:'HDMI 2.0 or newer',c:'HDMI 2.1'}[v.res],lg=v.len!='s',l=pk(v.len=='s'?(v.res=='c'?['b684b470','a541a0d3']:['a541a253','b684b470']):v.len=='m'?(v.res=='c'?['b684b7e4','b684b74c']:['b684b7e4','b684c5d9','b684b74c']):v.res=='a'?['b684b7e4','b684b90f','b684c6ea']:v.res=='b'?['b684b7e4','b684b90f']:['b684b7e4']);return[lg?`${ver}, on fibre optic${v.res=='a'&&v.len=='l'?' or through an extender':''}`:`A standard ${ver} cable`,lg?'Copper cables become unreliable over longer runs. Fibre HDMI cables work in one direction, so check which end goes to the screen. Choose the length and resolution on the product page.':'At this length a standard copper cable works well. Check that your TV, player and any switch support the same version, and choose your length on the product page.',l,'/categories/hdmi-display']}},
'usb-c-video':{t:'Check your USB-C port',b:'Port checker',min:2,p:'b684b6cf',q:[['sp','What do your device specifications say about the port?',[['y','DisplayPort Alt Mode, Thunderbolt or USB4'],['n','Only charging or data'],['x','I am not sure']]],['ch','Do you also need to charge or connect other devices?',[['h','Yes'],['a','No, just a screen']]]],r:v=>v.sp=='y'?[v.ch=='h'?'Your port supports video. Choose a hub.':'Your port supports video. Choose a USB-C to HDMI adapter.',v.ch=='h'?'For charging, pick one with Power Delivery (PD) and compare its wattage with your laptop charger.':'Match the adapter to your screen, for example 4K at 60Hz.',v.ch=='h'?sP('usb-c-hubs-converters',/Hubs/,/hdmi/i).filter(p=>/\bPD\b|power delivery/i.test(p.fullName)&&!/dvd/i.test(p.fullName)):dir('USB-C','HDMI'),v.ch=='h'?'/categories/usb-c-hubs-converters'+qs({sub:'USB-C Hubs & Docks'}):'/products'+qs({from:'USB-C',to:'HDMI'})]:v.sp=='n'?['Your port probably cannot send video','A USB 3.0 display adapter may still work on a laptop. It usually needs a driver, and suits documents better than gaming.',dir('USB-A','HDMI'),'/products'+qs({from:'USB-A',to:'HDMI'})]:['Check the port before you buy','Look for a DisplayPort or lightning bolt symbol beside it, or search your exact model name with “USB-C video output”. You can also send us the model on WhatsApp.',[],'']},
'adapter-direction':{t:'Find the right direction',b:'Direction finder',min:2,p:'b684b2bb',q:[['f','Which port is on the device sending the picture?',Object.keys(pairs).filter(a=>['HDMI','USB-C','USB-A','DisplayPort','DVI','VGA','RCA / AV'].includes(a)).map(a=>[a,a])],['t','Which port is on the screen?',['HDMI','VGA','DisplayPort','DVI'].map(a=>[a,a])]],r:v=>{const l=v.f==v.t?[]:dir(v.f,v.t);return v.f==v.t?[`You only need ${v.f=='HDMI'?'an':'a'} ${v.f} cable`,'Both ends are the same, so no adapter is needed.',[],'/search'+qs({q:v.f+' cable'})]:l.length?[`You need ${v.f} to ${v.t}`,'Buy it in this order. The same adapter will not work the other way round unless it says “bidirectional”.',l,'/products'+qs({from:v.f,to:v.t})]:[`You need ${v.f} to ${v.t}`,'We do not have a clear match in our range. Ask us on WhatsApp, as two parts together may work.',[],'']}},
'earc-optical':{t:'Choose your audio connection',b:'Audio finder',min:2,p:'',q:[['tv','What does your TV have?',[['e','HDMI marked eARC'],['a','HDMI marked ARC'],['o','Optical only']]],['sp','What does your soundbar or amplifier have?',[['h','HDMI ARC or eARC'],['o','Optical'],['r','Red and white RCA only']]]],r:v=>v.sp=='r'?['Use a digital to analogue converter (DAC)','Connect the TV’s optical output to the converter, then RCA to your amplifier. Set the TV sound output to PCM.',pk(['b684c750','b684c1af','b684bf47']),'/categories/audio-home-theatre'+qs({sub:'DACs & 5.1 Decoders'})]:v.sp=='h'&&v.tv!='o'?[v.tv=='e'?'Use HDMI eARC':'Use HDMI ARC',v.tv=='e'?'You get lossless surround if the soundbar also supports eARC. If it has only ARC, you get compressed 5.1. Use a good quality HDMI cable.':'You get compressed 5.1 and can control the volume with one remote. Any good HDMI cable works.',sP('hdmi-display',/^HDMI Cables/),'/categories/hdmi-display'+qs({sub:'HDMI Cables'})]:v.sp=='h'?['Use an HDMI audio extractor, or optical if your soundbar has it','Your TV cannot send sound over HDMI. An extractor sits between your player and TV and splits out the sound. Check that its output matches your soundbar.',sP('audio-home-theatre',/Extractors/),'/categories/audio-home-theatre'+qs({sub:'HDMI Audio Extractors & ARC'})]:['Use an optical (Toslink) cable','You get stereo and compressed 5.1. Remove the plastic caps from both ends before you plug it in.',sP('cables',/Toslink/),'/categories/cables'+qs({sub:'Optical (Toslink) Cables'})]}};
  const out = {};
  for (const [k, g] of Object.entries(CHK)) {
    const [a, b] = g.q, answers = {};
    for (const [x] of a[2]) for (const [y] of b[2]) {
      const [title, text, list, href] = g.r({ [a[0]]: x, [b[0]]: y });
      answers[x + "|" + y] = { title, text, products: list.slice(0, 3), href };
    }
    const own = by[g.p];
    out[k] = { title: g.t, label: g.b, image: own?.image ? own : sP("audio-home-theatre", /Extractors/)[0], questions: g.q, answers };
  }
  cache.set(products, out);
  return out;
}
