import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
await mkdir(new URL('public/engine/', root), { recursive: true });
for (const file of ['stockfish-19-single.js', 'stockfish-19-single.wasm', 'stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  await copyFile(new URL(`node_modules/stockfish/bin/${file}`, root), new URL(`public/engine/${file}`, root));
}
await copyFile(new URL('node_modules/stockfish/Copying.txt', root), new URL('public/engine/Copying.txt', root));
await writeFile(new URL('public/engine/SOURCE.txt', root), `Stockfish.js 19.0.1 — unmodified full-network and Lite single-threaded browser engines.
Copyright 2026 Chess.com, LLC; based on Stockfish by T. Romstad, M. Costalba, J. Kiiski, G. Linscott and contributors.
GPLv3: see Copying.txt next to this file.
Corresponding source and build instructions: https://github.com/nmrugg/stockfish.js/tree/v19.0.1
Source archive: https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.1.tar.gz
Release and unmodified binaries: https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.1
Networks and build instructions are included/referenced in the exact source release above.
Installed from the integrity-locked stockfish@19.0.1 npm package.
`);
console.log(`Prepared Stockfish 19 full and Lite networks (single-threaded) in ${fileURLToPath(new URL('public/engine/', root))}`);
