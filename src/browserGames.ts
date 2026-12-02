import {Chess,DEFAULT_POSITION} from 'chess.js';
import {parse} from 'chess.js/src/pgn.js';
import type {OpeningExample} from './openingExamples';
import {openingAtPosition,type BookData} from './openings';
import type {StudyVariation} from './variations';
import {analysisKey,type Annotation} from './analysis';
import {gameRating,hasStudyRating} from './studyGames';

export interface BrowserOpening {name:string;eco:string;path:string[]}
export interface BrowserGame {
  game:OpeningExample; opening?:string; lines:StudyVariation[];sourceAnnotations?:ReadonlyMap<string,Annotation>;
}

const pgnAnnotations:readonly Annotation[]=[
  {symbol:'!',kind:'great',label:'Good move'},
  {symbol:'?',kind:'mistake',label:'Mistake'},
  {symbol:'!!',kind:'brilliant',label:'Brilliant move'},
  {symbol:'??',kind:'blunder',label:'Blunder'},
  {symbol:'!?',kind:'interesting',label:'Interesting move'},
  {symbol:'?!',kind:'inaccuracy',label:'Dubious move'},
];

const maxPgnSize=2_000_000;
const maxPlies=1600;
const positionKey=(board:Chess)=>board.fen().split(' ').slice(0,4).join(' ');
export const chessComGameSource=(url:unknown):string=>
  typeof url==='string' && /^https:\/\/(?:www\.)?chess\.com\/game\/(?:live|daily)\/\d+$/.test(url) ? url:'';

// The chess.js grammar parses one record. Separate records outside comments and variations.
export function splitPgnGames(text:string):string[] {
  const games:string[]=[];
  let start=0,depth=0,hasMoves=false,ended=false;
  const append=(end:number)=>{
    const game=text.slice(start,end).trim();
    if(game && hasMoves)games.push(game);
    start=end;hasMoves=false;ended=false;
  };
  const tokens=/^%[^\r\n]*|\{[^}]*\}|;[^\r\n]*|\[\s*\w+\s+"(?:\\.|[^"\\])*"\s*\]|[()]|[^\s[\](){};]+/gm;
  for(const match of text.matchAll(tokens)) {
    const token=match[0],first=token[0];
    if(first==='%' || first==='{' || first===';')continue;
    if(ended)append(match.index);
    if(first==='('){depth++;continue;}
    if(first===')'){depth--;continue;}
    if(depth)continue;
    if(first==='['){if(hasMoves)append(match.index);continue;}
    hasMoves=true;
    ended=/^(?:1-0|0-1|1\/2-1\/2|\*)$/.test(token);
  }
  append(text.length);
  return games;
}

export function matchingOpening(moves:readonly string[],book:BookData|null):string|undefined {
  if(!book)return;
  const board=new Chess();
  let name:string|undefined;
  const maxDepth=book.paths?.reduce((max,path)=>Math.max(max,path.length),0) || 40;
  for(const san of moves.slice(0,maxDepth)){
    board.move(san);
    const opening=openingAtPosition(board,book);
    if(opening)name=opening.name;
  }
  return name;
}

function readBrowserPgn(pgn:string){
  if(!pgn.trim() || pgn.length>maxPgnSize)throw Error('Choose a PGN file under 2 MB.');
  const record=parse(pgn.replace(/^\uFEFF/,'').replace(/^%[^\r\n]*/gm,''));
  const headers=Object.fromEntries(Object.entries(record.headers).map(([key,value])=>[key.toLowerCase(),value]));
  if((headers.fen && headers.fen!==DEFAULT_POSITION) || headers.setup==='1' && !headers.fen ||
     headers.variant && !/^(standard|chess)$/i.test(headers.variant))throw Error('Only standard chess from the usual starting position is supported.');
  return {record,headers,result:record.result||headers.result||'*',
    whiteElo:gameRating(headers.whiteelo),blackElo:gameRating(headers.blackelo)};
}

export function parseBrowserGame(pgn:string,id:string,source='',book:BookData|null=null):BrowserGame {
  return buildBrowserGame(readBrowserPgn(pgn),id,source,book);
}

export function readArchiveGame(pgn:string,id:string,source:string,book:BookData|null,matches:(moves:readonly string[])=>boolean,
  archiveRatings:{whiteElo:number|null;blackElo:number|null}){
  const parsed=readBrowserPgn(pgn);
  if(!/^(?:1-0|0-1|1\/2-1\/2)$/.test(parsed.result))return {completed:false};
  const moves:string[]=[];
  for(let node=parsed.record.root;node;node=node.variations[0]){
    if(node.move)moves.push(node.move);
  }
  if(!moves.length)throw Error('The PGN contains no moves.');
  parsed.whiteElo??=archiveRatings.whiteElo;
  parsed.blackElo??=archiveRatings.blackElo;
  // Replay and annotate complete variations only for games shown in search results.
  return {completed:true,game:hasStudyRating(parsed) && matches(moves) ? buildBrowserGame(parsed,id,source,book):undefined};
}

function buildBrowserGame({record,headers,result,whiteElo,blackElo}:ReturnType<typeof readBrowserPgn>,id:string,source:string,book:BookData|null):BrowserGame{
  const board=new Chess(),lines:StudyVariation[]=[],sourceAnnotations=new Map<string,Annotation>();
  const addLine=(path:string[])=>{
    if(lines.length>=100)throw Error('A game can contain up to 100 lines.');
    const start=lines.reduce((longest,line)=>{
      const changed=path.findIndex((san,index)=>line.moves[index]!==san);
      return Math.max(longest,changed<0 ? path.length:changed);
    },0);
    if(start===path.length && lines.length)return;
    const alternate=lines.length>0;
    const label=alternate ? `${Math.ceil((start+1)/2)}${start%2?'...':'.'}${path[start]}`:'Recorded game';
    lines.push({id:alternate ? `pgn-${lines.length}`:'example',label,start,moves:path,role:alternate?'variation':'played'});
  };
  const walk=(node:typeof record.root,path:string[])=>{
    if(path.length>maxPlies)throw Error('This game has too many moves.');
    if(!node.variations.length){addLine(path);return;}
    for(const child of node.variations){
      if(!child.move){walk(child,path);continue;}
      const move=board.move(child.move);
      const next=[...path,move.san];
      // The parser returns arrays here even though its Node declaration describes strings.
      const suffix=Array.isArray(child.suffix) ? child.suffix.join(''):child.suffix;
      const nags=Array.isArray(child.nag) ? child.nag:[child.nag];
      const annotation=pgnAnnotations.find(mark=>mark.symbol===suffix) ??
        nags.map(nag=>pgnAnnotations[Number(nag)-1]).find(Boolean);
      if(annotation)sourceAnnotations.set(analysisKey(next),annotation);
      walk(child,next);
      board.undo();
    }
  };
  walk(record.root,[]);
  const moves=lines[0]?.moves;
  if(!moves?.length)throw Error('The PGN contains no moves.');
  return {game:{id,source:source || chessComGameSource(headers.link),moves,white:headers.white||'White',black:headers.black||'Black',event:headers.event||'Recorded game',
    date:headers.date||'',result,whiteElo,blackElo,
    reviewPlies:[],evidence:[]},opening:matchingOpening(moves,book) ?? (headers.opening && headers.opening!=='?' ? headers.opening:undefined),lines,sourceAnnotations};
}

export function readPgnFile(text:string,book:BookData|null){
  if(text.length>maxPgnSize)throw Error('Choose a PGN file under 2 MB.');
  const records=splitPgnGames(text);
  if(!records.length)throw Error('No games found in this PGN.');
  if(records.length>250)throw Error('Choose a PGN with up to 250 games.');
  const games:BrowserGame[]=[];
  let skipped=0;
  for(const [index,pgn] of records.entries()){
    try{games.push(parseBrowserGame(pgn,`pgn-${index}`,'',book));}
    catch(error){if(records.length===1)throw error;skipped++;}
  }
  if(!games.length)throw Error('No standard games with legal moves found in this PGN.');
  return {games,skipped};
}

export function openingOptions(book:BookData|null):BrowserOpening[] {
  return book?.names.flatMap(([eco,name],index)=>{
    const path=book.paths?.[index];
    return path?.length ? [{name,eco,path}]:[];
  }).sort((a,b)=>a.name.localeCompare(b.name) || a.path.length-b.path.length) ?? [];
}

export function openingMatcher(opening:BrowserOpening,book?:BookData|null) {
  const anchor=new Chess();
  opening.path.forEach(move=>anchor.move(move));
  const target=positionKey(anchor);
  const family=new Set(book?.names.flatMap(([,name],index)=>
    name===opening.name || name.startsWith(`${opening.name}:`) || name.startsWith(`${opening.name},`) ? [index]:[]));
  return (moves:readonly string[])=>{
    const board=new Chess();
    return moves.slice(0,Math.max(40,opening.path.length)).some(move=>{
      board.move(move);
      const key=positionKey(board),index=book?.targets?.[key];
      return key===target || (index!==undefined && family.has(index));
    });
  };
}

export function reachesOpening(moves:readonly string[],opening:BrowserOpening) {
  return openingMatcher(opening)(moves);
}
