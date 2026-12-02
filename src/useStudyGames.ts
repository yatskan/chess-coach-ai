import { useEffect,useState } from 'react';
import { validateStudyGames,type StudyGame } from './studyGames';
let pending:Promise<StudyGame[]>|null=null;
export function useStudyGames(enabled:boolean) {
  const [state,setState]=useState<{games:StudyGame[];error:string;loaded:boolean}>({games:[],error:'',loaded:false});
  useEffect(()=>{
    if (!enabled) return;
    let active=true;
    pending ??= fetch(`${import.meta.env.BASE_URL}study-games.json`,{credentials:'omit'}).then(response=>{
      if(!response.ok) throw new Error('Collection unavailable');return response.json();
    }).then(validateStudyGames).catch(error=>{pending=null;throw error;});
    void pending.then(games=>{if(active)setState({games,error:'',loaded:true});}).catch(()=>{if(active)setState({games:[],error:'The local game collection could not be loaded.',loaded:true});});
    return()=>{active=false;};
  },[enabled]);
  return state;
}
