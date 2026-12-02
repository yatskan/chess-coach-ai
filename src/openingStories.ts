import type {OpeningCourse,OpeningRoute} from './openingCourses';
const stories:Record<string,Record<string,string>>={
 'Scandinavian Defense':{
  modern:'The Modern Variation postpones the recapture: ...Nf6 develops a knight while the queen stays at home. Recovering d5 with the knight costs another knight move, so White can build a center and sometimes gain space with c4. The story of this branch is that trade between a safer queen and time spent on the knight.',
  gambit:'The Blackburne-Kloosterboer Gambit replaces an immediate recapture with ...c6. After dxc6, ...Nxc6 develops the b8 knight, but Black is still a pawn down. Black is buying activity and open lines; White’s task is to complete development without giving that activity a target. It is a practical risk for Black rather than a forced advantage.',
  qd6:'In the Schiller-Pytel route the queen retreats to d6 and Black supports the center with ...c6. The queen stays nearer the action than on d8, but White can develop while looking for useful attacks on it. A later Nb5 is a question for the queen to answer, not proof that she is trapped.',
  qd8:'The Valencian Variation sends the queen back to d8 after White develops Nc3. Black gives up the queen’s early activity to keep her safe, then builds a compact center. White’s developing tempo matters, but exploiting it requires coordinated pieces rather than another queen chase.'
 },
 'Italian Game':{
  quiet:'The Giuoco Pianissimo keeps the center supported with d3 instead of opening it immediately. Both sides have time to arrange their pieces before the eventual central break. This branch teaches how preparation changes the strength of d4, and why a quiet position still needs an active plan.',
  evans:'The Evans Gambit offers b4 to draw Black’s bishop away from its central influence. White then aims for c3 and d4, using time and open lines as compensation for a pawn. Black’s practical choice is whether to keep the extra material or return it to complete development.',
  'two-knights':'The Two Knights Defense answers Bc4 with ...Nf6, attacking e4 while developing. That counterattack gives the position a different character from ...Bc5: White must balance the central pawn against pressure on f7. Sharp forcing lines are possible, so a familiar-looking attacking move still needs calculation.'
 },
 'Ruy Lopez':{
  berlin:'The Berlin Defense brings the knight to f6 to challenge e4 directly. Some branches exchange queens early, shifting the lesson from a quick attack to king placement, pawn structure and the bishop pair. The opening’s name alone does not decide whether keeping or exchanging queens suits the position.',
  exchange:'The Exchange Variation gives up the b5 bishop for the knight on c6. White changes Black’s pawn structure, while Black keeps the bishop pair and open lines. This branch is a comparison between a long-term structural target and active compensation, not a free positional win.'
 },
 'French Defense':{
  exchange:'The French Exchange clears the e4–d5 tension through exd5 and ...exd5. The closed pawn-chain struggle disappears, and the open e-file becomes important. Similar pawn shapes can conceal different development and king-safety problems.',
  winawer:'The Winawer adds ...Bb4, pinning the c3 knight while Black contests the center. An exchange on c3 can damage White’s pawns but gives White the bishop pair. The central tension and the king’s position determine when that structural trade helps either side.',
  tarrasch:'The Tarrasch develops the b1 knight to d2, leaving the c-pawn free to support the center. That flexibility costs some room for the c1 bishop. Black’s choice of central break changes the resulting pawn structure and the route White needs to free the pieces.'
 },
 'Caro-Kann Defense':{
  classical:'The Classical Caro-Kann exchanges on e4 and develops the light-squared bishop with ...Bf5. Black gets that bishop outside the pawn chain, while White can gain space by questioning its position. A bishop chase must be weighed against the weaknesses left by White’s pawn advances.',
  exchange:'The Exchange Caro-Kann clarifies the center with exd5 and ...cxd5. White can develop into the resulting open lines without maintaining the closed Advance pawn chain. Piece activity and pressure on the central files now matter more than the opening’s reputation for solidity.',
  panov:'The Panov-Botvinnik Attack adds c4 after the central exchange. White actively challenges d5 and may accept an isolated central pawn in return for open lines. The lesson is to compare the pawn’s later vulnerability with the pieces’ immediate activity.'
 },
 'Sicilian Defense':{
  dragon:'The Dragon develops the dark-squared bishop with ...g6 and ...Bg7. The long diagonal and semi-open c-file give Black counterplay, while White can build an attack against the king. When the kings castle on opposite sides, central tactics can decide which attack gets there first.',
  classical:'The Classical Sicilian develops the b8 knight to c6 alongside the knight on f6. Black coordinates pieces against White’s center before committing to a wing plan. White’s setup must account for central exchanges and the pressure on e4 and d4.'
 },
 'Queen’s Gambit':{
  accepted:'In the Queen’s Gambit Accepted, ...dxc4 temporarily gives up Black’s central foothold. White seeks a useful center and recovery of c4; Black uses the intervening time to develop and challenge that center. Attempts to keep the pawn must survive concrete queenside tactics.',
  slav:'The Slav uses ...c6 to support d5 while preserving the c8 bishop’s diagonal. Its move-order problem is when to develop that bishop and when to clarify the center. A natural bishop move can leave b7 or d5 vulnerable if played before the right preparation.',
  catalan:'The Catalan setup develops the king’s bishop to g2, connecting central pressure with the long diagonal. Black can choose to keep the center closed or accept the c4 pawn. White often relies on the bishop’s activity and lasting pressure rather than immediate material recovery.'
 },
 'King’s Knight Opening':{
  spanish:'Choosing Bb5 leads toward the Ruy Lopez: White pressures the knight defending e5. The branch is about preparing the central struggle while preserving the bishop’s influence, rather than assuming the pawn on e5 can be taken immediately.',
  petroff:'The Petroff replies to Nf3 with ...Nf6, counterattacking e4 instead of defending e5 directly. Central captures and checks can restore material in a precise order. This branch rewards checking the recaptures before treating an exposed pawn as a lasting gain.'
 },
 'Open Game':{
  vienna:'The Vienna develops the b1 knight first and keeps White’s f-pawn available. White can choose steady development or an earlier challenge in the center and on the kingside. Black’s central counterplay determines whether that flexibility becomes a useful attack.',
  'kings-gambit':'The King’s Gambit offers the f-pawn to draw Black’s e-pawn away and open the f-file. White seeks rapid development and initiative, while accepting a more exposed king. Black must balance keeping the pawn with completing development and answering forcing threats.'
 }
};
export function selectedOpeningStory(course:OpeningCourse,route:OpeningRoute):{title:string;text:string;url?:string}|undefined{
 if(route.id==='main')return course.history?{...course.history,title:'The story of the opening'}:undefined;
 if(route.id==='game')return {title:'Your game’s opening route',text:'These are the moves that led to your selected position. Compare their turning points with the reference variations, and keep the earlier opening choice separate from any later mistake.'};
 const example=route.examples?.[0],context=stories[course.name]?.[route.id]??route.idea;
 return {title:`About ${route.name}`,text:context+(example?` The reference continuation here follows ${example.white} – ${example.black} (${example.date.slice(0,4)}).`:''),url:example?.source};
}
