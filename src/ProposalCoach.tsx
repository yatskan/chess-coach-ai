import {analysisKey,type MoveAssessment} from './analysis';
import {proposalVerdict,type ProposalDiscussion} from './moveProposals';
import {CoachText} from './CoachText';
export function ProposalCoach({discussion,assessments,errors,human,onStudy,onRetry}:{discussion:ProposalDiscussion;assessments:ReadonlyMap<string,MoveAssessment>;errors?:ReadonlyMap<string,string>;human?:'w'|'b';onStudy:(suggested:boolean)=>void;onRetry?:(moves:string[])=>void}) {
 const legal=discussion.entries.filter(move=>move.uci),suggestions=discussion.suggested;
 return <div className="proposal-coaching">
  {discussion.entries.map((move,index)=>{
   const path=move.san ? [...discussion.root,move.san]:discussion.root;
   const verdict=proposalVerdict(discussion.root,move,assessments.get(analysisKey(path)),human);
   const failed=verdict.startsWith('Checking') && errors?.has(analysisKey(path));
   return <div key={index}><p><CoachText text={failed ? `The comparison for ${move.san} is unavailable. Retry it or open the continuation study.`:verdict}/></p>{failed && onRetry && <button type="button" onClick={()=>onRetry(path)}>Retry {move.san}</button>}</div>;
  })}
  {discussion.clarification && <p className="coach-focus-question"><CoachText text={discussion.clarification}/></p>}
  {suggestions.length>0 ? <button type="button" onClick={()=>onStudy(true)}>{suggestions.length+legal.length>1 ? 'Compare these captures':`Let’s look at ${suggestions[0].san}`}</button>:legal.length>0 && <button type="button" onClick={()=>onStudy(false)}>{legal.length>1 ? 'Compare these moves':`Let’s look at ${legal[0].san}`}</button>}
 </div>;
}
