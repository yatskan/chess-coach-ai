import type {Color,PieceSymbol,Square} from 'chess.js';
import {analysisKey,formatScore,type Observation,type MoveAssessment} from './analysis';
import {replay} from './game';
import {candidateIdea} from './positionCoach';
import {structuralCandidate,structuralProgress} from './positionHints';
import type {Exploration} from './exploration';
import {qualifiedAssessment} from './analysisQueue';
import {moveErrorText} from './moveExplanation';
import type {StudyVariation} from './variations';
import {recordedPositionNote} from './recordedGameNotes';

export interface StudyNote {ply:number;label:string;san:string;text:string}
const side=(color:Color)=>color==='w' ? 'White':'Black';
const label=(ply:number,san:string)=>`${Math.ceil(ply/2)}${ply%2 ? '.':'...'}${san}`;
const material=(moves:readonly string[],color:Color,type:PieceSymbol)=>replay(moves).board().flat().filter(piece=>piece?.color===color && piece.type===type).length;
export function studyLineScore(line:StudyVariation,observations:ReadonlyMap<string,Observation>,assessments:ReadonlyMap<string,MoveAssessment>):string|undefined {
  const first=line.moves.slice(0,line.start+1),assessment=assessments.get(analysisKey(first)),move=replay(first).history({verbose:true}).at(-1);
  if(qualifiedAssessment(first,assessment))return formatScore(assessment!.played.score);
  const root=observations.get(analysisKey(first.slice(0,-1))),searched=root && move && root.fen===move.before && root.depth>=16 ? root.lines.find(item=>item.move===move.lan && item.depth===root.depth):undefined;
  if(searched)return formatScore(searched.score);
  const after=observations.get(analysisKey(first));
  if(after && after.fen===replay(first).fen() && after.depth>=16 && after.lines[0])return formatScore(after.lines[0].score);
  return line.score;
}
export function studyNotes(state:Exploration,observations:ReadonlyMap<string,Observation>,assessments:ReadonlyMap<string,MoveAssessment>=new Map()):StudyNote[] {
  const line=state.variations?.find(item=>item.id===state.activeVariation);if(!line || !state.lineStudy)return [];
  const root=state.lineStudy.root,lesson=observations.get(analysisKey(root));
  return line.moves.flatMap((san,index)=>{
    if(index<line.start)return [];
    const path=line.moves.slice(0,index+1),after=replay(path),move=after.history({verbose:true}).at(-1)!;
    if(state.lineStudy?.recorded){
      if(line.idea && index===line.start)return [{ply:index+1,label:label(index+1,san),san,text:''}];
      const text=moveErrorText(path,assessments) ?? recordedPositionNote(path) ?? candidateIdea(path.slice(0,-1),move.lan) ?? '';
      return [{ply:index+1,label:label(index+1,san),san,text}];
    }
    const before=replay(path.slice(0,-1));
    const progress=structuralProgress(root,path,lesson);
    let text=progress?.text ?? structuralCandidate(path.slice(0,-1),move.lan,observations.get(analysisKey(path.slice(0,-1)))) ?? candidateIdea(path.slice(0,-1),move.lan);
    if(move.captured && !progress) {
      const preceding=before.history({verbose:true}).at(-1);
      const recapture=preceding?.captured && preceding.to===move.to;
      const target=move.captured==='p' && /^[de][45]$/.test(move.to) ? 'central pawn':move.captured==='n' ? 'knight':move.captured==='b' ? 'bishop':move.captured==='q' ? 'queen':move.captured==='r' ? 'rook':'pawn';
      text=`${side(move.color)} ${recapture ? 'recaptures':'captures'} the ${target} on ${move.to}.${move.piece==='p' ? ' This changes the pawn structure; compare the diagonals and files that open.':move.captured==='p' ? ' Check the next recapture before treating this as a lasting material gain.':recapture ? ' Look at what this exchange leaves behind, as well as the material balance.':''}`;
    }
    if(!text && move.piece==='p') {
      const targets=after.board().flat().filter(piece=>piece && after.attackers(piece.square,move.color).includes(move.to)).map(piece=>piece!.square);
      const y=Number(move.to[1])+(move.color==='w' ? 1:-1),x=move.to.charCodeAt(0)-97;
      const controls=[x-1,x+1].filter(file=>file>=0 && file<8 && y>=1 && y<=8).map(file=>`${String.fromCharCode(97+file)}${y}`);
      text=`${san} controls ${controls.join(' and ')}${targets.length ? ` and keeps contact with ${targets.join(' and ')}`:''}. Compare how that changes the squares available to the pieces.`;
    }
    if(!text && move.piece==='r') {
      const open=!after.board().flat().some(piece=>piece?.type==='p' && piece.square[0]===move.to[0]);
      text=`${san} places the rook on the ${move.to[0]}-file${open ? ', which has no pawns on it':''}. Look for targets along that file as the line develops.`;
    }
    if(!text) {
      const center=(['d4','e4','d5','e5'] as Square[]).filter(square=>after.attackers(square,move.color).includes(move.to));
      text=center.length ? `${san} keeps control of ${center.join(' and ')} from ${move.to}. Compare the pressure on those central squares.`:`${san} brings the ${move.piece==='q' ? 'queen':move.piece==='k' ? 'king':'piece'} to ${move.to}. Follow how the next reply changes the activity of the pieces.`;
    }
    return [{ply:index+1,label:label(index+1,san),san,text:moveErrorText(path,assessments) ?? text}];
  });
}
export function studyOverview(state:Exploration):string {
  const line=state.variations?.find(item=>item.id===state.activeVariation),root=state.lineStudy?.root;
  if(!line || !root)return '';
  if(state.lineStudy?.recorded)return line.idea ?? '';
  const learner=state.learner ?? 'w',other=learner==='w' ? 'b':'w';
  const queensTraded=material(root,learner,'q')>material(line.moves,learner,'q') && material(root,other,'q')>material(line.moves,other,'q');
  const knightsTraded=material(root,learner,'n')>material(line.moves,learner,'n') && material(root,other,'n')>material(line.moves,other,'n');
  const before=material(root,learner,'p')-material(root,other,'p'),after=material(line.moves,learner,'p')-material(line.moves,other,'p');
  const parts=[line.idea ?? 'Compare the replies and the positions they leave behind.'];
  if(line.moves.length>=root.length+3) {
    const board=replay(root),[first,reply,next]=line.moves.slice(root.length,root.length+3).map(san=>board.move(san));
    if(first.captured && reply.captured && reply.to===first.to)parts.push(`${side(reply.color)}’s ${reply.san} recaptures on ${reply.to}. ${side(next.color)} then has ${next.san}${next.captured ? `, continuing the exchange on ${next.to}`:', a different way to continue developing or applying pressure'}.`);
  }
  if(knightsTraded)parts.push('The checked continuation exchanges knights; focus on the resulting pawn structure rather than treating the capture as a won piece.');
  if(queensTraded)parts.push('Queens come off in this continuation, reducing the queen’s attacking chances against your king.');
  if(before>0 && after===before)parts.push(`The checked portion keeps your ${before===1 ? 'extra pawn':`${before}-pawn lead`}.`);
  else if(after!==before)parts.push(`The pawn balance changes in this continuation; compare it with the activity and safety of the remaining pieces.`);
  return parts.join(' ');
}
export function candidateQuestion(state:Exploration|null,question:string):boolean {
  if(!state?.lineStudy || state.lineStudy.course || /\b\d+\.{1,3}|\b(?:my|opponent|black|white)(?:[’']s)? (?:last )?move\b/i.test(question))return false;
  if(/\b(?:thinking|considering|try|would|could|propose)\b/i.test(question))return false;
  const named:string[]=question.match(/\b(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])/g) ?? [];
  const root=state.lineStudy.root;
  return /\b(?:compare|better|difference|versus|vs|rather|instead)\b/i.test(question) || /\b(?:why|explain|idea|purpose)\b/i.test(question) && (state.variations ?? []).some(line=>named.includes(line.moves[root.length]));
}
export function studyCandidateReference(state:Exploration|null,moves:readonly string[]):boolean {
  const root=state?.lineStudy?.root;
  return !!root && !state!.lineStudy!.course && moves.length===root.length+1 && (state!.variations ?? []).some(line=>analysisKey(line.moves.slice(0,root.length+1))===analysisKey(moves));
}
export function studyReply(state:Exploration,observations:ReadonlyMap<string,Observation>,assessments:ReadonlyMap<string,MoveAssessment>,question:string):string {
  const root=state.lineStudy!.root,lines=state.variations ?? [],current=state.moves.slice(0,state.cursor),last=replay(current).history({verbose:true}).at(-1);
  if(/\b(?:compare|better|difference|versus|vs|rather|instead)\b/i.test(question))return lines.map(line=>{const score=studyLineScore(line,observations,assessments);return `${line.label}${score ? ` (${score} from White’s perspective)`:' — evaluation is still being checked'}. ${studyOverview({...state,moves:line.moves,activeVariation:line.id})}`;}).join('\n\n');
  const mentioned:string[]=question.match(/\b(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])/g) ?? [];
  const candidate=lines.find(line=>mentioned.includes(line.moves[root.length]));
  if(candidate) {
    const score=studyLineScore(candidate,observations,assessments);
    return `${candidate.label}${score ? ` (${score} from White’s perspective)`:''}. ${studyOverview({...state,moves:candidate.moves,activeVariation:candidate.id})}`;
  }
  const error=moveErrorText(current,assessments);if(error)return error;
  const note=studyNotes(state,observations,assessments).find(item=>item.ply===state.cursor);
  const observation=observations.get(analysisKey(current));
  const score=observation?.fen===replay(current).fen() && observation.depth>=16 ? formatScore(observation.lines[0].score):'';
  return [note?.text ?? (current.length===root.length ? 'This is the original position where the candidates are being compared.':''),studyOverview(state),score ? `This selected position is evaluated at ${score} from White’s perspective.`:''].filter(Boolean).join(' ');
}
