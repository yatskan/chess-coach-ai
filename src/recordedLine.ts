import {refersToPlayedLine} from './playedLineIntent';
import {replay} from './game';
import {analysisKey,annotateMove,formatScore,type MoveAssessment} from './analysis';
import {qualifiedAssessment} from './analysisQueue';
import {moveErrorText} from './moveExplanation';
import {candidateIdea} from './positionCoach';
import type {Exploration} from './exploration';

export interface RecordedLine {moves:string[];start:number;label:string;error?:string}
const plain=(san:string)=>san.replace(/[+#?!]/g,'');
export function resolveRecordedLine(question:string,record:readonly string[]):RecordedLine|null {
 if(!refersToPlayedLine(question))return null;
 const clean=question.replace(/[*`_]/g,'').split(/\b(?:compared (?:with|to)|versus|rather than|instead of)\b/i)[0];
 const tokens=[...clean.matchAll(/(?<!\w)(?:(\d+)\s*(\.{1,3}|…)\s*)?(O-O(?:-O)?[+#]?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)(?!\w)/g)];
 if(!tokens.length)return null;
 const history=replay(record).history(),matches:number[]=[];
 for(let start=0;start<=history.length-tokens.length;start++){
  if(tokens.every((token,index)=>{const ply=start+index+1;return plain(history[start+index])===plain(token[3])&&(!token[1]||Number(token[1])===Math.ceil(ply/2)&&(token[2]==='.'?ply%2===1:ply%2===0));}))matches.push(start);
 }
 if(matches.length!==1)return {moves:[],start:0,label:'Recorded line',error:matches.length?'That sequence occurs more than once in the game. Which move number starts the line?':'I can’t find that complete sequence in the recorded game. Which move number starts the line?'};
 const start=matches[0],moves=history.slice(0,start+tokens.length);
 return {moves,start,label:`Played continuation · ${Math.ceil((start+1)/2)}${start%2?'...':'.'}${moves[start]}`};
}
export function recordedPaths(line:RecordedLine):string[][] {return line.error?[]:line.moves.slice(line.start).map((_,index)=>line.moves.slice(0,line.start+index+1));}
export function recordedLineReply(line:RecordedLine,assessments:ReadonlyMap<string,MoveAssessment>):string {
 if(line.error)return line.error;
 const notation=line.moves.slice(line.start).map((san,index)=>`${Math.ceil((line.start+index+1)/2)}${(line.start+index)%2?'...':'.'}${san}`).join(' ');
 const parts=[`This is the continuation you played: ${notation}.`];
 for(const [index,path] of recordedPaths(line).entries()){
  const a=assessments.get(analysisKey(path));if(!qualifiedAssessment(path,a)||a!.best.depth<20){parts.push(`Checking ${path.at(-1)} and its alternatives from the position before that move…`);continue;}
  const grade=annotateMove(a),error=moveErrorText(path,assessments),san=path.at(-1)!;
  if(error){parts.push(error);continue;}
  const best=a!.best.lines[0],bestSan=best.move?replay(path.slice(0,-1)).move(best.move).san:undefined;
  if(grade?.kind==='best')parts.push(`${san} is the engine’s first choice in this check.`);
  else if(bestSan&&best.score.kind==='cp'&&a!.played.score.kind==='cp'&&Math.abs(best.score.value-a!.played.score.value)<=35)
   parts.push(`${san} is also a strong choice: this same-position check gives ${formatScore(best.score)} for ${bestSan} and ${formatScore(a!.played.score)} for ${san}. Very little separates them; a star marks the first choice in a particular search, not the only good move.`);
  else parts.push(`${san} is a sound option in this comparison.`);
  const purpose=candidateIdea(path.slice(0,-1),a!.move);if(purpose&&index>0)parts.push(purpose);
 }
 return parts.join('\n\n');
}

export function guideReplyComparison(branch:Exploration,actual:readonly string[]):string|undefined {
 const lesson=branch.teaching;if(lesson?.mode!=='consequence'||!lesson.moves.every((san,index)=>actual[index]===san))return;
 const ply=lesson.moves.length+1,played=actual[ply-1],main=branch.variations?.find(line=>line.role==='played'),shown=main?.moves[ply-1];
 if(!played||!shown||played===shown)return;
 const proof=branch.continuationProofs?.find(proof=>proof.moves.length===ply&&proof.moves.at(-1)===shown&&proof.moves.slice(0,-1).join(' ')===lesson.moves.join(' '));
 if(!proof)return;
 const actualMove=replay(lesson.moves).move(played),candidate=proof.observation.lines.find(line=>line.move===actualMove.lan&&line.depth===proof.observation.depth);
 if(!candidate)return;
 const assessment:MoveAssessment={key:analysisKey(actual.slice(0,ply)),beforeFen:actualMove.before,afterFen:actualMove.after,mover:actualMove.color,move:actualMove.lan,best:proof.observation,played:candidate};
 if(!qualifiedAssessment(actual.slice(0,ply),assessment))return;
 const grade=annotateMove(assessment),best=proof.observation.lines[0];
 if(grade&&['inaccuracy','mistake','blunder','miss'].includes(grade.kind))return `This example starts with ${shown}; the current comparison calls ${played} ${grade.label==='Inaccuracy'?'an':'a'} ${grade.label.toLowerCase()}. Any earlier star belongs to that earlier search.`;
 return `This example starts with ${shown}, but your ${played} is also a strong reply. The same depth-${proof.observation.depth} check gives ${formatScore(best.score)} for ${shown} and ${formatScore(candidate.score)} for ${played} (White’s perspective). A star marks a search’s first choice, not the only good move.`;
}
