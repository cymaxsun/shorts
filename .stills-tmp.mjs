import {bundle} from "@remotion/bundler";
import {renderStill, selectComposition} from "@remotion/renderer";
import path from "node:path";
const root = "/Users/maxsun/projects/shorts";
import fs from "node:fs";
fs.mkdirSync(path.join(root, `out/motel-doorway/v2/${process.env.STILLS ?? "stills"}`), {recursive: true});
const times = process.argv.slice(2).map(Number);
const serveUrl = await bundle({entryPoint: path.join(root, "src/index.tsx"), publicDir: path.join(root, "public")});
try {
const composition = await selectComposition({serveUrl, id: "MotelDoorway", chromiumOptions: {gl: "angle"}});
for (const t of times) {
  const frame = Math.min(composition.durationInFrames - 1, Math.round(t * 30));
  await renderStill({composition, serveUrl, frame, scale: Number(process.env.SCALE ?? .4), imageFormat: "jpeg", jpegQuality: 85,
    output: path.join(root, `out/motel-doorway/v2/${process.env.STILLS ?? "stills"}/f${String(frame).padStart(4, "0")}.jpg`),
    chromiumOptions: {gl: "angle"}, timeoutInMilliseconds: 120000});
  console.log("done", t);
}
} finally {
  // Each bundle copies all of public/ (~2 GB) into the temp dir; drop it so they never pile up.
  fs.rmSync(serveUrl, {recursive: true, force: true});
}
