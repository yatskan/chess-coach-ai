import type { StudyVariation, MoveReference } from './variations';
import {CoachText} from './CoachText';
import {StudyHeader} from './StudyHeader';
import type {StudyNote} from './studyCommentary';
export function LineExplorer({lines,activeLine,ply,start,status,title,backLabel,explanation,notes,selectedScore,loading,terminal,onSelect,onBack,onNext,onExtend,onRetry,onClose}:{
 lines:readonly StudyVariation[];activeLine:string;ply:number;start:number;status:string;title?:string;backLabel?:string;explanation:string;question?:string;notes:readonly StudyNote[];selectedScore?:string;loading:boolean;terminal:boolean;
 onSelect:(ref:MoveReference)=>void;onBack:()=>void;onNext:()=>void;onExtend:()=>void;onRetry:()=>void;onClose:()=>void;
}) {
 const active=lines.find(line=>line.id===activeLine),failed=lines.some(line=>line.check?.state==='unavailable');
 return <section aria-label="Explore variations" className="line-explorer">
  <StudyHeader title={title ?? active?.label ?? 'Candidate lines'} onBack={onClose} backLabel={backLabel}>
  <div className="candidate-tabs" role="tablist" aria-label="Candidate lines">{lines.map(line=><button type="button" role="tab" key={line.id} aria-selected={activeLine===line.id} onClick={()=>onSelect({lineId:line.id,ply:Math.min(line.moves.length,line.start+1)})}>{line.label.replace('Let’s look at ','')}{line.score && <small>{line.score}</small>}</button>)}</div>
  </StudyHeader>
  <div className="line-explorer-head">
   <nav className="study-step-controls" aria-label="Variation navigation"><button type="button" aria-label="Previous line move" disabled={ply<=start} onClick={onBack}>Previous</button><button type="button" aria-label="Next line move" disabled={ply>=(active?.moves.length ?? start)} onClick={onNext}>Next</button><small>{selectedScore ? `Selected position: ${selectedScore}`:'Evaluating selected position…'}</small></nav>
   <p className="line-explorer-explanation"><CoachText text={explanation}/></p>
  </div>
  <small role="status">{status}</small>{failed && <button type="button" onClick={onRetry}>Retry line analysis</button>}
  <ol className="annotated-line" aria-label="Moves and coaching commentary">{notes.map(note=><li key={note.ply} aria-current={note.ply===ply ? 'step':undefined}><button type="button" onClick={()=>onSelect({lineId:activeLine,ply:note.ply})}>{note.label}</button>{note.text && <p><CoachText text={note.text}/></p>}</li>)}</ol>
  <button type="button" className="continue-study" disabled={loading || terminal} onClick={onExtend}>Continue line</button>
 </section>;
}
