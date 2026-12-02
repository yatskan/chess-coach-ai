import {chromium,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {Chess} from 'chess.js';
import assert from 'node:assert/strict';
const catalog=JSON.parse(await readFile('public/opening-examples.json','utf8')),moves=catalog.games.find(game=>game.id==='LtaxEabX').moves.slice(0,24),key='chess-coach.practice.v1';
const root=resolve('dist'),artifacts=resolve('test-artifacts');await mkdir(artifacts,{recursive:true});
const fen=path=>{const c=new Chess();path.forEach(move=>c.move(move));return c.fen();};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname,file=resolve(root,`.${path==='/'?'/index.html':path}`);if(!file.startsWith(root+'/'))throw Error();res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'})[extname(file)]??'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));let browser;const errors=[];
try{browser=await chromium.launch({channel:'chrome',headless:true});for(const [name,viewport]of [['laptop',{width:1440,height:1000}],['phone',{width:390,height:844}],['small-phone',{width:320,height:720}]]){
 const context=await browser.newContext({viewport});await context.addInitScript(({moves,key})=>{
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({human:'w',strength:1200,moves}));localStorage.setItem('chess-coach.coach.v1','light');
  // Hold analysis searches in this presentation fixture so later quiet moves stay ungraded.
  // UCI setup remains real; no fabricated score or assessment is emitted.
  const NativeWorker=window.Worker;window.Worker=class extends NativeWorker{constructor(url,options){super(url,options);this.role=new URL(String(url),location.href).searchParams.get('role');}postMessage(message,...args){if(this.role==='analysis'&&typeof message==='string'&&message.startsWith('go '))return;return super.postMessage(message,...args);}};
 },{moves,key});
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(`http://127.0.0.1:${server.address().port}`);
 await expect(page.locator('.coach-heading').getByRole('button',{name:'Opening topics',exact:true})).toBeEnabled();const saved=await page.evaluate(key=>localStorage.getItem(key),key);
 const group=page.getByRole('region',{name:'Move 10 coaching',exact:true});
 await expect(group).toHaveCount(0);
 await expect(page.getByRole('button',{name:`View position after 10... ${moves[19]}`,exact:true,includeHidden:true})).toHaveCount(1);
 for(let index=0;index<4;index++)await page.getByRole('button',{name:'Previous move',exact:true}).click();
 await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(moves.slice(0,20)));
 const input=page.getByRole('textbox',{name:'Ask the coach'});await input.fill('what are some ideas here?');await input.press('Enter');
 const black=group.locator('[data-ply="20"]');await expect(group.locator('.coach-half-move')).toHaveCount(1);
 await expect(black.locator('.coach-question')).toHaveText('what are some ideas here?');
 await expect(black.locator('.coach-timeline-answer p').last()).toBeVisible();
 await expect(black.locator('.coach-timeline-move')).toHaveAttribute('aria-current','step');
 await expect(page.getByRole('region',{name:'Move 11 coaching',exact:true})).toHaveCount(0);
 await group.scrollIntoViewIfNeeded();await page.screenshot({path:`${artifacts}/coach-without-quiet-moves-${name}.png`,fullPage:true});
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),saved);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.evaluate(({key,moves})=>localStorage.setItem(key,JSON.stringify({human:'b',strength:1200,moves:moves.slice(0,23)})),{key,moves});await page.reload();
 await expect(page.getByRole('region',{name:'Move 12 coaching',exact:true})).toHaveCount(0);
 console.log(name,'quiet moves stay in history, a question gets its own move, and navigation preserves the game');await context.close();
 }assert.deepEqual(errors,[]);}finally{await browser?.close();await new Promise(done=>server.close(done));}
