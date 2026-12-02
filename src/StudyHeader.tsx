import {createContext,useContext,type ReactNode} from 'react';
// App-level navigation remains outside the scrolling transcript; standalone panels retain their own return action.
export const StudyNavigationContext=createContext(false);
export function StudyHeader({title,subtitle,backLabel='Back to analysis',onBack,children}:{title:string;subtitle?:string;backLabel?:string;onBack:()=>void;children?:ReactNode}){
 const persistent=useContext(StudyNavigationContext);
 return <header className="study-heading">{!persistent&&<button type="button" className="study-back" onClick={onBack}>{backLabel}</button>}<div><h3>{title}</h3>{subtitle&&<p>{subtitle}</p>}</div>{children}</header>;
}
