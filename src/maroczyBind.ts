import {replay} from './game';
import {samePosition} from './openingExamples';
import type {OpeningPlan} from './openingCurriculum';
import type {OpeningRoute} from './openingCourses';

export const maroczyName='Sicilian Defense: Accelerated Dragon, Maróczy Bind';

const sicilian='e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4'.split(' ');
const flank='Nf3 c5 c4 Nc6 d4 cxd4 Nxd4 g6 e4'.split(' ');

export function isAcceleratedMaroczy(moves:readonly string[]):boolean {
 if(moves.length<sicilian.length)return false;
 if(samePosition(moves.slice(0,sicilian.length),sicilian))return true;
 return moves.length>sicilian.length && samePosition(moves.slice(0,sicilian.length+1),[...sicilian,'Bg7']);
}

export const maroczyPlans:OpeningPlan={
 white:'Keep the pawns on c4 and e4 while you develop with Nc3, Be3, Be2 and castling. Both pawns control d5, and c4 also controls b5. Use that breathing room to put a rook on d1 and defend e4 if it comes under pressure. A knight on d5, pressure on d6 or a well-timed c5 can turn the space into something concrete.',
 black:'An immediate ...d5 is the idea behind delaying ...d6 in the Accelerated Dragon. Against two pawns controlling d5, Black usually has to prepare the break. Trade one pair of knights on d4 to make room, use ...Bc6 to put pressure on e4 alongside the bishop on g7, and look for ...Nc5 or ...b5. The knight on c5 can attack e4 and b3, and ...b5 can draw the c4-pawn away from d5.',
 watch:'Before White pushes c5 or e5, check what that pawn stops controlling. Advancing c5 may give White a target on d6, but it takes the c-pawn away from b5 and d5.',
};

export const maroczyHistory={
 text:'The bind is named after Hungarian master Géza Maróczy. In a famous early example at Monte Carlo in 1904, Rudolf Swiderski used the pawn formation against Maróczy, who had Black and won. The two pawns made the Accelerated Dragon a strategic contest over pawn breaks. Bent Larsen revived interest in Black’s early ...Ng4 system with his games against Anatoly Karpov and Nigel Short at Brussels in 1987.',
 url:'https://www.chesshistory.com/winter/extra/sicilian.html',
};

export const maroczyGames=[
 {title:'Furman–Spassky, USSR Championship, 1957',
  note:'The Bind also came from a 1.Nf3 move order here. Watch how Spassky’s ...f5 opens play on the kingside while White tries to use d5.',
  url:'https://archive.spectator.co.uk/article/28th-june-1957/28/chess'},
 {title:'Short–Larsen, Brussels, 1987',
  note:'Follow Larsen’s ...Ng4 and ...Nxd4 to see how an early exchange puts pressure on White’s center even with the c4- and e4-pawns in place.',
  url:'https://danbase.skak.dk/skakbladet/1987/1987-07.pdf#page=5'},
];

export const maroczyFollowUp='Compare the board after 11...Bc6 with the board after 16.c5. From c6, Black’s bishop attacks the e4-pawn down the c6–d5–e4 diagonal. White can defend e4 and keep the pawn clamp, or push c5 and try to turn d6 into a target. After c5, which pawn still guards d5, and who can now use b5?';
export const maroczyGeneralFollowUp='Compare the two recaptures on d4. In the Classical line, Bxd4 leaves the queen free to help defend e4. In the Gurgenidze, Qxd4 keeps both bishops but gives Black a target that can be attacked while developing. Which setup makes it easier for Black to arrange the ...b5 break?';

const commonNotes=[
 'e4 occupies the center and already controls d5, which becomes the main square in this opening.',
 '...c5 contests d4 from the flank. The coming pawn exchange lets Black play along the half-open c-file.',
 'Nf3 develops and makes it possible to recapture with the knight after a central exchange on d4.',
 '...Nc6 puts another attacker on d4 and leaves Black’s d-pawn at home. That preserves the option of playing ...d5 in one move.',
 'd4 offers the d-pawn for Black’s c-pawn. The trade opens files and gives White scope to bring a knight into the center.',
 '...cxd4 exchanges a flank pawn for a central pawn. Black will have a half-open c-file, and White a half-open d-file.',
 'Nxd4 centralizes the knight. The knight from b1 is still at home, so the c-pawn can advance to c4 before Nc3.',
 '...g6 prepares ...Bg7. Black aims to use that long diagonal while keeping the d-pawn flexible.',
 'c4 completes the Bind. The c4- and e4-pawns both control d5. The c4-pawn also controls b5, making either freeing push harder to arrange.',
];
const flankNotes=[
 'Nf3 develops without deciding whether White will play for e4 or build around c4. This game reaches a Sicilian structure through the flank move order.',
 commonNotes[1],
 'c4 claims d5 before White puts a pawn on e4. White can still reach the same Bind even though the usual Sicilian move order starts with e4.',
 commonNotes[3],commonNotes[4],commonNotes[5],
 'Nxd4 brings the f3-knight into the center. The c-pawn already covers d5, so e4 will add a second pawn’s control of that square.',
 commonNotes[7],
 'e4 completes the Bind. White reached the same position as the usual Sicilian 5.c4, with two pawns covering d5 and the c4-pawn also controlling b5.',
];
const bg7='...Bg7 puts pressure on the knight on d4. That bishop can become more active if Black opens the center or moves the knight out of its way later.';
const be3='Be3 defends the d4-knight and leaves White the option of recapturing on d4 with a bishop, keeping the queen out of attack.';
const nf6='...Nf6 attacks e4 and prepares castling. The knight temporarily blocks Black’s own bishop on g7.';
const nc3='Nc3 defends e4 and gives White a piece that can use d5 once the center is stable.';
const d6='...d6 reinforces e5 and opens the c8-bishop’s diagonal. The pawn on d6 can become a target on White’s half-open d-file.';
const be2='Be2 prepares castling. White can finish development while keeping both pawns on c4 and e4.';
const blackCastle='...O-O brings the king to safety. Black can start trading pieces and preparing counterplay on the queenside.';
const whiteCastle='O-O lets White bring the rooks toward the center. The open question is how Black will try to relieve the pressure.';
const bd7='...Bd7 develops the bishop with a route to c6. Black can exchange the c6-knight on d4 to clear that square for the bishop.';
const classicalTrade='...Nxd4 trades a pair of knights and frees c6 for Black’s bishop. Watch how that bishop goes from a developing move to a threat against e4.';
const classicalRecapture='Bxd4 restores the piece count and puts the bishop in the center. Black can now develop to c6 with an attack on e4.';
const bc6='...Bc6 attacks e4 through d5. The c4-pawn can control d5 while the bishop still attacks along the diagonal through it, so White has to deal with the pressure on e4.';
const f3='f3 supports e4 against the bishop and keeps the c4-pawn where it is. White can improve the rooks without giving up the clamp.';
const nd7='...Nd7 opens the g7-bishop’s diagonal and gives the knight a route to c5, where it would attack e4.';
const classical={
 id:'maroczy-classical',name:'Classical · …Bd7 and …Bc6',entryPly:18,
 idea:'Black uses a knight exchange to clear c6 for the bishop, then attacks e4. White can reinforce e4 with f3 and keep both pawns in place while preparing pressure on d6.',
 moves:'Bg7 Be3 Nf6 Nc3 O-O Be2 d6 O-O Bd7 Qd2 Nxd4 Bxd4 Bc6 f3 Nd7'.split(' '),
 notes:[bg7,be3,nf6,nc3,blackCastle,be2,d6,whiteCastle,bd7,
  'Qd2 connects the rooks so White can put pressure on d6 along the d-file.',classicalTrade,classicalRecapture,bc6,f3,nd7],
};
const gurgenidze={
 id:'maroczy-gurgenidze',name:'Gurgenidze · Early …Nxd4',entryPly:10,
 idea:'Black trades on d4 before White puts a bishop on e3. The queen recaptures. Black can then develop with …Be6 and …Qa5, put a rook on c8, and prepare …a6 and …b5 to challenge c4.',
 moves:'Nf6 Nc3 d6 Be2 Nxd4 Qxd4 Bg7 Be3 O-O O-O Be6 Qd2 Qa5 Rac1 Rfc8 b3 a6'.split(' '),
 notes:['...Nf6 attacks e4 before Black develops the f8-bishop. If White defends with Nc3, Black can decide when to exchange the d4-knight.',nc3,d6,be2,
  '...Nxd4 exchanges knights before White can recapture with a bishop, and makes White spend time moving the queen.',
  'Qxd4 keeps both bishops and centralizes the queen. Black can use development and queen pressure to make White move it again.',
  '...Bg7 develops the bishop behind the knight on f6. When the knight moves, the bishop will look through d4 toward c3.',
  'Be3 develops the bishop and supports c5, a possible advance of the c4-pawn if the center is ready.',
  blackCastle,whiteCastle,
  '...Be6 immediately attacks c4 through d5. Black can build pressure on the two pawns from opposite sides of the board.',
  'Qd2 retreats the queen and connects the rooks. White can now put the a-rook on c1 to support c4.',
  '...Qa5 attacks the c3-knight along the a5–d2 diagonal. The knight is pinned to the queen, which complicates a jump to d5.',
  'Rac1 supports the knight and puts a rook on the file Black wants to use.',
  '...Rfc8 contests the c-file; if the c4-pawn exchanges, Black wants the rook already in place.',
  'b3 backs up c4 and prepares to meet Black’s queenside pressure without advancing the c-pawn.',
  '...a6 prepares ...b5 with the backing of the a-pawn. White has to decide whether an exchange will open useful lines for Black.'],
};
const breyer={
 id:'maroczy-breyer',name:'Breyer · …Ng4',entryPly:14,
 idea:'Black attacks Be3 and uses the opening of the g7-bishop’s diagonal to support a knight on d4. The exchange opens piece play while White’s two pawns are still in place.',
 moves:'Bg7 Be3 Nf6 Nc3 Ng4 Qxg4 Nxd4 Qd1 Ne6 Rc1 Qa5'.split(' '),
 notes:[bg7,be3,nf6,nc3,
  '...Ng4 attacks the e3-bishop and clears the long diagonal. If White takes the knight, Black can capture on d4 with the other knight.',
  'Qxg4 takes the knight and temporarily takes the queen away from the center. Check what Black can capture on d4 before counting material.',
  '...Nxd4 regains the knight. The knight now on d4 is backed by the g7-bishop, so White cannot simply win it back with the bishop.',
  'Qd1 brings the queen home and keeps the white bishops. Black has a chance to develop with threats while White finishes coordinating.',
  '...Ne6 clears the long diagonal and gives the knight access to c5, where it can put pressure on e4.',
  'Rc1 puts a rook behind the c3-knight and the pawn on c4, reinforcing the structure Black wants to challenge.',
  '...Qa5 adds pressure to c3 along the diagonal and gives Black an active square for the queen.'],
};

const exampleMoves='Bg7 Be3 d6 Nc3 Nf6 Be2 O-O O-O Bd7 h3 Nxd4 Bxd4 Bc6 Qc2 a5 Rad1 Nd7 Bxg7 Kxg7 Bg4 Ne5 c5 Nxg4 hxg4 Qd7 cxd6 exd6 f3 Qe6 Rd4 Rac8 Rfd1 b5 Rxd6'.split(' ');
const exampleNotes=[bg7,be3,d6,nc3,nf6,be2,blackCastle,whiteCastle,bd7,
 'h3 keeps a knight off g4, leaving the bishop on e3 less exposed, but the pawn on e4 still needs an answer to ...Bc6.',
 classicalTrade,classicalRecapture,bc6,
 'Qc2 adds a defender to e4 and leaves the d-file clear for a rook.',
 '...a5 stakes out queenside space. The a5-pawn also supports a future ...b5, the break that can undermine c4.',
 'Rad1 brings a rook onto the half-open d-file with d6 as the long-term target. The bishop on d4 still stands between the rook and the pawn.',
 nd7,
 'Bxg7 trades Black’s long-diagonal bishop. Moving the bishop away from d4 also clears the rook’s line toward d6, though the black knight is still on d7.',
 '...Kxg7 restores material balance. The other bishop, on c6, still attacks e4 through d5.',
 'Bg4 develops an attack on the d7-knight, which is between the bishop and its path toward c8. Black can move the knight with a threat.',
 '...Ne5 attacks the bishop on g4 and vacates d7. White can now open a route to the d6-pawn, but Black has gained a tempo against the bishop.',
 'c5 contests d6. The c-pawn gives up its control of b5 and d5, so the position moves from restricting Black’s breaks to a race over concrete targets.',
 '...Nxg4 exchanges the knight for the bishop and makes White choose how to recapture before acting on d6.',
 'hxg4 restores material equality and leaves the h-file half-open for White. The c-pawn still threatens to take on d6.',
 '...Qd7 connects Black’s rooks and attacks g4 along the diagonal if the e6 and f5 squares stay clear.',
 'cxd6 removes Black’s original d-pawn and opens the file. After ...exd6, the replacement pawn can be attacked by the rooks.',
 '...exd6 leaves Black a pawn on d6 with no neighboring c- or e-pawn to defend it. Black can seek activity before White brings both rooks to bear.',
 'f3 reinforces e4 so White can devote the rooks to pressure on d6.',
 '...Qe6 puts pressure on g4 and gives the queen scope away from the d-file.',
 'Rd4 protects e4 from the side and puts the rook in range of the pawn on d6.',
 '...Rac8 activates the rook on the open c-file. Black can use an invasion and queenside pawns as counterplay against the d-file pressure.',
 'Rfd1 doubles the rooks on the d-file so White can take on d6 with support.',
 '...b5 finally advances the b-pawn. White’s original c-pawn is gone, so it can no longer exercise its opening control of b5.',
 'Rxd6 collects the target. Black has queenside counterplay of the kind the Bind was designed to delay.',
];

export function maroczyReferenceLines():OpeningRoute[] {
 return [classical,gurgenidze,breyer].map(route=>{
  const moves=[...sicilian,...route.moves];
  replay(moves);
  return {...route,moves,notes:Object.fromEntries([...commonNotes,...route.notes].map((note,index)=>[index+1,note]))};
 });
}

export function maroczyRecordedNotes(moves:readonly string[]):Record<number,string> {
 const notes:Record<number,string>={};
 const addMatching=(line:readonly string[],text:readonly string[],offset=0)=>{
  for(let index=0;index<Math.min(line.length,moves.length-offset) && moves[index+offset]===line[index];index++){
   notes[index+offset+1]=text[index];
  }
 };
 addMatching(sicilian,commonNotes);
 addMatching(flank,flankNotes);
 const first=samePosition(moves.slice(0,sicilian.length),sicilian);
 for(const route of [classical,gurgenidze,breyer,{moves:exampleMoves,notes:exampleNotes}]){
  if(first)addMatching(route.moves,route.notes,sicilian.length);
  else if(route.moves[0]==='Bg7')addMatching(route.moves.slice(1),route.notes.slice(1),sicilian.length+1);
 }
 return notes;
}
