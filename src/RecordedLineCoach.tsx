import {analysisKey,type MoveAssessment} from './analysis';
import {qualifiedAssessment} from './analysisQueue';
import {recordedLineReply,recordedPaths,type RecordedLine} from './recordedLine';
import {CoachText} from './CoachText';
export function RecordedLineCoach({line,assessments,errors,onRetry,onExplore}:{line:RecordedLine;assessments:ReadonlyMap<string,MoveAssessment>;errors:ReadonlyMap<string,string>;onRetry:(path:string[])=>void;onExplore:()=>void}){
 const failed=recordedPaths(line).filter(path=>errors.has(analysisKey(path))&&(!qualifiedAssessment(path,assessments.get(analysisKey(path)))||(assessments.get(analysisKey(path))?.best.depth??0)<20));
 return <div className="recorded-line-discussion" aria-label="Played continuation discussion">
  <p><CoachText text={failed.length?'The continuation is recorded correctly, but its move comparison could not finish. Retry the comparison or explore the played position.':recordedLineReply(line,assessments)}/></p>
  {failed.map(path=><button className="coach-show" type="button" key={analysisKey(path)} onClick={()=>onRetry(path)}>Retry {path.at(-1)}</button>)}
  {!line.error&&<button className="coach-show" type="button" onClick={onExplore}>Explore played position</button>}
 </div>;
}
