import {useEffect,useId,useRef,useState,type ReactNode} from 'react';

export function AppearancePicker<T extends string>({label,value,options,preview,icon,onChange}:{
  label:string;
  value:T;
  options:readonly {id:T;name:string}[];
  preview:(id:T)=>ReactNode;
  icon:ReactNode;
  onChange:(value:T)=>void;
}) {
  const [open,setOpen]=useState(false);
  const menuId=useId();
  const picker=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!open)return;
    function closeOutside(event:PointerEvent) {
      if(picker.current && !event.composedPath().includes(picker.current))setOpen(false);
    }
    document.addEventListener('pointerdown',closeOutside);
    return ()=>document.removeEventListener('pointerdown',closeOutside);
  },[open]);
  const title=options.find(option=>option.id===value)?.name;
  function closeAndFocus(){
    setOpen(false);
    trigger.current?.focus();
  }
  return <div ref={picker} className="appearance-picker" onBlur={event=>{
    if(event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))setOpen(false);
  }} onKeyDown={event=>{
    if(event.key!=='Escape' || !open)return;
    event.preventDefault();
    event.stopPropagation();
    closeAndFocus();
  }}>
    <button type="button" ref={trigger} className="appearance-trigger" aria-label={label} title={`${label} – ${title}`}
      aria-expanded={open} aria-controls={menuId} onClick={()=>setOpen(current=>!current)}>{icon}</button>
    {open && <div id={menuId} className="appearance-menu" role="group" aria-label={label}>
      <h2>{label}</h2>
      <div className="appearance-options">
        {options.map(option=><button key={option.id} type="button" aria-pressed={option.id===value} onClick={()=>{
          onChange(option.id);
          closeAndFocus();
        }}>
          {preview(option.id)}
          <span>{option.name}</span>
        </button>)}
      </div>
    </div>}
  </div>;
}
