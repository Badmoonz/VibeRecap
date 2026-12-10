import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const cliOut = path.join(root, "prebuilt", "cli.mjs");
const playerOut = path.join(root, "prebuilt", "player.js");

await Promise.all([
  build({
    entryPoints: [path.join(root, "src", "cli.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node18",
    outfile: cliOut,
    banner: { js: "#!/usr/bin/env node" },
  }),
  build({
    entryPoints: [path.join(root, "src", "player", "main.ts")],
    bundle: true,
    platform: "browser",
    format: "iife",
    target: ["chrome120", "edge120", "safari17"],
    minify: true,
    outfile: playerOut,
  }),
]);

if (process.platform !== "win32") {
  fs.chmodSync(cliOut, 0o755);
}

console.log(`Built ${path.relative(root, cliOut)} and ${path.relative(root, playerOut)}`);
