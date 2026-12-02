import {useEffect,useState} from 'react';
import {validateOpeningExamples,type OpeningExamples} from './openingExamples';
let pending:Promise<OpeningExamples>|null=null;
export function useOpeningExamples(enabled:boolean){
 const [state,setState]=useState<{data:OpeningExamples|null;error:string}>({data:null,error:''});
 useEffect(()=>{if(!enabled)return;let active=true;
  pending??=fetch(`${import.meta.env.BASE_URL}opening-examples.json`,{credentials:'omit'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(validateOpeningExamples).catch(e=>{pending=null;throw e;});
  void pending.then(data=>{if(active)setState({data,error:''});}).catch(()=>{if(active)setState({data:null,error:'The example games could not be loaded. Reload the app to retry.'});});
  return()=>{active=false;};
 },[enabled]);return state;
}
