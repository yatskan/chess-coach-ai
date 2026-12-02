import {groupPlies,type DisplayedMove} from './movePairs';
import type {ReactNode} from 'react';

// Presentational local-builder draft, reviewed against both colors and the leading-Black case.
export function VariationBranch({title,branchPoint,moves,activePly,active,onSelect}:{
  title:string;branchPoint?:string;moves:readonly (DisplayedMove & {mark?:ReactNode})[];activePly?:number;active:boolean;onSelect:(ply:number)=>void;
}) {
  return <section className="coach-tree-branch">
    <h4>{title}</h4>
    {branchPoint && <small>After {branchPoint}</small>}
    <nav className="coach-variation" aria-label={title}>
      {groupPlies(moves).map(pair=><span className="coach-move-pair" key={pair.number}>
        <span className="coach-pair-number">{pair.number}{pair.white ? '.':'...'}</span>
        {[pair.white,pair.black].map(move=>move && <button type="button" key={move.ply} aria-label={`Variation position after ${pair.number}${move.ply%2 ? '.':'...'}${move.san}`} aria-current={active && move.ply===activePly ? 'step':undefined} onClick={()=>onSelect(move.ply)}>{move.san}{move.mark}</button>)}
      </span>)}
    </nav>
  </section>;
}
