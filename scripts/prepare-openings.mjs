import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { Chess } from 'chess.js';

const root = new URL('../', import.meta.url);
const source = JSON.parse(await readFile(new URL('vendor/lichess-openings/SOURCE.json', root), 'utf8'));
const names = [];
const paths = [];
const positions = Object.create(null);
const lengths = new Map();
const targets = Object.create(null);
const targetLengths = new Map();
let lines = 0;
for (const volume of ['a', 'b', 'c', 'd', 'e']) {
  const text = await readFile(new URL(`vendor/lichess-openings/${volume}.tsv`, root), 'utf8');
  const rows = text.trim().split(/\r?\n/);
  if (rows.shift() !== 'eco\tname\tpgn') throw new Error('Unexpected opening dataset header');
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    if (!/^[A-E]\d\d$/.test(eco) || !name || !pgn) throw new Error('Invalid opening record');
    const chess = new Chess();
    chess.loadPgn(pgn);
    const history = chess.history({ verbose: true });
    const index = names.push([eco, name]) - 1;
    paths.push(history.map(move => move.lan));
    lines++;
    const target=chess.fen().split(' ').slice(0,4).join(' ');
    if((targetLengths.get(target) ?? Infinity)>history.length){targets[target]=index;targetLengths.set(target,history.length);}
    for (const move of history) {
      const key = move.before.split(' ').slice(0, 4).join(' ');
      const edge = `${key}|${move.lan}`;
      // Prefer a short, generic recorded line as the description of shared early moves.
      if ((lengths.get(edge) ?? Infinity) <= history.length) continue;
      lengths.set(edge, history.length);
      (positions[key] ??= Object.create(null))[move.lan] = index;
    }
  }
}
await mkdir(new URL('public/', root), { recursive: true });
await writeFile(new URL('public/opening-book.json', root), JSON.stringify({ version: 1, source: source.repository, revision: source.revision, license: source.license, lines, names, paths, positions, targets }));
console.log(`Prepared ${lines} Lichess opening lines and ${lengths.size} legal position/move entries (${source.revision.slice(0, 8)}).`);
