import {useRef,type PointerEvent} from 'react';
// Local-builder keyboard/ARIA draft, with reviewed element-scoped pointer capture.
export function WorkspaceDivider({value,onChange}:{value:number;onChange:(value:number)=>void}){
 const dragging=useRef(false),clamp=(n:number)=>Math.min(80,Math.max(40,n));
 const finish=(event:PointerEvent<HTMLDivElement>)=>{dragging.current=false;if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);};
 return <div className="workspace-divider" role="separator" tabIndex={0} aria-label="Resize coach and moves" aria-orientation="horizontal" aria-controls="coach-pane moves-pane" aria-valuemin={40} aria-valuemax={80} aria-valuenow={Math.round(value)} aria-valuetext={`${Math.round(value)}% for coach`}
  onPointerDown={event=>{if(event.button!==0)return;event.preventDefault();event.currentTarget.focus();event.currentTarget.setPointerCapture(event.pointerId);dragging.current=true;}}
  onPointerMove={event=>{if(!dragging.current||!event.currentTarget.hasPointerCapture(event.pointerId))return;const box=event.currentTarget.parentElement?.getBoundingClientRect();if(box&&box.height>0)onChange(clamp((event.clientY-box.top)/box.height*100));}}
  onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={()=>{dragging.current=false;}}
  onKeyDown={event=>{const next=event.key==='ArrowUp'?value-2:event.key==='ArrowDown'?value+2:event.key==='Home'?40:event.key==='End'?80:undefined;if(next===undefined)return;event.preventDefault();event.stopPropagation();onChange(clamp(next));}}
  onDoubleClick={()=>onChange(65)}><span aria-hidden="true"/></div>;
}
