import {formatScore} from './analysis';
import {evaluationPoints,graphY} from './evaluationGraph';
import type {MoveAssessment,Observation} from './analysis';
export function EvaluationHistory({moves,ply,observations,assessments,onNavigate}:{moves:readonly string[];ply:number;observations:ReadonlyMap<string,Observation>;assessments:ReadonlyMap<string,MoveAssessment>;onNavigate:(ply:number)=>void}){
 const points=evaluationPoints(moves,observations,assessments),selected=points.find(p=>p.ply===ply),x=(p:number)=>16+p/Math.max(1,moves.length)*568;
 const paths:string[]=[];for(const [index,p] of points.entries()){const prior=points[index-1];if(prior&&prior.ply===p.ply-1)paths[paths.length-1]+=` L${x(p.ply)},${graphY(p.score)}`;else paths.push(`M${x(p.ply)},${graphY(p.score)}`);}
 return <section className="evaluation-history" aria-label="Game evaluation">
  <div className="evaluation-summary"><span>White’s perspective</span><strong>{selected?formatScore(selected.score):'Checking position…'}</strong></div>
  <svg viewBox="0 0 600 140" role="img" aria-label="Evaluation over the game; use the position slider to navigate" onClick={event=>{const b=event.currentTarget.getBoundingClientRect();onNavigate(Math.max(0,Math.min(moves.length,Math.round(((event.clientX-b.left)/b.width*600-16)/568*moves.length))));}}>
   <line x1="16" y1="70" x2="584" y2="70" className="graph-zero"/><line x1={x(ply)} x2={x(ply)} y1="10" y2="130" className="graph-cursor"/>
   {paths.map((d,i)=><path key={i} d={d} fill="none" className="graph-line"/>)}
   {points.map(p=><circle key={p.ply} cx={x(p.ply)} cy={graphY(p.score)} r={p.ply===ply?4:2.5} className="graph-point"><title>{p.ply?`${Math.ceil(p.ply/2)}${p.ply%2?'.':'...'}${p.san}`:p.san}: {formatScore(p.score)}</title></circle>)}
  </svg>
  <input type="range" min="0" max={moves.length} step="1" value={ply} disabled={!moves.length} aria-label="Evaluation position" aria-valuetext={`${ply} of ${moves.length} half-moves${selected?`, ${formatScore(selected.score)}`:', awaiting evaluation'}`} onChange={e=>onNavigate(Number(e.target.value))}/>
  <p>{points.length} of {moves.length+1} positions checked. Gaps are unreviewed positions; select one to check it.</p>
 </section>;
}
