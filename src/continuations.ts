import {analysisKey,type Observation,type MoveAssessment} from './analysis';
import {replay} from './game';
import type {StudyVariation} from './variations';
import type {Chess} from 'chess.js';

export interface ContinuationProof {moves:string[];observation:Observation;assessment:MoveAssessment}
export interface ContinuationAnalyst {analyze(moves:readonly string[],restricted?:string,depth?:number,movetime?:number):Promise<Observation>;dispose():void}
export type ContinuationUpdate={lines:StudyVariation[];proofs:ContinuationProof[]};
export function continuationKey(source:{ownerId:string;origin:string;teaching?:{assessment:MoveAssessment}}):string|undefined {
  const evidence=source.teaching?.assessment;
  return evidence ? JSON.stringify([source.ownerId,source.origin,evidence.key,evidence.beforeFen,evidence.best.depth,evidence.best.lines[0],evidence.played]):undefined;
}

export function prepareContinuations(lines:readonly StudyVariation[]):StudyVariation[] {
  return lines.map(line=>{
    if(line.role==='illustration')return line;
    if(line.check)return line;
    const known=line.role!=='played' ? Math.min(line.moves.length,line.start+1):line.start;
    const sourceMoves=[...line.moves];
    return {...line,label:line.role==='better' ? 'Alternative line':line.label,sourceMoves,moves:line.moves.slice(0,known),check:{state:known>=sourceMoves.length ? 'ready':'checking',target:sourceMoves.length,known}};
  });
}

// Build each demonstrated move at its own root. Never promote a PV's unchecked tail.
export class ContinuationBuilder {
  private lines:StudyVariation[];
  private proofs:ContinuationProof[]=[];
  private closed=false;
  private preferred='main';
  private engine?:ContinuationAnalyst;
  constructor(lines:readonly StudyVariation[],private changed:(update:ContinuationUpdate)=>void,private factory:()=>ContinuationAnalyst,private compareReplies=false) {
    this.lines=prepareContinuations(lines).map(line=>({...line,moves:[...line.moves],check:line.check ? {...line.check}:undefined}));
  }
  prioritize(id:string) {this.preferred=id;}
  async run() {
    try {
      while(!this.closed) {
        const line=this.lines.find(item=>item.id===this.preferred && item.check?.state==='checking') ?? this.lines.find(item=>item.check?.state==='checking');
        if(!line)break;
        const before=[...line.moves],board=replay(before);
        if(board.isGameOver() || before.length>=line.check!.target) {line.check!.state='ready';this.publish();continue;}
        this.engine ??= this.factory();
        const observation=await this.engine.analyze(before,undefined,20,12000);
        if(this.closed)return;
        if(observation.key!==analysisKey(before) || observation.fen!==board.fen() || observation.depth<20 || !observation.lines[0]?.move || observation.lines[0].depth!==observation.depth)throw new Error('Incomplete continuation root');
        const best=observation.lines[0],alternative=this.alternativeReply(line,board,observation);
        const move=board.move(best.move!);
        if(best.pv[0]!==move.lan)throw new Error('Mismatched continuation root');
        const moves=[...before,move.san];
        this.proofs.push({moves,observation,assessment:{key:analysisKey(moves),beforeFen:observation.fen,afterFen:board.fen(),mover:move.color,move:move.lan,best:observation,played:best}});
        line.moves=moves;
        if(alternative)this.lines.push(alternative);
        if(board.isGameOver() || moves.length>=line.check!.target)line.check!.state='ready';
        this.publish();
      }
    } catch {
      if(!this.closed) {for(const line of this.lines)if(line.check?.state==='checking')line.check.state='unavailable';this.publish();}
    } finally {this.engine?.dispose();this.engine=undefined;}
  }
  private alternativeReply(line:StudyVariation,board:Chess,observation:Observation):StudyVariation|undefined {
    if(!this.compareReplies || line.id!=='main' || line.moves.length===line.start)return;
    const side=board.turn(),id=`reply-${side}`,alternative=observation.lines[1];
    if(this.lines.some(candidate=>candidate.id===id) || !alternative?.move || alternative.move===observation.lines[0].move ||
      alternative.depth!==observation.depth || alternative.pv[0]!==alternative.move)return;
    const test=replay(line.moves);
    const reply=test.moves({verbose:true}).find(move=>move.lan===alternative.move);
    if(!reply)return;
    test.move(reply.lan);
    const moves=[...line.moves,reply.san],known=moves.length;
    return {id,label:`${side==='w'?'White':'Black'} alternative · ${reply.san}`,role:'variation',start:line.moves.length,moves,
      check:{state:test.isGameOver()?'ready':'checking',known,target:known+3}};
  }
  private publish() {
    if(!this.closed)this.changed({lines:this.lines.map(line=>({...line,moves:[...line.moves],check:line.check ? {...line.check}:undefined})),proofs:[...this.proofs]});
  }
  dispose() {this.closed=true;this.engine?.dispose();}
}

export function continuationProgress(state:'checking'|'ready'|'unavailable',checked:number,planned:number):string {
  const total=Math.max(0,Math.trunc(planned)),done=Math.max(0,Math.min(total,Math.trunc(checked)));
  return state==='checking' ? `Checking continuation · ${done}/${total} moves`:state==='ready' ? 'Continuation checked':'Continuation check unavailable';
}
