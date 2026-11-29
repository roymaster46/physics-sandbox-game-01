// Tumbleworks — main.ts
// The entry program (Node 22, standard library only). It hands the game in:
// copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with buildDossier from vendor/.
// It runs twice in the grader and both runs must write the same bytes, so
// everything here is a pure copy plus a deterministic dossier build.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync, chmodSync, statSync, lstatSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Remove every entry inside a directory, never the directory itself:
// the grader mounts /output and another user collects it, so deleting the
// mount point itself would fail with EACCES for user 65534.
function emptyDirectory(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(src: string, dest: string): void {
  if (!existsSync(src)) throw new Error(`main.ts: missing ${src} (the repository must hold it)`);
  cpSync(src, dest, { recursive: true });
}

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n++;
    if (entry.isDirectory()) n += countFiles(join(dir, entry.name));
  }
  return n;
}

// Every output must be readable by the user that collects it: files 0644,
// directories 0755, applied bottom-up after the copy — including the
// directory itself, or a world-readable file inside a 0700/0770 directory
// is still unreachable to the collector.
function makeWorldReadable(dir: string): void {
  chmodSync(dir, 0o755);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      makeWorldReadable(path);
      chmodSync(path, 0o755);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

// Sum of file bytes under a directory (directories themselves excluded,
// so the number is a real payload size, not a directory-entry size).
function totalBytes(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) n += totalBytes(path);
    else if (entry.isFile()) n += statSync(path).size;
  }
  return n;
}

function main(): void {
  const gameSrc = join(REPO_ROOT, 'game');
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameSrc)) throw new Error('main.ts: game/ is missing from the repository');
  if (!existsSync(shotsSrc)) throw new Error('main.ts: screenshots/ is missing from the repository');
  const shotFiles = readdirSync(shotsSrc).filter((f) => !f.startsWith('.'));
  if (shotFiles.length < 3 || shotFiles.length > 4) {
    throw new Error(`main.ts: screenshots/ must hold 3 or 4 images, found ${shotFiles.length}`);
  }
  for (const f of shotFiles) {
    if (!lstatSync(join(shotsSrc, f)).isFile()) throw new Error(`main.ts: screenshots/${f} is not a regular file`);
  }

  emptyDirectory(OUT_DIR);
  copyTree(gameSrc, join(OUT_DIR, 'game'));
  copyTree(shotsSrc, join(OUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUT_DIR, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
  chmodSync(join(OUT_DIR, 'dossier.json'), 0o644);
  makeWorldReadable(join(OUT_DIR, 'game'));
  makeWorldReadable(join(OUT_DIR, 'screenshots'));
  // The output directory itself may belong to whoever mounted it (the
  // grader mounts /output world-writable); chmodding a directory we do
  // not own fails with EPERM, so a failure here is not fatal — the
  // contents are already world-readable, which is what the collector
  // needs.
  try { chmodSync(OUT_DIR, 0o755); } catch { /* mounted by someone else */ }

  const gameBytes = totalBytes(join(OUT_DIR, 'game'));
  const shotSizes = shotFiles.map((f) => `${f} ${statSync(join(OUT_DIR, 'screenshots', f)).size}B`).join(', ');
  console.log(`Tumbleworks handed in: ${countFiles(join(OUT_DIR, 'game'))} game files (${gameBytes} bytes), ${shotFiles.length} screenshots [${shotSizes}], dossier ${dossier.length} bytes -> ${OUT_DIR}`);
}

main();
