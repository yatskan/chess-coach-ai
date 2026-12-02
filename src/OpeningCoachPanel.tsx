import type {OpeningDiscussion} from './openingCoach';
import {CoachText} from './CoachText';

// Game commentary is concise; opening exploration lives in the header's study view.
export function OpeningCoachPanel({discussion}:{discussion:OpeningDiscussion}){
 return <article className="opening-coach" aria-label="Opening coaching">
  <h4>{discussion.title}</h4>
  {discussion.summary.map((text,index)=><p key={index}><CoachText text={text}/></p>)}
 </article>;
}
