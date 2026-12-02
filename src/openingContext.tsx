import type {OpeningCourse} from './openingCourses';import type {PositionStory} from './positionStory';import {CoachText} from './CoachText';
const normalize=(name:string)=>name.toLowerCase().replaceAll('’',"'").trim();
const scandinavianNames:Record<string,string>={main:'Classical Variation',modern:'Modern Variation',gambit:'Blackburne-Kloosterboer Gambit',qd6:'Schiller-Pytel Variation',qd8:'Valencian Variation'};
export function currentOpeningRoute(course:OpeningCourse,story?:PositionStory|null){
 const named=story?.variation??/led into the (.+)\.$/.exec(story?.summary??'')?.[1];if(!named)return null;
 const current=normalize(named);
 return course.routes.find(route=>route.id!=='game'&&route.plan&&[route.name.split('·')[0].trim(),course.name==='Scandinavian Defense'?scandinavianNames[route.id]:''].filter(Boolean).some(label=>current.startsWith(normalize(label))||normalize(label).startsWith(current)))??null;
}
export function OpeningPositionContext({course,story}:{course?:OpeningCourse|null;story?:PositionStory|null}){
 const route=course&&currentOpeningRoute(course,story);if(!route?.plan)return null;
 return <p className="opening-position-context"><strong>{story?.variation??route.name}.</strong>{' '}<CoachText text={`${route.plan.black} ${route.plan.watch}`}/></p>;
}
