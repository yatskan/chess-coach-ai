interface Props {ply:number;moves:readonly string[];analysis?:boolean;onNavigate:(ply:number)=>void;onReturn?:()=>void;onTakeBack:()=>void;onNewGame:()=>void;canTakeBack:boolean;hasGame:boolean;largeBoard:boolean;onToggleBoardSize:()=>void}
export function BoardNavigation({ply,moves,analysis,onNavigate,onReturn,onTakeBack,onNewGame,canTakeBack,hasGame,largeBoard,onToggleBoardSize}:Props){
 return <div className="board-controls">
  <div className="board-return">{onReturn?<button type="button" onClick={onReturn}>Return to game</button>:<button type="button" onClick={onTakeBack} disabled={!canTakeBack}>Take back</button>}</div>
  <nav className="analysis-navigation" aria-label="Board navigation">
   <button type="button" aria-label={analysis?'First analysis position':'First position'} disabled={!ply||!hasGame} onClick={()=>onNavigate(0)}>│‹</button>
   <button type="button" aria-label={analysis?'Previous analysis move':'Previous move'} disabled={!ply||!hasGame} onClick={()=>onNavigate(ply-1)}>‹</button>
   <button type="button" aria-label={analysis?'Next analysis move':'Next move'} disabled={ply>=moves.length||!hasGame} onClick={()=>onNavigate(ply+1)}>›</button>
   <button type="button" aria-label={analysis?'Last analysis position':'Latest position'} disabled={ply>=moves.length||!hasGame} onClick={()=>onNavigate(moves.length)}>›│</button>
  </nav>
  <div className="board-actions">
   <button type="button" className="mobile-board-size" aria-label="Large board" aria-pressed={largeBoard}
    title={largeBoard?'Use compact board':'Enlarge board'} onClick={onToggleBoardSize}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
     <path d={largeBoard?'M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5':'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5'}/>
    </svg>
   </button>
   <button type="button" className="board-new-game" aria-label="New game" title="New game" onClick={onNewGame}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M20 7v5h-5M20 12a8 8 0 1 0-2 6M20 12l-4-5"/></svg><span>New game</span></button>
  </div>
 </div>;
}
