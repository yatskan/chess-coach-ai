import {Chess} from 'chess.js';

export const openingLessonPath='api/opening-lesson';

export interface OpeningLessonRequest {
 name:string;
 anchor:string[];
 context?:string[];
 branches:{id:string;name:string;moves:string[];note?:string}[];
}
export interface GeneratedOpeningLesson {
 white:string;
 black:string;
 watch:string;
 branches:{id:string;idea:string}[];
 illustrations:{moves:string[];idea:string}[];
}

const text=(value:unknown,max:number):value is string=>typeof value==='string' && !!value.trim() && value.length<=max && !/[<>]/.test(value);
const token=/^(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?$/;
const moveArray=(value:unknown,max:number):value is string[]=>Array.isArray(value) && value.length>0 && value.length<=max &&
 value.every(move=>typeof move==='string' && token.test(move));
function replayChecked(moves:string[],prefix:string[]=[]){
 const board=new Chess();
 try {
  for(const san of [...prefix,...moves])board.move(san,{strict:true});
  return moves;
 } catch {return null;}
}
export function decodeOpeningLessonRequest(value:unknown):OpeningLessonRequest|null {
 if(!value || typeof value!=='object')return null;
 const {name,anchor,branches,context}=value as Partial<OpeningLessonRequest>;
 if(!text(name,160) || !moveArray(anchor,24) || !replayChecked(anchor) || !Array.isArray(branches) || branches.length>5)return null;
 if(context!==undefined && (!Array.isArray(context) || context.length>3 || !context.every(note=>text(note,650))))return null;
 const ids=new Set<string>();
 const clean:OpeningLessonRequest['branches']=[];
 for(const branch of branches){
  if(!branch || !text(branch.id,60) || ids.has(branch.id) || !text(branch.name,160) ||
    !moveArray(branch.moves,24) || !replayChecked(branch.moves) || branch.note!==undefined && !text(branch.note,500))return null;
  ids.add(branch.id);
  clean.push({id:branch.id,name:branch.name,moves:branch.moves,note:branch.note});
 }
 return {name,anchor,branches:clean,context};
}

export function decodeOpeningLesson(input:OpeningLessonRequest,value:unknown):GeneratedOpeningLesson|null {
 if(!value || typeof value!=='object')return null;
 const {white,black,watch,branches,illustrations}=value as Partial<GeneratedOpeningLesson>;
 const prose=(value:unknown,max:number):value is string=>text(value,max) && /\s/.test(value.trim()) &&
  !/https?:\/\/|\b(?:book|catalogue|illustration)-[a-z0-9-]+\b/i.test(value) &&
  input.branches.every(branch=>!branch.id.includes('-') || !value.includes(branch.id));
 const shorten=(value:string,max:number)=>{
  const trimmed=value.trim();
  // Keep complete sentences when a model ignores the requested length.
  return trimmed.length<=max ? trimmed : trimmed.slice(0,max).match(/^.*[.!?](?=\s|$)/)?.[0] ?? trimmed;
 };
 if(!prose(white,1000) || !prose(black,1000) ||
    !Array.isArray(branches) || branches.length!==input.branches.length ||
    !Array.isArray(illustrations) || illustrations.length>(input.branches.length ? 0:2))return null;
 const remaining=new Set(input.branches.map(branch=>branch.id));
 const compared:GeneratedOpeningLesson['branches']=[];
 for(const branch of branches){
  if(!branch || !remaining.delete(branch.id) || !prose(branch.idea,1000))return null;
  compared.push({id:branch.id,idea:shorten(branch.idea,390)});
 }
 const newLines:GeneratedOpeningLesson['illustrations']=[];
 const first=new Set<string>();
 for(const item of illustrations){
  if(!item || !moveArray(item.moves,8) || first.has(item.moves[0]) || !replayChecked(item.moves,input.anchor) || !prose(item.idea,390))continue;
  first.add(item.moves[0]);
  newLines.push({moves:item.moves,idea:item.idea.trim()});
 }
 return {white:shorten(white,570),black:shorten(black,570),watch:prose(watch,700) ? shorten(watch,420):input.context?.[2] ?? '',branches:compared,illustrations:newLines};
}

const stringField={type:'string'};
export function openingLessonSchema(input:OpeningLessonRequest){
 const list=(item:object,maxItems:number)=>({type:'array',items:item,maxItems});
 const record=(properties:Record<string,object>)=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
 const brief=(maxLength:number)=>({...stringField,maxLength});
 return record({
  white:brief(260),black:brief(260),watch:brief(160),
  branches:list(record({id:input.branches.length ? {type:'string',enum:input.branches.map(branch=>branch.id)}:stringField,idea:brief(180)}),input.branches.length),
  illustrations:list(record({moves:list(stringField,8),idea:brief(180)}),input.branches.length ? 0:2),
 });
}
