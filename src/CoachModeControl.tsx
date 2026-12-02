import {useId,type KeyboardEvent} from 'react';
import type {CoachMode} from './coach';

const options:ReadonlyArray<{mode:CoachMode;label:string;description:string}>=[
 {mode:'none',label:'Off',description:'Ask whenever you like; no automatic comments.'},
 {mode:'light',label:'Light',description:'Hints at important moments.'},
 {mode:'heavy',label:'Detailed',description:'Explain each move as you play.'}
];

function ModeIcon({mode}:{mode:CoachMode}){
 return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  {mode==='none'?<><path d="M7 4H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2v3l4-3h7M11 4h8a2 2 0 0 1 2 2v10M3 3l18 18"/></>:mode==='light'?<><path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 .8-1 1.6-1 2H9c0-.4 0-1.2-1-2Z"/><path d="M12 7v3m-2-1 2 1 2-1"/></>:<><path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-7l-5 3v-3H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M7 7h10M7 11h10M7 15h5"/></>}
 </svg>;
}

// Local-builder structure, reviewed for keyboard scope and accessible names.
export function CoachModeControl({value,onChange,compact=false}:{value:CoachMode;onChange:(mode:CoachMode)=>void;compact?:boolean}){
 const descriptionId=useId(),selected=options.find(option=>option.mode===value)!;
 function handleKeyDown(event:KeyboardEvent<HTMLDivElement>){
  if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
  const index=buttons.findIndex(button=>button===event.target);if(index<0)return;
  let next:number;
  switch(event.key){
   case 'ArrowRight':case 'ArrowDown':next=(index+1)%options.length;break;
   case 'ArrowLeft':case 'ArrowUp':next=(index+options.length-1)%options.length;break;
   case 'Home':next=0;break;
   case 'End':next=options.length-1;break;
   default:return;
  }
  event.preventDefault();event.stopPropagation();onChange(options[next].mode);buttons[next].focus();
 }
 return <div className={`coach-mode-control${compact?' is-compact':''}`} role="radiogroup" aria-label="Coach involvement" aria-describedby={descriptionId} onKeyDown={handleKeyDown}>
  <div className="coach-mode-options">{options.map(option=><button type="button" key={option.mode} className="coach-mode-option" role="radio" aria-label={option.label} aria-checked={option.mode===value} tabIndex={option.mode===value?0:-1} title={`${option.label} · ${option.description}`} onClick={()=>onChange(option.mode)}><ModeIcon mode={option.mode}/>{!compact&&<span>{option.label}</span>}</button>)}</div>
  <p id={descriptionId} className={compact?'sr-only':'coach-mode-description'}>{selected.description}</p>
 </div>;
}
