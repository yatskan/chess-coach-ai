import type {ReactNode} from 'react';

interface CoachDetailsProps {details?:string;overview:string;renderText:(text:string)=>ReactNode}

export function CoachDetails({details,overview,renderText}:CoachDetailsProps) {
  if(!details?.trim() || details.trim()===overview.trim())return null;
  return <details className="coach-details">
    <summary>More detail</summary>
    <p>{renderText(details)}</p>
  </details>;
}
