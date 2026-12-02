import type {Exploration} from './exploration';
export function studyConversation(state:Exploration|null|undefined):string|undefined {return state?.lineStudy?.id ?? state?.id;}
export function inStudyConversation(message:{sessionId:string;studyId?:string},state:Exploration):boolean {
  return message.sessionId===state.id && (message.studyId ?? state.id)===studyConversation(state);
}
