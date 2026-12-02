import { type Square, type Color } from 'chess.js';
import { replay, type GameSession, type Promotion } from './game';
import type { MoveAssessment } from './analysis';
import {studyVariations,type StudyVariation,type MoveReference,referencePath} from './variations';
import {prepareContinuations,type ContinuationProof} from './continuations';
import {analysisKey} from './analysis';
import type {PositionChoice} from './positionCoach';
import type {LineStudy} from './lineStudy';
import type {OpeningGameStudy} from './openingGameStudy';
import {activeAttempt,type LearningAttempt} from './learningAttempts';
import {changeLearning,learningFor,type PositionLearning} from './positionLearning';

export interface Demonstration { title: string; moves: string[]; start: number; alternatives?: string[][]; overview?: string;details?:string; focusPly?: number; perspective?:Color; hintOnly?:boolean; replyLesson?:boolean; variations?:StudyVariation[];activeVariation?:string; teaching?:{ mode:'hint'|'consequence'|'alternative'; moves:string[]; human?:Color; assessment:MoveAssessment;offeredLine?:string } }
export interface Exploration extends Demonstration {
  guideActive?: boolean;
  id: string;
  ownerId: string;
  revision: number;
  cursor: number;
  editable: boolean;
  origin: string;
  returnCursor: number | null;
  savedLines: string[][];
  explanation?: {moves:string[];text:string;origin:string};
  source?: { white: string; black: string; date: string; url: string; relation: string };
  verificationId?:string;
  continuationProofs?:ContinuationProof[];
  analysisRoot?:string[];
  learning?:PositionLearning;
  attempt?:LearningAttempt;
  learner?:Color;
  lineStudy?:LineStudy;
  openingGame?:OpeningGameStudy;
  studyReturn?:Exploration;
}
export function checkExploration(state:Exploration):Exploration {
  if(!state.teaching || state.teaching.mode==='hint' || state.editable || state.verificationId)return state;
  const variations=prepareContinuations(state.variations ?? studyVariations(state)),line=variations.find(item=>item.id===state.activeVariation) ?? variations[0];
  const lesson=state.teaching,best=lesson.assessment.best,better=variations.find(item=>item.role==='better');
  const initial:ContinuationProof[]=[];
  if(better && best.lines[0]?.move) {
    const board=replay(better.moves),move=board.history({verbose:true}).at(-1)!;
    if(move?.lan===best.lines[0].move && move.before===best.fen)initial.push({moves:better.moves,observation:best,assessment:{key:better.moves.join(' '),beforeFen:move.before,afterFen:move.after,mover:move.color,move:move.lan,best,played:best.lines[0]}});
  }
  return {...state,variations,moves:line.moves,cursor:Math.min(state.cursor,line.moves.length),savedLines:variations.filter(item=>item.id!==line.id).map(item=>item.moves),verificationId:crypto.randomUUID(),continuationProofs:initial};
}
export function explore(game: GameSession, demo: Demonstration, origin: string, returnCursor: number | null, editable = false): Exploration {
  const moves = replay(demo.moves).history();
  return { ...demo,learner:game.human, moves,variations:studyVariations(demo),activeVariation:'main', id:crypto.randomUUID(), ownerId:game.id, revision:0,
    cursor:Math.max(0,Math.min(moves.length,demo.start)),editable,origin,returnCursor,savedLines:(demo.alternatives ?? []).map(line=>replay(line).history()) };
}
export function selectVariation(state:Exploration,reference:MoveReference):Exploration {
  const lines=state.variations ?? studyVariations(state),path=referencePath(lines,reference),line=lines.find(item=>item.id===reference.lineId);
  if(!path || !line)return state;
  return {...state,variations:lines,moves:line.moves,cursor:reference.ply,start:line.start,activeVariation:line.id,guideActive:true,editable:false,explanation:undefined,revision:state.revision+1};
}
export function explorationMove(state: Exploration, from: Square, to: Square, promotion?: Promotion): Exploration {
  if (!state.editable) return state;
  const chess = replay(state.moves.slice(0,state.cursor));
  if (chess.isGameOver()) return state;
  try {
    const move = chess.move({from,to,promotion});
    const moves = [...state.moves.slice(0,state.cursor),move.san];
    const changing = state.moves[state.cursor] !== move.san;
    const savedLines = changing && state.cursor < state.moves.length && !state.savedLines.some(line=>line.join(' ')===state.moves.join(' ')) ? [...state.savedLines,state.moves] : state.savedLines;
    const before=state.moves.slice(0,state.cursor),retained=activeAttempt(state.attempt,before),root=retained?.root ?? (state.analysisRoot && state.analysisRoot.every((san,index)=>before[index]===san) ? state.analysisRoot:before),learner=state.learner ?? state.perspective ?? 'w';
    const attempt=state.analysisRoot && move.color===learner ? {id:crypto.randomUUID(),before,after:moves,root:[...root],learner,hint:learningFor(analysisKey(before),state.learning)}:retained;
    const lines=state.lineStudy ? [...(state.variations ?? []).map(line=>({...line,check:{state:'ready' as const,known:line.moves.length,target:line.moves.length}})),{id:crypto.randomUUID(),label:`Let’s look at ${move.san}`,role:'variation' as const,start:state.lineStudy.root.length,moves,check:{state:'ready' as const,known:moves.length,target:moves.length}}]:undefined;
    return { ...state, attempt,moves: changing ? moves : state.moves, cursor:state.cursor+1, revision:state.revision+1,explanation:undefined,teaching:undefined,variations:lines,activeVariation:lines?.at(-1)?.id,verificationId:state.lineStudy ? undefined:state.verificationId,learning:{...learningFor(analysisKey(state.moves.slice(0,state.cursor)),state.learning),key:analysisKey(moves),hintStep:0},savedLines };
  } catch { return state; }
}
export function explorationSession(state: Exploration | null, game: GameSession | null): GameSession | null {
  if (!state || !game || state.ownerId !== game.id) return null;
  return {id:state.id,revision:state.revision,moves:state.moves,human:game.human,strength:game.strength};
}
export function freePosition(game:GameSession,moves:readonly string[],returnCursor:number|null):Exploration {
  return {...explore(game,{title:'Explore your position',moves:[...moves],start:moves.length,perspective:game.human},'free-analysis',returnCursor,true),learner:game.human,analysisRoot:[...moves],learning:learningFor(analysisKey(moves))};
}
function preserveStudy(state:Exploration):Exploration {
  return state.lineStudy ? {...state,savedLines:[...new Map([...state.savedLines,...(state.variations ?? []).map(line=>line.moves)].map(path=>[analysisKey(path),path])).values()]}:state;
}
export function editPosition(state:Exploration,human:Color):Exploration {
  state=preserveStudy(state);
  return {...state,lineStudy:undefined,learner:state.learner ?? human,attempt:undefined,learning:learningFor(analysisKey(state.moves.slice(0,state.cursor))),editable:true,analysisRoot:state.moves.slice(0,state.cursor),explanation:undefined,guideActive:false,teaching:undefined,variations:undefined,activeVariation:undefined,verificationId:undefined,continuationProofs:undefined,perspective:state.source ? undefined:state.perspective ?? human,title:'Explore this position'};
}
export function tryPositionChoice(state:Exploration,choice:PositionChoice):Exploration {
  const moves=state.moves.slice(0,state.cursor);
  if(!state.editable || analysisKey(moves)!==choice.key || replay(moves).fen()!==choice.fen)return state;
  return explorationMove(state,choice.move.slice(0,2) as Square,choice.move.slice(2,4) as Square,choice.move[4] as Promotion|undefined);
}
export function returnToPositionRoot(state:Exploration):Exploration {
  const root=state.analysisRoot ?? state.moves.slice(0,state.start);
  state=preserveStudy(state);
  const save=analysisKey(state.moves)!==analysisKey(root) && !state.savedLines.some(line=>analysisKey(line)===analysisKey(state.moves));
  return {...state,lineStudy:undefined,variations:undefined,activeVariation:undefined,verificationId:undefined,attempt:undefined,learning:learningFor(analysisKey(root)),moves:[...root],cursor:root.length,revision:state.revision+1,savedLines:save ? [...state.savedLines,[...state.moves]]:state.savedLines,explanation:undefined};
}

export function retryAttempt(state:Exploration,strongerHint=false):Exploration {
  state=preserveStudy(state);
  const attempt=activeAttempt(state.attempt,state.moves.slice(0,state.cursor));if(!attempt)return state;
  const savedLines=state.savedLines.some(line=>analysisKey(line)===analysisKey(state.moves)) ? state.savedLines:[...state.savedLines,[...state.moves]];
  return {...state,lineStudy:undefined,variations:undefined,activeVariation:undefined,verificationId:undefined,moves:[...attempt.before],cursor:attempt.before.length,revision:state.revision+1,attempt:undefined,explanation:undefined,savedLines,
    learning:changeLearning(analysisKey(attempt.before),attempt.hint,strongerHint ? 'more-hint':'conceal')};
}
