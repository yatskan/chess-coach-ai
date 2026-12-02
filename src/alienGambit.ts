import {replay} from './game';
import {samePosition} from './openingExamples';
import type {OpeningPlan} from './openingCurriculum';
import type {OpeningRoute} from './openingCourses';

export const alienName='Caro-Kann Defense: Alien Gambit';
export const alienSource='https://www.chess.com/openings/Caro-Kann-Defense-Alien-Gambit';
const root='e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6'.split(' ');
const sacrifice=[...root,'Nxf7'];

export function isAlienGambit(moves:readonly string[]):boolean {
 return moves.length>=sacrifice.length && samePosition(moves.slice(0,sacrifice.length),sacrifice);
}

export const alienSacrifice='6.Nxf7 is the defining sacrifice of the Alien Gambit. White offers a knight for the f7-pawn to draw the king out and take away castling. After 6...Kxf7, the other knight can come to f3 and check from e5, and the bishop can join with Bc4+. Black has the material advantage if the checks can be contained.';
export const alienPlans:OpeningPlan={
 white:'After Nxf7 and ...Kxf7, develop with Nf3 and look for Ne5+ or Bc4+. Use the checks to gain time to bring in the other pieces. The immediate goal is to keep the king exposed while White castles and brings a rook to e1.',
 black:'Accept with ...Kxf7 and calculate White’s checks. ...c5 challenges d4 and can help open lines for development. Use ...e6 when it can block the bishop’s check safely, then look for a safe square on g8. Trades reduce White’s attacking chances, making the extra piece count.',
 watch:'A familiar opening move can still give up an advantage. White is investing a knight for a pawn and activity. Check whether there is a forcing continuation before sacrificing anything else. The quieter 6.N5f3 keeps the knight.',
};
const history={text:'Bulgarian candidate master Volen Dyulgerov, known online as Witty_Alien, popularized this modern Caro-Kann gambit through his online games. The name refers to the knight sacrifice on f7 after ...h6. The sequence in this game starts with 3.Nd2, which reaches the same position as 3.Nc3 once White recaptures on e4.',url:alienSource};
const mainNotes=[
 'e4 puts a pawn in the center and opens the bishop’s diagonal toward c4.',
 '...c6 prepares ...d5. If the center opens, Black can often develop the c8-bishop outside the pawn chain.',
 'd4 builds a two-pawn center. If Black takes on e4, White can develop while recapturing.',
 '...d5 challenges e4. White must decide how to support or recover that pawn.',
 'The knight can recapture on e4 after Black exchanges. In this opening, either Nc3 or Nd2 can reach the same resulting position.',
 '...dxe4 removes the e4-pawn. White can recover it with a developing move.',
 'Nxe4 recovers the pawn and places a knight in the center, where Black can attack it with ...Nf6.',
 '...Nf6 attacks the knight. White can trade, retreat or jump toward f7.',
 'Ng5 attacks f7. If Black tries to chase the knight with ...h6, White has the option of the Alien Gambit sacrifice.',
 '...h6 attacks the knight and asks White to commit. The knight can save itself on f3 or trade itself for the f7-pawn.',
 alienSacrifice,
 '...Kxf7 accepts the sacrifice. The king cannot castle, but Black can keep the extra piece by surviving the next few checks.',
];
const nf3='Nf3 develops the other knight and prepares Ne5+ against the king on f7.';
const c5='...c5 attacks d4 while White is still developing. Black is trying to open lines and prevent White from attacking with a stable center.';
const bishop='Bc4+ develops with check along the c4–f7 diagonal. It also prepares short castling.';
const e6='...e6 blocks the bishop’s diagonal and uncovers the f8-bishop for development.';
const lines=[
 {id:'alien-accept',name:'…Kxf7 · Attack and defend',entryPly:12,
  idea:'Accept the knight and answer the developing checks with ...e6 and ...Kg8. See how Black can keep the material without spending every move on the king.',
  moves:'Nxf7 Kxf7 Nf3 c5 Bc4+ e6 Ne5+ Kg8 O-O cxd4',
  notes:[...mainNotes.slice(10),nf3,c5,bishop,e6,'Ne5+ brings another piece into the attack and takes away several central squares from the king.',
   '...Kg8 gets off f7 and puts the king one step closer to safety. Watch the knight’s potential jump to g6.',
   'O-O secures White’s king and brings the rook closer to e1. Black is still a piece ahead for a pawn.',
   '...cxd4 removes White’s central pawn. White must calculate whether continuing the attack or recovering the pawn is more urgent.']},
 {id:'alien-retreat',name:'6.N5f3 · Keep the piece',entryPly:11,
  idea:'A comparison before the gambit. White keeps the knight on the board, then can challenge Black’s centralized bishop with Ne2 and c3.',
  moves:'N5f3 Bf5 Ne2 Be4 c3',
  notes:['N5f3 saves the knight from the h6-pawn. White can develop without giving up a piece.',
   '...Bf5 activates the c8-bishop before ...e6 could close the diagonal.',
   'Ne2 brings out the other knight and keeps the f-pawn and c-pawn available.',
   '...Be4 places the bishop in the center with an attack on f3.',
   'c3 supports d4 while White decides how to handle the pressure on the f3-knight.']},
];
const sample='Nxf7 Kxf7 Nf3 c5 Ne5+ Kg8 Bc4+ e6 O-O Nc6 Ng6 Kh7 Qd3 Kg8'.split(' ');
const sampleNotes=[...mainNotes.slice(10),nf3,c5,
 'Ne5+ checks the king and leads to the bishop joining with check on c4.',
 '...Kg8 gets the king off the knight’s attack. White still has time to develop the bishop with check.',
 bishop,e6,
 'O-O takes White’s king out of the center and prepares Re1 to put pressure on e6.',
 '...Nc6 brings another attacker to d4. The c5-pawn and c6-knight can now put pressure on the center together.',
 'Ng6 attacks the bishop on f8 and rook on h8. Black can play ...Qe8 to attack the knight and defend f8.',
 '...Kh7 puts the king on the d3–h7 diagonal behind White’s g6-knight. A bishop or queen on d3 can guard the knight and threaten a discovered check.',
 'Qd3 guards g6 and sets up a discovered check whenever the knight leaves that diagonal.',
 '...Kg8 steps off the diagonal. White has gained a move to bring the queen into the attack and can now consider taking on c5.'];

export function alienCourseData(moves:readonly string[]){
 const notes:Record<number,string>={};
 for(let index=0;index<Math.min(root.length,moves.length);index++){
  if(moves[index]!==root[index] && !(index===4 && moves[index]==='Nd2'))break;
  notes[index+1]=mainNotes[index];
 }
 for(const [index,san] of sample.entries()){
  if(moves[root.length+index]!==san)break;
  notes[root.length+index+1]=sampleNotes[index];
 }
 const routes:OpeningRoute[]=lines.map(route=>{
  const moves=[...root,...route.moves.split(' ')];
  replay(moves);
  return {...route,moves,notes:Object.fromEntries([...mainNotes.slice(0,10),...route.notes].map((text,index)=>[index+1,text]))};
 });
 return {name:alienName,plans:alienPlans,notes,routes,history,historyTitle:'History of the Alien Gambit',
  deeper:'Compare 6.N5f3 with 6.Nxf7 Kxf7. In the sacrifice line ask how many pieces White can bring in with check before Black gets back to g8. If Black is able to answer Ne5+ and Bc4+ and trade pieces, the knight invested on f7 matters more than the loss of castling.'};
}
