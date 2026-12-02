import {preview} from 'vite';
import {chromium,expect} from '@playwright/test';
import {Chess} from 'chess.js';
import assert from 'node:assert/strict';
const key='chess-coach.practice.v1';
const cases=[
 {moves:['d4','Nf6','c4','e6','Nc3','Bb4','e3','O-O','Bd3','d5'],square:'d5',captures:/cxd5/,reply:/exd5|Nxd5|Qxd5/,before:/empty/,width:1440},
 {moves:['e4','e5','Qh5','Nc6','Bc4','g6','Qf3','Nf6'],square:'f7',captures:/Bxf7\+/,reply:/Kxf7/,before:null,width:390},
 {moves:['g4','e5','f3','Qh4#'],reason:true,width:1440},
];
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
const url='http://127.0.0.1:'+server.httpServer.address().port;
let browser;
try {
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const {moves,square,captures,reply,before,reason,width} of cases){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<620,hasTouch:width<620});
  await context.addInitScript(({moves,key})=>{localStorage.setItem(key,JSON.stringify({human:'w',strength:1600,moves}));localStorage.setItem('chess-coach.coach.v1','none');},{moves,key});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  const saved=await page.evaluate(key=>localStorage.getItem(key),key);
  const board=new Chess();for(const san of moves)board.move(san);
  const box=page.getByRole('textbox',{name:'Ask the coach'});
  async function ask(question,{model=true}={}){
   const pending=model ? page.waitForResponse(response=>response.url().endsWith('/api/local-coach'),{timeout:30000}):null;
   await box.fill(question);await box.press('Enter');
   const article=page.locator('.coach-message[data-position-ply]').filter({has:page.locator('.coach-question').filter({hasText:question})}).last();
   const target=article.locator('[data-coach-source]');
   if(!pending){await expect(target).toBeVisible();return {target,article};}
   const response=await pending;
   const body=await response.json().catch(()=>null),input=response.request().postDataJSON();
   assert.equal(response.status(),200);assert.ok(Array.isArray(body.segments));
   const text=body.segments.map(({transition,fact})=>[transition.trim(),input.facts[fact]].filter(Boolean).join(' ')).join(' ');
   await expect(target).toHaveText(text);
   return {text,input,article,target};
  }
  if(reason) {
   const reasonTurn=await ask('Why was my last move a blunder?');
   assert.equal(reasonTurn.input.topic,'reason');
   assert.match(reasonTurn.input.position,/After 2.f3/);
   assert.match(reasonTurn.text,/mating attack|checkmate/);
   assert.ok(reasonTurn.input.facts.some(fact=>fact.includes('Qh4#')));
  } else {
   const question='What is defending '+square+' now?';
   const first=await ask(question);
   assert.equal(first.input.topic,'position');assert.equal(first.input.previous,undefined);
   assert.match(first.input.position,new RegExp(moves.at(-1)));
   assert.match(first.text,new RegExp(square));assert.match(first.text,/defends|defend|king|knight/);
   assert.doesNotMatch(first.text,captures);
   const second=await ask('Could I take it anyway?');
   assert.equal(second.input.followUp,true);assert.equal(second.input.position,first.input.position);
   assert.deepEqual(second.input.previous,{topic:'position',question,subject:question,answer:first.text});
   assert.match(second.text,captures);assert.match(second.text,reply);
   await expect(page.locator('.board')).toHaveAttribute('data-fen',board.fen());
   if(before){
    const plan=await ask('At this point, what are some good plans for White?');
    assert.equal(plan.input.topic,'plan');assert.equal(plan.input.previous,undefined);
    assert.match(plan.text,/pawn on d5.*pawn on e6/);
    await page.getByRole('button',{name:'Previous move',exact:true}).click();
    board.undo();
    const changed=await ask('What is on '+square+' on the board?');
    assert.equal(changed.input.previous,undefined);assert.equal(changed.input.followUp,false);
    assert.notEqual(changed.input.position,first.input.position);
    assert.match(changed.text,before);
    await expect(page.locator('.board')).toHaveAttribute('data-fen',board.fen());
    await page.route('**/api/local-coach',route=>route.fulfill({status:503,body:'{}'}));
    const failed=page.waitForResponse(response=>response.url().endsWith('/api/local-coach') && response.status()===503);
    const fallback=await ask('Which pieces attack '+square+'?',{model:false});
    await failed;
    await expect(fallback.target).toHaveAttribute('data-coach-source','structured');
    await expect(fallback.target).toContainText('attacks '+square);
   }
  }
  await expect(page.locator('.board')).toHaveAttribute('data-fen',board.fen());
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),saved);
  assert.deepEqual(errors,[]);await context.close();
  console.log(width,'scoped local conversation and saved-game checks passed');
 }
} finally {await browser?.close();server.httpServer.closeAllConnections();await new Promise((resolve,reject)=>server.httpServer.close(error=>error?reject(error):resolve()));}
