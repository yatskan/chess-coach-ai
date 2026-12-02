import {chromium,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {Chess} from 'chess.js';
import assert from 'node:assert/strict';
const catalog=JSON.parse(await readFile('public/opening-examples.json','utf8'));
// Public game by default; reported games are loaded only from external temporary fixtures.
const moves=process.env.CHESS_FEED_MOVES?JSON.parse(await readFile(process.env.CHESS_FEED_MOVES,'utf8')):catalog.games.find(game=>game.id==='d9myRMmz').moves.slice(0,12);
const key='chess-coach.practice.v1',root=resolve('dist'),artifacts=resolve('test-artifacts');await mkdir(artifacts,{recursive:true});
const fen=path=>{const c=new Chess();path.forEach(move=>c.move(move));return c.fen();};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname,file=resolve(root,`.${path==='/'?'/index.html':path}`);if(!file.startsWith(root+'/'))throw Error();res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'})[extname(file)]??'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));let browser;const errors=[];
try{browser=await chromium.launch({channel:'chrome',headless:true});for(const [name,viewport]of [['laptop',{width:1440,height:1000}],['phone',{width:390,height:844}],['small-phone',{width:320,height:720}]]){
 const context=await browser.newContext({viewport});await context.addInitScript(({moves,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({human:'w',strength:1200,moves}));localStorage.setItem('chess-coach.coach.v1','light');},{moves,key});
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(`http://127.0.0.1:${server.address().port}`);
 const feed=page.locator('.coach-game-timeline'),rows=feed.locator('.coach-half-move'),input=page.getByRole('textbox',{name:'Ask the coach'}),panel=page.locator('.coach-conversation');
 await expect(rows.first()).toBeVisible();
 assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.ply))),await rows.evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.ply)).sort((a,b)=>a-b)));
 await expect(rows.locator('.coach-automatic-note,.coach-move-questions').first()).toBeVisible();
 const saved=await page.evaluate(key=>localStorage.getItem(key),key),target=feed.locator('.coach-half-move[data-ply="6"]');
 await target.locator('.coach-timeline-move').click();await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(moves.slice(0,6)));await expect(target.locator('.coach-timeline-move')).toHaveAttribute('aria-current','step');
 const question='what are some ideas for me here?';await input.fill(question);await input.press('Enter');
 const answer=target.locator('.coach-timeline-answer').last();await expect(answer.locator('.coach-question')).toHaveText(question);await expect(answer).toHaveAttribute('data-position-ply','6');await expect(answer.locator('p').last()).toBeVisible();
 const answerText=await answer.locator('p').allTextContents();await page.evaluate(()=>window.__feedAnswer=document.querySelector('.coach-timeline-answer'));
 await page.getByRole('button',{name:'Return to game',exact:true}).click();await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(moves));assert.deepEqual(await answer.locator('p').allTextContents(),answerText);assert.ok(await page.evaluate(()=>window.__feedAnswer===document.querySelector('.coach-timeline-answer')));
 await expect(answer.locator('p').last()).toBeVisible();await expect(page.locator('.coach-past-answer')).toHaveCount(0);await expect(panel).not.toContainText('Past position');await expect(panel).not.toContainText('Earlier answer');
 const order=await page.evaluate(()=>{const q=document.querySelector('.coach-timeline-answer'),row6=document.querySelector('.coach-half-move[data-ply="6"]'),later=[...document.querySelectorAll('.coach-half-move')].find(row=>Number(row.dataset.ply)>6);return row6.contains(q)&&(!later||!!(q.compareDocumentPosition(later)&Node.DOCUMENT_POSITION_FOLLOWING));});assert.ok(order,'question and full answer stay inside the original move before the following move');
 await input.fill('what are the plans for me here?');await input.press('Enter');const latest=feed.locator('.coach-half-move[data-ply="12"] .coach-timeline-answer').last();await expect(latest.locator('.coach-question')).toHaveText('what are the plans for me here?');await expect(target.locator('.coach-timeline-answer')).toHaveCount(1);
 await target.scrollIntoViewIfNeeded();await page.screenshot({path:`${artifacts}/coach-feed-history-${name}.png`,fullPage:true});await feed.locator('.coach-half-move[data-ply="12"]').scrollIntoViewIfNeeded();await page.screenshot({path:`${artifacts}/coach-feed-latest-${name}.png`,fullPage:true});
 await page.locator('.coach-heading').getByRole('button',{name:'Opening topics',exact:true}).click();await expect(page.getByRole('region',{name:'Opening study',exact:true})).toBeVisible();await expect(feed).toHaveCount(0);await expect(page.locator('.coach-question')).toHaveCount(0);
 await page.getByRole('navigation',{name:'Study navigation'}).getByRole('button',{name:'Back to game',exact:true}).click();await expect(target.locator('.coach-question')).toHaveText(question);await expect(latest.locator('.coach-question')).toHaveText('what are the plans for me here?');assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),saved);
 await feed.locator('.coach-half-move[data-ply="6"] .coach-timeline-move').click();await page.keyboard.press('ArrowRight');const active=feed.locator('.coach-half-move[data-ply="7"] .coach-timeline-move');if(await active.count())await expect(active).toBeFocused();else await expect(panel).toBeFocused();await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(moves.slice(0,7)));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));console.log(name,'chronological move feed, inline complete Q&A, stable history, independent board selection, scoped study return and unchanged game passed');await context.close();
 }assert.deepEqual(errors,[]);}finally{await browser?.close();await new Promise(done=>server.close(done));}
