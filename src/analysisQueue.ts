import { analysisKey,terminalObservation,type MoveAssessment,type Observation } from './analysis';
import { replay } from './game';
import type {ContinuationProof} from './continuations';

export type ReviewState = 'pending' | 'ready' | 'unavailable';
export const recentReviewPlies=6;
export interface AnalysisCache {
  observations:Map<string,Observation>;
  assessments:Map<string,MoveAssessment>;
  reviews:Map<string,ReviewState>;
  errors:Map<string,string>;
  recordedInterrupted?:boolean;
}
export interface Analyst {
  analyze(moves:readonly string[],restricted?:string,depth?:number,movetime?:number):Promise<Observation>;
  assess(moves:readonly string[],san:string,best?:Observation):Promise<MoveAssessment>;
  dispose():void;
}
export const createAnalysisCache=():AnalysisCache=>({observations:new Map(),assessments:new Map(),reviews:new Map(),errors:new Map()});
export function seedContinuationEvidence(cache:AnalysisCache,proofs:readonly ContinuationProof[]) {
  for(const proof of proofs) {
    const result=proof.assessment;
    if(proof.observation.depth<20 || result.best!==proof.observation || result.best.lines[0]?.move!==result.move || !qualifiedAssessment(proof.moves,result))continue;
    const key=analysisKey(proof.moves),old=cache.assessments.get(key);
    if(old && old.best.depth>result.best.depth)continue;
    if((cache.observations.get(proof.observation.key)?.depth ?? 0)<=proof.observation.depth)cache.observations.set(proof.observation.key,proof.observation);
    cache.assessments.set(key,result);cache.reviews.set(key,'ready');cache.errors.delete(key);
    const terminal=terminalObservation(replay(proof.moves),proof.moves);
    if(terminal)cache.observations.set(key,terminal);
  }
}
export function seedStudyAssessments(cache:AnalysisCache,moves:readonly string[],results:readonly MoveAssessment[]){
 for(const result of results){
  const path=moves.slice(0,result.key.split(' ').length);if(!qualifiedAssessment(path,result)||result.best.depth<20)continue;
  const old=cache.assessments.get(result.key);if(old&&old.best.depth>result.best.depth)continue;
  cache.assessments.set(result.key,result);cache.reviews.set(result.key,'ready');cache.errors.delete(result.key);
  if((cache.observations.get(result.best.key)?.depth??0)<=result.best.depth)cache.observations.set(result.best.key,result.best);
 }
}
interface Job { moves:string[];evaluate:boolean;grade:boolean;depth?:number }
export function qualifiedAssessment(moves:readonly string[],result:MoveAssessment|undefined):boolean {
  if(!result || !moves.length) return false;
  const board=replay(moves),last=board.history({verbose:true}).at(-1)!;
  return result.key===analysisKey(moves) && result.beforeFen===last.before && result.afterFen===last.after &&
    result.best.key===analysisKey(moves.slice(0,-1)) && result.best.fen===last.before && result.best.depth>=16 &&
    result.played.depth===result.best.depth && result.move===last.lan && result.played.move===last.lan && result.mover===last.color && !!result.best.lines[0];
}

// A move advance adds work; it does not discard the review currently in flight.
// Full history keys isolate old positions/alternate lines. dispose rejects publications.
export class AnalysisQueue {
  private jobs=new Map<string,Job>();
  private running=false;
  private closed=false;
  private engine?:Analyst;
  private timer?:ReturnType<typeof setTimeout>;
  private current='';
  private focus='';
  private recorded?:{moves:readonly string[];next:number};
  constructor(readonly cache:AnalysisCache,private changed:()=>void,private factory:()=>Analyst) {
    // Pausing the analyst for a demonstration preserves the work already requested.
    for(const [key,state] of cache.reviews) if(state==='pending' && key)
      this.jobs.set(key,{moves:key.split(' '),evaluate:false,grade:true});
  }
  request(moves:readonly string[],evaluate:boolean,grade:boolean,focus?:readonly string[],additional:readonly (readonly string[])[]=[]) {
    if(this.closed) return;
    this.current=analysisKey(moves);this.focus=focus ? analysisKey(focus) : '';
    this.enqueue(moves,evaluate,grade);
    if(focus) this.enqueue(focus,evaluate,grade);
    for(const path of additional)this.enqueue(path,true,true,20);
    if(grade) for(let count=moves.length-1;count>Math.max(0,moves.length-recentReviewPlies);count--) this.enqueue(moves.slice(0,count),false,true);
    this.changed();
    this.schedule();
  }
  reviewRecorded(moves:readonly string[]|undefined,retry=false) {
    if(this.closed)return;
    this.recorded=moves?.length ? {moves,next:1}:undefined;
    if(!moves)return;
    if(retry)for(let ply=0;ply<=moves.length;ply++){
      const key=analysisKey(moves.slice(0,ply));
      if(this.cache.reviews.get(key)==='unavailable')this.cache.reviews.delete(key);
      this.cache.errors.delete(key);
    }
    this.schedule();
  }
  private schedule() {
    const hasRecordedWork=this.recorded && this.recorded.next<=this.recorded.moves.length;
    if(!this.running && !this.timer && (this.jobs.size || hasRecordedWork))
      this.timer=setTimeout(()=>{this.timer=undefined;void this.run();},100);
  }
  private enqueue(moves:readonly string[],evaluate:boolean,grade:boolean,depth=16) {
    const key=analysisKey(moves);
    grade=grade && moves.length>0;
    const existing=this.cache.assessments.get(key);
    if(qualifiedAssessment(moves,existing) && existing!.best.depth>=depth) this.cache.reviews.set(key,'ready');
    else if(grade && existing && existing.best.depth<depth && this.cache.reviews.get(key)==='ready')this.cache.reviews.set(key,'pending');
    const needsGrade=grade && !this.cache.reviews.has(key);
    if(needsGrade) this.cache.reviews.set(key,'pending');
    const pendingGrade=grade && this.cache.reviews.get(key)==='pending';
    const pendingEval=evaluate && !this.cache.observations.has(key) && !this.cache.errors.has(key);
    if(!pendingGrade && !pendingEval) return;
    const old=this.jobs.get(key);
    this.jobs.set(key,{moves:[...moves],evaluate:pendingEval || !!old?.evaluate,grade:pendingGrade || !!old?.grade,depth:Math.max(depth,old?.depth ?? 16)});
  }
  private take():[string,Job]|undefined {
    const preferred=this.jobs.get(this.focus) ?? this.jobs.get(this.current);
    const item=preferred ? [analysisKey(preferred.moves),preferred] as [string,Job] : this.jobs.entries().next().value;
    if(item) {this.jobs.delete(item[0]);return item;}
    const recorded=this.recorded;
    while(recorded && recorded.next<=recorded.moves.length){
      const moves=recorded.moves.slice(0,recorded.next++),key=analysisKey(moves);
      const state=this.cache.reviews.get(key);
      if(state==='ready' || state==='unavailable')continue;
      this.cache.reviews.set(key,'pending');
      return [key,{moves,evaluate:false,grade:true}];
    }
  }
  private async run() {
    if(this.running || this.closed) return;
    this.running=true;
    try {
      if(this.cache.recordedInterrupted){this.cache.recordedInterrupted=false;this.changed();}
      while(!this.closed) {
        const entry=this.take();if(!entry)break;
        const [key,job]=entry;
        try {
          const terminal=terminalObservation(replay(job.moves),job.moves);
          if(terminal) {this.cache.observations.set(key,terminal);this.changed();}
          if(job.grade && (this.cache.reviews.get(key)==='pending' || (this.cache.assessments.get(key)?.best.depth ?? 0)<(job.depth ?? 16))) {
            this.engine ??= this.factory();
            const before=job.moves.slice(0,-1);
            let root=this.cache.observations.get(analysisKey(before));
            if((job.depth ?? 16)>=20 && (!root || root.depth<20)) {
              root=await this.engine.analyze(before,undefined,20,12000);
              if(root.key!==analysisKey(before) || root.fen!==replay(before).fen() || root.depth<20)throw new Error('Incomplete deeper comparison');
            }
            const result=await this.engine.assess(before,job.moves.at(-1)!,root);
            if(this.closed) return;
            if((!qualifiedAssessment(job.moves,result) || result.best.depth<(job.depth ?? 16)) && (!qualifiedAssessment(job.moves,this.cache.assessments.get(key)) || this.cache.assessments.get(key)!.best.depth<(job.depth ?? 16))) {
              this.cache.reviews.set(key,'unavailable');
              this.cache.errors.set(key,`Move comparison did not reach matching depth ${job.depth ?? 16}.`);
            } else {
              const existing=this.cache.assessments.get(key);
              if(qualifiedAssessment(job.moves,result) && (!existing || existing.best.depth<result.best.depth)) {
                this.cache.observations.set(analysisKey(before),result.best);
                this.cache.assessments.set(key,result);
              }
              this.cache.reviews.set(key,'ready');this.cache.errors.delete(key);
            }
            this.changed();
          }
          if(job.evaluate && !this.cache.observations.has(key)) {
            this.engine ??= this.factory();
            const result=await this.engine.analyze(job.moves);
            if(this.closed) return;
            if(result.key!==key || result.fen!==replay(job.moves).fen() || result.depth<12) throw new Error('Position evaluation unavailable');
            if((this.cache.observations.get(key)?.depth ?? 0)<=result.depth)this.cache.observations.set(key,result);this.changed();
          }
        } catch {
          if(this.closed) return;
          if(job.grade && this.cache.reviews.get(key)!=='ready') this.cache.reviews.set(key,'unavailable');
          this.cache.errors.set(key,'Analysis unavailable');
          if(this.recorded)this.cache.recordedInterrupted=true;
          this.engine?.dispose();this.engine=undefined;
          this.changed();
          // Wait for a new request/retry rather than repeatedly starting a failed worker.
          break;
        }
      }
    } finally {this.running=false;this.engine?.dispose();this.engine=undefined;}
  }
  retry(moves:readonly string[],evaluate:boolean,grade:boolean,focus?:readonly string[]) {
    for(const path of [moves,...(focus ? [focus] : [])]) {
      const key=analysisKey(path);this.cache.errors.delete(key);
      if(this.cache.reviews.get(key)==='unavailable') this.cache.reviews.delete(key);
    }
    this.request(moves,evaluate,grade,focus);
  }
  dispose() {
    this.closed=true;clearTimeout(this.timer);this.jobs.clear();this.engine?.dispose();
  }
}
