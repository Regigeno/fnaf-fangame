import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");

const games = [
  { slug: "dead-air", kind: "vite" },
  { slug: "alderbrook", kind: "vite" },
  { slug: "tallows", kind: "vite" },
  { slug: "mothglass", kind: "vite" },
  { slug: "lullaby-lanes", kind: "vite" },
  { slug: "midnight-menagerie", kind: "vite" },
  { slug: "drowned-lantern", kind: "vite" },
  { slug: "moth-moon", kind: "static" },
  { slug: "gilded-gull", kind: "static" },
];

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed in ${cwd}`);
  }
}

function copyStatic(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from)) {
    if (entry === "node_modules" || entry === "dist" || entry === ".git") continue;
    const source = path.join(from, entry);
    const target = path.join(to, entry);
    if (statSync(source).isDirectory()) copyStatic(source, target);
    else cpSync(source, target);
  }
}

function injectBackLink(indexPath) {
  let html = readFileSync(indexPath, "utf8");
  if (html.includes("collection-back")) return;
  const link = `
    <a class="collection-back" href="/" style="position:fixed;top:10px;right:10px;z-index:9999;padding:6px 10px;border:1px solid rgba(212,179,106,.55);background:rgba(7,8,10,.82);color:#efe4c8;font:12px/1.2 'Special Elite',monospace;letter-spacing:.12em;text-decoration:none;">ALL SHIFTS</a>
  `;
  html = html.replace("</body>", `${link}</body>`);
  writeFileSync(indexPath, html);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(path.join(dist, "games"), { recursive: true });
cpSync(path.join(root, "hub"), dist, { recursive: true });

for (const game of games) {
  const gameDir = path.join(root, "games", game.slug);
  const outDir = path.join(dist, "games", game.slug);
  if (game.kind === "vite") {
    const lock = path.join(gameDir, "package-lock.json");
    run("npm", [existsSync(lock) ? "ci" : "install"], gameDir);
    run("npm", ["run", "build"], gameDir);
    cpSync(path.join(gameDir, "dist"), outDir, { recursive: true });
  } else {
    copyStatic(gameDir, outDir);
  }
  injectBackLink(path.join(outDir, "index.html"));
  console.log(`packed ${game.slug}`);
}

console.log("Night Shift Collection build complete.");
