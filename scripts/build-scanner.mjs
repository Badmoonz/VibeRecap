import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const crate = path.join(root, "scanner");
const binaryName = "viberecap-scanner";

function parseArgs(argv) {
  let target;
  let outDir;
  let byTriple = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--target" && argv[i + 1]) {
      target = argv[++i];
    } else if (arg.startsWith("--target=")) {
      target = arg.slice("--target=".length);
    } else if (arg === "--out-dir" && argv[i + 1]) {
      outDir = argv[++i];
    } else if (arg.startsWith("--out-dir=")) {
      outDir = arg.slice("--out-dir=".length);
    } else if (arg === "--by-triple") {
      byTriple = true;
    } else {
      throw new Error(`Unknown build-scanner argument: ${arg}`);
    }
  }
  return { target, outDir, byTriple };
}

function rustHost() {
  const version = spawnSync("rustc", ["-vV"], {
    cwd: crate, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"],
  });
  const host = version.stdout?.match(/^host: (\S+)$/m)?.[1];
  if (version.status !== 0 || !host) {
    throw new Error("Не удалось определить целевую платформу через rustc -vV.");
  }
  return host;
}

function packageFilename(triple, byTriple) {
  const supportedHosts = [
    [/^(x86_64|aarch64)-apple-darwin$/, "darwin"],
    [/^(x86_64|aarch64)-unknown-linux-(?:gnu|musl)$/, "linux"],
    [/^(x86_64|aarch64)-pc-windows-(?:msvc|gnu|gnullvm)$/, "win32"],
  ];
  for (const [pattern, platform] of supportedHosts) {
    const match = triple.match(pattern);
    if (!match) continue;
    const ext = platform === "win32" ? ".exe" : "";
    if (byTriple) return `${binaryName}-${triple}${ext}`;
    const architecture = match[1] === "x86_64" ? "x64" : "arm64";
    return `${binaryName}-${platform}-${architecture}${ext}`;
  }
  throw new Error(`Целевая платформа Rust не поддерживается сборкой пакета: ${triple}.`);
}

async function readCargoOutput(stdout) {
  let executable;
  for await (const line of createInterface({ input: stdout, crlfDelay: Infinity })) {
    if (!line.startsWith("{")) continue;
    const report = JSON.parse(line);
    if (report.reason === "compiler-message" && report.message?.rendered) {
      process.stderr.write(report.message.rendered);
    }
    if (report.reason === "compiler-artifact" && report.target?.name === binaryName &&
        report.target.kind?.includes("bin") && typeof report.executable === "string" &&
        report.executable.length > 0) {
      executable = report.executable;
    }
  }
  return executable;
}

async function main() {
  const { target, outDir, byTriple } = parseArgs(process.argv.slice(2));
  const triple = target ?? rustHost();
  const filename = packageFilename(triple, byTriple);
  // Build explicitly for the target triple even when Cargo config selects a different target.
  const build = spawn("cargo", [
    "build", "--release", "--locked", "--bin", binaryName,
    "--manifest-path", path.join(crate, "Cargo.toml"),
    "--target", triple, "--message-format=json",
  ], { cwd: crate, stdio: ["ignore", "pipe", "inherit"] });
  const [[status], executable] = await Promise.all([once(build, "close"), readCargoOutput(build.stdout)]);
  if (status !== 0) {
    process.exitCode = status ?? 1;
    return;
  }
  if (!executable) throw new Error("Cargo не сообщил путь к исполняемому файлу сканера.");

  const dir = outDir ? path.resolve(outDir) : path.join(root, "prebuilt", "bin");
  const packaged = path.join(dir, filename);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.resolve(crate, executable), packaged);
  if (process.platform !== "win32") fs.chmodSync(packaged, 0o755);
  console.log(`Сканер собран: ${path.relative(root, packaged)}`);
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
