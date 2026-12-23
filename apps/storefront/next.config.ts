import type { NextConfig } from "next";
import fs from "fs";
import path from "path";

const top = path.join(__dirname, "../.."), hand = path.join(__dirname, "public/hand/1"), kit = path.join(top, "node_modules/@mediapipe/tasks-vision");
// The ring try-on finds hands with these files, served from this website. After updating the package, rename the folder "1" here, in public/hand and in .gitignore: browsers keep its files for a year.
for (const f of ["vision_bundle.mjs", "wasm/vision_wasm_module_internal.js", "wasm/vision_wasm_module_internal.wasm", "LICENSE", "NOTICE"]) {
  const from = path.join(kit, f), to = path.join(hand, path.basename(f));
  if (fs.existsSync(from) && (!fs.existsSync(to) || fs.statSync(to).size !== fs.statSync(from).size)) { fs.mkdirSync(hand, { recursive: true }); fs.copyFileSync(from, to); }
}

const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: top },
  headers: async () => [
    { source: "/hand/1/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    // Hand finding may reach this website only, so nothing can be sent anywhere else.
    { source: "/hand/worker.js", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'" }] },
  ],
};
export default config;
