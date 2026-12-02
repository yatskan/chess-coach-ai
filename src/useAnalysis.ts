import { useEffect,useRef,useState } from 'react';
import { analysisKey,type MoveAssessment } from './analysis';
import type { GameSession } from './game';
import { StockfishAnalysis } from './stockfish';
import { AnalysisQueue,createAnalysisCache,seedContinuationEvidence,seedStudyAssessments } from './analysisQueue';
import type {ContinuationProof} from './continuations';

export function useAnalysis(game:GameSession|null,showEval:boolean,showAnnotations:boolean,viewedPly=game?.moves.length ?? 0,focusMoves?:readonly string[],seeds?:readonly ContinuationProof[],additional?:readonly (readonly string[])[],studySeeds?:readonly MoveAssessment[],recordedMoves?:readonly string[]) {
  const identity=game?.id ?? 'preview';
  const enabled=showEval || showAnnotations;
  const cache=useRef({identity,...createAnalysisCache()});
  const queue=useRef<AnalysisQueue|null>(null);
  const input=useRef({identity,moves:(game?.moves ?? []).slice(0,viewedPly),showEval,showAnnotations,focusMoves});
  input.current={identity,moves:(game?.moves ?? []).slice(0,viewedPly),showEval,showAnnotations,focusMoves};
  const [state,setState]=useState({...cache.current,error:''});
  const applied=useRef<{identity:string;first?:ContinuationProof;count:number}>({identity,count:0});
  useEffect(()=>{
    if(cache.current.identity!==identity) cache.current={identity,...createAnalysisCache()};
    let active=true;
    const publish=()=>{
      if(!active || cache.current.identity!==identity) return;
      const current=cache.current;
      setState({identity,observations:new Map(current.observations),assessments:new Map(current.assessments),reviews:new Map(current.reviews),errors:new Map(current.errors),recordedInterrupted:current.recordedInterrupted,error:current.errors.get(analysisKey(input.current.moves)) ?? ''});
    };
    publish();
    if(!enabled) return()=>{active=false;};
    const runner=new AnalysisQueue(cache.current,publish,()=>new StockfishAnalysis());
    queue.current=runner;
    const desired=input.current;
    runner.request(desired.moves,desired.showEval,desired.showAnnotations,desired.focusMoves,additional);
    return()=>{active=false;runner.dispose();if(queue.current===runner)queue.current=null;};
  },[identity,enabled]);
  useEffect(()=>{
    if(!seeds || cache.current.identity!==identity)return;
    if(applied.current.identity!==identity || applied.current.first!==seeds[0] || seeds.length<applied.current.count)applied.current={identity,first:seeds[0],count:0};
    seedContinuationEvidence(cache.current,seeds.slice(applied.current.count));
    applied.current.count=seeds.length;
    const current=cache.current;
    setState({identity,observations:new Map(current.observations),assessments:new Map(current.assessments),reviews:new Map(current.reviews),errors:new Map(current.errors),error:current.errors.get(analysisKey(input.current.moves)) ?? ''});
  },[identity,seeds]);
  useEffect(()=>{
    if(enabled && cache.current.identity===identity) queue.current?.request(input.current.moves,showEval,showAnnotations,focusMoves,additional);
  },[game,identity,enabled,viewedPly,showEval,showAnnotations,focusMoves,additional]);
  useEffect(()=>{
    if(!studySeeds||cache.current.identity!==identity||!game)return;
    seedStudyAssessments(cache.current,game.moves,studySeeds);const current=cache.current;
    setState({identity,observations:new Map(current.observations),assessments:new Map(current.assessments),reviews:new Map(current.reviews),errors:new Map(current.errors),error:''});
  },[identity,studySeeds]);
  useEffect(()=>{
    if(enabled && cache.current.identity===identity)queue.current?.reviewRecorded(recordedMoves);
  },[identity,enabled,recordedMoves]);
  const retryRecorded=()=>queue.current?.reviewRecorded(recordedMoves,true);
  const retry=(moves:readonly string[]=input.current.moves)=>queue.current?.retry(moves,showEval,showAnnotations,focusMoves);
  const recheck=(moves:readonly string[],depth=16)=>{
    const current=cache.current,key=analysisKey(moves),before=analysisKey(moves.slice(0,-1));
    current.assessments.delete(key);current.reviews.delete(key);current.errors.delete(key);current.observations.delete(before);
    setState({identity,observations:new Map(current.observations),assessments:new Map(current.assessments),reviews:new Map(current.reviews),errors:new Map(current.errors),error:''});
    queue.current?.request(moves,true,true,moves,depth>=20 ? [moves]:[]);
  };
  return state.identity===identity ? {...state,retry,recheck,retryRecorded} : {identity,...createAnalysisCache(),error:'',retry,recheck,retryRecorded};
}
