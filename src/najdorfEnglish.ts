import {replay} from './game';
import type {OpeningPlan} from './openingCurriculum';

const najdorf=['e4','c5','Nf3','d6','d4','cxd4','Nxd4','Nf6','Nc3','a6'];
const position=(moves:readonly string[])=>replay(moves).fen().split(' ').slice(0,4).join(' ');
const anchor=position(najdorf);

export function isEnglishAttack(moves:readonly string[]):boolean {
  return (moves[10]==='Be3' || moves[10]==='f3' && moves.slice(11,20).includes('Be3')) &&
    position(moves.slice(0,10))===anchor;
}

export const englishPlans:OpeningPlan={
 white:'Develop with Be3 and Qd2. The pawn on f3 supports e4 and guards g4, then often helps a g-pawn advance. Queenside castling frees the kingside pawns to attack. If Black castles short, compare h4–h5 with g4–g5 and check the center before committing.',
 black:'With ...e5, gain space and drive the d4-knight to b3. The pawn on d6 can become a target, and White may use d5 as a knight outpost. Prepare ...b5 and look for a workable ...d5 break. With ...e6, keep d5 under pawn control and develop toward the same breaks.',
 watch:'The attack changes if Black delays castling. Check whether opening a file will reach the king. The Be3 move order also allows ...Ng4, which attacks the bishop before f3 can cover g4.',
};

export const englishHistory={
 text:'The English Attack became prominent through games by English grandmasters including John Nunn, Nigel Short and Murray Chandler. By the mid-1980s, 6.Be3 was becoming an important alternative to the older 6.Bg5 systems. Be3, f3 and Qd2 gave White a flexible way to castle long and advance the kingside pawns. Black’s responses ...e5, ...e6 and ...Ng4 turn that same setup into quite different games.',
 url:'https://masterinchess.com/Media/2024/07/The%20Najdorf%20in%20Black%20and%20White.pdf#page=75',
};

export const englishReadingGame={
 title:'Svidler–Karjakin, Amber blindfold, 2010',
 note:'Study how ...h5 restrains the kingside attack and gives Black time for queenside counterplay. The grandmaster annotations explain the f4–f5 version of the English Attack.',
 url:'https://www.chess.com/article/view/sicilian-najdorf-english-attack-by-gm-magesh-and-gm-arun',
};

export const englishModelGameNote='Watch 11.Nd5 Bxd5 12.exd5 reshape the center. Carlsen castles long and later opens the g-file. Compare Ding’s ...h5 and ...b5 to see how Black tries to slow one attack while starting another.';

const commonNotes=[
 'e4 gives White central space and opens the f1 bishop’s diagonal.',
 '...c5 contests d4 from the flank. Exchanging that pawn for White’s d-pawn is what creates the uneven files.',
 'Nf3 develops with control of d4 and makes the coming central exchange easier to recapture.',
 '...d6 controls e5 and supports a later ...e5. With the pawn off d7, Black’s c8 bishop has a diagonal into the game.',
 'd4 challenges the c5 pawn and invites an open center while White’s knight is ready to recapture.',
 '...cxd4 exchanges Black’s flank pawn for a central pawn. Black can later put a rook on the half-open c-file.',
 'Nxd4 centralizes the knight. White has no d-pawn, so d6 can become a target for a rook once the knight moves.',
 '...Nf6 attacks e4, so White has a reason to develop the other knight.',
 'Nc3 defends e4. Later this knight can use d5 if Black’s e-pawn advances past that square.',
 '...a6 controls b5 and supports ...b5. That prevents an easy Nb5 jump before Black commits the e-pawn.',
];

const e5='...e5 attacks the knight on d4 and gives Black space. With the e-pawn on e5, Black’s pawns can no longer drive a knight off d5.';
const nb3='Nb3 gets the d4-knight out of attack. The other knight stays on c3, where it can jump to d5 once White has enough support.';
const be3='Be3 clears c1 for queenside castling and adds support to d4. White can follow with Qd2, then decide where the king belongs.';
const f3='f3 defends e4 and controls g4, so ...Ng4 cannot harass the bishop in the same way. The f-pawn can also recapture on g4 if the kingside opens.';
const be7='...Be7 frees f8 for castling and guards the knight on f6, which White’s pawn advances may attack.';
const qd2='Qd2 clears d1 for long castling. The queen also backs up the bishop on e3 along the d2–e3 diagonal.';
const be6='...Be6 develops the bishop outside the pawn chain. From e6 it can exchange a white knight that lands on d5.';
const castle='...O-O connects Black’s kingside rook with the center. It also tells White where a pawn advance can open lines against the king.';
const h4='h4 starts gaining kingside space and supports a later g5. White still has to check central breaks before pushing farther or castling long.';
const nbd7='...Nbd7 supports e5 and keeps the knight on f6 in play. Black can follow with ...b5 to gain space before White opens kingside lines.';

export const englishRoutes=[
 {
  id:'english-e5',name:'…e5 · Fight for d5',idea:'Black gains space with ...e5 and drives the knight to b3. White looks for control of d5 and prepares a kingside attack. Black can use ...b5 against a queen-side castle or play ...d5 to break open the center.',
  moves:['Be3','e5','Nb3','Be6','f3','Be7','Qd2','O-O','O-O-O','Nbd7','g4','b5'],
  notes:[be3,e5,nb3,be6,f3,be7,qd2,castle,'O-O-O takes the king away from the kingside attack and puts a rook on d1. Black’s ...b5 now gains a target.',nbd7,'g4 threatens g5, which can drive the knight from f6 and open lines toward the king.','...b5 starts queenside counterplay and can prepare ...b4 to chase Nc3.'],
 },
 {
  id:'english-e6',name:'…e6 · Scheveningen setup',idea:'Black keeps a compact center and retains control of d5 with the e6-pawn. White can develop without moving the d4-knight and prepare g4. Black has the breaks ...b5–b4 and ...d5 when the pieces are ready.',
  moves:['Be3','e6','f3','b5','Qd2','Nbd7','g4','h6','O-O-O','Bb7','h4'],
  notes:[be3,'...e6 keeps d5 under pawn control and frees the f8 bishop. It also leaves the c8 bishop behind the pawn chain.',f3,'...b5 gains queenside space and opens b7 for the bishop. ...b4 can attack the c3-knight.',qd2,'...Nbd7 adds a defender to f6 and leaves c6 available.','g4 prepares g5 against f6 while Black’s king is still choosing where to go.','...h6 controls g5 and makes White work to open the kingside.','O-O-O puts the king on the side where Black has already advanced the b-pawn. The timing of ...b4 matters now.','...Bb7 puts the bishop on the long diagonal with pressure on e4 and, beyond it, f3.',h4],
 },
 {
  id:'english-ng4',name:'…Ng4 · Challenge the bishop',idea:'After 6.Be3, Black can attack the bishop before White plays f3. The bishop chase often produces an early kingside pawn advance by Black. White’s 6.f3 move order guards g4 immediately but delays development of the bishop.',
  moves:['Be3','Ng4','Bg5','h6','Bh4','g5','Bg3','Bg7','Be2','h5','Bxg4','Bxg4','f3','Bd7'],
  notes:[be3,'...Ng4 attacks Be3 before the f-pawn guards g4. White has to spend a move on the bishop.','Bg5 preserves the bishop and puts pressure on the e7-pawn.','...h6 attacks the bishop again, asking White where it will stay.','Bh4 retains the bishop and keeps its diagonal toward e7.','...g5 attacks the bishop while gaining space. It also changes Black’s kingside pawn cover.','Bg3 saves the bishop on the h2–b8 diagonal.','...Bg7 develops behind the advanced pawn and points toward the center.','Be2 develops the f1 bishop and attacks the knight on g4.','...h5 adds pawn support to g4.','Bxg4 gives up the bishop to remove the advanced knight.','...Bxg4 recaptures with a bishop and brings the c8 bishop into play.','f3 attacks the bishop on g4 and reinforces e4.','...Bd7 keeps the bishop and reconnects it with the queenside.'],
 },
];

const recordedOrder=['f3','e5','Nb3','Be7','Be3','O-O','Qd2','Be6','h4','Nbd7'];
const recordedNotes=[f3,e5,nb3,be7,be3,castle,qd2,be6,h4,nbd7];
const carlsenOrder=['Be3','e5','Nb3','Be6','Qd2','Be7','f3','h5','Be2','Nbd7','Nd5','Bxd5','exd5'];
const carlsenNotes=[be3,e5,nb3,be6,qd2,be7,f3,'...h5 puts a pawn on the kingside to exchange on g4 if White advances there.',
 'Be2 brings the last minor piece into play. The bishop can support g4 along the e2–f3 diagonal if the f-pawn moves.',
 nbd7,'Nd5 uses the outpost. Black can trade the knight with the e6 bishop, but that changes the center.',
 '...Bxd5 takes the knight off the outpost. The trade gives White the option of an advanced pawn on d5.',
 'exd5 puts a pawn on d5 and opens the e-file for White’s pieces. The pawn controls c6, which matters for White’s later knight maneuver.'];
function noteMap(notes:readonly string[]):Record<number,string>{
 return Object.fromEntries([...commonNotes,...notes].map((note,index)=>[index+1,note]));
}
export function englishReferenceLines(){
 return englishRoutes.map(route=>({...route,moves:[...najdorf,...route.moves],notes:noteMap(route.notes)}));
}
export function englishRecordedNotes(moves:readonly string[]):Record<number,string>{
 const match=[...englishRoutes,{moves:recordedOrder,notes:recordedNotes},{moves:carlsenOrder,notes:carlsenNotes}]
  .map(route=>route.notes.filter((_,index)=>route.moves.slice(0,index+1).every((san,ply)=>san===moves[najdorf.length+ply])))
  .sort((a,b)=>b.length-a.length)[0];
 const notes=noteMap(match);
 for(let ply=1;ply<=najdorf.length;ply++){
  if(!najdorf.slice(0,ply).every((san,index)=>san===moves[index]))delete notes[ply];
 }
 return notes;
}
