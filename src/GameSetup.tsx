import {useId} from 'react';
import type {Color} from 'chess.js';
import {Piece,type PieceStyle} from './Piece';
import type {GameSession} from './game';
import type {CoachMode} from './coach';
import {CoachModeControl} from './CoachModeControl';
interface Props {
 controlsOnly?:boolean;game:GameSession|null;side:Color;strength:number;showEval:boolean;showAnnotations:boolean;pieceStyle:PieceStyle;
 onSide:(side:Color)=>void;onStrength:(strength:number)=>void;onShowEval:(show:boolean)=>void;onShowAnnotations:(show:boolean)=>void;onPieceStyle:(style:PieceStyle)=>void;
 onStart:()=>void;onTakeBack:()=>void;onNewGame:()=>void;onExport:()=>void;analyzing?:boolean;onAnalyze:()=>void;coachMode:CoachMode;onCoachMode:(mode:CoachMode)=>void;
}
export function GameSetup(props:Props){
 const id=useId();
 return <section className="setup-card" aria-label="Game preferences">
  {!props.game&&<>
   <fieldset className="side-selector"><legend className="sr-only">Your color</legend><div className="side-options">
    {(['w','b'] as const).map(color=><label className={`side-option${props.side===color?' chosen':''}`} key={color}><input type="radio" name={`${id}-side`} value={color} checked={props.side===color} onChange={()=>props.onSide(color)}/><Piece type="k" color={color}/><span>{color==='w'?'White':'Black'}</span></label>)}
   </div></fieldset>
   <div className="strength-heading"><label htmlFor={`${id}-strength`}>Difficulty</label><output htmlFor={`${id}-strength`}>{props.strength}</output></div>
   <input id={`${id}-strength`} className="strength-slider" type="range" min="500" max="2500" step="100" value={props.strength} onChange={event=>props.onStrength(Number(event.target.value))} style={{'--range-progress':`${(props.strength-500)/20}%`} as React.CSSProperties}/>
   <div className="range-labels"><span>500</span><span>2500</span></div>
  </>}
  <div className="settings-display"><h3>On the board</h3><div className="display-options">
   <label><span>Eval bar</span><input type="checkbox" role="switch" checked={props.showEval} onChange={event=>props.onShowEval(event.target.checked)}/></label>
   <label><span>Move annotations</span><input type="checkbox" role="switch" checked={props.showAnnotations} onChange={event=>props.onShowAnnotations(event.target.checked)}/></label>
  </div></div>
  <div className="settings-guidance"><h3>Coach involvement</h3><CoachModeControl value={props.coachMode} onChange={props.onCoachMode}/></div>
  <details className="settings-resources">
   <summary>Local processing and token costs</summary>
   <p><strong>Paid AI tokens.</strong> Chess Coach uses zero.</p>
   <p><strong>Local.</strong> Your browser runs Stockfish for play and analysis, reads PGN files, and uses the bundled opening book. When available, Ollama on this Mac generates opening lessons and helps with some coach replies. Built-in coaching is available when Ollama is off.</p>
   <p><strong>Online.</strong> Searching Chess.com or Lichess and opening links to sources uses the internet.</p>
  </details>
  {!props.game&&<div className="settings-start"><button type="button" className="primary-button" onClick={props.onStart}>Play<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5"/></svg></button></div>}
 </section>;
}
