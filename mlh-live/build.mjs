import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  outfile: "app.js",
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  jsx: "automatic",
  minify: true,
  alias: {
    "grok/canvas": new URL("./src/grok-canvas.tsx", import.meta.url).pathname,
  },
});

const hashed = [
  "app.js",
  "index.html",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png",
  "icons/maskable-192.png",
  "icons/maskable-512.png",
  "static/season.txt",
];
const hash = createHash("sha256");
for (const file of hashed) hash.update(readFileSync(file));
const cache = `mlh-live-${hash.digest("hex").slice(0, 10)}`;
const sw = readFileSync("src/sw.template.js", "utf8").replaceAll("__CACHE__", cache);
writeFileSync("sw.js", sw);
console.log(`wrote app.js and sw.js (${cache})`);
