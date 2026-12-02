import {useEffect,useState,type ReactNode} from 'react';
import {composeLocalCoachReply,localCoachPath,type CoachRequest} from './localCoachProtocol';

export function LocalCoachAnswer({request,fallback,active,saved,render,onShown}: {
  request?:CoachRequest;
  fallback:string;
  active:boolean;
  saved?:string;
  render:(text:string)=>ReactNode;
  onShown:(text:string,local:boolean)=>void;
}) {
  const payload=request ? JSON.stringify(request):undefined;
  const [result,setResult]=useState<string>();
  const composed=saved ?? result;
  const text=composed ?? fallback;
  useEffect(()=>{onShown(text,composed!==undefined);},[onShown,text,composed]);
  useEffect(()=>{
    if(!active || !payload || composed!==undefined)return;
    const input=JSON.parse(payload) as CoachRequest;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try {
        const response=await fetch(`${import.meta.env.BASE_URL}${localCoachPath}`,{
          method:'POST',headers:{'Content-Type':'application/json','X-Chess-Coach':'1'},body:payload,signal:controller.signal,
        });
        if(response.status!==200)return;
        const text=composeLocalCoachReply(input,await response.json());
        if(text && !controller.signal.aborted)setResult(text);
      }catch { /* The existing answer remains available when the local model is unavailable. */ }
    },180);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[active,payload,composed]);
  return <div aria-live="polite" data-coach-source={composed!==undefined?'local':'structured'}>{render(text)}</div>;
}
