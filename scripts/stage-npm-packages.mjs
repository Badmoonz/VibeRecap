import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const rootPkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const { SCANNER_PACKAGE_BY_PLATFORM } = await import(new URL("../dist/lib.mjs", import.meta.url));

const MAIN_PKG_NAME = "@badmoonz/viberecap";
const REPOSITORY_URL = "https://github.com/Badmoonz/VibeRecap";

function parseArgs(argv) {
  let outDir = path.join(root, "dist", "npm-packages");
  let binariesDir = path.join(root, "prebuilt", "bin");
  let version = rootPkg.version;
  let allowPartial = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--out-dir" && argv[i + 1]) outDir = path.resolve(argv[++i]);
    else if (arg === "--binaries-dir" && argv[i + 1]) binariesDir = path.resolve(argv[++i]);
    else if (arg === "--version" && argv[i + 1]) version = argv[++i];
    else if (arg === "--allow-partial") allowPartial = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return { outDir, binariesDir, version, allowPartial };
}

function copyFile(src, dst, mode) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  if (mode !== undefined && process.platform !== "win32") fs.chmodSync(dst, mode);
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

function findBinary(binariesDir, platformKey, spec) {
  const ext = spec.os === "win32" ? ".exe" : "";
  const candidates = [
    path.join(binariesDir, `viberecap-scanner-${spec.targetTriple}${ext}`),
    path.join(binariesDir, spec.targetTriple, `viberecap-scanner${ext}`),
    path.join(binariesDir, `viberecap-scanner-${platformKey}${ext}`),
  ];
  return candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
}

const { outDir, binariesDir, version, allowPartial } = parseArgs(process.argv.slice(2));
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const sharedMeta = {
  license: "MIT",
  repository: { type: "git", url: `git+${REPOSITORY_URL}.git` },
  homepage: REPOSITORY_URL,
  bugs: { url: `${REPOSITORY_URL}/issues` },
  publishConfig: { access: "public" },
};

const optionalDependencies = {};
const stagedPackages = [];

for (const [platformKey, spec] of Object.entries(SCANNER_PACKAGE_BY_PLATFORM)) {
  optionalDependencies[spec.pkg] = version;
  const binSrc = findBinary(binariesDir, platformKey, spec);
  if (!binSrc) {
    if (!allowPartial) {
      throw new Error(`Missing scanner binary for ${platformKey} (${spec.targetTriple}) in ${binariesDir}. Pass --allow-partial for local host-only staging.`);
    }
    continue;
  }

  const pkgDirName = spec.pkg.replace(/^@[^/]+\//, "");
  const pkgDir = path.join(outDir, pkgDirName);
  fs.mkdirSync(pkgDir, { recursive: true });

  const manifest = {
    name: spec.pkg,
    version,
    description: `Prebuilt viberecap-scanner binary for ${platformKey} (${spec.targetTriple})`,
    os: [spec.os],
    cpu: [spec.cpu],
    ...(spec.libc ? { libc: [spec.libc] } : {}),
    files: ["bin/", "LICENSE", "THIRD_PARTY_NOTICES.md"],
    ...sharedMeta,
  };
  fs.writeFileSync(path.join(pkgDir, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  copyFile(binSrc, path.join(pkgDir, spec.bin), spec.os === "win32" ? undefined : 0o755);
  copyFile(path.join(root, "LICENSE"), path.join(pkgDir, "LICENSE"));
  copyFile(path.join(root, "THIRD_PARTY_NOTICES.md"), path.join(pkgDir, "THIRD_PARTY_NOTICES.md"));
  stagedPackages.push({ name: spec.pkg, dir: pkgDir });
}

const mainDir = path.join(outDir, "viberecap");
fs.mkdirSync(mainDir, { recursive: true });

const mainManifest = {
  name: MAIN_PKG_NAME,
  version,
  type: "module",
  description: rootPkg.description,
  keywords: [
    "viberecap",
    "codex",
    "claude-code",
    "opencode",
    "ai-coding",
    "wrapped",
    "recap",
    "ccusage",
  ],
  bin: {
    viberecap: "./prebuilt/cli.mjs",
  },
  engines: {
    node: ">=20.0.0",
  },
  files: [
    "prebuilt/cli.mjs",
    "prebuilt/player.js",
    "assets/default-track.m4a",
    "assets/default-track-2.m4a",
    "assets/default-track-3.m4a",
    ".agents/skills/recap/",
    "LICENSE",
    "THIRD_PARTY_NOTICES.md",
    "README.md",
  ],
  optionalDependencies,
  ...sharedMeta,
};

fs.writeFileSync(path.join(mainDir, "package.json"), `${JSON.stringify(mainManifest, null, 2)}\n`);
copyFile(path.join(root, "prebuilt", "cli.mjs"), path.join(mainDir, "prebuilt", "cli.mjs"), 0o755);
copyFile(path.join(root, "prebuilt", "player.js"), path.join(mainDir, "prebuilt", "player.js"));
for (const track of ["default-track.m4a", "default-track-2.m4a", "default-track-3.m4a"]) {
  copyFile(path.join(root, "assets", track), path.join(mainDir, "assets", track));
}
copyDir(path.join(root, ".agents", "skills", "recap"), path.join(mainDir, ".agents", "skills", "recap"));
copyFile(path.join(root, "LICENSE"), path.join(mainDir, "LICENSE"));
copyFile(path.join(root, "THIRD_PARTY_NOTICES.md"), path.join(mainDir, "THIRD_PARTY_NOTICES.md"));
copyFile(path.join(root, "README.md"), path.join(mainDir, "README.md"));
stagedPackages.push({ name: MAIN_PKG_NAME, dir: mainDir });

console.log(`Staged ${stagedPackages.length} npm package(s) in ${path.relative(root, outDir)}:`);
for (const entry of stagedPackages) {
  console.log(`  - ${entry.name} (${path.relative(root, entry.dir)})`);
}
