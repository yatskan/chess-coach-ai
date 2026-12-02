import {asksForReason,asksForHint} from './coachIntent';

// Preserve the request while accepting the user's explicit correction. Target
// resolution still validates the new move; this never guesses a move number.
export function continuedReasonQuestion(question:string,previous?:string):string {
  if(!previous || !(asksForReason(previous)||asksForHint(previous)) || asksForReason(question)||asksForHint(question))return question;
  if(!/\b(?:I meant|we meant|correction|rather|sorry)\b/i.test(question))return question;
  const clean=question.replace(/[*`_]/g,'');
  const move=/(?<![\w])(?:(?:\d+\s*(?:\.{1,3}|…)\s*)?(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|O-O(?:-O)?))(?![\w])/;
  if(!move.test(clean))return question;
  return `${question} ${asksForHint(previous)?'Please explain with just a hint; no spoilers.':'Please explain why that move was weak.'}`;
}
