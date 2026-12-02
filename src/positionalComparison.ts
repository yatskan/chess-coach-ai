import {Chess, type Move} from 'chess.js';
import type {MoveAssessment} from './analysis';
import {colorName,other} from './tacticalEvidence';

// Compare a pawn challenge now with a quiet move that gives the other side time.
// Explain only the pressure and structural changes the two legal lines support.
export function positionalComparison(assessment:MoveAssessment) {
 const best=assessment.best.lines[0];
 if(best?.score.kind!=='cp' || assessment.played.score.kind!=='cp' || best.depth!==assessment.best.depth ||
    best.pv[0]!==best.move || assessment.played.pv[0]!==assessment.move)return;
 const root=new Chess(assessment.beforeFen),mover=assessment.mover,opponent=other(mover);
 let better:Move,played:Move,replies:Move[],alternativeReplies:Move[];
 try {
  const alternative=new Chess(root.fen()),line=new Chess(root.fen());
  [better,...alternativeReplies]=best.pv.map(uci=>alternative.move(uci));
  [played,...replies]=assessment.played.pv.map(uci=>line.move(uci));
 } catch {return;}
 if(better.piece!=='p' || better.captured || played.piece==='p' || played.captured || played.san.endsWith('+'))return;
 const afterBetter=new Chess(better.after),afterPlayed=new Chess(played.after);
 if(afterBetter.isCheck())return;
 const target=afterBetter.board().flat().find(piece=>piece?.type==='p' && piece.color===opponent &&
   afterBetter.attackers(piece.square,mover).includes(better.to) &&
   !root.attackers(piece.square,mover).includes(better.from) && !afterPlayed.attackers(piece.square,mover).includes(played.to));
 if(!target || !replies.length)return;
 const side=colorName(mover),replySide=colorName(opponent);
 const advance=replies.find(move=>move.color===opponent && move.piece==='p' && !move.captured &&
   Math.abs(move.from.charCodeAt(0)-target.square.charCodeAt(0))===1 && move.from[1]===target.square[1] &&
   new Chess(move.before).attackers(move.to,opponent).includes(target.square));
 const label=(move:Move)=>`${move.before.split(' ')[5]}${move.color==='w'?'.':'...'}${move.san}`;
 if(!advance)return;
 const blocker=new Chess(advance.after).board().flat().find(piece=>piece?.type==='p' && piece.color===mover &&
   piece.square[0]===advance.to[0] && Number(piece.square[1])-Number(advance.to[1])===(opponent==='w'?1:-1));
 if(!blocker)return;
 const space=`${replySide} can use the time to play ${label(advance)}. The pawn on ${target.square} supports the advance, and the pawn on ${blocker.square} can no longer move straight ahead.`;
 const attack=`${label(better)} immediately attacks the pawn on ${target.square}, making ${replySide} decide how to handle that pressure.`;
 const lead=`With ${played.san}, ${side} passes up the chance to challenge the pawn on ${target.square} before it helps gain space.`;
 const attackOnBlocker=replies.find((move,index)=>index>replies.indexOf(advance) && replies[index-1].lan===better.lan &&
   move.color===opponent && move.from===target.square && move.piece==='p' && !move.captured &&
   new Chess(move.after).attackers(blocker.square,opponent).includes(move.to));
 const position=attackOnBlocker && new Chess(attackOnBlocker.after);
 const supported=position && position.board().flat().find(piece=>piece?.type==='p' && piece.color===mover &&
   /^[de][45]$/.test(piece.square) && position.attackers(piece.square,mover).includes(blocker.square));
 const anchor=supported ? ` That puts pressure on one of the pawns holding ${supported.square}.`:'';
 const [firstReply,counter]=alternativeReplies;
 const counterpressure=firstReply?.lan===advance.lan && counter?.piece==='p' && !counter.captured &&
   new Chess(counter.after).attackers(advance.to,mover).includes(counter.to) &&
   new Chess(counter.after).attackers(target.square,mover).includes(better.to)
   ? `Even after ${label(better)}, ${replySide} can try ${label(firstReply)}. Then ${label(counter)} challenges the new pawn on ${advance.to} while keeping the pressure on ${target.square}.` : '';
 const exchange=counter?.from===better.to && counter.to===target.square && counter.captured==='p' && firstReply &&
   alternativeReplies[2]?.piece==='p' && alternativeReplies[2].to===target.square && alternativeReplies[2].captured==='p'
   ? `In one line, ${label(better)} ${firstReply.san} ${counter.san} ${alternativeReplies[2].san} trades the pawn that challenged ${target.square} for a pawn on that file, before ${replySide} plays ${advance.san}.` : '';
 const tempo=attackOnBlocker
   ? `Once ${advance.san} is in, ${replySide} can meet ${better.san} with ${label(attackOnBlocker)}, attacking ${blocker.square}.${anchor} Playing ${label(better)} first forces the decision about ${target.square} before the neighboring pawn advances from ${advance.from}.`
   : counterpressure || exchange || `Look at ${target.square} before ${advance.san}. If ${side} puts it under pressure with ${label(better)}, ${replySide} has to weigh keeping that pawn against using it to support the advance. After ${advance.san}, the pawn has already done that job.`;
 return {lead,hint:`Look at the pawn on ${target.square}. What advance could it support if ${side} gives ${replySide} time?`,summary:`${lead} ${space} ${attack}`,details:tempo,alternative:attack};
}
