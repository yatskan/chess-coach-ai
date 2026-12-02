import {CoachText} from './CoachText';

export function OpponentOpportunityHint({hint,canReveal,showHint,onHint,onReveal}: {
  hint: string;
  canReveal: boolean;
  showHint: boolean;
  onHint: () => void;
  onReveal: () => void;
}) {
  return (
    <div>
      <div aria-live="polite">
        {showHint && <p><CoachText text={hint}/></p>}
      </div>
      {(!showHint || canReveal) && <button type="button" className="coach-show" onClick={showHint ? onReveal:onHint}>{showHint?'See move':'Hint'}</button>}
    </div>
  );
}
