// Presentational draft by the local builder; reviewed and corrected before integration.
interface CoachActionsProps {
  hintStep:number;hintAvailable:boolean;showMoves:boolean;showScores:boolean;
  onHint:()=>void;onMoves:()=>void;onScores:()=>void;onConceal:()=>void;
}
export function CoachActions({hintStep,hintAvailable,showMoves,showScores,onHint,onMoves,onScores,onConceal}:CoachActionsProps) {
  return <div className="coach-actions position-actions">
    {!showMoves ? <>
      <button type="button" onClick={onHint} disabled={!hintAvailable}>{!hintAvailable ? 'Hints shown':hintStep===0 ? 'A hint':'Another hint'}</button>
      <button type="button" className="coach-action-link" onClick={onMoves}>Show candidate moves</button>
      {!hintAvailable && <small role="status">You can suggest a move or explore the candidate lines.</small>}
    </> : null}
  </div>;
}
