import type {OpeningCourse} from './openingCourses';import type {PositionStory} from './positionStory';import {OpeningStudyLinks} from './OpeningStudyLinks';
// Retained adapter for existing callers; opening context is part of the main position discussion.
export function OpeningBackground({course,onOpen,ready=true,error}:{course:OpeningCourse;ready?:boolean;error?:string;story?:PositionStory|null;onOpen:(routeId?:string,ply?:number)=>void}){
 return <OpeningStudyLinks name={course.name} routes={course.routes} ready={ready} error={error} onOpen={onOpen}/>;
}
