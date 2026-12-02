import { CoachText } from './CoachText';
import {groupVariation} from './movePairs';
import {CoachVariations} from './CoachVariations';
import type {StudyVariation,MoveReference} from './variations';
import {continuationProgress} from './continuations';
import {CoachDetails} from './CoachDetails';

export function CoachGuide({
  title,
  overview,
  comparison,
  stepText,
  step,
  total,
  onPrevious,
  onNext,
  onClose,
  onReveal,
  moves=[],
  startPly=0,
  onNavigate,
  variations,
  activeVariation='main',
  onReference,
  details,
  onRetry,
  onExtend,
  onExplore
}: {
  title: string;
  overview: string;
  comparison?: string;
  stepText: string;
  step: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
  onClose: () => void;
  onReveal?: () => void;
  moves?:readonly string[];
  startPly?:number;
  onNavigate?:(ply:number)=>void;
  variations?:readonly StudyVariation[];
  activeVariation?:string;
  onReference?:(reference:MoveReference)=>void;
  details?:string;
  onRetry?:()=>void;
  onExtend?:()=>void;
  onExplore?:()=>void;
}) {
  return (
    <article className="coach-guide" aria-label="Coach demonstration">
      <h3>{title}</h3>
      <small>{variations?.find(line=>line.id===activeVariation)?.label}{variations ? ' · ':''}Step {Math.max(0,step-startPly)} of {Math.max(0,total-startPly)}</small>
      {variations?.some(line=>line.check) && <small className="continuation-status" role="status">{continuationProgress(variations.some(line=>line.check?.state==='checking') ? 'checking':variations.some(line=>line.check?.state==='unavailable') ? 'unavailable':'ready',variations.reduce((sum,line)=>sum+Math.max(0,line.moves.length-(line.check?.known ?? line.moves.length)),0),variations.reduce((sum,line)=>sum+Math.max(0,(line.check?.target ?? line.moves.length)-(line.check?.known ?? line.moves.length)),0))}</small>}
      <div className="coach-guide-actions">
        <button
          type="button"
          aria-label="Previous explanation step"
          aria-keyshortcuts="ArrowLeft"
          disabled={step <= startPly}
          onClick={onPrevious}
        >
          Back
        </button>

        <button
          type="button"
          aria-label="Next explanation step"
          aria-keyshortcuts="ArrowRight"
          disabled={step === total}
          onClick={onNext}
        >
          Next
        </button>

        <button
          type="button"
          aria-label="Close coach demonstration"
          onClick={onClose}
        >
          Return to game
        </button>
      </div>
      {onRetry && variations?.some(line=>line.check?.state==='unavailable') && <button type="button" onClick={onRetry}>Retry continuation check</button>}

      {comparison && <p className="guide-reply-comparison"><CoachText text={comparison}/></p>}
      {overview && (
        <p>
          <CoachText text={overview} moves={moves} onMove={onNavigate} currentPly={step} variations={variations} onReference={onReference}/>
        </p>
      )}
      {!overview && <small className="coach-explanation-status" role="status">Explanation unavailable for this move.</small>}

      {stepText && stepText!==overview && (
        <p>
          <CoachText text={stepText} moves={moves} onMove={onNavigate} currentPly={step} variations={variations} onReference={onReference} preferredLine={activeVariation}/>
        </p>
      )}

      <CoachDetails details={details} overview={overview} renderText={text=><CoachText text={text} moves={moves} onMove={onNavigate} currentPly={step} variations={variations} onReference={onReference}/>}/>

      {variations && onReference ? <CoachVariations lines={variations} activeLine={activeVariation} ply={step} onSelect={onReference}/> : onNavigate && moves.length>startPly && <nav className="coach-variation" aria-label="Suggested continuation">
        {groupVariation(moves,startPly).map(pair=><span className="coach-move-pair" key={pair.number}>
          <span className="coach-pair-number">{pair.number}{pair.white ? '.':'...'}</span>
          {[pair.white,pair.black].map(move=>move && <button type="button" key={move.ply} aria-label={`Variation position after ${pair.number}${move.ply%2 ? '.':'...'}${move.san}`} aria-current={move.ply===step ? 'step':undefined} onClick={()=>onNavigate(move.ply)}>{move.san}</button>)}
        </span>)}
      </nav>}

      {onReveal && <button type="button" className="coach-reveal" onClick={onReveal}>Show the continuation</button>}
      {(onExtend || onExplore) && <div className="coach-guide-actions">
        {onExtend && <button type="button" onClick={onExtend}>Continue line</button>}
        {onExplore && <button type="button" onClick={onExplore}>Try other replies</button>}
      </div>}

    </article>
  );
}
