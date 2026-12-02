import {chromium,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {Chess} from 'chess.js';
import assert from 'node:assert/strict';
const catalog=JSON.parse(await readFile('public/opening-examples.json','utf8'));
const line=catalog.games.find(game=>game.id==='LtaxEabX').moves,key='chess-coach.practice.v1';
const fen=moves=>{const c=new Chess();moves.forEach(move=>c.move(move));return c.fen();};
const root=resolve('dist'),artifacts=resolve('test-artifacts');await mkdir(artifacts,{recursive:true});
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname,file=resolve(root,`.${path==='/'?'/index.html':path}`);if(!file.startsWith(root+'/'))throw Error();res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'})[extname(file)]??'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));let browser;const errors=[];
// Deterministic opponent fixture only. Analysis remains the real Stockfish worker.
const opponent=`let position='';onmessage=event=>{const command=event.data;if(command==='uci'){postMessage('option name UCI_Elo type spin default 1320 min 1320 max 3190');postMessage('uciok');}else if(command==='isready')postMessage('readyok');else if(command.startsWith('position '))position=command;else if(command.startsWith('go ')){const count=(position.split(' moves ')[1]??'').trim().split(/\\s+/).length;postMessage('bestmove '+(count===5?'f8c5':count===6?'c2c3':'g8f6'));}};`;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const [name,viewport] of [['laptop',{width:1440,height:900}],['phone',{width:390,height:844}]])for(const human of ['w','b']){
  const context=await browser.newContext({viewport});await context.route('**/engine/stockfish-19-single.js?role=opponent',route=>route.fulfill({contentType:'text/javascript',body:opponent}));
  await context.addInitScript(({key,moves,human})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({human,strength:1200,moves}));localStorage.setItem('chess-coach.coach.v1','light');
   window.__holdAnalysis=true;
   const NativeWorker=window.Worker;window.Worker=class extends NativeWorker{
    constructor(url,options){super(url,options);this.role=new URL(String(url),location.href).searchParams.get('role');}
    postMessage(message,...args){if(this.role==='analysis'&&window.__holdAnalysis&&typeof message==='string'&&message.startsWith('go ')){window.__releaseAnalysis=()=>{window.__holdAnalysis=false;super.postMessage(message,...args);};return;}if(this.role==='opponent'&&typeof message==='string'&&message.startsWith('go ')){this.releaseOpponent=()=>{window.__releaseOpponent=null;super.postMessage(message,...args);};window.__releaseOpponent=this.releaseOpponent;return;}return super.postMessage(message,...args);}
    terminate(){if(this.releaseOpponent&&window.__releaseOpponent===this.releaseOpponent)window.__releaseOpponent=null;return super.terminate();}
   };
  },{key,moves:line.slice(0,human==='w'?4:5),human});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(`http://127.0.0.1:${server.address().port}`);
  const move=async(from,to)=>{await page.locator(`[data-square="${from}"]`).click();await page.locator(`[data-square="${to}"]`).click();};
  if(human==='w')await move('f1','c4');
  const pair=page.getByRole('region',{name:'Move 3 coaching',exact:true}),white=pair.getByRole('article',{name:'White move 3',exact:true});
  await expect(white).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>typeof window.__releaseAnalysis)).toBe('function');
  await page.evaluate(()=>window.__releaseAnalysis());
  await expect(white).toBeVisible({timeout:30000});await expect(pair.locator('.coach-half-move')).toHaveCount(1);
  const text=await white.locator('.opening-coach>p').allTextContents();await expect(pair.locator('.opening-topic-options')).toHaveCount(0);
  const question=page.getByRole('textbox',{name:'Ask the coach'});await question.fill('what are some ideas here?');await question.press('Enter');
  const answer=page.locator('.coach-message[data-position-ply="5"]').filter({has:page.locator('.coach-question')}).last();await expect(answer.locator('.coach-answer-heading')).toContainText('After 3.Bc4 · Black to move');const answerText=await answer.locator('p').allTextContents();
  await page.evaluate(()=>{window.__retainedWhite=document.querySelector('[data-ply="5"]');const panel=document.querySelector('.coach-conversation');panel.scrollTop=0;});
  const scroll=await page.locator('.coach-conversation').evaluate(el=>el.scrollTop);
  if(human==='w'){await expect.poll(()=>page.evaluate(()=>typeof window.__releaseOpponent)).toBe('function');await page.evaluate(()=>window.__releaseOpponent());}
  else await move('f8','c5');
  await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(line.slice(0,6)));await expect(pair.locator('.coach-half-move')).toHaveCount(2,{timeout:30000});
  const black=pair.getByRole('article',{name:'Black move 3',exact:true});await expect(black).toContainText('Bc5 develops');
  await expect(answer.locator('.coach-answer-heading')).toContainText('After 3.Bc4 · Black to move');assert.deepEqual(await answer.locator('p').allTextContents(),answerText);
  assert.deepEqual(await white.locator('.opening-coach>p').allTextContents(),text);assert.ok(await page.evaluate(()=>window.__retainedWhite===document.querySelector('[data-ply="5"]')),'White entry survives the reply');
  assert.ok(Math.abs(await page.locator('.coach-conversation').evaluate(el=>el.scrollTop)-scroll)<=1,'reply does not jump to Black or the bottom');
  const saved=await page.evaluate(key=>localStorage.getItem(key),key);
  // One header action opens a separate conversation and returns to the exact game.
  const menu=page.locator('.coach-heading').getByRole('button',{name:'Opening topics',exact:true});await expect(menu).toBeEnabled();await menu.click();await expect(page.getByRole('region',{name:'Opening study',exact:true})).toBeVisible();
  await expect(page.locator('.coach-half-move')).toHaveCount(0);await page.getByRole('navigation',{name:'Study navigation'}).getByRole('button',{name:'Back to game',exact:true}).click();await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(line.slice(0,6)));
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),saved);
  await page.locator('.coach-conversation').evaluate(el=>el.scrollTop=0);await page.screenshot({path:`${artifacts}/paired-comments-${name}-${human}.png`,fullPage:true});
  if(human==='w')await move('c2','c3');else{await expect.poll(()=>page.evaluate(()=>typeof window.__releaseOpponent)).toBe('function');await page.evaluate(()=>window.__releaseOpponent());}
  const next=page.getByRole('region',{name:'Move 4 coaching',exact:true});await expect(next).toBeVisible({timeout:30000});await expect(next.locator('[data-ply="7"]')).toHaveCount(1);await expect(next.locator('[data-ply="6"]')).toHaveCount(0);
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves,key),line.slice(0,7));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));console.log(name,human,'pair retained, single opening menu, reply preserves scroll, opening return preserves game, next full move is correct');await context.close();
 }
 const offline=await browser.newContext({viewport:{width:1440,height:900}});
 await offline.route('**/engine/stockfish-19-single.js?role=analysis',route=>route.abort());
 await offline.addInitScript(({key,moves})=>{
  localStorage.setItem(key,JSON.stringify({human:'b',strength:1200,moves}));
  localStorage.setItem('chess-coach.coach.v1','heavy');
 },{key,moves:line.slice(0,5)});
 const page=await offline.newPage();
 await page.goto(`http://127.0.0.1:${server.address().port}`);
 await expect(page.locator('.coach-half-move')).toHaveCount(5,{timeout:30000});
 await expect(page.locator('.coach-half-move[data-ply="5"]')).toContainText('Italian Game');
 await offline.close();
 console.log('Detailed coaching retains factual opening notes when analysis is unavailable');
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await new Promise(done=>server.close(done));}
