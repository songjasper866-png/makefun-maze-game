// Lanterndeep hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ — plain HTML, CSS, and ES
// modules with no build step and no network requests, playable by opening
// game/index.html in desktop Chrome. This program copies game/ and
// screenshots/ beside it into /output and writes /output/dossier.json with
// the kit's vendored buildDossier, which is the summary the judge reads.
//
// Locally:  node serve.ts            (play at http://localhost:8080)
//           mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text, screenshot count/size, and the game tree's
// file count, total bytes, and path length.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const kilobytes = Math.round(Buffer.byteLength(dossier) / 102.4) / 10;
  console.log(`Lanterndeep handed in: game/, screenshots/, dossier.json (${kilobytes} KiB) -> ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so this local message is
  // where a refusal is read before submitting: name the cap that refused.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('Check screenshots/ holds 3-4 images of at most 256 KiB and game/ is within its caps.');
  process.exitCode = 1;
}
