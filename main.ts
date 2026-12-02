// main.ts — hands Sunset Circuit GP in to make.fun.
// Copies game/ and screenshots/ from this repository into the output directory
// and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22+, standard library only. No network, no installs.
//
// Grader notes, learned the hard way: the repository may be mounted read-only
// and the working directory may be anywhere, so every path is resolved from
// this file's own location (never from process.cwd()), and files are copied
// by reading bytes and writing fresh files — never cpSync, which preserves
// the source's read-only modes and then fails on the next write.

import { buildDossier } from './vendor/makefun-game.ts';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// Copy a directory tree by writing fresh files (fresh modes, never preserved).
function copyTree(srcDir, destDir) {
  mkdirSync(destDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const src = join(srcDir, entry.name);
    const dest = join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dest);
    } else if (entry.isFile()) {
      writeFileSync(dest, readFileSync(src));
    }
    // Symlinks and special files are skipped: the gate refuses them anyway.
  }
}

// Clear only the *contents* of the output directory (never the directory
// itself: the grader mounts /output and owns it).
function clearOutput(dir) {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    rmSync(join(dir, entry.name), { recursive: true, force: true });
  }
}

function main() {
  const gameSrc = join(REPO_ROOT, 'game');
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
    throw new Error('game/ is missing from the repository');
  }
  if (!existsSync(shotsSrc) || !statSync(shotsSrc).isDirectory()) {
    throw new Error('screenshots/ is missing from the repository');
  }

  clearOutput(OUTPUT_DIR);
  copyTree(gameSrc, join(OUTPUT_DIR, 'game'));
  copyTree(shotsSrc, join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
}

main();
