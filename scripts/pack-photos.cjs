// Turns the rendered PNG files into small WebP photos: node scripts/pack-photos.cjs IN_FOLDER OUT_FOLDER
const sharp = require("sharp"), fs = require("fs"), path = require("path"), [, , from, to] = process.argv;
fs.mkdirSync(to, { recursive: true });
(async () => { for (const f of fs.readdirSync(from).filter((x) => x.endsWith(".png"))) await sharp(path.join(from, f)).webp({ quality: 84 }).toFile(path.join(to, f.replace(".png", ".webp"))); })();
