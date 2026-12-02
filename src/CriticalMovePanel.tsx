import type {CriticalMoment} from './criticalMoments';import {CoachText} from './CoachText';
import type {MoveReference,StudyVariation} from './variations';
export function CriticalMovePanel({moment,full=false,lines,onMove}:{moment:CriticalMoment|null;full?:boolean;lines?:readonly StudyVariation[];onMove?:(reference:MoveReference)=>void}){
 if(!moment)return null;
 return <aside className="critical-move" aria-label="Learning opportunity"><small>{moment.label} · {moment.grade}</small><p><CoachText text={moment.lead} variations={lines} onReference={onMove} preferredLine="played"/></p>
  {(full?moment.details:moment.details.slice(0,moment.loss>=100?1:0)).map((text,index)=><p key={index}><CoachText text={text} variations={lines} onReference={onMove} preferredLine="played"/></p>)}
  {(full||moment.loss>=100)&&<small className="moment-comparison">{moment.comparison}</small>}
  {!full&&moment.details.length>1&&<details><summary>Why this matters</summary>{moment.details.slice(1).map((text,index)=><p key={index}><CoachText text={text}/></p>)}</details>}
 </aside>;
}
