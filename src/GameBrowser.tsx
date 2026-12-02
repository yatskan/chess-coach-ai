import {useEffect,useMemo,useRef,useState} from 'react';
import {openingMatcher,openingOptions,readPgnFile,type BrowserGame,type BrowserOpening} from './browserGames';
import {fetchLichessGame,findLichessGames,finishLichessLogin,forgetLichess,searchChessCom,searchChessComOpening,LichessConnectionExpired,
  lichessCallbackPending,lichessToken,startLichessLogin,validChessComUsername,type ChessComOpeningSearch,type ChessComSearch,type LichessSearch} from './gameBrowserSources';
import type {BookData} from './openings';
import {minimumStudyRating,ratedPlayer} from './studyGames';

type Source='pgn'|'lichess'|'chesscom';
const usernameKey='chess-coach.chesscom-username.v1';
const defaultUsername=()=>{
  try{return localStorage.getItem(usernameKey) ?? '';}catch{return '';}
};
const normalizeOpening=(name:string)=>name.trim().replace(/[’']/g,'').toLowerCase();
const featuredOpenings=['Sicilian Defense','Caro-Kann Defense',"Queen's Gambit Declined",'Italian Game'];
const providers=[
  {id:'lichess',name:'Lichess',mark:'lichess.svg',description:'Rated games'},
  {id:'chesscom',name:'Chess.com',mark:'chess-com.svg',description:'Public games by opening'},
] as const;
const signingIn='Connecting to Lichess…';
const loadingLichessGame='Loading the recorded game…';
const noRatingMatches=`No matches with a player rated ${minimumStudyRating} or higher.`;

export function GameBrowser({book,onStudy}:{book:BookData|null;onStudy:(game:BrowserGame)=>void}) {
  const [returningFromLogin]=useState(lichessCallbackPending);
  const [source,setSource]=useState<Source|null>(returningFromLogin?'lichess':null);
  const [token,setToken]=useState(lichessToken);
  const [input,setInput]=useState('');
  const [pgn,setPgn]=useState<BrowserGame[]>([]);
  const [pgnSource,setPgnSource]=useState<'pgn'|'chesscom'>('pgn');
  const [file,setFile]=useState('');
  const [skipped,setSkipped]=useState(0);
  const [username,setUsername]=useState(defaultUsername);
  const [byPlayer,setByPlayer]=useState(false);
  const [chessComOpening,setChessComOpening]=useState<ChessComOpeningSearch>();
  const [chessComSearch,setChessComSearch]=useState<ChessComSearch>();
  const [lichessSearch,setLichessSearch]=useState<LichessSearch>();
  const [status,setStatus]=useState(returningFromLogin?signingIn:'');
  const [error,setError]=useState('');
  const active=useRef<AbortController|null>(null);

  useEffect(()=>{
    if(!returningFromLogin)return;
    let mounted=true;
    void finishLichessLogin().then(token=>{if(mounted)setToken(token);})
      .catch(error=>{if(mounted)setError(error.message);})
      .finally(()=>{if(mounted)setStatus('');});
    return ()=>{mounted=false;};
  },[returningFromLogin]);
  useEffect(()=>()=>active.current?.abort(),[]);

  const openings=useMemo(()=>openingOptions(book),[book]);
  const query=normalizeOpening(input);
  const suggestion=openings.find(entry=>normalizeOpening(entry.name)===query);
  const options=query
    ? [...new Set([
        ...openings.filter(entry=>normalizeOpening(entry.name).startsWith(query)),
        ...openings.filter(entry=>normalizeOpening(entry.name).includes(query)),
      ].map(entry=>entry.name))].slice(0,12)
    : featuredOpenings.filter(name=>openings.some(entry=>normalizeOpening(entry.name)===normalizeOpening(name)));
  const pgnGames=useMemo(()=>{
    if(suggestion){
      const matches=openingMatcher(suggestion,book);
      return pgn.filter(entry=>matches(entry.game.moves));
    }
    if(query)return pgn.filter(entry=>normalizeOpening(entry.opening ?? '').includes(query));
    return pgn;
  },[pgn,query,suggestion,book]);
  const canSearch=source==='lichess' ? !!token && !!suggestion :
    source==='chesscom' && (byPlayer ? validChessComUsername(username.trim()) && (!!suggestion || !query):!!suggestion);

  function chooseSource(next:Source) {
    if(status===signingIn)return;
    active.current?.abort();active.current=null;
    setSource(next);setError('');setStatus('');
    if(next==='chesscom' && source!=='chesscom')setByPlayer(false);
    if(next==='lichess' && !token)void run(signingIn,startLichessLogin,()=>{});
  }

  async function run<T>(label:string,request:(signal:AbortSignal)=>Promise<T>,complete:(value:T)=>void) {
    active.current?.abort();
    const controller=new AbortController();
    active.current=controller;
    setError('');setStatus(label);
    try {
      const value=await request(controller.signal);
      if(!controller.signal.aborted)complete(value);
    }catch(error){
      if(!controller.signal.aborted){
        if(error instanceof LichessConnectionExpired){forgetLichess();setToken(undefined);setLichessSearch(undefined);}
        setError(error instanceof TypeError ? 'Could not reach the game provider. Please try again.'
          : error instanceof Error ? error.message:'Could not load games.');
      }
    }finally{
      if(active.current===controller){active.current=null;setStatus('');}
    }
  }

  function upload(selected:File|undefined,from:'pgn'|'chesscom'){
    if(!selected)return;
    setPgn([]);setFile('');setSkipped(0);
    void run('Reading PGN…',async()=>{
      if(selected.size>2_000_000)throw Error('Choose a PGN file under 2 MB.');
      return readPgnFile(await selected.text(),book);
    },result=>{setPgnSource(from);setPgn(result.games);setSkipped(result.skipped);setFile(selected.name);});
  }

  function findGames(opening:BrowserOpening|undefined,previous?:ChessComSearch){
    if(source==='lichess' && opening)findLichessOpeningGames(opening);
    if(source==='chesscom' && !byPlayer && opening){
      findOpeningGames(opening);
    }
    if(source==='chesscom' && byPlayer){
      if(!previous)setChessComSearch(undefined);
      void run('Searching Chess.com games…',signal=>searchChessCom(username,opening,book,signal,previous,(searched,total)=>{
        if(!signal.aborted && total>0)setStatus(`Searching Chess.com games… ${searched}/${total} archive months checked`);
      }),result=>{
        setChessComSearch(result);
        try{localStorage.setItem(usernameKey,username.trim());}catch{/* The username stays available for this session. */}
      });
    }
  }

  function findLichessOpeningGames(opening:BrowserOpening,previous?:LichessSearch){
    if(!token)return;
    if(!previous)setLichessSearch(undefined);
    void run('Finding Lichess games…',signal=>findLichessGames(opening,token,signal,previous,result=>{
      if(!signal.aborted)setLichessSearch(result);
    }),setLichessSearch);
  }

  function findOpeningGames(opening:BrowserOpening,previous?:ChessComOpeningSearch){
    if(!previous)setChessComOpening(undefined);
    void run('Finding Chess.com games…',signal=>searchChessComOpening(opening,book,signal,previous,(searched,partial)=>{
      if(!signal.aborted){
        setStatus(`Searching Chess.com games… ${searched} archive months checked`);
        if(partial)setChessComOpening(partial);
      }
    }),setChessComOpening);
  }

  const showImported=pgnSource===source && pgn.length>0;
  const showOpening=source==='lichess' && !!token || source==='chesscom' || showImported;
  const displayedChessCom=chessComSearch?.username===username.trim().toLowerCase()?chessComSearch:undefined;
  const archive=source==='chesscom' && byPlayer?displayedChessCom:undefined;
  const olderOpeningGames=chessComOpening?.archives.some(item=>item.next<item.months.length);

  function gameResults(games:BrowserGame[]){
    return <ul className="browser-results">{games.map(entry=><li key={entry.game.id}><div>
      <strong>{ratedPlayer(entry.game.white,entry.game.whiteElo)} – {ratedPlayer(entry.game.black,entry.game.blackElo)}</strong>
      <small>{[entry.opening,entry.game.date,entry.game.result].filter(Boolean).join(' · ')}</small></div>
      <button type="button" className="browser-action browser-study" onClick={()=>{
        active.current?.abort();active.current=null;setStatus('');onStudy(entry);
      }}>Study <span aria-hidden="true">→</span></button>
    </li>)}</ul>;
  }
  function fileInput(from:'pgn'|'chesscom'){
    return <div className="browser-fields"><label>{from==='chesscom'?'Chess.com PGN file':'PGN file'}<input type="file"
      accept=".pgn,application/x-chess-pgn,text/plain"
      onChange={event=>{upload(event.currentTarget.files?.[0],from);event.currentTarget.value='';}}/></label>
      {pgnSource===from && file && <small>{file} · {pgn.length} {pgn.length===1?'game':'games'}{skipped>0? ` · ${skipped} skipped`:''}</small>}</div>;
  }

  return <div className="game-browser">
    <nav aria-label="Game providers" className="browser-sources">
      {providers.map(provider=><button type="button" key={provider.id} aria-label={provider.name} aria-pressed={source===provider.id}
        disabled={status===signingIn} onClick={()=>chooseSource(provider.id)}>
        <span className="browser-provider-mark"><img src={`${import.meta.env.BASE_URL}providers/${provider.mark}`} alt="" width="44" height="44"/></span>
        <span className="browser-provider-label"><strong>{provider.name}</strong><small>{provider.description}</small></span>
        <span aria-hidden="true" className="browser-provider-arrow">›</span>
      </button>)}
    </nav>
    <button type="button" className="text-button browser-pgn-action" aria-expanded={source==='pgn'} onClick={()=>chooseSource('pgn')}>Upload PGN</button>
    {source==='pgn' && fileInput('pgn')}
    {source==='lichess' && token && <div className="browser-connection">
      <small>Lichess connected</small><button type="button" className="text-button" onClick={()=>{
        chooseSource('lichess');forgetLichess();setToken(undefined);setLichessSearch(undefined);
      }}>Disconnect</button></div>}
    {showOpening && <form className="browser-fields" onSubmit={event=>{
      event.preventDefault();if(canSearch && !status)findGames(suggestion);
    }}>
      <label>{source==='pgn'?'Filter by opening':'Opening'}<input type="search" value={input}
        onChange={event=>setInput(event.target.value)} placeholder={source==='chesscom' && byPlayer?'All openings':'e.g. Sicilian Defense'} autoComplete="off"/></label>
      {source==='chesscom' && byPlayer && <label>Chess.com username<input value={username} maxLength={25}
        onChange={event=>setUsername(event.target.value)} autoComplete="username"/></label>}
      {source!=='pgn' && <button className="browser-action browser-find" disabled={!canSearch || !!status}>Find games <span aria-hidden="true">→</span></button>}
      {!suggestion && options.length>0 && (source!=='pgn' || query) && <div className={`browser-opening-shortcuts${query?' browser-opening-options':''}`}
        role="group" aria-label={query?'Matching openings':'Popular openings'}>
        {options.map(name=><button type="button" key={name} onClick={()=>setInput(name)}>{name}</button>)}
      </div>}
    </form>}
    {source==='chesscom' && <label className="browser-archive-choice"><input type="checkbox" checked={byPlayer}
      onChange={event=>{
        active.current?.abort();active.current=null;
        setError('');setStatus('');setByPlayer(event.target.checked);
      }}/> Search one player’s archive</label>}
    {error && <p className="error-notice" role="alert">{error}</p>}
    {status && <p role="status">{status}</p>}
    {source==='lichess' && lichessSearch && <>
      <h3>{lichessSearch.opening.name}</h3>
      {!lichessSearch.games.length && !status && <p>{noRatingMatches}{lichessSearch.olderUntil && ' Older games are available to search.'}</p>}
      <ul className="browser-results">{lichessSearch.games.map(game=><li key={game.id}><div>
        <strong>{ratedPlayer(game.white,game.whiteElo)} – {ratedPlayer(game.black,game.blackElo)}</strong><small>{game.date}</small></div>
        <button type="button" className="browser-action browser-study" disabled={status===loadingLichessGame} onClick={()=>void run(loadingLichessGame,
          signal=>fetchLichessGame(game,book,signal),entry=>onStudy({...entry,opening:entry.opening ?? lichessSearch.opening.name}))}>Study <span aria-hidden="true">→</span></button>
      </li>)}</ul>
      {lichessSearch.olderUntil && <button type="button" className="browser-action browser-more" disabled={!!status}
        onClick={()=>findLichessOpeningGames(lichessSearch.opening,lichessSearch)}>Search older games <span aria-hidden="true">↓</span></button>}
    </>}
    {source==='chesscom' && !byPlayer && chessComOpening && <>
      <h3>{chessComOpening.opening.name}</h3>
      <p>{[`${chessComOpening.games.length} ${chessComOpening.games.length===1?'match':'matches'} · ${chessComOpening.checked} games checked in featured archives`,
        chessComOpening.archives.filter(item=>item.next>0).map(item=>item.username).join(', ')].filter(Boolean).join(' · ')}</p>
      {!chessComOpening.games.length && !status && <p>{noRatingMatches}{olderOpeningGames && ' Older games are available to search.'}</p>}
      {gameResults(chessComOpening.games)}
      {olderOpeningGames && <button type="button" className="browser-action browser-more" disabled={!!status}
        onClick={()=>findOpeningGames(chessComOpening.opening,chessComOpening)}>Search older games <span aria-hidden="true">↓</span></button>}
    </>}
    {archive && <>
      <h3>{archive.opening?.name ?? 'All openings'}</h3>
      {archive.checked>0 && <p>Searched {archive.checked} completed games.{archive.skipped>0 ? ` ${archive.skipped} unreadable records skipped.`:''}</p>}
      {!status && !archive.games.length && <p>{archive.checked
        ? noRatingMatches+(archive.next<archive.months.length ? ' Older games are available to search.':'')
        : archive.next<archive.months.length ? 'No completed standard games in the archive months checked so far. Older months are still available.'
        : archive.skipped ? 'Chess.com returned records that could not be read. Try importing a downloaded PGN.'
        : `Chess.com’s public archive has no completed standard games for ${archive.username}.`}</p>}
      {gameResults(archive.games)}
      {archive.next<archive.months.length && <button type="button" className="browser-action browser-more" disabled={!!status}
        onClick={()=>findGames(archive.opening,archive)}>Search more games <span aria-hidden="true">↓</span></button>}
    </>}
    {showImported && <>
      {source==='chesscom' && <h3>Imported games</h3>}
      {!pgnGames.length && <p>No imported games match this opening.</p>}
      {gameResults(pgnGames)}
    </>}
    {source==='chesscom' && <section className="browser-chesscom-import" aria-label="Chess.com PGN">
      <details open={showImported || undefined}><summary>Import a Chess.com PGN</summary>
        <p><a href="https://support.chess.com/en/articles/8705305-how-do-i-get-a-pgn-of-my-game" target="_blank" rel="noreferrer">How to download PGN from Chess.com</a></p>
        {fileInput('chesscom')}
      </details>
      <small>Chess Coach is independent of Chess.com.</small>
    </section>}
  </div>;
}
