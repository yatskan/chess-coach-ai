import {useEffect,useRef,useState} from 'react';
import type {OpeningCourse} from './openingCourses';
import {withGeneratedOpeningLesson} from './openingLessonEvidence';
import {decodeOpeningLesson,openingLessonPath,type GeneratedOpeningLesson,type OpeningLessonRequest} from './openingLessonProtocol';

export function useOpeningLesson(course:OpeningCourse|undefined,request:OpeningLessonRequest|null,onReady:(course:OpeningCourse,lesson:OpeningCourse)=>void){
 const [failed,setFailed]=useState<string>();
 const [attempt,retry]=useState(0);
 const cache=useRef(new Map<string,GeneratedOpeningLesson>());
 const payload=request ? JSON.stringify(request):undefined;
 useEffect(()=>{
  if(!course || !payload || course.generatedFor)return;
  const input=JSON.parse(payload) as OpeningLessonRequest;
  const publish=(lesson:GeneratedOpeningLesson)=>onReady(course,withGeneratedOpeningLesson(course,input,lesson));
  const cached=cache.current.get(payload);
  if(cached){publish(cached);return;}
  const controller=new AbortController();
  async function generate(){
   try {
    const response=await fetch(`${import.meta.env.BASE_URL}${openingLessonPath}`,{method:'POST',
     headers:{'Content-Type':'application/json','X-Chess-Coach':'1'},body:payload,signal:controller.signal});
    const lesson=response.ok && decodeOpeningLesson(input,await response.json());
    if(controller.signal.aborted)return;
    if(!lesson){setFailed(payload);return;}
    if(cache.current.size>=30)cache.current.delete(cache.current.keys().next().value!);
    cache.current.set(payload!,lesson);
    publish(lesson);
   } catch {
    if(!controller.signal.aborted)setFailed(payload);
   }
  }
  const timer=setTimeout(generate,150);
  return ()=>{clearTimeout(timer);controller.abort();};
 },[course,payload,onReady,attempt]);
 const state:'ready'|'unavailable'|'loading'|undefined=course?.generatedFor ? 'ready':!payload ? undefined:failed===payload ? 'unavailable':'loading';
 return {state,retry:()=>{setFailed(undefined);retry(attempt=>attempt+1);}};
}
