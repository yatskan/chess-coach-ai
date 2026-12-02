import {Chess} from 'chess.js';
import {analysisKey,formatScore} from './analysis';
import {asksForReason} from './coachIntent';
import {moveLabel,numberedCoachMove} from './coachTarget';
import type {Exploration} from './exploration';
import {replay} from './game';
import {guideFollowUp} from './guideNarration';
import {pieceNames} from './tacticalEvidence';
import type {StudyVariation} from './variations';

const plain=(san:string)=>san.replace(/[+#]$/,'');

export function matchesCheckingPawnTypo(typed:string,displayed:string,legal:readonly string[]):boolean {
  const pawnCheck=/^[a-h][1-8][+#]$/;
  return typed!==displayed && pawnCheck.test(typed) && pawnCheck.test(displayed) && typed.slice(1)===displayed.slice(1) &&
    !legal.some(move=>plain(move)===plain(typed)) && legal.filter(move=>pawnCheck.test(move) && move.slice(1)===displayed.slice(1)).join()===displayed;
}

function checkingBeforeRetreat(branch:Exploration,line:StudyVariation,ply:number):string|undefined {
  const prefix=line.moves.slice(0,ply-1),before=replay(prefix);
  const threat=before.history({verbose:true}).at(-1);
  const retreatBoard=replay(line.moves.slice(0,ply+2));
  const [check,reply,retreat]=retreatBoard.history({verbose:true}).slice(ply-1,ply+2);
  if(!threat || !check || !reply || !retreat || retreat.piece!=='n' || retreat.color!==check.color || !/[+#]$/.test(check.san))return;
  const knight=before.get(retreat.from);
  if(knight?.type!=='n' || knight.color!==check.color || !before.attackers(retreat.from,threat.color).includes(threat.to))return;
  const afterCheck=new Chess(check.after);
  const captures=afterCheck.moves({verbose:true}).filter(move=>move.captured==='n' && move.to===retreat.from);
  if(captures.some(move=>move.from===threat.to))return;
  const afterReply=new Chess(reply.after);
  if(afterReply.get(retreat.from)?.type!=='n' || afterReply.get(retreat.from)?.color!==retreat.color)return;
  const now=before.moves({verbose:true}).find(move=>move.lan===retreat.lan);
  const key=analysisKey(prefix);
  const observation=branch.continuationProofs?.find(({observation:entry})=>entry.depth>=20 && entry.key===key && entry.fen===before.fen())?.observation;
  const checkingLine=observation?.lines.find(candidate=>candidate.move===check.lan && candidate.pv[0]===check.lan && candidate.depth===observation.depth);
  const retreatLine=now && observation?.lines.find(candidate=>candidate.move===now.lan && candidate.pv[0]===now.lan && candidate.depth===observation.depth);
  const comparison=checkingLine && retreatLine ? ` At the same depth, ${check.san} scores ${formatScore(checkingLine.score)} and ${now.san} immediately scores ${formatScore(retreatLine.score)} from White’s perspective.` : '';
  const kingCapture=captures.find(move=>move.piece==='k');
  const checks=kingCapture ? new Chess(kingCapture.after).moves().filter(san=>/[+#]$/.test(san)).slice(0,2):[];
  const kingOption=kingCapture ? ` The king can take with ${kingCapture.san}${checks.length ? `, which gives you another check with ${checks.join(' or ')}` : ''}.` : '';
  return `The ${pieceNames[threat.piece]} on ${threat.to} attacks your knight on ${retreat.from}. ${check.san} gives check, so that ${pieceNames[threat.piece]} cannot take the knight as a reply.${kingOption} In the checked continuation, ${reply.san} gives you time to move the knight with ${retreat.san}.${comparison}`;
}

export function guideInquiry(branch:Exploration,question:string):{moves:string[];label:string;reply:string}|undefined {
  if(!branch.guideActive || !asksForReason(question) || !/\b(?:continuation|variation|line)\b/i.test(question))return;
  if(/\b(?:blunder|mistake|inaccuracy|wrong|refut\w*|evaluation|eval|score)\b/i.test(question))return;
  const reference=numberedCoachMove(question);
  if(!reference)return;
  const line=/\bsuggested continuation\b|\bmain line\b/i.test(question) ? branch.variations?.find(item=>item.id==='main') : branch.variations?.find(item=>item.id===branch.activeVariation);
  if(!line || reference.ply<=line.start || reference.ply>line.moves.length)return;
  const moves=line.moves.slice(0,reference.ply),displayed=moves.at(-1)!,label=moveLabel(moves);
  const board=replay(moves.slice(0,-1));
  const differs=plain(displayed)!==plain(reference.san);
  if(differs && !matchesCheckingPawnTypo(reference.san,displayed,board.moves())) {
    return {moves:moves.slice(0,-1),label:moveLabel(moves.slice(0,-1)),reply:`The selected line shows ${label}. Did you mean that move, or a different variation?`};
  }
  const correction=differs ? `The suggested line shows ${label}. I’ve read ${reference.text} as a typo. ` : '';
  const explanation=/\bknight\b/i.test(question) ? checkingBeforeRetreat(branch,line,reference.ply):undefined;
  return {moves,label,reply:correction+(explanation ?? guideFollowUp(branch,{lineId:line.id,ply:reference.ply}))};
}
