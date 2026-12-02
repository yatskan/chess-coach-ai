import type {ReactNode} from 'react';
import type {PositionBrief,PositionChoice} from './positionCoach';
import type {LearningAction} from './positionLearning';
import {AttemptFeedbackPanel} from './AttemptFeedbackPanel';
import type {AttemptFeedback} from './attemptCoach';
import {CoachText} from './CoachText';
import {CoachActions} from './CoachActions';
import type {PositionStory} from './positionStory';
import type {OpeningTopic} from './openingCoach';
import type {OpeningCourse} from './openingCourses';
import type {CriticalMoment} from './criticalMoments';
import {CriticalMovePanel} from './CriticalMovePanel';
import {VariationBranch} from './VariationBranch';
import type {MoveReference,StudyVariation} from './variations';

interface PositionCoachPanelProps {
  brief:PositionBrief;onTry:(choice:PositionChoice)=>void;onAsk:(question:string)=>void;
  onLearning:(action:LearningAction)=>void;onReset?:()=>void;onRetry:()=>void;
  feedback?:AttemptFeedback|null;opening?:ReactNode;story?:PositionStory|null;course?:OpeningCourse|null;onOpening?:(routeId?:string,ply?:number)=>void;onStudy?:(topic:OpeningTopic)=>void;
  examplesReady?:boolean;examplesError?:string;moment?:CriticalMoment|null;exploring?:boolean;onExploreReplies?:()=>void;onTryAgain?:()=>void;onAttemptHint?:()=>void;onRetryAttempt?:()=>void;
  recordedPosition?:boolean;
  recordedLines?:readonly StudyVariation[];onRecordedMove?:(reference:MoveReference)=>void;
  reviewLines?:readonly StudyVariation[];onReviewMove?:(reference:MoveReference)=>void;
}
export function PositionCoachPanel({brief,onTry,onLearning,onReset,onRetry,feedback,opening,story,course,onOpening,onStudy,examplesReady,examplesError,moment,exploring,onExploreReplies,onTryAgain,onAttemptHint,onRetryAttempt,recordedPosition,recordedLines,onRecordedMove,reviewLines,onReviewMove}:PositionCoachPanelProps) {
  const terminal=brief.state==='terminal',lesson=!exploring && !feedback;
  return <article className="position-coach" aria-label="Position coaching" data-learner={brief.learner}>
    {!exploring && <div className="position-heading"><h3>{brief.title}</h3>{brief.intro && <small>{brief.intro}</small>}</div>}
    {lesson && !brief.showMoves && brief.hintStep===0 && opening}
    {lesson && !brief.showMoves && (!opening || brief.hintStep>0) && story && <div className="position-story">
      <p><CoachText text={story.summary}/></p>
      {brief.hintStep===0 && story.turningPoint && <p className="story-turning-point" data-verified={story.verifiedError}><CoachText text={story.turningPoint}/></p>}
    </div>}
    {lesson && !brief.showMoves && moment && <CriticalMovePanel moment={moment} full={recordedPosition} lines={reviewLines} onMove={onReviewMove}/>}
    {!exploring && feedback && <AttemptFeedbackPanel feedback={feedback} showMoves={brief.showMoves} onExplore={()=>onExploreReplies ? onExploreReplies():onLearning('moves')} onTryAgain={()=>onTryAgain?.()} onHint={()=>onAttemptHint?.()} onRetry={()=>onRetryAttempt?.()}/>}
    {lesson && (!opening || brief.hintStep>0) && !brief.showMoves && brief.notes.map((note,index)=><p key={index} className="position-guidance" aria-live="polite"><CoachText text={note}/></p>)}
    {lesson && !terminal && !brief.showMoves && brief.prompts[0] && <p className="coach-focus-question"><CoachText text={brief.prompts[0]}/></p>}
    {!terminal && !exploring && <>
      {brief.showMoves && brief.state==='checking' && <small role="status">Checking candidate moves…</small>}
      {brief.showMoves && brief.state==='unavailable' && <><small role="status">Position analysis unavailable.</small><button type="button" onClick={onRetry}>Retry position analysis</button></>}
      {brief.showMoves && brief.choices.length>0 && <ul className="position-choices" aria-label={brief.opponentTurn ? 'Replies to prepare for':'Candidate moves'}>
        {brief.choices.map(choice=><li key={choice.move}>
          <button type="button" aria-label={brief.opponentTurn ? `Examine ${brief.learner==='w' ? 'Black':'White'}’s ${choice.san} line`:`Explore ${choice.san} line`} onClick={()=>onTry(choice)}>{brief.opponentTurn ? 'Examine':'Explore'} {choice.san} line</button>
          {brief.showScores && choice.score && <small>{choice.score}</small>}
          {choice.idea && <p><CoachText text={choice.idea}/></p>}
        </li>)}
      </ul>}
      {!recordedPosition && (!feedback || brief.showMoves) && <CoachActions hintStep={brief.hintStep} hintAvailable={brief.hintAvailable} showMoves={brief.showMoves} showScores={brief.showScores} onHint={()=>onLearning('more-hint')} onMoves={()=>onLearning('moves')} onScores={()=>onLearning('scores')} onConceal={()=>onLearning('conceal')}/>}
      {recordedPosition && <section className="recorded-position-lines" aria-label="Suggested continuations">
        {reviewLines?.length===2 && <button type="button" className="study-action" onClick={()=>onReviewMove?.({lineId:reviewLines[0].id,ply:reviewLines[0].start+1})}>Compare with the stronger move</button>}
        {!!recordedLines?.length && <>
          <h4>Suggested continuations</h4>
          <p>Stockfish ranks these lines from the selected position. Select any move to play through it.</p>
          {recordedLines.map(line=><div key={line.id}>
            {line.idea && <p><CoachText text={line.idea}/></p>}
            <VariationBranch title={line.label} active={false} moves={line.moves.slice(line.start).map((san,index)=>({san,ply:line.start+index+1}))}
              onSelect={ply=>onRecordedMove?.({lineId:line.id,ply})}/>
          </div>)}
        </>}
        {!recordedLines?.length && brief.state==='checking' && <small role="status">Checking continuations…</small>}
        {!recordedLines?.length && brief.state==='unavailable' && <button type="button" className="study-action" onClick={onRetry}>Retry position analysis</button>}
      </section>}
    </>}
    {!exploring && onReset && <button type="button" className="coach-action-link reset-position" onClick={onReset}>Back to starting position</button>}
  </article>;
}
