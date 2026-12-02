import {replay} from './game';
import {samePosition} from './openingExamples';
import type {OpeningPlan} from './openingCurriculum';
import type {OpeningRoute} from './openingCourses';

const anchor=['d4','d5','c4','e6','Nc3','Nf6','Nf3'];

export function isThreeKnightsQgd(moves:readonly string[]):boolean {
 return moves.length>=anchor.length && samePosition(moves.slice(0,anchor.length),anchor);
}

export const threeKnightsPlans:OpeningPlan={
 white:'Use the c4-pawn and c3-knight to put pressure on d5. Develop the c1-bishop before e3 if you want it outside the pawn chain. Bg5 makes the f6-knight’s position awkward, while Bf4 eyes c7. Decide whether to keep the central tension or exchange on d5 and play on the resulting files.',
 black:'Keep d5 supported while deciding how to free the c8-bishop. With ...Be7, castle and prepare ...c5 or ...e5. With ...Bb4, pin Nc3 and use that time to challenge the center. With ...c5 right away, put pressure on d4 before White settles into a setup.',
 watch:'Check the recapture on f6. After ...Bd6 and Bg5, the bishop can’t recapture on f6, and the queen may become a target. After ...Be7, ...Bxf6 is available in the same setup. Watch the order of the exchanges on d5 and f6.',
};

export const threeKnightsHistory={
 text:'The Three Knights name describes the position with white knights on c3 and f3 and Black’s knight on f6. It is a crossroads within the Queen’s Gambit Declined. The parent defense was already recorded in nineteenth-century master play and became a mainstay of the 1921 Lasker–Capablanca and 1927 Capablanca–Alekhine title matches. The old Orthodox lines often turned on Black finding a freeing pawn break for the c8-bishop. Modern continuations from the Three Knights position offer earlier counterplay with ...Bb4 or ...c5. Starting with 1...Nf6 and 2...e6 can reach the same setup through an Indian move order.',
 url:'https://thinkerspublishing.com/wp-content/uploads/2024/03/QGD.pdf#page=9',
};

export const threeKnightsGames=[
 {
  title:'Alekhine–Capablanca, World Championship game 34, 1927',
  note:'A related historical Queen’s Gambit Declined. Use it to see why control of the open files matters once the central pawns have exchanged.',
  url:'https://www.santasabinascacchi.it/partite/alekhine-capablanca-1927-g34',
 },{
  title:'Goryachkina–Lagno, 2024 · Ragozin Defense',
  note:'Compare 5.a3 Bxc3+ 6.bxc3 c5. White gains the bishop pair and more central pawns. Black immediately challenges d4 before White can consolidate.',
  url:'https://share.chessbase.com/SharedGames/game/?p=DttbJd8NG+ootEfRuhqOT8cuMw30ViKCnHnGyKRQEreOvOSHklw3TrDj3Dn/iIlq',
 },
];

export const threeKnightsFollowUp='Start with the difference between ...Bd6 in your game and ...Be7 in the Orthodox line. After Bg5 and Bxf6, which black piece can recapture? In the ...Bd6 example, try cxd5 before taking on f6. If Black recaptures twice with ...exd5 and ...Qxf6, can you see how Nxd5 attacks the queen on f6? Then switch to the Ragozin and ask what changes when Black puts White’s knight under a pin first.';

const commonNotes=[
 'd4 claims space and gives White the option of challenging a black pawn on d5 with c4.',
 '...d5 stakes out the center. Black’s choice of support will determine whether the c8-bishop can develop outside the pawn chain.',
 'c4 challenges d5. If Black takes on c4, White can build in the center. If Black supports d5, White can keep the tension or exchange later.',
 '...e6 reinforces d5 and opens the f8-bishop’s diagonal. The c8-bishop now needs another route into play.',
 'Nc3 adds another attacker to d5. The knight will also be a target if Black develops the f8-bishop to b4.',
 '...Nf6 contests e4 and reinforces d5. That support matters if White’s c-pawn exchanges on d5.',
 'Nf3 reinforces d4 and controls e5. Both knights are developed, and White can still choose where the c1-bishop belongs before playing e3.',
];
const bishopD6='...Bd6 gets the bishop out and eyes h2. Compare it with ...Be7 after Bg5 and Bxf6: the bishop on d6 cannot recapture on f6.';
const pin='Bg5 pins the knight on f6 to the queen on d8. The knight still attacks d5, but moving it would expose the queen.';
const castle='...O-O gets Black’s king out of the center. White can now test the order of captures on d5 and f6 while the bishop remains on d6.';
const routes=[
 {
  id:'qgd-orthodox',name:'…Be7 · Orthodox Defense',
  idea:'White develops Bg5 before e3 and uses Rc1 to prepare for an opening c-file. Black prepares the freeing ...e5 break by exchanging on c4 and d5 or c3.',
  moves:'Be7 Bg5 O-O e3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7 O-O Nxc3 Rxc3 e5',
  notes:[
   '...Be7 clears the way for castling. Unlike ...Bd6, it also puts a bishop in position to recapture on f6.',
   'Bg5 develops the bishop before e3 shuts its diagonal. Black’s bishop on e7 stands between the knight and queen.',
   '...O-O brings the king to safety. The next job is to untangle the queenside.',
   'e3 supports d4 and frees the f1-bishop. White can now develop with Bd3 and castle.',
   '...Nbd7 develops behind the pawn on d5 and prepares to support a later ...e5 break.',
   'Rc1 places the rook on a file likely to open when the c- and d-pawns exchange.',
   '...c6 gives d5 another defender and keeps the d7-knight available to support ...e5.',
   'Bd3 points toward h7 and prepares castling. Black can now capture on c4 to make this bishop move again.',
   '...dxc4 clears d5 for the f6-knight and draws the bishop away from d3.',
   'Bxc4 recovers the pawn and leaves the bishop active while White finishes development.',
   '...Nd5 centralizes the knight and attacks the bishop on g5 along the e7-bishop’s newly opened diagonal.',
   'Bxe7 exchanges the bishop that attacks g5 and draws the queen to e7.',
   '...Qxe7 recaptures and adds support to the e5 break.',
   'O-O secures the king before Black opens the center.',
   '...Nxc3 trades the advanced knight and makes White decide how to recapture.',
   'Rxc3 uses the rook already on the c-file and keeps White’s queenside pawns intact.',
   '...e5 challenges d4 and vacates e6 so the c8-bishop can develop once its d7-knight clears the diagonal.',
  ],
 },{
  id:'qgd-ragozin',name:'…Bb4 · Ragozin Defense',
  idea:'Black pins Nc3 and can trade the bishop to alter White’s pawn structure. White can take the bishop pair after a3, then needs to use the center before Black’s ...c5 opens it.',
  moves:'Bb4 a3 Bxc3+ bxc3 c5 a4 Ne4 e3',
  notes:[
   '...Bb4 pins the c3-knight to the king. Black develops with pressure on the knight that helps White contest d5.',
   'a3 asks the bishop to decide immediately. White is willing to recapture with the b-pawn in return for the bishop pair.',
   '...Bxc3+ doubles White’s c-pawns after the pawn recapture. The exchange also surrenders Black’s dark-squared bishop.',
   'bxc3 puts a second white pawn on the c-file. The new c3-pawn backs up d4, and the b-file is half-open for White.',
   '...c5 challenges d4 before White can finish development and use the bishop pair.',
   'a4 gives the c1-bishop access to a3. Meanwhile Black’s ...c5 has left White with a central decision.',
   '...Ne4 occupies e4 and attacks the pawn on c3. Black turns the doubled pawns into a concrete target.',
   'e3 supports d4 and opens the f1-bishop’s diagonal. It also concedes time for ...Nxc3, as in the model game.',
  ],
 },{
  id:'qgd-semi-tarrasch',name:'…c5 · Semi-Tarrasch Defense',
  idea:'Black challenges d4 at once. After cxd5 and ...Nxd5, White can build with e4. Black can trade on c3 and use pawn exchanges to make White’s center a target.',
  moves:'c5 cxd5 Nxd5 e4 Nxc3 bxc3 cxd4 cxd4 Bb4+ Bd2 Bxd2+ Qxd2 O-O',
  notes:[
   '...c5 challenges d4 immediately. Black is prepared to recapture on d5 with a piece and then attack White’s center.',
   'cxd5 removes Black’s original d-pawn. White can gain space if Black recaptures with the knight.',
   '...Nxd5 centralizes the knight and keeps Black’s e-pawn on e6. White can gain a tempo with e4.',
   'e4 puts two white pawns side by side and attacks the knight on d5.',
   '...Nxc3 exchanges the attacked knight for the c3-knight and changes how White’s pawns can recapture.',
   'bxc3 restores material equality and gives White a pawn that supports d4.',
   '...cxd4 exchanges off White’s original d-pawn before the center can advance.',
   'cxd4 rebuilds White’s center. The pawns on d4 and e4 now offer both space for White and targets for Black.',
   '...Bb4+ develops with check before White can settle the position.',
   'Bd2 blocks the check and offers a bishop exchange.',
   '...Bxd2+ trades bishops and pulls the queen to d2, while Black prepares to castle.',
   'Qxd2 recaptures and supports the pawn on d4 from behind.',
   '...O-O secures the king. Black can now bring rooks into play against the center.',
  ],
 },{
  id:'qgd-bd6',name:'…Bd6 · Test the move order',
  idea:'An illustration of the decision in the recorded game. Compare cxd5 before Bxf6. If Black replies with ...exd5 and ...Qxf6, Nxd5 takes a pawn with an attack on the queen.',
  moves:'Bd6 Bg5 O-O cxd5 exd5 Bxf6 Qxf6 Nxd5',
  notes:[
   bishopD6,pin,castle,
   'cxd5 asks how Black will recapture before White gives up the bishop on g5.',
   '...exd5 replaces the d-pawn with the e-pawn. White can now remove the knight guarding d5.',
   'Bxf6 takes the knight off d5 duty. Since the bishop is on d6, the queen can recapture on f6.',
   '...Qxf6 restores the piece count, but the queen now sits on a square the c3-knight can attack from d5.',
   'Nxd5 takes the pawn and attacks the queen on f6. The result depends on Black agreeing to both recaptures shown here.',
  ],
 },
];

export function threeKnightsRoutes():OpeningRoute[] {
 return routes.map(route=>{
  const moves=[...anchor,...route.moves.split(' ')];
  replay(moves);
  return {...route,moves,entryPly:anchor.length+1,notes:Object.fromEntries([...commonNotes,...route.notes].map((text,index)=>[index+1,text]))};
 });
}

export function threeKnightsRecordedNotes(moves:readonly string[]):Record<number,string> {
 const routes=threeKnightsRoutes();
 const notes:Record<number,string>={};
 for(let ply=1;ply<=moves.length;ply++){
  const known=routes.find(route=>route.moves.length>=ply && moves.slice(0,ply).every((san,index)=>san===route.moves[index]));
  const note=known?.notes?.[ply];
  if(note)notes[ply]=note;
 }
 // The same bishop-position lesson also applies after a transposed first four moves.
 if(moves[7]==='Bd6')notes[8]=bishopD6;
 if(moves[7]==='Bd6' && moves[8]==='Bg5')notes[9]=pin;
 if(moves[7]==='Bd6' && moves[8]==='Bg5' && moves[9]==='O-O')notes[10]=castle;
 return notes;
}
