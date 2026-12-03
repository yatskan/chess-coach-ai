import type {Exploration} from './exploration';import type {MoveReference} from './variations';import {StudyHeader} from './StudyHeader';import {CoachText} from './CoachText';import {CoachVariations} from './CoachVariations';import type {openingStep,OpeningRoute} from './openingCourses';import {OpeningMark} from './OpeningMark';import {OpeningGameCard} from './OpeningGameCard';import type {OpeningExample} from './openingExamples';
export function OpeningStudyPanel({state,step,examplesError,examplesLoaded,modelState,onRetryLesson,onRoute,onSelect,onPrevious,onNext,onMore,onGame,onBack}:{state:Exploration;step:NonNullable<ReturnType<typeof openingStep>>;examplesError?:string;examplesLoaded?:boolean;modelState?:'loading'|'ready'|'unavailable';onRetryLesson?:()=>void;onRoute:(id:string)=>void;onSelect:(ref:MoveReference)=>void;onPrevious:()=>void;onNext:()=>void;onMore:()=>void;onGame:(game:OpeningExample,route:OpeningRoute)=>void;onBack:()=>void}){
 const course=state.lineStudy!.course!,route=course.routes.find(item=>item.id===state.activeVariation)!,visible=state.moves.length,plan=route.plan;
 const imported=course.routes[0].recorded;
 return <section className="opening-study" aria-label="Opening study">
  <StudyHeader title={course.name} onBack={onBack}><OpeningMark/></StudyHeader>
  {modelState==='loading' && <p role="status" className="reference-provenance">Preparing plans and variation ideas with the local coach…</p>}
  {modelState==='unavailable' && !course.plans && <p className="reference-provenance">Local opening lesson unavailable. <button type="button" className="coach-action-link" onClick={onRetryLesson}>Retry lesson</button></p>}
  {route.recorded && route.idea && <div className="game-opening">
   {route.idea.split('\n\n').map(text=><p key={text}><CoachText text={text}/></p>)}
  </div>}
  {!route.recorded && course.plans && <p className="game-study-note"><CoachText text={route.idea}/></p>}
  {course.plans && <section className="game-opening" aria-label="Opening plans">
   <p><strong>White’s plan.</strong> <CoachText text={course.plans.white}/></p>
   <p><strong>Black’s plan.</strong> <CoachText text={course.plans.black}/></p>
   <p><strong>What to watch.</strong> <CoachText text={course.plans.watch}/></p>
  </section>}
  {course.modelPlans && !course.plans && <section className="game-opening" aria-label="Local coach opening plans">
   <h4>{course.generatedFor===course.name ? 'Local coach' : course.generatedFor}</h4>
   <p><strong>White’s plan.</strong> <CoachText text={course.modelPlans.white}/></p>
   <p><strong>Black’s plan.</strong> <CoachText text={course.modelPlans.black}/></p>
   {course.modelPlans.watch && <p><strong>What to watch.</strong> <CoachText text={course.modelPlans.watch}/></p>}
  </section>}
  {course.plans ? <nav className="opening-main-lines" aria-label="Opening lines">
   <h4>Explore the lines</h4>
   {course.routes.map(item=><button type="button" key={item.id} className="study-action" aria-pressed={item.id===route.id} onClick={()=>{if(item.id!==route.id)onRoute(item.id);}}>{item.name}</button>)}
  </nav> : course.routes.length>1 && <div className="opening-route-select" data-history-keys="ignore">
   <span>Variation</span>
   <details onBlur={event=>{
    if(!event.currentTarget.contains(event.relatedTarget))event.currentTarget.open=false;
   }} onKeyDown={event=>{
    if(event.key!=='Escape' || !event.currentTarget.open)return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.open=false;
    event.currentTarget.querySelector('summary')?.focus();
   }}>
    <summary aria-label={`Variation: ${route.name}`}>{route.name}</summary>
    <div className="opening-route-options" role="group" aria-label="Opening variations">
     {course.routes.map(item=><button type="button" key={item.id} aria-current={item.id===route.id ? 'true':undefined} onClick={event=>{
      const menu=event.currentTarget.closest('details');
      if(menu){menu.open=false;menu.querySelector('summary')?.focus();}
      if(item.id!==route.id)onRoute(item.id);
     }}>{item.name}</button>)}
    </div>
   </details>
  </div>}
  {route.modelIdea && <p className="game-study-note"><CoachText text={route.modelIdea}/></p>}
  {state.cursor===0&&!imported&&step.history&&<div className="opening-history"><h4>{step.history.title}</h4><p>{step.history.text}</p>{step.history.url&&<a href={step.history.url} target="_blank" rel="noreferrer">{route.id==='main'?'History and opening reference':'Variation example and reference'}</a>}</div>}
  <div className="study-position-note">{state.cursor>0&&<h4>{step.label}</h4>}
   {((!route.recorded && !course.plans) || state.cursor>0) && step.text.split('\n\n').filter(Boolean).map(text=><p key={text}><CoachText text={text}/></p>)}
   <nav className="study-step-controls" aria-label="Opening navigation"><button type="button" onClick={()=>onSelect({lineId:route.id,ply:0})} disabled={state.cursor===0}>Start</button><button type="button" onClick={onPrevious} disabled={state.cursor===0}>Previous move</button><small>{state.cursor}/{visible}</small><button type="button" onClick={onNext} disabled={state.cursor>=visible}>Next move</button></nav>
  </div>
  {plan&&<details className="variation-plans" open={state.cursor===0}><summary>The ideas in this variation</summary><p><strong>White’s plan.</strong> {plan.white}</p><p><strong>Black’s plan.</strong> {plan.black}</p><p><strong>Watch for.</strong> {plan.watch}</p></details>}
  <CoachVariations lines={[{id:route.id,label:route.name,moves:state.moves,start:0,role:'variation'}]} activeLine={route.id} ply={state.cursor} onSelect={onSelect}/>
  {visible<route.moves.length&&<button type="button" className="study-action opening-more" onClick={onMore}>{visible<20?'Show 10 full moves':'Show 10 more moves'}</button>}
  {route.reference&&<p className="reference-provenance">Reference continuation from {route.reference.players}. Later moves follow this recorded game; they are examples to examine, not a forced opening script. Ask for more moves to continue.</p>}
  {!!course.readingGames?.length && <section className="opening-example-games" aria-label="Model games"><h4>Model games</h4>
   {course.modelGames?.map(({game,note})=><OpeningGameCard key={game.id} game={game} note={note} onStudy={()=>onGame(game,course.routes[0])}/>)}
   {course.readingGames.map(game=><article className="opening-game-card" key={game.url}><strong>{game.title}</strong><p><CoachText text={game.note}/></p><a href={game.url} target="_blank" rel="noreferrer">View game</a></article>)}
  </section>}
  {imported && course.history && <section className="opening-history" aria-label="Opening history"><h4>{course.historyTitle ?? 'Opening history'}</h4><p><CoachText text={course.history.text}/></p><a href={course.history.url} target="_blank" rel="noreferrer">Read the opening history</a></section>}
  {!route.recorded && !course.readingGames && <div className="opening-example-games"><h4>A game to learn from</h4>{route.examples?.map(game=><OpeningGameCard key={game.id} game={game} note={`Study ${route.name} from the first move, then inspect its turning points.`} onStudy={()=>onGame(game,route)}/>)}
   {!route.examples?.length&&<p role="status">{examplesError??(route.id==='game'?'This is your own game route. Select a reference variation for an attributed example game.':examplesLoaded?'Choose a named reference variation for a matched recorded game.':'Loading the matching example game…')}</p>}
  </div>}
 </section>;
}
