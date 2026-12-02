export function DemonstrationButton({label,active,onClick}:{label:string;active?:boolean;onClick:()=>void}) {
  return <button type="button" className="coach-show" data-coach-action="demonstrate" aria-pressed={!!active} onClick={onClick}>{active ? 'Return to game' : label}</button>;
}
