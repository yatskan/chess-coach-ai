import {chromium,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {Chess} from 'chess.js';
import assert from 'node:assert/strict';

// Published source-game opening only; no learner PGN enters committed checks.
const catalog=JSON.parse(await readFile('public/opening-examples.json','utf8'));
const published=catalog.games.find(game=>game.id==='d9myRMmz');
const moves=published.moves.slice(0,4),savedKey='chess-coach.practice.v1';
const root=resolve('dist'),artifacts=resolve('test-artifacts');await mkdir(artifacts,{recursive:true});
const fen=moves=>{const board=new Chess();moves.forEach(move=>board.move(move));return board.fen();};
const server=createServer(async(req,res)=>{
 try{const p=new URL(req.url,'http://localhost').pathname,file=resolve(root,`.${p==='/'?'/index.html':p}`);if(!file.startsWith(root+'/'))throw Error();
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'})[extname(file)]??'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));let browser;const errors=[];
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const [name,viewport]of [['laptop',{width:1440,height:1100}],['phone',{width:390,height:844}]]){
  const context=await browser.newContext({viewport,isMobile:name==='phone',hasTouch:name==='phone'});
  await context.addInitScript(({moves,key})=>{localStorage.setItem(key,JSON.stringify({human:'w',strength:1200,moves}));localStorage.setItem('chess-coach.coach.v1','none');},{moves,key:savedKey});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.getByRole('tab',{name:'Analysis',exact:true}).click();
  const saved=await page.evaluate(key=>localStorage.getItem(key),savedKey),position=page.getByRole('article',{name:'Position coaching',exact:true});
  await expect(position).not.toContainText('Let’s take a closer look at the opening');await expect(position.locator('.opening-position-context,.opening-study-links,.opening-topic-options')).toHaveCount(0);
  const main=page.locator('.coach-heading').getByRole('button',{name:'Opening topics',exact:true});await expect(main).toBeEnabled();await expect(main.locator('.opening-mark svg')).toBeVisible();await expect(page.getByRole('button',{name:'Opening topics',exact:true})).toHaveCount(1);
  await page.screenshot({path:`${artifacts}/opening-context-polish-${name}.png`,fullPage:true});await main.click();
  const opening=page.getByRole('region',{name:'Opening study',exact:true}),select=opening.getByRole('combobox',{name:'Variation',exact:true});
  const history=await opening.locator('.opening-history').innerText();assert.match(history,/Scachs/);
  const options=await select.locator('option').evaluateAll(nodes=>nodes.map(node=>({id:node.value,name:node.textContent}))),stories=new Set();
  for(const option of options.filter(option=>option.id!=='main')){
   await select.selectOption(option.id);await expect(opening.locator('.opening-history')).not.toHaveText(history);const story=await opening.locator('.opening-history').innerText();assert.ok(!stories.has(story));stories.add(story);assert.doesNotMatch(story,/Scachs d’amor|Anand used it against Kasparov/);
   await select.focus();const focus=await select.evaluate(el=>({outline:getComputedStyle(el).outlineWidth,shadow:getComputedStyle(el).boxShadow,border:getComputedStyle(el).borderTopWidth}));await expect(select).toHaveCSS('outline-style','none');assert.equal(focus.shadow,'none');assert.equal(focus.border,'1px');
  }
  await select.selectOption('modern');await expect(opening.locator('.opening-history')).toContainText('Modern Variation');
  const input=page.getByRole('textbox',{name:'Ask the coach'});await input.fill('What is the history of this variation?');await input.press('Enter');await expect(page.locator('.coach-message').last()).toContainText('postpones the recapture');await expect(page.locator('.coach-message').last()).not.toContainText('Scachs');
  const route=catalog.routes.find(route=>route.family==='Scandinavian Defense'&&route.id==='modern'),buttons=opening.locator('.coach-variation button');
  await buttons.nth(2).click();const coach=page.locator('.coach-conversation'),before=await coach.evaluate(el=>el.scrollTop),pageTop=await page.evaluate(()=>scrollY);
  await page.keyboard.press('ArrowRight');await expect(buttons.nth(3)).toBeFocused();await expect(buttons.nth(3)).toHaveAttribute('aria-current','step');await expect(buttons.nth(2)).not.toBeFocused();await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(route.line.slice(0,4)));assert.ok(Math.abs(await coach.evaluate(el=>el.scrollTop)-before)<=1);assert.ok(Math.abs(await page.evaluate(()=>scrollY)-pageTop)<=1);
  assert.equal(await buttons.nth(2).evaluate(el=>el.matches(':focus-visible')),false);
  await buttons.nth(4).click();const clicked=await page.locator('.board').getAttribute('data-fen');await page.keyboard.press('ArrowLeft');await expect(buttons.nth(3)).toBeFocused();await page.keyboard.press('ArrowRight');await expect(buttons.nth(4)).toBeFocused();await expect(page.locator('.board')).toHaveAttribute('data-fen',clicked);await expect(opening.locator('.coach-variation button[aria-current="step"]')).toHaveCount(1);
  for(let index=0;index<5;index++)await page.keyboard.press('ArrowLeft');await expect(page.locator('.board')).toHaveAttribute('data-fen',fen([]));await page.keyboard.press('ArrowRight');await expect(buttons.first()).toBeFocused();await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(route.line.slice(0,1)));await buttons.nth(4).click();
  const more=opening.getByRole('button',{name:'Show 10 full moves',exact:true}),study=opening.getByRole('button',{name:'Study this game',exact:true}),control=opening.getByRole('button',{name:'Next move',exact:true});
  const normalFont=await control.evaluate(el=>getComputedStyle(el).fontSize);
  for(const action of [more,study]){const style=await action.evaluate(el=>({font:getComputedStyle(el).fontSize,background:getComputedStyle(el).backgroundColor,border:getComputedStyle(el).borderTopWidth}));assert.equal(style.font,normalFont);assert.equal(style.background,'rgba(0, 0, 0, 0)');assert.equal(style.border,'1px');}
  await more.scrollIntoViewIfNeeded();await page.screenshot({path:`${artifacts}/opening-actions-polish-${name}.png`,fullPage:true});await study.scrollIntoViewIfNeeded();await page.screenshot({path:`${artifacts}/opening-game-action-polish-${name}.png`,fullPage:true});
  await more.click();await expect(buttons).toHaveCount(20);await expect(opening.getByRole('button',{name:'Show 10 more moves',exact:true})).toHaveClass(/study-action/);
  await select.focus();await page.screenshot({path:`${artifacts}/opening-select-polish-${name}.png`,fullPage:true});await study.click();
  const game=page.getByRole('region',{name:'Example game study',exact:true}),gameButtons=game.locator('.coach-variation button');await gameButtons.nth(2).click();await page.keyboard.press('ArrowRight');await expect(gameButtons.nth(3)).toBeFocused();await expect(gameButtons.nth(2)).not.toBeFocused();await expect(game.locator('.coach-variation button[aria-current="step"]')).toHaveCount(1);
  if(name==='phone'){await page.getByRole('navigation',{name:'Learning panels'}).getByRole('button',{name:'Moves',exact:true}).click();const timeline=page.locator('.history-scroll button.history-move');await timeline.nth(4).click();await page.keyboard.press('ArrowRight');await expect(timeline.nth(5)).toBeFocused();await expect(timeline.nth(4)).not.toBeFocused();}
  else{await page.getByRole('button',{name:'Show moves panel',exact:true}).click();const table=page.locator('.history-scroll button.history-move');await table.nth(4).click();await page.keyboard.press('ArrowRight');await expect(table.nth(5)).toBeFocused();await expect(table.nth(4)).not.toBeFocused();}
  if(name==='phone')await page.getByRole('navigation',{name:'Learning panels'}).getByRole('button',{name:'Coach',exact:true}).click();await page.getByRole('navigation',{name:'Study navigation'}).getByRole('button',{name:'Back to analysis',exact:true}).click();await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(moves));assert.equal(await page.evaluate(key=>localStorage.getItem(key),savedKey),saved);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));console.log(name,'single opening menu, separate study, variation-specific stories, contained dropdown focus, keyboard/mouse parity, scroll and button styling passed');await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await new Promise(done=>server.close(done));}
