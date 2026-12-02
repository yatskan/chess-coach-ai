import {VariationBranch} from './VariationBranch';
import {variationTree,type StudyVariation,type VariationNode,type MoveReference} from './variations';
import {moveLabel} from './coachTarget';
import type {ReactNode} from 'react';

export function CoachVariations({lines,activeLine,ply,onSelect,markMove}:{lines:readonly StudyVariation[];activeLine:string;ply:number;onSelect:(reference:MoveReference)=>void;markMove?:(path:readonly string[])=>ReactNode}) {
  const tree=variationTree(lines);
  function render(nodes:readonly VariationNode[],depth:number) {
    return nodes.map(first=>{
      const line=lines.find(item=>item.id===(first.lineIds.includes(activeLine) ? activeLine:first.lineIds[0]))!;
      const run=[first];let last=first;
      while(last.children.length===1 && last.children[0].lineIds.join('|')===last.lineIds.join('|')) {last=last.children[0];run.push(last);}
      const visible=run.filter(node=>lines.some(candidate=>node.lineIds.includes(candidate.id) && node.ply>candidate.start));
      const title=first.lineIds.length>1 ? 'Shared moves':line.label;
      const prefix=visible[0]?.path.slice(0,-1) ?? first.path.slice(0,-1);
      return <div className={`coach-tree-node${depth ? ' coach-tree-nested':''}`} key={first.path.join(' ')}>
        {visible.length>0 && <VariationBranch title={title} branchPoint={moveLabel(prefix)} moves={visible.map(node=>({san:node.san,ply:node.ply,mark:markMove?.(node.path)}))} active={first.lineIds.includes(activeLine)} activePly={ply} onSelect={selected=>onSelect({lineId:line.id,ply:selected})}/>}
        {last.children.length>0 && <div className="coach-tree-fork" role="group" aria-label={`Variations after ${moveLabel(last.path)}`}>{render(last.children,depth+1)}</div>}
      </div>;
    });
  }
  return <div className="coach-variation-tree" role="group" aria-label={`Coach variations after ${moveLabel(tree.prefix)}`}>{render(tree.children,tree.children.length>1 ? 1:0)}</div>;
}
