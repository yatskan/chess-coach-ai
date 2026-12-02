import {asksForBetterAlternative,asksForHint,asksForSolution} from './coachIntent';

export interface PositionLearning {key:string;hintStep:number;showMoves:boolean;showScores:boolean}
export type LearningAction='hint'|'more-hint'|'moves'|'scores'|'conceal';
export function learningFor(key:string,learning?:PositionLearning):PositionLearning {
  return learning?.key===key ? learning:{key,hintStep:0,showMoves:false,showScores:false};
}
export function changeLearning(key:string,learning:PositionLearning|undefined,action:LearningAction):PositionLearning {
  const current=learningFor(key,learning);
  if(action==='moves')return {...current,showMoves:true,showScores:true};
  if(action==='scores')return {...current,showMoves:true,showScores:true};
  return {...current,showMoves:false,showScores:false,hintStep:action==='more-hint' || action==='hint' ? Math.min(2,current.hintStep+1):current.hintStep};
}
export function learningRequest(question:string):LearningAction|undefined {
  const text=question.toLowerCase().replace(/’/g,"'");
  if(/\b(?:another|more|stronger|next|second|third) hint\b|\btell me more\b|\bhow could\b.*\bexchange\b.*\bstructure\b/.test(text))return 'more-hint';
  if(asksForHint(question))return 'hint';
  if(asksForBetterAlternative(question))return undefined;
  if(/\b(?:show|reveal|compare|give|tell)\b.*\b(?:eval(?:uation)?s?|scores?|numbers|ratings)\b/.test(text))return 'scores';
  if(/\b(?:hide|conceal)\b.*\b(?:answers?|moves|solutions?)\b/.test(text))return 'conceal';
  if(asksForSolution(question) || /\b(?:show|reveal|suggest|give)\b.*\b(?:candidate|moves|replies|reply|variations?|continuation|line)\b/.test(text))return 'moves';
  return undefined;
}
