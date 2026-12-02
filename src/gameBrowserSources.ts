import {chessComGameSource,openingMatcher,parseBrowserGame,readArchiveGame,type BrowserGame,type BrowserOpening} from './browserGames';
import type {BookData} from './openings';
import {chessComArchivePath,chessComUsernamePattern} from './chessComArchivePath';
import {gameRating,hasStudyRating,minimumStudyRating} from './studyGames';

const oauthClient='chess-coach-local-study';
const pendingKey='chess-coach.lichess-pkce.v1';
const tokenKey='chess-coach.lichess-explorer.v1';
const lichess='https://lichess.org';
const chessCom='https://api.chess.com/pub/player';

interface LichessToken {token:string;expires:number|null}
interface PendingLogin {state:string;verifier:string;redirect:string}
function base64url(bytes:Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

export function lichessToken():string|undefined {
  try {
    const saved=JSON.parse(localStorage.getItem(tokenKey) ?? 'null') as LichessToken|null;
    return saved && (saved.expires===null || saved.expires>Date.now()) && typeof saved.token==='string' ? saved.token:undefined;
  }catch{return;}
}

export function forgetLichess() {
  try{localStorage.removeItem(tokenKey);}catch{/* Browser storage might be disabled. */}
}

export function lichessCallbackPending() {
  const params=new URLSearchParams(location.search);
  if(params.get('lichess_callback')==='1')return true;
  if(!params.has('state') || !(params.has('code') || params.has('error')))return false;
  try{return sessionStorage.getItem(pendingKey)!==null;}catch{return false;}
}

export async function startLichessLogin() {
  if(!crypto.subtle)throw Error('Use the local app address or HTTPS to connect Lichess.');
  const verifier=base64url(crypto.getRandomValues(new Uint8Array(32)));
  const state=base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  const redirect=new URL(location.pathname,location.origin);
  const request:PendingLogin={verifier,state,redirect:redirect.href};
  sessionStorage.setItem(pendingKey,JSON.stringify(request));
  const params=new URLSearchParams({response_type:'code',client_id:oauthClient,redirect_uri:request.redirect,
    code_challenge_method:'S256',code_challenge:challenge,state});
  location.assign(`${lichess}/oauth?${params}`);
}

let loginCompletion:Promise<string|undefined>|undefined;
export function finishLichessLogin(){
  return loginCompletion ??= completeLogin();
}
async function completeLogin():Promise<string|undefined> {
  if(!lichessCallbackPending())return;
  const callback=new URLSearchParams(location.search);
  const params=new URLSearchParams(callback);
  for(const key of ['lichess_callback','code','state','error','error_description'])params.delete(key);
  history.replaceState(history.state,'',`${location.pathname}${params.size?`?${params}`:''}${location.hash}`);
  // The authorization response is consumed once, even after refreshing the page.
  const pending=JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null') as PendingLogin|null;
  sessionStorage.removeItem(pendingKey);
  return exchangeCode(pending,callback);
}

async function exchangeCode(pending:PendingLogin|null,callback:URLSearchParams){
  if(!pending || callback.get('state')!==pending.state)throw Error('Lichess sign-in expired. Please connect again.');
  const code=callback.get('code');
  if(!code)throw Error('Lichess sign-in was canceled.');
  const response=await publicFetch(`${lichess}/api/token`,{method:'POST',body:new URLSearchParams({
    grant_type:'authorization_code',code,client_id:oauthClient,code_verifier:pending.verifier,redirect_uri:pending.redirect,
  })});
  const {access_token,expires_in}=await response.json();
  if(typeof access_token!=='string' || !access_token || (expires_in!=null &&
    (typeof expires_in!=='number' || !Number.isFinite(expires_in) || expires_in<=0)))
    throw Error('Lichess returned an invalid sign-in response.');
  try {
    localStorage.setItem(tokenKey,JSON.stringify({token:access_token,expires:expires_in==null ? null:Date.now()+expires_in*1000}));
  }catch{/* Keep this connection available in the open app even if storage is disabled. */}
  return access_token;
}

class ProviderError extends Error {
  constructor(readonly status:number){super(`The game provider returned ${status}.`);}
}
export class LichessConnectionExpired extends Error {
  constructor(){super('Lichess needs you to reconnect. Select the Lichess tile to sign in again.');}
}
async function publicFetch(url:string,options:RequestInit={}) {
  const timeout=AbortSignal.timeout(20_000);
  const response=await fetch(url,{...options,credentials:'omit',redirect:'error',
    signal:options.signal ? AbortSignal.any([timeout,options.signal]):timeout});
  return checkProviderResponse(response);
}

function checkProviderResponse(response:Response) {
  if(response.status===429)throw Error('The game provider is busy. Wait a minute before trying again.');
  if(!response.ok)throw new ProviderError(response.status);
  return response;
}

export interface LichessGame {id:string;white:string;black:string;date:string;whiteElo:number|null;blackElo:number|null}
export interface LichessSearch {opening:BrowserOpening;games:LichessGame[];olderUntil?:string}
interface LichessExplorerGame {
  id:string;white?:{name?:string;rating?:number};black?:{name?:string;rating?:number};month?:string;year?:number;
}
const validMonth=(value:string)=>/^\d{4}-(?:0[1-9]|1[0-2])$/.test(value);
const lichessPageSize=12;
const lichessRequestsPerPage=3;

function earlierLichessMonth(records:readonly (LichessExplorerGame|null)[],until?:string):string|undefined {
  const oldest=records.flatMap(game=>typeof game?.month==='string' && validMonth(game.month) &&
    (!until || game.month<=until) ? [game.month]:[]).sort()[0];
  if(!oldest || oldest<='1952-01')return;
  const date=new Date(`${oldest}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth()-1);
  return date.toISOString().slice(0,7);
}

async function lichessBatch(opening:BrowserOpening,token:string,signal:AbortSignal,until?:string){
  const search=new URLSearchParams({variant:'standard',play:opening.path.join(','),moves:'0',recentGames:'4',topGames:'4'});
  if(until)search.set('until',until);
  const response=await publicFetch(`https://explorer.lichess.org/lichess?${search}`,{headers:{Authorization:`Bearer ${token}`},signal})
    .catch(error=>{
      if(error instanceof ProviderError && [401,403].includes(error.status))throw new LichessConnectionExpired();
      throw error;
    });
  return await response.json() as {topGames?:(LichessExplorerGame|null)[];recentGames?:(LichessExplorerGame|null)[]};
}

export async function findLichessGames(opening:BrowserOpening,token:string,signal:AbortSignal,
  previous?:LichessSearch,onProgress?:(result:LichessSearch)=>void):Promise<LichessSearch>{
  const saved=previous?.opening.name===opening.name && previous.opening.path.join()===opening.path.join() ? previous:undefined;
  const games=new Map((saved?.games ?? []).map(game=>[game.id,game]));
  let olderUntil=saved?.olderUntil;
  if(saved && !olderUntil)return saved;
  const initialSize=games.size;
  const result=():LichessSearch=>({opening,games:[...games.values()],olderUntil});
  // The explorer returns samples. Page by month before applying the exact per-player rating rule.
  for(let request=0;request<lichessRequestsPerPage;request++){
    const {topGames=[],recentGames=[]}=await lichessBatch(opening,token,signal,olderUntil);
    for(const game of [...topGames,...recentGames]){
      if(!game || typeof game.id!=='string' || !/^[a-zA-Z0-9]{8}$/.test(game.id))continue;
      const candidate={id:game.id,white:game.white?.name ?? 'White',black:game.black?.name ?? 'Black',
        whiteElo:gameRating(game.white?.rating),blackElo:gameRating(game.black?.rating),
        date:game.month ?? (game.year ? String(game.year):'')};
      if(hasStudyRating(candidate) && !games.has(game.id))games.set(game.id,candidate);
    }
    olderUntil=earlierLichessMonth(recentGames.length ? recentGames:topGames,olderUntil);
    if(games.size)onProgress?.(result());
    if(!olderUntil || games.size-initialSize>=lichessPageSize)break;
  }
  return result();
}

export async function fetchLichessGame(summary:LichessGame,book:BookData|null,signal:AbortSignal){
  const {id}=summary;
  if(!/^[a-zA-Z0-9]{8}$/.test(id))throw Error('Invalid Lichess game.');
  const response=await publicFetch(`${lichess}/game/export/${id}?clocks=false&evals=false&opening=true`,
    {headers:{Accept:'application/x-chess-pgn'},signal});
  const entry=parseBrowserGame(await response.text(),`lichess-${id}`,`${lichess}/${id}`,book);
  if(entry.game.result==='*')throw Error('Choose a completed Lichess game.');
  const game={...entry.game,whiteElo:entry.game.whiteElo ?? summary.whiteElo,blackElo:entry.game.blackElo ?? summary.blackElo};
  if(!hasStudyRating(game))throw Error(`The game record needs at least one player rated ${minimumStudyRating} or higher.`);
  return {...entry,game};
}

export const validChessComUsername=(value:string)=>chessComUsernamePattern.test(value);
async function chessComFetch(username:string,path:string,signal:AbortSignal) {
  if(!validChessComUsername(username))throw Error('Enter a valid Chess.com username.');
  try{
    const base=import.meta.env?.BASE_URL;
    if(base){
      const local=await fetch(`${base}${chessComArchivePath}/${username}/${path}`,{
        headers:{'X-Chess-Coach':'1'},credentials:'omit',redirect:'error',
        signal:AbortSignal.any([signal,AbortSignal.timeout(20_000)]),
      });
      if(local.headers.get('X-Chess-Coach-Archive')==='1')return checkProviderResponse(local);
      await local.body?.cancel();
    }
    return await publicFetch(`${chessCom}/${username}/games/${path}`,{signal});
  }
  catch(error){
    if(signal.aborted)throw error;
    if(error instanceof ProviderError && error.status===404)throw Error('Chess.com could not find this player or archive.');
    if(error instanceof TypeError || error instanceof ProviderError && [401,403,502].includes(error.status))
      throw Error('Chess.com’s public archive could not be reached. You can browse a downloaded Chess.com PGN here.');
    throw error;
  }
}

async function chessComMonths(username:string,signal:AbortSignal){
  const response=await chessComFetch(username,'archives',signal);
  const {archives}=await response.json() as {archives:string[]};
  if(!Array.isArray(archives) || archives.some(url=>typeof url!=='string'))throw Error('Chess.com returned an invalid archive list.');
  const months=archives.map(url=>url.slice(-7).replace('/','-')).filter(validMonth);
  if(archives.length && !months.length)throw Error('Chess.com returned an unrecognized archive list.');
  return [...new Set(months)].sort().reverse();
}

async function chessComGames(username:string,month:string,matches:(moves:readonly string[])=>boolean,book:BookData|null,signal:AbortSignal){
  if(!validMonth(month))throw Error('Choose a month from the archive.');
  const response=await chessComFetch(username,month.replace('-','/'),signal);
  const {games:records}=await response.json() as {games:{
    uuid?:string;url?:string;pgn?:string;rules?:string;white?:{rating?:number};black?:{rating?:number};
  }[]};
  if(!Array.isArray(records))throw Error('Chess.com returned an invalid game list.');
  const games:BrowserGame[]=[];
  let checked=0,skipped=0;
  for(const [index,entry] of records.entries()){
    if(entry?.rules && entry.rules!=='chess')continue;
    if(typeof entry?.pgn!=='string'){skipped++;continue;}
    try {
      const parsed=readArchiveGame(entry.pgn,`chesscom-${entry.uuid ?? `${username}-${month}-${index}`}`,chessComGameSource(entry.url),book,matches,
        {whiteElo:gameRating(entry.white?.rating),blackElo:gameRating(entry.black?.rating)});
      if(parsed.completed)checked++;
      if(parsed.game)games.push(parsed.game);
    }catch{skipped++;}
  }
  return {games,checked,skipped};
}

export interface ChessComSearch {username:string;opening?:BrowserOpening;months:string[];next:number;games:BrowserGame[];checked:number;skipped:number}
export async function searchChessCom(username:string,opening:BrowserOpening|undefined,book:BookData|null,signal:AbortSignal,
  previous?:ChessComSearch,onProgress?:(searched:number,total:number)=>void):Promise<ChessComSearch> {
  const player=username.trim().toLowerCase();
  const continuing=previous?.username===player && previous.opening?.name===opening?.name;
  const months=continuing ? previous.months:await chessComMonths(player,signal);
  const start=continuing ? previous.next:0;
  const games=new Map((continuing ? previous.games:[]).map(game=>[game.game.id,game]));
  const matches=opening ? openingMatcher(opening,book):()=>true;
  const initialMatches=games.size,started=Date.now();
  let next=start,checked=continuing ? previous.checked:0,skipped=continuing ? previous.skipped:0;
  // Keep requests serial. Empty or nonmatching months should not use up the initial page of games.
  onProgress?.(next,months.length);
  while(next<months.length){
    const batch=await chessComGames(player,months[next],matches,book,signal);
    checked+=batch.checked;skipped+=batch.skipped;
    for(const game of batch.games)games.set(game.game.id,game);
    next++;
    onProgress?.(next,months.length);
    const added=games.size-initialMatches;
    if(added>=15 || (added>0 && next-start>=6) || Date.now()-started>=20_000)break;
  }
  return {username:player,opening,months,next,games:[...games.values()],checked,skipped};
}

const featuredChessComPlayers=['hikaru','witty_alien','gothamchess','hansen','imrosen'];
const featuredPageSize=8;
const featuredSearchBudgetMs=30_000;
interface OpeningArchive {username:string;months:string[];next:number}
export interface ChessComOpeningSearch {
  opening:BrowserOpening;
  archives:OpeningArchive[];
  games:BrowserGame[];
  checked:number;
}

export async function searchChessComOpening(opening:BrowserOpening,book:BookData|null,signal:AbortSignal,
  previous?:ChessComOpeningSearch,onProgress?:(searched:number,partial?:ChessComOpeningSearch)=>void):Promise<ChessComOpeningSearch>{
  const saved=previous?.opening.name===opening.name ? previous:undefined;
  const archives=saved?.archives.map(archive=>({...archive})) ?? [];
  let failure:unknown;
  if(!saved)for(const username of featuredChessComPlayers){
    try{archives.push({username,months:await chessComMonths(username,signal),next:0});}
    catch(error){
      if(signal.aborted)throw error;
      failure??=error;
    }
  }
  if(!archives.length && failure)throw failure;

  const matches=openingMatcher(opening,book);
  const games=new Map((saved?.games ?? []).map(entry=>[entry.game.source || entry.game.id,entry]));
  const initialMatches=games.size,started=Date.now(),failed=new Set<string>();
  let checked=saved?.checked ?? 0,scanned=0;
  const snapshot=():ChessComOpeningSearch=>({opening,archives:archives.map(item=>({...item})),games:[...games.values()],checked});
  // Check one month per archive in each pass, continuing until there are enough games to choose from.
  function remaining(){
    return archives.filter(archive=>archive.next<archive.months.length && !failed.has(archive.username))
      .sort((a,b)=>a.next-b.next);
  }
  let round=remaining();
  while(round.length){
    for(const archive of round){
      try{
        const batch=await chessComGames(archive.username,archive.months[archive.next],matches,book,signal);
        archive.next++;
        checked+=batch.checked;
        let added=0;
        for(const entry of batch.games){
          const key=entry.game.source || entry.game.id;
          if(games.has(key))continue;
          games.set(key,entry);
          if(++added===featuredPageSize)break;
        }
        onProgress?.(++scanned,games.size ? snapshot():undefined);
      }catch(error){
        if(signal.aborted)throw error;
        failed.add(archive.username);
        failure??=error;
      }
      if(Date.now()-started>=featuredSearchBudgetMs)break;
    }
    if(games.size-initialMatches>=featuredPageSize || Date.now()-started>=featuredSearchBudgetMs)break;
    round=remaining();
  }
  if(!scanned && failure && !saved?.games.length)throw failure;
  return snapshot();
}
