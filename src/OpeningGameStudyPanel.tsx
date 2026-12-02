import type {Exploration} from './exploration';import type {MoveAssessment,Observation} from './analysis';import {analysisKey,annotateMove} from './analysis';import {useContext,useMemo} from 'react';import {StudyHeader,StudyNavigationContext} from './StudyHeader';import {OpeningMark} from './OpeningMark';import {CoachText} from './CoachText';import {CoachVariations} from './CoachVariations';import {gameStudyNote,gameLearningMoment,gameStudyPositionOverview} from './openingGameStudy';import {CriticalMovePanel} from './CriticalMovePanel';
import type {MoveReference,StudyVariation} from './variations';
import {bookMoves,type BookData,type BookMatch} from './openings';
import {replay} from './game';
import {MoveBadge} from './MoveBadge';
import type {ReviewState} from './analysisQueue';
import {ratedPlayer} from './studyGames';
import {errorGrade} from './criticalMoments';
import {recordedErrorLines} from './moveExplanation';
import {recordedCandidateLines} from './recordedGameNotes';

export function OpeningGameStudyPanel({state,assessments,observation,book,review,onSelect,onOpening,onAnalysis,onVariation,onExplore,onStudyLines}:{
 state:Exploration;assessments:ReadonlyMap<string,MoveAssessment>;book?:BookData|null;
 observation?:Observation;
 review?:{states:ReadonlyMap<string,ReviewState>;interrupted?:boolean;retry:()=>void};
 onSelect:(ply:number)=>void;onOpening:()=>void;onAnalysis:()=>void;onVariation?:(reference:MoveReference)=>void;onExplore?:()=>void;
 onStudyLines?:(lines:StudyVariation[],reference:MoveReference)=>void;
}){
 const persistent=useContext(StudyNavigationContext);
 const study=state.openingGame!,game=study.game,moment=gameLearningMoment(state,assessments);
 const note=moment ? '' : gameStudyNote(state,assessments);
 const path=state.moves.slice(0,state.cursor),assessment=assessments.get(analysisKey(path));
 const reviewingError=!!errorGrade(path,assessment);
 const position=moment ? []:gameStudyPositionOverview(state,assessment,observation);
 const comparison=study.library && onStudyLines && reviewingError ? recordedErrorLines(path,assessment):[];
 const candidates=position.length && onStudyLines ? recordedCandidateLines(path,observation):[];
 const result=['1-0','0-1','1/2-1/2'].includes(game.result) ? game.result:undefined;
 const lines=useMemo(()=>state.variations ?? [{id:'example',label:'Recorded game',moves:game.moves,start:0,role:'variation' as const}],[state.variations,game.moves]);
 const books=useMemo(()=>{
  const marks=new Map<string,BookMatch>();
  if(book)for(const line of lines)for(const [index,match] of bookMoves(replay(line.moves),book)){
   marks.set(analysisKey(line.moves.slice(0,index+1)),match);
  }
  return marks;
 },[book,lines]);
 const reviewKeys=useMemo(()=>game.moves.map((_,index)=>analysisKey(game.moves.slice(0,index+1))),[game.moves]);
 const ready=review ? reviewKeys.filter(key=>review.states.get(key)==='ready').length:0;
 const unavailable=review ? reviewKeys.filter(key=>review.states.get(key)==='unavailable').length:0;
 return <section className="opening-game-study" aria-label="Example game study">
  <StudyHeader title={`${ratedPlayer(game.white,game.whiteElo)} – ${ratedPlayer(game.black,game.blackElo)}`} subtitle={[game.event,game.date.slice(0,4)].filter(Boolean).join(' · ')} backLabel={study.library?'Back to games':'Back to opening study'} onBack={onOpening}><OpeningMark/>{!persistent&&<button className="coach-action-link" type="button" onClick={onAnalysis}>Back to analysis</button>}</StudyHeader>
  <div className="game-opening">
    <h4>{study.library ? study.route.name:`${study.courseName} · ${study.route.name}`}</h4>
    {!reviewingError && study.openingNotes?.map(text=><p key={text}><CoachText text={text} moves={state.moves} onMove={onSelect} currentPly={state.cursor}/></p>)}
  </div>
  {moment && <CriticalMovePanel moment={moment} full lines={comparison} onMove={reference=>onStudyLines?.(comparison,reference)}/>}
  {note && <p className="game-study-note"><CoachText text={note}/></p>}
  {!!position.length && <section className="game-position-context" aria-label="Position overview">
    {position.map(text=><p key={text}><CoachText text={text} variations={candidates} preferredLine={candidates[0]?.id} onReference={reference=>onStudyLines?.(candidates,reference)}/></p>)}
  </section>}
  {comparison.length===2 && <button type="button" className="study-action" onClick={()=>onStudyLines?.(comparison,{lineId:comparison[0].id,ply:state.cursor})}>Compare with the stronger move</button>}
  <nav className="study-step-controls" aria-label="Example game navigation"><button type="button" disabled={!state.cursor} onClick={()=>onSelect(0)}>Start</button><button type="button" disabled={!state.cursor} onClick={()=>onSelect(state.cursor-1)}>Previous move</button><small>{state.cursor}/{state.moves.length}</small><button type="button" disabled={state.cursor>=state.moves.length} onClick={()=>onSelect(state.cursor+1)}>Next move</button></nav>
  {onExplore && <button className="primary-button study-explore" type="button" onClick={onExplore}>
    Explore this position <span aria-hidden="true">→</span>
  </button>}
  {review && <div className="game-review-progress"><span role="status">{ready===game.moves.length ? `Main line reviewed · ${ready} moves`
    : review.interrupted ? `Review interrupted · ${ready}/${game.moves.length} checked`
    : ready+unavailable===game.moves.length ? `Main line reviewed · ${ready} checked`
    : `Reviewing main line · ${ready}/${game.moves.length} checked`}
    {unavailable>0 && ` · ${unavailable} unavailable`}</span>
    {(review.interrupted || unavailable>0) && <button type="button" className="text-button" onClick={review.retry}>Retry review</button>}</div>}
  <CoachVariations lines={lines} activeLine={state.activeVariation ?? 'example'} ply={state.cursor} onSelect={onVariation ?? (ref=>onSelect(ref.ply))}
    markMove={path=>{
      const key=analysisKey(path);
      return <MoveBadge annotation={annotateMove(assessments.get(key)) ?? undefined} book={books.get(key)} source={study.sourceAnnotations?.get(key)}/>;
    }}/>
  {result && <p className="recorded-game-result">Result <strong>{result}</strong></p>}
  {game.source && <a className="study-source" href={game.source} target="_blank" rel="noreferrer">{game.source.includes('chess.com')?'Game source on Chess.com':'Game source on Lichess'}</a>}
 </section>;
}
