export function formatErrorComment(annotation:{label:string;symbol:string},reason:string|null|undefined):string|null {
  if(!reason || !reason.trim())return null;
  return `${annotation.label} (${annotation.symbol}). ${reason.trim()}`;
}
