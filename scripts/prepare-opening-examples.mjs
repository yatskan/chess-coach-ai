import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Chess} from 'chess.js';
const root=new URL('../',import.meta.url),base=new URL('vendor/opening-examples/',root);
const source=JSON.parse(await readFile(new URL('SOURCE.json',base),'utf8'));
const data=JSON.parse(await readFile(new URL('catalog.json',base),'utf8'));
for(const file of source.files){
 const raw=await readFile(new URL(file.file,base),'utf8');
 if(createHash('sha256').update(raw).digest('hex')!==file.sha256)throw Error('Example checksum mismatch');
 const board=new Chess();board.loadPgn(raw);const game=data.games.find(game=>game.source===file.source);
 if(!game || board.history().join(' ')!==game.moves.join(' ') || game.source!==`https://lichess.org/${game.id}`)throw Error('Example mainline mismatch');
}
for(const route of data.routes){
 const game=data.games.find(game=>game.id===route.gameId),a=new Chess(),b=new Chess();route.anchor.forEach(s=>a.move(s));game.moves.slice(0,route.gamePly).forEach(s=>b.move(s));
 if(a.fen().split(' ').slice(0,4).join(' ')!==b.fen().split(' ').slice(0,4).join(' ') || route.line.join(' ')!==[...route.anchor,...game.moves.slice(route.gamePly)].join(' '))throw Error('Example variation mismatch');
}
await writeFile(new URL('public/opening-examples.json',root),JSON.stringify(data));
console.log(`Prepared ${data.routes.length} matched opening routes and ${data.games.length} attributed example games.`);
