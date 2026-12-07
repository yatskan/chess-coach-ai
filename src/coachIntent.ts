export function asksForBetterAlternative(question:string):boolean {
  return /\bwhat (?:would have been (?:better|(?:a|the) better (?:move|alternative|reply))|was (?:a|the) better (?:move|alternative|reply)|(?:could|should) (?:i|we|white|black|the computer) have played instead)\b/i.test(question);
}

export function asksForPieceHint(question:string):boolean {
  const text=question.replace(/’/g,"'");
  return /\b(?:which|what) (?:of (?:my|our|white's|black's) )?(?:pieces?|pawns?) (?:(?:should|could|can|do) (?:i|we|white|black) |(?:i|we|white|black) (?:should|can|could) |to )(?:move|use)\b(?!\s+to\b)/i.test(text) ||
    /\b(?:highlight|point (?:me )?to|show me) (?:the |my )?(?:piece|pawn) (?:to move|(?:i|we|white|black) (?:should|can|could) move)\b/i.test(text);
}

export function asksForSolution(question:string):boolean {
  const normalized=question.toLowerCase().replace(/’/g,"'");
  // Mentioning an answer while explicitly withholding it is still a hint request.
  if (/\b(?:don't|do not|without|no spoilers?|not the answer)\b.{0,100}\b(?:solution|answer|best move|line)\b/.test(normalized) || /\b(?:no spoilers?|just a hint|hint only)\b/.test(normalized)) return false;
  if(asksForPieceHint(normalized))return false;
  if(asksForBetterAlternative(normalized))return !asksForHint(question);
  return /\b(solution|best move|show.*line|reveal|answer|what should.*play)\b/.test(normalized);
}
export const asksForRelated=(question:string)=>/\b(similar|related|another game|other games|example game)\b/i.test(question);

export function wantsReplyContinuation(question:string):boolean {
  const text=question.trim().toLowerCase().replace(/[.!?]+$/,'').replace(/,?\s+please$/,'');
  return /^(?:and then|then what|what (?:happens |comes )?next|show (?:me )?the rest|keep going|continue(?: the line)?)$/.test(text);
}

export function asksForHint(question:string):boolean {
  const q=question.toLowerCase().replace(/’/g,"'");
  return asksForPieceHint(q) || /\b(hint|no spoilers?|without.*(?:answer|solution)|don't.*(?:show|give|tell|reveal)|do not.*(?:show|give|tell|reveal))\b/.test(q);
}
export const asksForReason=(question:string)=>/\b(why|explain|reason|what went wrong|what.*wrong|how.*blunder)\b/i.test(question);
export const mentionsMaterialEdge=(question:string)=>/\b(?:up (?:a|an|one|two|three)|ahead (?:in|on) material|extra material)\b/i.test(question);
export function challengesAssessment(question:string):boolean {
  if(asksForHint(question))return false;
  return /\b(why|understand|mistake|blunder|bad|wrong|harsh)\b/i.test(question) && (mentionsMaterialEdge(question) || /\b(only|slight|small|advantage|eval|evaluation|score|end(?:ed)?|really|such|understand)\b|[−-]\d/i.test(question));
}
export const challengesRecommendation=(question:string)=>/\b(?:why.*you.*(?:play|suggest|recommend)|your.*(?:line|alternative|recommendation)|stronger alternative|suggested.*(?:bad|blunder)|you.*(?:wrong|blunder))\b/i.test(question);
export function asksForConsequence(question:string,human?:'w'|'b',mover?:'w'|'b'):boolean {
  if(asksForHint(question))return false;
  if(/\b(show.*why|show.*(?:punishment|refutation|continuation)|how.*(?:punish|exploit))\b/i.test(question))return true;
  return !!mover && asksForReason(question) && (!human || human!==mover);
}
