import {Chess} from 'chess.js';
import type {TacticEvidence,TacticStep} from './tacticalEvidence';

export interface KingDecoy {
  sacrifice:TacticStep;
  acceptance:TacticStep;
  check:TacticStep;
  attack:TacticStep;
  capture:TacticStep;
  blocksSacrifice?:string;
}

export function inspectKingDecoy(evidence:TacticEvidence,bestMove?:string):KingDecoy|undefined {
  const [sacrifice,acceptance,check,,attack,,capture,recapture]=evidence.steps;
  if (!sacrifice?.check || sacrifice.captured!=='p' || !['b','n','r','q'].includes(sacrifice.piece)) return;
  if (acceptance?.piece!=='k' || acceptance.to!==sacrifice.to || acceptance.captured!==sacrifice.piece) return;
  if (!check?.check || check.captured || !new Chess(check.afterFen).attackers(acceptance.to,sacrifice.color).includes(check.to)) return;
  if (!attack || attack.from!==check.to || attack.piece!==check.piece || attack.captured) return;
  if (capture?.captured!=='q' || capture.from!==attack.to || capture.piece!==attack.piece) return;
  const board=new Chess(attack.afterFen);
  if (board.get(capture.to)?.type!=='q' || !board.attackers(capture.to,sacrifice.color).includes(attack.to)) return;
  // Include the initial sacrifice and any immediate exchange of the attacker.
  const end=recapture?.captured && recapture.to===capture.to ? recapture:capture;
  if (end.gain<=0 || evidence.materialGain<=0) return;
  const alternative=new Chess(evidence.beforeFen);
  const defense=bestMove ? alternative.move(bestMove):undefined;
  const blocksSacrifice=defense && alternative.get(sacrifice.from)?.type===sacrifice.piece && alternative.get(sacrifice.to)?.type==='p' &&
    new Chess(defense.before).attackers(sacrifice.to,sacrifice.color).includes(sacrifice.from) &&
    !alternative.attackers(sacrifice.to,sacrifice.color).includes(sacrifice.from) ? defense.san:undefined;
  return {sacrifice,acceptance,check,attack,capture,blocksSacrifice};
}

export function kingDecoySummary(san:string,{sacrifice,acceptance,check,attack,capture}:KingDecoy,attacker:string):string {
  return `${san} allows ${sacrifice.label}. If the king accepts with ${acceptance.san}, it lands on ${acceptance.to}, where ${check.label} checks it again. In this line, ${attack.label} aims the ${attacker} at the queen on ${capture.to}, and ${capture.label} takes it.`;
}
