import type {OpeningCourse,OpeningRoute} from './openingCourses';
import {samePosition} from './openingExamples';

const kanName='Sicilian Defense: Kan Variation';
const knightName=`${kanName}, Knight Variation`;
const kan=['e4','c5','Nf3','e6','d4','cxd4','Nxd4','a6'];
const knight=[...kan,'Nc3'];

export function withKanLesson(course:OpeningCourse,moves:readonly string[]):OpeningCourse {
 const name=course.variation ?? course.name;
 const anchor=name===knightName ? knight:name===kanName ? kan:null;
 if(!anchor || moves.length<anchor.length || !samePosition(moves.slice(0,anchor.length),anchor))return course;
 const plans={
  white:name===knightName
   ? 'Nc3 backs up e4. Bd3 adds a second defender and lets White castle. Keep the d4-knight active, and decide whether a timely a4 can slow Black’s queenside expansion.'
   : 'Use the knight on d4 and the e4-pawn to hold central space. Nc3 develops and defends e4. Bd3 develops while leaving the c-pawn free for c4, which adds control of d5.',
  black:'The early ...a6 controls b5 and prepares ...b5. ...Qc7 uses the semi-open c-file and controls e5. After ...b5, ...Bb7 puts pressure on e4, and ...b4 can dislodge Nc3. Develop the kingside and look for a well-prepared ...d5 break.',
  watch:'Before White spends another move on the d4-knight, check whether ...b5–b4 will chase Nc3 as well. Losing that knight’s defense of e4 can make ...Bb7 much more effective.',
 };
 const routes:OpeningRoute[]=[
  {id:'kan-queen',name:'...Qc7 and Bd3',moves:[...knight,'Qc7','Bd3','Nf6','O-O','d6'],entryPly:10,
   idea:'...Qc7 controls e5 and leaves Black’s b8-knight flexible. Bd3 supports e4 and helps White castle before Black expands.'},
  {id:'kan-wing',name:'...b5 and g3',moves:[...knight,'b5','g3','Bb7','Bg2'],entryPly:10,
   idea:'Black gets the c8-bishop onto the long diagonal. White answers with Bg2, adding support to e4 and contesting that diagonal.'},
 ];
 if(name===kanName)routes.push({id:'kan-bd3',name:'Bd3 and c4',moves:[...kan,'Bd3','Nf6','O-O','d6','c4'],entryPly:9,
  idea:'Bd3 lets White castle and play c4 before developing the b1-knight. The c4- and e4-pawns both control d5.'});
 const original=course.routes.filter(route=>route.recorded || route.id==='game');
 const deeper='Compare ...Qc7 with ...b5. After ...Qc7 and Bd3, White can castle while keeping e4 defended. After ...b5 and ...Bb7, watch the bishop’s diagonal to e4. If Black also gets ...b4 in, find a new square for Nc3 and count the defenders of e4 again.';
 return {...course,name,plans,deeper,routes:original[0]?.recorded ? [...original,...routes]:[...routes,...original]};
}
