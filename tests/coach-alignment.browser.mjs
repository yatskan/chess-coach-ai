import {chromium,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

// A short public Italian opening produces concise text that exposes shrink/centering.
const catalog=JSON.parse(await readFile('public/opening-examples.json','utf8'));
const moves=catalog.games.find(game=>game.id==='LtaxEabX').moves.slice(0,6),key='chess-coach.practice.v1';
const root=resolve(process.env.CHESS_COACH_UI_DIST??'dist'),artifacts=resolve('test-artifacts');await mkdir(artifacts,{recursive:true});
const server=createServer(async(req,res)=>{
 try{const path=new URL(req.url,'http://localhost').pathname,file=resolve(root,`.${path==='/'?'/index.html':path}`);if(!file.startsWith(root+'/'))throw Error();
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'})[extname(file)]??'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));let browser;const errors=[];
async function aligned(page,selector){
 const elements=page.locator(selector);
 for(let index=0;index<await elements.count();index++){
 const result=await elements.nth(index).evaluate(element=>{
  const conversation=element.closest('.coach-conversation'),header=document.querySelector('.coach-heading'),composer=document.querySelector('.coach-input-row');
  const box=element.getBoundingClientRect(),transcript=conversation.getBoundingClientRect(),heading=header.getBoundingClientRect(),input=composer.getBoundingClientRect();
  return {left:box.left,width:box.width,header:heading.left,composer:input.left,transcript:transcript.left,available:conversation.clientWidth,justifyItems:getComputedStyle(conversation).justifyItems};
 });
 assert.ok(Math.abs(result.left-result.header)<2,`${selector} must align with Coach heading: ${JSON.stringify(result)}`);
 assert.ok(Math.abs(result.left-result.composer)<2,`${selector} must align with question box`);
 assert.ok(Math.abs(result.width-result.available)<2,`${selector} must use available transcript width`);
 }
}
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const [name,viewport] of [['laptop',{width:1440,height:900}],['tablet',{width:820,height:1180}],['phone',{width:390,height:844}],['small-phone',{width:320,height:720}]]){
  const context=await browser.newContext({viewport});await context.addInitScript(({key,moves})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({human:'w',strength:1200,moves}));
   localStorage.setItem('chess-coach.coach.v1','light');
  },{key,moves});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(`http://127.0.0.1:${server.address().port}`);
  const opening=page.getByRole('article',{name:'Opening coaching'}).last();await expect(opening).toBeVisible();
  const saved=await page.evaluate(key=>localStorage.getItem(key),key);
  await page.screenshot({path:`${artifacts}/coach-alignment-live-${name}.png`,fullPage:true});await aligned(page,'.opening-coach');
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('What are the opening plans?');await page.getByRole('button',{name:'Send to coach'}).click();
  await expect(page.locator('.coach-question').last()).toHaveText('What are the opening plans?');await aligned(page,'.coach-message:last-of-type');
  if(viewport.width>900){await page.getByRole('button',{name:'Focus on coach',exact:true}).click();await aligned(page,'.opening-coach');await page.getByRole('button',{name:'Show moves panel',exact:true}).click();}
  await page.getByRole('tab',{name:'Analysis',exact:true}).click();await expect(page.getByRole('article',{name:'Position coaching'})).toBeVisible();await aligned(page,'.position-coach');
  await page.screenshot({path:`${artifacts}/coach-alignment-analysis-${name}.png`,fullPage:true});
  await page.locator('.coach-heading').getByRole('button',{name:'Opening topics',exact:true}).click();
  await expect(page.getByRole('region',{name:'Opening study',exact:true})).toBeVisible();await aligned(page,'.opening-study');
  await page.screenshot({path:`${artifacts}/coach-alignment-study-${name}.png`,fullPage:true});
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),saved);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log(name,'opening, chat, analysis and opening study align with heading/composer and use full width; save unchanged');await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await new Promise(done=>server.close(done));}
