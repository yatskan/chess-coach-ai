import type {AttemptFeedback} from './attemptCoach';
import {CoachText} from './CoachText';

interface AttemptFeedbackPanelProps {
  feedback: AttemptFeedback;
  onExplore: () => void;
  onTryAgain: () => void;
  onHint: () => void;
  onRetry: () => void;
  showMoves: boolean;
}
export function AttemptFeedbackPanel({feedback, onExplore, onTryAgain, onHint, onRetry, showMoves}:AttemptFeedbackPanelProps) {
  return (
    <section
      className="attempt-feedback"
      aria-label="Feedback on your move"
    >
      <h4>{feedback.title}</h4>
      {feedback.text && <p><CoachText text={feedback.text} /></p>}


      {feedback.state === 'checking' && (
        <small role="status">Checking your idea…</small>
      )}

      {feedback.state === 'unavailable' && (
        <small role="status">Move feedback unavailable.</small>
      )}

      {feedback.state === 'unavailable' && (
        <button type="button" onClick={onRetry}>Retry move feedback</button>
      )}

      {(feedback.state === 'good' || feedback.state === 'refine' || feedback.state === 'retry') && (
        <div className="position-disclosure">
          {feedback.state!=='good' && <button type="button" onClick={onTryAgain}>Try another move</button>}

          {feedback.state !== 'good' && (
            <button type="button" onClick={onHint}>Another hint</button>
          )}

          {feedback.canExplore && !showMoves && (
            <button type="button" onClick={onExplore}>Explore variations</button>
          )}
        </div>
      )}
      {feedback.question && <p><CoachText text={feedback.question} /></p>}
    </section>
  );
}
