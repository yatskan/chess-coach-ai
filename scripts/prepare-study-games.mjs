import { readFile, writeFile } from 'node:fs/promises';
import { Chess } from 'chess.js';
const root = new URL('../',import.meta.url);
const source = JSON.parse(await readFile(new URL('vendor/study-games/SOURCE.json',root),'utf8'));
const games=[];
for (const file of source.files) {
  const raw = await readFile(new URL(`vendor/study-games/${file}`,root),'utf8');
  for (const [index,pgn] of raw.split(/\r?\n(?=\[Event )/).entries()) {
    if (!pgn.trim()) continue;
    const board = new Chess(); board.loadPgn(pgn);
    const headers = board.getHeaders();
    if (!headers.White || !headers.Black || !board.history().length) throw new Error(`Invalid study game ${file}`);
    games.push({id:`${file}-${index}`,white:headers.White,black:headers.Black,date:headers.Date ?? '?',event:headers.Event ?? '',result:headers.Result ?? '*',
      whiteElo:/^\d+$/.test(headers.WhiteElo ?? '') ? Number(headers.WhiteElo) : null,
      blackElo:/^\d+$/.test(headers.BlackElo ?? '') ? Number(headers.BlackElo) : null,
      source:`${source.repository}/blob/${source.revision}/data/pgn/${file}`,moves:board.history()});
  }
}
await writeFile(new URL('public/study-games.json',root),JSON.stringify({version:1,revision:source.revision,games}));
console.log(`Prepared ${games.length} legally validated, attributed study games.`);
