import {replay} from './game';
import {analysisKey} from './analysis';

export interface StudyVariation {id:string;label:string;moves:string[];start:number;role:'played'|'better'|'variation'|'illustration';score?:string;idea?:string;sourceMoves?:string[];check?:{state:'checking'|'ready'|'unavailable';target:number;known:number}}
export interface MoveReference {lineId:string;ply:number}
export interface VariationSource {moves:readonly string[];start:number;alternatives?:readonly string[][];variations?:readonly StudyVariation[];teaching?:{mode:'hint'|'consequence'|'alternative'}}
export function sharedPlies(a:readonly string[],b:readonly string[]):number {
  let index=0;while(index<Math.min(a.length,b.length) && a[index]===b[index])index++;return index;
}
export function studyVariations(source:VariationSource):StudyVariation[] {
  if(source.variations)return [...source.variations];
  const primary=replay(source.moves).history();
  const result:StudyVariation[]=[{id:'main',label:source.teaching?.mode==='alternative' ? 'Stronger alternative':source.teaching?.mode==='consequence' ? 'Suggested continuation':'Played line',moves:primary,start:source.start,role:source.teaching?.mode==='alternative' ? 'better':'played'}];
  if(source.teaching?.mode==='hint')return result;
  for(const candidate of source.alternatives ?? []) {
    try {
      const moves=replay(candidate).history(),start=sharedPlies(primary,moves);
      if(start===Math.min(primary.length,moves.length) || result.some(line=>analysisKey(line.moves)===analysisKey(moves)))continue;
      const better=source.teaching?.mode==='consequence';
      result.push({id:`alternative-${result.length}`,label:better ? 'Stronger alternative':'Played continuation',moves,start,role:better ? 'better':'variation'});
    } catch { /* Invalid source branches are never shown or used as move references. */ }
  }
  return result;
}

export interface VariationNode {san:string;ply:number;path:string[];lineIds:string[];children:VariationNode[]}
export function variationTree(lines:readonly StudyVariation[]):{start:number;prefix:string[];children:VariationNode[]} {
  const start=lines.length ? Math.min(...lines.map(line=>line.start)):0;
  const prefix=lines[0]?.moves.slice(0,start) ?? [],root:{children:VariationNode[]}={children:[]};
  for(const line of lines) {
    if(sharedPlies(prefix,line.moves)<start)continue;
    let parent=root;
    for(let index=start;index<line.moves.length;index++) {
      let node=parent.children.find(child=>child.san===line.moves[index]);
      if(!node) {node={san:line.moves[index],ply:index+1,path:line.moves.slice(0,index+1),lineIds:[],children:[]};parent.children.push(node);}
      node.lineIds.push(line.id);parent=node;
    }
  }
  return {start,prefix,children:root.children};
}

export function referencePath(lines:readonly StudyVariation[],reference:MoveReference):string[]|null {
  const line=lines.find(item=>item.id===reference.lineId);
  if(!line || !Number.isInteger(reference.ply) || reference.ply<0 || reference.ply>line.moves.length)return null;
  return line.moves.slice(0,reference.ply);
}
