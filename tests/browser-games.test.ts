import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openingMatcher,parseBrowserGame,readPgnFile,reachesOpening} from '../src/browserGames';
import {startBrowserGame} from '../src/openingGameStudy';
import {createGame} from '../src/game';
import {freePosition} from '../src/exploration';
import {fetchLichessGame,findLichessGames,finishLichessLogin,lichessCallbackPending,lichessToken,searchChessCom,searchChessComOpening} from '../src/gameBrowserSources';
import {replay} from '../src/game';
import type {BookData} from '../src/openings';

test('PGN import retains nested legal variations and keeps independent games separate',()=>{
  const text='[Event "First"]\n[White "Pat"]\n1.e4 {1-0 in a comment} (1.d4 d5 (1...Nf6)) c5 * {end note}\n\n[Event "Second"]\n1.c4 e5 *';
  const {games,skipped}=readPgnFile(text,null);
  assert.equal(skipped,0);
  assert.deepEqual(games.map(entry=>entry.game.moves),[['e4','c5'],['c4','e5']]);
  assert.deepEqual(games[0].lines.map(line=>[line.start,line.moves]),[[0,['e4','c5']],[0,['d4','d5']],[1,['d4','Nf6']]]);
  assert.throws(()=>parseBrowserGame('1.e4 (1.Qh8) c5 *','illegal'),/Invalid move/);
  assert.throws(()=>parseBrowserGame('[FEN "8/8/8/8/8/8/8/8 w - - 0 1"]\n1.e4 *','setup'),/usual starting position/);
});

test('opening filters compare positions across move orders and library studies hold their own history',()=>{
  const source=freePosition(createGame('w',1600),['Nf3'],1);
  const game=parseBrowserGame('[Event "Transposition"]\n1.Nf3 d5 2.d4 Nf6 3.c4 e6 *','record');
  assert.equal(reachesOpening(game.game.moves,{name:'Queen’s Gambit Declined',eco:'D30',path:['d2d4','d7d5','c2c4','e7e6','g1f3','g8f6']}),true);
  assert.equal(reachesOpening(game.game.moves,{name:'Caro-Kann Defense',eco:'B10',path:['e2e4','c7c6']}),false);
  const study=startBrowserGame(source,game);
  assert.equal(study.openingGame?.returnTo,source);
  assert.equal(study.openingGame?.library,true);
  assert.equal(study.cursor,0);
  assert.deepEqual(source.moves,['Nf3']);
});

test('Chess.com searches by opening, continues into older archives and returns only completed matches',async()=>{
  const original=globalThis.fetch;
  const requests:string[]=[];
  const base='https://api.chess.com/pub/player/example/games';
  const months=Array.from({length:25},(_,index)=>{
    const month=new Date(Date.UTC(2026,10-index,1)).toISOString().slice(0,7).replace('-','/');
    return `${base}/${month}`;
  });
  globalThis.fetch=async input=>{
    const url=String(input);
    requests.push(url);
    if(url.endsWith('/archives'))return Response.json({archives:months});
    const index=months.indexOf(url);
    if(index<18)return Response.json({games:[]});
    const pgn=index>=22?'[WhiteElo "1820"]\n[BlackElo "?"]\n1.e4 c5 1-0':'1.e4 e5 1-0';
    return Response.json({games:[
      {rules:'chess',pgn,white:{rating:1828},black:{rating:1500}},
      {rules:'chess',pgn:'1.e4 c5 1-0',white:{rating:1499}},
      {rules:'chess',pgn:'1.e4 c5 *',white:{rating:1800}},
    ]});
  };
  try{
    const opening={name:'Sicilian Defense',eco:'B20',path:['e2e4','c7c5']};
    const signal=new AbortController().signal;
    const updates:number[]=[];
    const first=await searchChessCom('Example',opening,null,signal,undefined,(scanned,total)=>{
      assert.equal(total,months.length);updates.push(scanned);
    });
    assert.deepEqual(first.games.map(entry=>entry.game.moves),[['e4','c5']]);
    assert.equal(first.games[0].game.whiteElo,1820);
    assert.equal(first.games[0].game.blackElo,1500);
    assert.equal(first.checked,10);
    assert.equal(first.next,23);
    assert.equal(updates.at(-1),23);
    assert.deepEqual(requests,[`${base}/archives`,...months.slice(0,23)]);
    const second=await searchChessCom('Example',opening,null,signal,first);
    assert.equal(second.games.length,3);
    assert.equal(second.next,second.months.length);
    assert.equal(second.checked,14);
    assert.deepEqual(requests,[`${base}/archives`,...months]);
    const all=await searchChessCom('Example',undefined,null,signal);
    assert.equal(all.opening,undefined);
    assert.equal(all.games.length,1);
  }finally{globalThis.fetch=original;}
});

test('opening search includes known family positions without counting a Chess.com denial as an empty result',async()=>{
  const moves=['d4','Nf6','c4','e6','Nc3','d5','Bf4'];
  const book:BookData={version:1,source:'test',revision:'test',license:'test',lines:1,
    names:[['D37','Queen’s Gambit Declined: Harrwitz Attack']],positions:{},
    targets:{[replay(moves).fen().split(' ').slice(0,4).join(' ')]:0}};
  const opening={name:'Queen’s Gambit Declined',eco:'D30',path:['d2d4','d7d5','c2c4','e7e6']};
  const imported=parseBrowserGame('[Link "https://www.chess.com/game/live/123"]\n1.d4 Nf6 2.c4 e6 3.Nc3 d5 4.Bf4 1-0','import');
  assert.equal(imported.game.source,'https://www.chess.com/game/live/123');
  assert.equal(reachesOpening(imported.game.moves,opening),false);
  assert.equal(openingMatcher(opening,book)(imported.game.moves),true);
  const original=globalThis.fetch;
  globalThis.fetch=async()=>new Response('Just a moment…',{status:403});
  try{
    await assert.rejects(searchChessCom('Example',opening,book,new AbortController().signal),/public archive could not be reached/);
  }finally{globalThis.fetch=original;}
});

test('Chess.com opening search looks past empty and sparse rounds, deduplicates games, and resumes from the next month',async()=>{
  const original=globalThis.fetch,players:string[]=[],months:string[]=[];
  const shared={rules:'chess',url:'https://www.chess.com/game/live/123',pgn:'[WhiteElo "1500"]\n1.e4 c6 1-0'};
  globalThis.fetch=async input=>{
    const url=String(input),player=url.split('/')[5];
    if(url.endsWith('/archives')){
      players.push(player);
      return Response.json({archives:['12','11','10','09'].map(month=>url.replace('/archives',`/2026/${month}`))});
    }
    months.push(url.slice(-2));
    if(url.endsWith('/12'))return Response.json({games:[{rules:'chess',pgn:'1.e4 c6 1-0'}]});
    if(url.endsWith('/11'))return Response.json({games:player===players[0]?[shared]:[]});
    return Response.json({games:[
      shared,
      {rules:'chess',pgn:`[White "${player}"]\n1.e4 c6 1/2-1/2`,white:{rating:1640}},
      {rules:'chess',pgn:`[Black "${player}"]\n1.e4 c6 0-1`,black:{rating:1500}},
      {rules:'chess',pgn:'1.e4 c5 0-1',black:{rating:1600}},
    ]});
  };
  try{
    const opening={name:'Caro-Kann Defense',eco:'B10',path:['e2e4','c7c6']};
    const signal=new AbortController().signal;
    const visibleCounts:number[]=[];
    const result=await searchChessComOpening(opening,null,signal,undefined,(_searched,partial)=>{
      if(partial)visibleCounts.push(partial.games.length);
    });
    assert.deepEqual(result.archives.map(archive=>archive.username),players);
    assert.equal(players.length,5);
    assert.equal(result.games.length,11);
    assert.equal(visibleCounts[0],1);
    assert.equal(visibleCounts.at(-1),11);
    assert.ok(result.games.every(entry=>entry.game.moves.join(' ')==='e4 c6'));
    assert.deepEqual(months,['12','11','10'].flatMap(month=>players.map(()=>month)));
    const older=await searchChessComOpening(opening,null,signal,result);
    assert.equal(older.games.length,21);
    assert.equal(older.archives.every(archive=>archive.next===archive.months.length),true);
    assert.deepEqual(months.slice(15),players.map(()=>'09'));
  }finally{globalThis.fetch=original;}
});

test('Lichess opening results require at least one player rated 1500 or higher',async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async input=>String(input).includes('/game/export/')
    ? new Response('[White "Pat"]\n[Black "Chris"]\n1.e4 c5 1-0')
    : Response.json({topGames:[
      {id:'A1b2C3d4',white:{name:'Pat',rating:1500},black:{name:'Chris'},month:'2026-01'},
      {id:'B1b2C3d4',white:{rating:1499},black:{rating:1498}},
    ],recentGames:[
      {id:'C1b2C3d4'},
      {id:'D1b2C3d4',white:{rating:1050},black:{rating:1505}},
    ]});
  try{
    const signal=new AbortController().signal;
    const {games}=await findLichessGames({name:'Sicilian Defense',eco:'B20',path:['e2e4','c7c5']},'test',signal);
    assert.deepEqual(games.map(({id,whiteElo,blackElo})=>[id,whiteElo,blackElo]),[
      ['A1b2C3d4',1500,null],['D1b2C3d4',1050,1505],
    ]);
    assert.equal((await fetchLichessGame(games[0],null,signal)).game.whiteElo,1500);
  }finally{globalThis.fetch=original;}
});

test('Lichess continues past a sparse Queen’s Gambit Declined sample and appends older games without duplicates',async()=>{
  const original=globalThis.fetch,requests:(string|null)[]=[];
  const opening={name:"Queen's Gambit Declined",eco:'D30',path:['d2d4','d7d5','c2c4','e7e6']};
  const game=(id:number,month:string,rating=1600)=>({
    id:String(id).padStart(8,'0'),month,white:{name:`White ${id}`,rating},black:{name:`Black ${id}`,rating:1200},
  });
  globalThis.fetch=async input=>{
    const params=new URL(String(input)).searchParams,until=params.get('until');
    assert.equal(params.get('play'),opening.path.join(','));
    assert.equal(params.get('topGames'),'4');
    assert.equal(params.get('recentGames'),'4');
    requests.push(until);
    if(!until)return Response.json({topGames:[game(1,'2025-09'),game(2,'2024-08')],recentGames:[game(3,'2026-01'),game(4,'2026-01',1499)]});
    if(until==='2025-12')return Response.json({topGames:[game(1,'2025-09')],recentGames:[game(5,'2025-12'),game(6,'2025-11',1499)]});
    if(until==='2025-10')return Response.json({topGames:[game(2,'2024-08')],recentGames:[game(7,'2025-10'),game(8,'2025-10')]});
    if(until==='2025-09')return Response.json({topGames:[game(1,'2025-09')],recentGames:[game(9,'2025-09')]});
    return Response.json({topGames:[],recentGames:[]});
  };
  try{
    const signal=new AbortController().signal,progress:number[]=[];
    const first=await findLichessGames(opening,'test',signal,undefined,page=>progress.push(page.games.length));
    assert.deepEqual(progress,[3,4,6]);
    assert.deepEqual(requests,[null,'2025-12','2025-10']);
    assert.equal(first.olderUntil,'2025-09');
    const older=await findLichessGames(opening,'test',signal,first);
    assert.deepEqual(older.games.map(entry=>Number(entry.id)),[1,2,3,5,7,8,9]);
    assert.deepEqual(requests.slice(3),['2025-09','2025-08']);
    assert.equal(older.olderUntil,undefined);
  }finally{globalThis.fetch=original;}
});

test('Lichess replaces the redirect query and can omit the token expiry',async()=>{
  const redirect='http://127.0.0.1:5186/';
  const pending='chess-coach.lichess-pkce.v1';
  const session=new Map([[pending,JSON.stringify({state:'example-state',verifier:'example-verifier',redirect})]]);
  const local=new Map<string,string>();
  const globals={
    location:new URL(`${redirect}?code=example-code&state=example-state`),
    history:{state:null,replaceState:(_state:unknown,_title:string,url:string)=>assert.equal(url,'/')},
    sessionStorage:{getItem:(key:string)=>session.get(key) ?? null,removeItem:(key:string)=>session.delete(key)},
    localStorage:{getItem:(key:string)=>local.get(key) ?? null,setItem:(key:string,value:string)=>local.set(key,value)},
    fetch:async(input:RequestInfo|URL,options:RequestInit)=>{
      assert.equal(String(input),'https://lichess.org/api/token');
      const form=options.body as URLSearchParams;
      assert.equal(form.get('code'),'example-code');
      assert.equal(form.get('redirect_uri'),redirect);
      return Response.json({access_token:'example-token'});
    },
  };
  const descriptors=Object.fromEntries(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  try{
    for(const [key,value] of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true});
    assert.equal(lichessCallbackPending(),true);
    assert.equal(await finishLichessLogin(),'example-token');
    assert.equal(lichessToken(),'example-token');
    assert.equal(lichessCallbackPending(),false);
  }finally{
    for(const [key,descriptor] of Object.entries(descriptors)){
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);
      else Reflect.deleteProperty(globalThis,key);
    }
  }
});
