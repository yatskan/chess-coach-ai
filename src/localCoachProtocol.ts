export const localCoachPath = 'api/local-coach';
export const coachTopics = ['plan','reason','continuation','position'] as const;
export type CoachTopic = typeof coachTopics[number];

export interface CoachTurn {
  question:string;
  answer:string;
  topic:CoachTopic;
  subject?:string;
}

export interface CoachRequest {
  question:string;
  position:string;
  topic:CoachTopic;
  followUp:boolean;
  previous?:CoachTurn;
  facts:string[];
}

export function decodeCoachRequest(value:unknown):CoachRequest|null {
  if(!value || typeof value!=='object' || Array.isArray(value))return null;
  const {question,position,topic,followUp,previous,facts}=value as Partial<CoachRequest>;
  const text=(input:unknown,max:number):input is string=>typeof input==='string' && !!input.trim() && input.length<=max;
  if(!text(question,1000) || !text(position,100) || !topic || !coachTopics.includes(topic) || typeof followUp!=='boolean' ||
    !Array.isArray(facts) || !facts.length || facts.length>12 || !facts.every(fact=>text(fact,700)))return null;
  if(previous!==undefined && (!previous || !text(previous.question,1000) || !text(previous.answer,1600) || !coachTopics.includes(previous.topic) ||
    previous.subject!==undefined && !text(previous.subject,1000)))return null;
  if(followUp && !previous)return null;
  return {question,position,topic,followUp,previous:previous && {question:previous.question,answer:previous.answer,topic:previous.topic,subject:previous.subject},facts};
}

const coachProsePattern = /^[^\p{N}#<>\[\]`={}]{0,220}$/u;

function checkedTransition(transition:string,previous?:CoachTurn):string {
  // The model can word the connection, while the app supplies the concrete chess claims.
  if(!coachProsePattern.test(transition) ||
    /\b(?:O[-–]O|checkmate|mate|forced|blunder|brilliant|wins?|loses?|drawn|inaccuracy|centipawns?|best move|mistake|score|evaluation)\b|https?:|[?!]{2,}/i.test(transition))return '';
  if(/\b(?:pins?|pinned|forks?|forked|skewers?|skewered|sacrific\w+|trapped|undefended|stalemate|en passant)\b/i.test(transition))return '';
  if(/\b(?:your question|you['’]re asking|you asked)\b/i.test(transition))return '';
  const text=transition.trim();
  return previous?.answer.toLowerCase().includes(text.toLowerCase()) ? '':text;
}

export function decodeCoachComposition(request:CoachRequest,value:unknown):{segments:{fact:number;transition:string}[]}|null {
  if(!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).length!==1)return null;
  const {segments}=value as {segments?:unknown};
  if(!Array.isArray(segments) || !segments.length || segments.length>3)return null;
  const used=new Set<number>(),checked:{fact:number;transition:string}[]=[];
  for(const segment of segments) {
    if(!segment || typeof segment!=='object' || Array.isArray(segment) || Object.keys(segment).length!==2)return null;
    const {transition,fact}=segment as Record<string,unknown>;
    if(typeof fact!=='number' || !Number.isInteger(fact) || !request.facts[fact] || used.has(fact) ||
      typeof transition!=='string' || transition.length>400)return null;
    used.add(fact);
    checked.push({fact,transition:checkedTransition(transition,request.previous)});
  }
  return {segments:checked};
}

export function composeLocalCoachReply(request:CoachRequest,value:unknown):string|null {
  const answer=decodeCoachComposition(request,value);
  if(!answer)return null;
  const text=answer.segments.map(({fact,transition})=>[transition,request.facts[fact]].filter(Boolean).join(' ')).join(' ');
  return text.length<=1600 ? text:null;
}
