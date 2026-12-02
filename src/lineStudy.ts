import {analysisKey,type Observation} from './analysis';
import {replay} from './game';
import {activeAttempt,follows} from './learningAttempts';
import {learningFor} from './positionLearning';
import {tryPositionChoice,type Exploration} from './exploration';
import {candidateIdea,type PositionChoice} from './positionCoach';
import {positionHint,structuralCandidate,structuralProgress} from './positionHints';
import {referencePath,type MoveReference,type StudyVariation} from './variations';
import type {Color} from 'chess.js';
import type {OpeningCourse} from './openingCourses';

export interface LineStudy {id:string;root:string[];learner:Color;kind?:'candidates'|'opening';recorded?:boolean;course?:OpeningCourse;openingLimit?:number;returnPath?:string[];topic?:{title:string;explanation:string;entryPly:number}}
const batch=12;
const side=(color:Color)=>color==='w' ? 'White':'Black';
export function startLineStudy(state:Exploration,choices:readonly PositionChoice[],selected:string):Exploration {
  if(!state.editable)return state;
  const root=state.moves.slice(0,state.cursor),board=replay(root),choice=choices.find(item=>item.move===selected);
  if(!choice || choice.key!==analysisKey(root) || choice.fen!==board.fen())return state;
  const base={...tryPositionChoice({...state,lineStudy:undefined,variations:undefined},choice),attempt:state.attempt};
  if(base.cursor!==root.length+1)return state;
  const keep=state.lineStudy && follows(root,state.lineStudy.root),anchor=keep ? state.lineStudy!.root:root;
  const lines:StudyVariation[]=keep ? [...state.variations ?? []]:[];
  let active='';
  for(const candidate of choices) {
    if(candidate.key!==analysisKey(root) || candidate.fen!==board.fen())continue;
    try {
      const move=replay(root).move(candidate.move),path=[...root,move.san];
      let line=lines.find(item=>follows(item.moves,path));
      if(line) {
        line={...line,check:{state:line.moves.length>=root.length+batch || replay(line.moves).isGameOver() ? 'ready':'checking',known:line.moves.length,target:Math.max(line.moves.length,root.length+batch)}};
        lines[lines.findIndex(item=>item.id===line!.id)]=line;
      } else {
        line={id:crypto.randomUUID(),label:`Let’s look at ${move.san}`,score:candidate.score,idea:candidate.idea,role:'variation',start:anchor.length,moves:path,check:{state:replay(path).isGameOver() ? 'ready':'checking',known:path.length,target:root.length+batch}};
        lines.push(line);
      }
      if(candidate.move===selected)active=line.id;
    }catch { /* Only legal moves from this exact selected root start a line. */ }
  }
  if(!active)return state;
  return {...base,moves:lines.find(line=>line.id===active)!.moves,lineStudy:keep ? state.lineStudy:{id:crypto.randomUUID(),kind:'candidates',root:[...root],learner:state.learner ?? state.perspective ?? 'w'},studyReturn:state.studyReturn ?? state,variations:lines,activeVariation:active,guideActive:false,verificationId:crypto.randomUUID(),continuationProofs:state.continuationProofs ?? [],savedLines:state.savedLines};
}
export function selectLineMove(state:Exploration,reference:MoveReference):Exploration {
  const path=referencePath(state.variations ?? [],reference),line=state.variations?.find(item=>item.id===reference.lineId);
  if(!state.lineStudy || !path || !line || reference.ply<state.lineStudy.root.length)return state;
  return {...state,moves:line.moves,cursor:reference.ply,activeVariation:line.id,revision:state.revision+1};
}
export function startRecordedLineStudy(state:Exploration,lines:readonly StudyVariation[],reference:MoveReference):Exploration {
  const root=state.moves.slice(0,state.cursor),selected=referencePath(lines,reference);
  if(!state.editable || !selected || reference.ply<=root.length ||
     lines.some(line=>line.start!==root.length || !follows(line.moves,root)))return state;
  return selectLineMove({...state,studyReturn:state,variations:[...lines],attempt:undefined,verificationId:undefined,
    lineStudy:{id:crypto.randomUUID(),root,learner:replay(root).turn(),kind:'candidates',recorded:true}},reference);
}
export function extendLine(state:Exploration):Exploration {
  if(!(state.lineStudy || state.replyLesson && state.guideActive) || !state.variations || !state.replyLesson && state.variations.some(line=>line.check?.state==='checking'))return state;
  const active=state.variations.find(line=>line.id===state.activeVariation);
  if(!active || state.replyLesson && active.check?.state!=='ready' || replay(active.moves).isGameOver())return state;
  const length=state.replyLesson ? 6:batch;
  return {...state,verificationId:crypto.randomUUID(),variations:state.variations.map(line=>line.id===active.id ? {...line,check:{state:'checking',known:line.moves.length,target:line.moves.length+length}}:line)};
}
export function retryLines(state:Exploration):Exploration {
  if(!state.lineStudy)return state;
  return {...state,verificationId:crypto.randomUUID(),variations:state.variations?.map(line=>line.check?.state==='unavailable' ? {...line,check:{...line.check,state:'checking'}}:line)};
}
export function retainStudyLines(state:Exploration):string[][] {
  return [...new Map([...state.savedLines,...(state.lineStudy ? state.variations ?? []:[]).map(line=>line.moves)].filter(path=>path.length).map(path=>[analysisKey(path),[...path]])).values()];
}
export function closeLineStudy(state:Exploration):Exploration {
  if(!state.lineStudy)return state;
  if(state.studyReturn) {
    const original=state.studyReturn;
    if(state.lineStudy.recorded || state.lineStudy.kind==='opening' && original.openingGame)return {...original,revision:state.revision+1};
    return {...original,revision:state.revision+1,savedLines:[...new Map([...original.savedLines,...retainStudyLines(state)].map(path=>[analysisKey(path),path])).values()]};
  }
  const root=state.lineStudy.returnPath ?? state.lineStudy.root;
  return {...state,moves:[...root],cursor:root.length,attempt:activeAttempt(state.attempt,root),savedLines:retainStudyLines(state),learning:learningFor(analysisKey(root)),lineStudy:undefined,variations:undefined,activeVariation:undefined,verificationId:undefined,revision:state.revision+1};
}
export function lineNarration(state:Exploration,lesson?:Observation,before?:Observation):{text:string;question:string} {
  const path=state.moves.slice(0,state.cursor),learner=state.lineStudy?.learner ?? state.learner ?? state.perspective ?? 'w';
  const opponent=side(learner==='w' ? 'b':'w'),last=replay(path).history({verbose:true}).at(-1);
  const anchor=state.attempt?.root ?? state.analysisRoot ?? state.lineStudy?.root ?? [];
  if(state.lineStudy?.topic && path.length===state.lineStudy.topic.entryPly)return {text:state.lineStudy.topic.explanation,question:'What would you want your next move to achieve in this setup?'};
  const progress=structuralProgress(anchor,path,lesson);
  if(progress)return {text:`In this variation, ${progress.text}`,question:progress.question};
  if(!last || path.length===(state.lineStudy?.root.length ?? 0))return {text:'Let’s compare the candidate moves and the replies they lead to.',question:'Which changes in the resulting positions matter most?'};
  const prefix=path.slice(0,-1),idea=structuralCandidate(prefix,last.lan,before) ?? candidateIdea(prefix,last.lan);
  if(last.color!==learner) {
    const hint=positionHint(path,0);
    return {text:`${opponent}’s ${last.san} is a reply to prepare for.${idea ? ` ${idea.replaceAll(`${side(learner)}’s `,'your ')}`:''}`,question:hint.prompts[0] ?? 'How would you respond to this reply?'};
  }
  return {text:`In this line, ${idea ?? `${last.san} is the move being tested for your side.`}`,question:`Which reply from ${opponent} should you prepare for next?`};
}

export function navigateLineStudy(state:Exploration,ply:number):Exploration {
  const cursor=Math.max(0,Math.min(state.moves.length,ply));
  if(state.lineStudy && cursor<state.lineStudy.root.length)return {...closeLineStudy(state),moves:state.moves,cursor};
  return {...state,cursor};
}
export function linePositionQuestion(question:string):boolean {
  if(/\b\d+(?:\.{1,3}|…)\s*[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]|\b(?:my|opponent|computer)(?:[’']s)? (?:last )?move\b|\byou said\b|\b(?:was|played)\b.*\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8]/i.test(question))return false;
  return /\b(?:why|how|explain|understand|idea|plan|here|this position|that move|this move)\b/i.test(question) && !/\b(?:opening|theory|book|eval|evaluation|score|similar|related)\b/i.test(question);
}
