import {annotationForDisplay,type Annotation} from './analysis';
import {BookIcon} from './BookIcon';
import {bookDescription,type BookMatch} from './openings';

export function MoveBadge({annotation,book,source}:{annotation?:Annotation;book?:BookMatch;source?:Annotation}){
  const grade=annotationForDisplay(annotation,!!book);
  const original=source && source.symbol!==grade?.symbol ? source:undefined;
  return <>
    {grade && <span className={`history-annotation ${grade.kind}`} title={`${grade.label}${grade.detail ? ` · ${grade.detail}`:''}`} aria-label={grade.label}>{grade.symbol}</span>}
    {!grade && book && <span className="history-book" role="img" aria-label={bookDescription(book)} title={bookDescription(book)}><BookIcon/></span>}
    {original && <span className={`history-annotation ${original.kind} source-annotation`}
      title={`PGN annotation · ${original.label}`} aria-label={`PGN annotation · ${original.label}`}>{original.symbol}</span>}
  </>;
}
