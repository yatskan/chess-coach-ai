import { Chess } from 'chess.js';
import { replay } from './game';

export interface StudyGame { id:string;white:string;black:string;date:string;event:string;result:string;source:string;moves:string[];whiteElo:number|null;blackElo:number|null }
export interface RelatedGame { game:StudyGame;ply:number;exact:boolean;difference:number;relation:string }

export function gameRating(value:unknown):number|null {
  const rating=typeof value==='string' && /^\d+$/.test(value) ? Number(value):value;
  return typeof rating==='number' && Number.isSafeInteger(rating) && rating>0 ? rating:null;
}

export function ratedPlayer(name:string,rating:number|null):string {
  return gameRating(rating)===null ? name:`${name} (${rating})`;
}

export const minimumStudyRating=1500;
export function hasStudyRating({whiteElo,blackElo}:Pick<StudyGame,'whiteElo'|'blackElo'>):boolean {
  return Math.max(whiteElo ?? 0,blackElo ?? 0)>=minimumStudyRating;
}

const positionKey = (fen:string) => fen.split(' ').slice(0,4).join(' ');
const indexes = new WeakMap<StudyGame,{fen:string;ply:number}[]>();
export function validateStudyGames(raw:unknown): StudyGame[] {
  const data=raw as {version:number;games:StudyGame[]};
  if (data?.version!==1 || !Array.isArray(data.games) || data.games.length>200) throw new Error('Invalid game collection');
  const ids=new Set<string>();
  for (const game of data.games) {
    if (!game || typeof game.id!=='string' || ids.has(game.id) || ![game.white,game.black,game.date,game.event,game.result].every(value=>typeof value==='string') ||
      !/^https:\/\/github\.com\/niklasf\/python-chess\/blob\/[a-f0-9]{40}\/data\/pgn\/[\w.-]+\.pgn$/.test(game.source) || !Array.isArray(game.moves) || game.moves.length>2000) throw new Error('Invalid source game');
    ids.add(game.id);
    const chess=new Chess(); const positions:{fen:string;ply:number}[]=[];
    for (const [index,san] of game.moves.entries()) {
      if (typeof san!=='string' || chess.isGameOver()) throw new Error('Invalid source moves');
      chess.move(san); positions.push({fen:chess.fen(),ply:index+1});
    }
    indexes.set(game,positions);
  }
  return data.games;
}
function features(fen:string) {
  const board=new Chess(fen);
  const pieces=board.board().flat().filter(piece=>piece!==null);
  return {pawns:pieces.filter(p=>p.type==='p').map(p=>`${p.color}${p.square}`).sort().join(','),
    kings:pieces.filter(p=>p.type==='k').map(p=>`${p.color}${p.square}`).sort().join(','),
    material:pieces.map(p=>p.color+p.type).sort().join(','),
    squares:new Map(pieces.map(p=>[p.square,p.color+p.type])), rights:fen.split(' ').slice(1,4).join(' ')};
}
export function findRelatedGames(moves:readonly string[],games:readonly StudyGame[]): RelatedGame[] {
  if (moves.length<2) return [];
  const fen=replay(moves).fen(), key=positionKey(fen), wanted=features(fen);
  const matches:RelatedGame[]=[];
  for (const game of games) {
    let positions=indexes.get(game);
    if (!positions) {const b=new Chess();positions=game.moves.map((san,index)=>{b.move(san);return {fen:b.fen(),ply:index+1};});indexes.set(game,positions);}
    let best:RelatedGame|undefined;
    for (const position of positions) {
      if (position.ply<2) continue;
      const exact=positionKey(position.fen)===key;
      let difference=0;
      if (!exact) {
        const actual=features(position.fen);
        if (wanted.pawns!==actual.pawns || wanted.kings!==actual.kings || wanted.material!==actual.material || wanted.rights!==actual.rights) continue;
        difference=[...new Set([...wanted.squares.keys(),...actual.squares.keys()])].filter(square=>wanted.squares.get(square)!==actual.squares.get(square)).length;
        if (difference>4 || difference===0) continue;
      }
      const item:RelatedGame={game,ply:position.ply,exact,difference,relation:exact ? 'Same position, including the side to move and castling rights.' : `Same pawn structure and material; pieces differ on ${difference} squares. The tactics may differ.`};
      if (!best || exact && !best.exact || exact===best.exact && difference<best.difference) best=item;
    }
    if (best) matches.push(best);
  }
  return matches.sort((a,b)=>Number(b.exact)-Number(a.exact) || a.difference-b.difference || Number(/Computer/.test(a.game.white+a.game.black))-Number(/Computer/.test(b.game.white+b.game.black))).slice(0,3);
}
