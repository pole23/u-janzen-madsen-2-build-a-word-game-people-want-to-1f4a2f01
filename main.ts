// WORD ECHO — a word game where every answer echoes the one before it.
//
// The board is a 5-by-5 grid of letters. You drag a line through
// neighbouring tiles to spell a word, and the next word you bank has to
// start with the letter the previous word ended on — so each word echoes
// the last one. The clock is ticking, and the longer the chain, the better
// the score. The playable game lives in game/ as plain static files, and
// screenshots/ holds a few pictures of it in action.
//
// This script is only the packager. It collects the finished game and its
// screenshots from this repo, lays them out in the output folder, and asks
// the make.fun vendor helper to build the submission dossier
// (dossier.json) from that layout. It never runs the game itself.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from "./vendor/makefun-game.ts";
import type { DossierCaps } from "./vendor/makefun-game.ts";

// Where this script lives is the repo root, whatever directory we were
// launched from.
const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");

mkdirSync(outDir, { recursive: true });

// Copy a folder from the repo into the output folder. If the source folder
// is missing, leave an empty folder behind so the layout is still the one
// the dossier builder expects.
function mirrorFolder(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outDir, name);
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  } else {
    mkdirSync(to, { recursive: true });
  }
}

// The limits the dossier builder should enforce for this submission.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

type ListedFile = { rel: string; bytes: number };

// Walk a folder and return every file under it with its size.
function listFiles(root: string): ListedFile[] {
  const found: ListedFile[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        found.push({ rel: relative(root, full), bytes: statSync(full).size });
      }
    }
  };
  if (existsSync(root)) {
    walk(root);
  }
  return found;
}

// The dossier builder said no. Summarise what is actually sitting in the
// output folder, check each piece against the caps, and print the result
// so a human can see which limit tripped.
function explainRefusal(error: DossierError): void {
  const gameFiles = listFiles(join(outDir, "game"));
  const shots = listFiles(join(outDir, "screenshots"));
  const gameBytes = gameFiles.reduce((sum, file) => sum + file.bytes, 0);
  const longestPath = gameFiles.reduce(
    (worst, file) => Math.max(worst, file.rel.length),
    0,
  );
  const oversizedShots = shots.filter(
    (shot) => shot.bytes > caps.screenshots.max_bytes,
  );
  const dossierPath = join(outDir, "dossier.json");
  const dossierBytes = existsSync(dossierPath)
    ? statSync(dossierPath).size
    : null;
  const indexPath = join(outDir, "game", "index.html");
  const indexBytes = existsSync(indexPath) ? statSync(indexPath).size : null;

  const problems: string[] = [];
  if (gameFiles.length > caps.game_max_files) {
    problems.push(
      `game has ${gameFiles.length} files, over the cap of ${caps.game_max_files}`,
    );
  }
  if (gameBytes > caps.game_max_bytes) {
    problems.push(
      `game totals ${gameBytes} bytes, over the cap of ${caps.game_max_bytes}`,
    );
  }
  if (longestPath > caps.game_path_max_bytes) {
    problems.push(
      `longest game path is ${longestPath} characters, over the cap of ${caps.game_path_max_bytes}`,
    );
  }
  if (longestPath > GAME_PATH_MAX_BYTES) {
    problems.push(
      `longest game path (${longestPath}) also breaks the vendor path limit of ${GAME_PATH_MAX_BYTES}`,
    );
  }
  if (shots.length > caps.screenshots.max) {
    problems.push(
      `found ${shots.length} screenshots, over the cap of ${caps.screenshots.max}`,
    );
  }
  if (shots.length > DOSSIER_MAX_IMAGES) {
    problems.push(
      `found ${shots.length} screenshots, over the dossier image limit of ${DOSSIER_MAX_IMAGES}`,
    );
  }
  for (const shot of oversizedShots) {
    problems.push(
      `screenshot ${shot.rel} is ${shot.bytes} bytes, over the per-image cap of ${caps.screenshots.max_bytes}`,
    );
  }
  if (dossierBytes !== null && dossierBytes > DOSSIER_MAX_BYTES) {
    problems.push(
      `dossier.json is ${dossierBytes} bytes, over the limit of ${DOSSIER_MAX_BYTES}`,
    );
  }
  if (indexBytes !== null && indexBytes > INDEX_HTML_MAX_BYTES) {
    problems.push(
      `game/index.html is ${indexBytes} bytes, over the limit of ${INDEX_HTML_MAX_BYTES}`,
    );
  }
  if (problems.length === 0) {
    problems.push("nothing in the layout obviously breaks a cap — see the builder message");
  }

  const report = [
    "Dossier refused — the submission was not built.",
    `Builder said: ${error.message}`,
    "",
    "What is in the output folder right now:",
    `  output folder: ${outDir}`,
    `  game files: ${gameFiles.length} files, ${gameBytes} bytes in total`,
    `  longest game path: ${longestPath} characters`,
    `  screenshots: ${shots.length} files` +
      (shots.length > 0
        ? ` (${shots.map((shot) => `${shot.rel} ${shot.bytes}B`).join(", ")})`
        : ""),
    `  dossier.json: ${dossierBytes === null ? "not written" : `${dossierBytes} bytes`}`,
    `  game/index.html: ${indexBytes === null ? "missing" : `${indexBytes} bytes`}`,
    "",
    "Limits that look broken:",
    ...problems.map((problem) => `  - ${problem}`),
  ];
  console.error(report.join("\n"));
}

async function main(): Promise<void> {
  mirrorFolder("game");
  mirrorFolder("screenshots");

  try {
    // buildDossier hands back the finished dossier as bytes; we are the
    // ones who put those bytes on disk as dossier.json.
    const dossier = await buildDossier(outDir, caps);
    writeFileSync(join(outDir, "dossier.json"), dossier);
  } catch (error) {
    if (error instanceof DossierError) {
      explainRefusal(error);
      process.exit(1);
    }
    throw error;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
