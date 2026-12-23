/** Three devices take turns on one screen through a switcher. Drawn and moved in code, with no image files. */
const CABLES = ["M140 92 C205 92 185 205 250 205", "M140 240 H250", "M140 388 C205 388 185 275 250 275"]
const OUT = "M370 240 H448"

export const LoginScene = () => (
  <svg className="etz-scene" viewBox="0 0 640 480" aria-hidden="true">
    <g className="etz-cable">{[...CABLES, OUT].map((d) => <path key={d} d={d} pathLength={100} />)}</g>
    {CABLES.map((d, i) => <path key={d} className={`etz-signal etz-on etz-t${i + 1}`} d={d} pathLength={100} />)}
    <path className="etz-signal" d={OUT} pathLength={50} />

    {/* laptop, game controller, camera: each turns gold on its turn */}
    <g className="etz-dev">
      <path d="M38 46h92v66H38z" /><path className="etz-lit etz-on etz-t1" d="M47 55h74v48H47z" /><path d="M24 112h120v12H24z" />
    </g>
    <g className="etz-dev">
      <path d="M44 208h80l18 64h-28l-12-20H66l-12 20H26z" /><path className="etz-lit etz-on etz-t2" d="M44 208h80l18 64h-28l-12-20H66l-12 20H26z" />
      <path d="M58 220v20M48 230h20" /><path className="etz-dot" d="M96 226h9v9h-9zM110 234h9v9h-9z" />
    </g>
    <g className="etz-dev">
      <path d="M58 348l8-14h36l8 14" /><path d="M28 348h112v78H28z" /><path className="etz-lit etz-on etz-t3" d="M28 348h112v78H28z" />
      <circle cx="84" cy="387" r="25" /><circle cx="84" cy="387" r="11" /><path className="etz-dot" d="M120 356h11v7h-11z" />
    </g>

    {/* the switcher */}
    <path className="etz-plug" d="M236 197h16v16h-16zM236 232h16v16h-16zM236 267h16v16h-16zM368 232h16v16h-16z" />
    <path className="etz-box" d="M250 172h120v136H250z" /><path className="etz-edge" d="M250 172h120v7H250z" />
    {[1, 2, 3].map((n) => (
      <g key={n}><text x="270" y={176 + n * 35}>{n}</text><path className="etz-led" d={`M290 ${165 + n * 35}h56v10h-56z`} /><path className={`etz-led-on etz-on etz-t${n}`} d={`M290 ${165 + n * 35}h56v10h-56z`} /></g>
    ))}

    {/* the screen */}
    <path className="etz-box" d="M448 166h180v122H448zM528 288h20v30h-20zM494 318h88v8h-88z" /><path className="etz-view" d="M457 175h162v104H457z" />
    <g className="etz-on etz-t1">
      <path className="etz-ink" d="M472 189h52v7h-52zM472 203h34v5h-34z" /><path className="etz-rule" d="M472 264h132" />
      {[22, 38, 30, 52, 64].map((h, i) => <path key={i} className={`etz-bar ${i === 4 ? "etz-gold" : "etz-ink"}`} style={{ animationDelay: `${i * 0.09}s` }} d={`M${476 + i * 26} ${264 - h}h16v${h}h-16z`} />)}
    </g>
    <g className="etz-on etz-t2">
      <path className="etz-rule" d="M538 184v86" strokeDasharray="7 7" />
      <path className="etz-ink etz-left" d="M470 196h7v30h-7z" /><path className="etz-ink etz-right" d="M599 226h7v30h-7z" /><path className="etz-gold etz-ball" d="M480 206h10v10h-10z" />
    </g>
    <g className="etz-on etz-t3">
      <circle className="etz-gold etz-sun" cx="578" cy="206" r="14" /><path className="etz-hill" d="M457 279v-28l44-42 48 46 26-22 44 34v12z" /><path className="etz-ink" d="M457 279v-10l52-32 60 42z" />
      <path className="etz-frame" d="M470 200v-12h12M606 200v-12h-12M470 254v12h12M606 254v12h-12" />
    </g>
  </svg>
)

/** For a jewellery shop: a ring, a pendant and earrings, each catching the light in turn. */
export const JewelScene = () => (
  <svg className="etz-scene" viewBox="0 0 640 480" aria-hidden="true">
    <g className="etz-dev">
      <circle cx="330" cy="300" r="118" /><circle cx="330" cy="300" r="98" />
      <path d="M300 186l-16-30M360 186l16-30M316 184l4-28M344 184l-4-28" />
      <path d="M278 108h104l26 30-78 62-78-62z" /><path className="etz-lit etz-on etz-t1" d="M278 108h104l26 30-78 62-78-62z" />
      <path className="etz-line" d="M278 108h104l26 30-78 62-78-62zM252 138h156M278 108l22 30 30-30 30 30 22-30M300 138l30 62 30-62" />
    </g>
    <g className="etz-dev">
      <path className="etz-line" d="M40 40c10 90 40 130 76 150 36-20 66-60 76-150" />
      <circle cx="116" cy="196" r="7" /><path d="M116 204c22 28 30 42 30 58a30 30 0 0 1-60 0c0-16 8-30 30-58z" /><path className="etz-lit etz-on etz-t2" d="M116 204c22 28 30 42 30 58a30 30 0 0 1-60 0c0-16 8-30 30-58z" />
    </g>
    {[510, 586].map((x) => <g key={x} className="etz-dev">
      <circle cx={x} cy="190" r="10" /><path className="etz-line" d={`M${x} 200v24`} />
      <path d={`M${x - 28} 268a28 44 0 0 1 56 0z`} /><path className="etz-lit etz-on etz-t3" d={`M${x - 28} 268a28 44 0 0 1 56 0z`} />
      {[-21, -7, 7, 21].map((d) => <circle key={d} cx={x + d} cy="277" r="6.5" />)}
    </g>)}
    <path className="etz-rule" d="M40 440h560" />
  </svg>
)

/** For a clothes shop: a shirt, a dress and a kurta on one rail, each taking its turn. */
const HANGERS: [number, string, string][] = [
  [130, "M100 148l-46 26 18 40 20-10v122h76V204l20 10 18-40-46-26c-8 14-52 14-60 0z", "M130 162v160M112 146l18 20 18-20"],
  [320, "M292 146l-22 20 18 62-44 128h152l-44-128 18-62-22-20c-12 22-44 22-56 0z", "M288 228h64M298 236l-20 118M320 236v120M342 236l20 118"],
  [510, "M482 148l-48 28 14 84 22-4-4 110h88l-4-110 22 4 14-84-48-28c-10 18-46 18-56 0z", "M510 164v70M500 176h20M500 196h20M468 346h84"],
]
export const ClothesScene = () => (
  <svg className="etz-scene" viewBox="0 0 640 480" aria-hidden="true">
    <path d="M40 84h560M64 84v356M576 84v356M40 440h48M552 440h48" />
    {HANGERS.map(([x, d, lines], i) => <g key={x} className="etz-dev">
      <path className="etz-line" d={`M${x} 112v-10a10 10 0 1 0-10-10M${x} 112l-50 34h100z`} />
      <path d={d} /><path className={`etz-lit etz-on etz-t${i + 1}`} d={d} /><path className="etz-line" d={d + lines} />
    </g>)}
  </svg>
)
