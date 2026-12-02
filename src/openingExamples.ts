import type {MoveAssessment} from './analysis';
import {qualifiedAssessment} from './analysisQueue';
import {replay} from './game';
import type {StudyGame} from './studyGames';
export interface OpeningExample extends StudyGame {reviewPlies:number[];evidence:MoveAssessment[];notes?:{key:string;lead:string;details:string[]}[]}
export interface OpeningReference {family:string;id:string;name:string;anchor:string[];gameId:string;gamePly:number;line:string[]}
export interface OpeningExamples {version:1;games:OpeningExample[];routes:OpeningReference[]}
export const samePosition=(moves:readonly string[],other:readonly string[])=>replay(moves).fen().split(' ').slice(0,4).join(' ')===replay(other).fen().split(' ').slice(0,4).join(' ');
export function validateOpeningExamples(raw:unknown):OpeningExamples {
 const data=raw as OpeningExamples;
 if(data?.version!==1 || !Array.isArray(data.games) || data.games.length>150 || !Array.isArray(data.routes) || data.routes.length>100)throw Error('Invalid opening examples');
 const ids=new Set<string>();
 for(const game of data.games){
  if(!game || !/^[A-Za-z0-9]{8}$/.test(game.id) || ids.has(game.id) || game.source!==`https://lichess.org/${game.id}` || ![game.white,game.black,game.event,game.date,game.result].every(v=>typeof v==='string') || !Array.isArray(game.moves) || !game.moves.length || game.moves.length>1000 || !Array.isArray(game.reviewPlies) || game.reviewPlies.length>6 || !Array.isArray(game.evidence) || game.evidence.length>6)throw Error('Invalid example game');
  replay(game.moves);ids.add(game.id);
  if(game.reviewPlies.some(ply=>!Number.isInteger(ply) || ply<1 || ply>game.moves.length))throw Error('Invalid game review point');
  if(game.notes&&(!Array.isArray(game.notes)||game.notes.length>6||game.notes.some(note=>typeof note.lead!=='string'||!Array.isArray(note.details)||!game.evidence.some(a=>a.key===note.key))))throw Error('Unmatched teaching note');
  for(const result of game.evidence){
   const path=game.moves.slice(0,result.key.split(' ').length);
   if(!qualifiedAssessment(path,result) || result.best.depth<20)throw Error('Invalid example evidence');
   for(const line of [...result.best.lines,result.played]){
    const board=replay(path.slice(0,-1));for(const move of line.pv)board.move(move);
   }
  }
 }
 const routes=new Set<string>();
 for(const route of data.routes){
  const game=data.games.find(game=>game.id===route.gameId),key=route.family+'|'+route.id;
  if(!game || routes.has(key) || !route.family || !route.id || !route.name || !Array.isArray(route.anchor) || route.anchor.length>20 || !Number.isInteger(route.gamePly) || route.gamePly<1 || route.gamePly>game.moves.length || !Array.isArray(route.line) || route.line.length>1000 || !samePosition(route.anchor,game.moves.slice(0,route.gamePly)))throw Error('Unmatched opening example');
  const expected=[...route.anchor,...game.moves.slice(route.gamePly)];
  if(route.line.join(' ')!==expected.join(' '))throw Error('Invalid reference continuation');
  replay(route.line);routes.add(key);
 }
 return data;
}
