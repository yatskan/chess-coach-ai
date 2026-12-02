import {chromium,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {Chess} from 'chess.js';
import assert from 'node:assert/strict';

// Public Italian source-game route; learner PGNs are never stored in this fixture.
const catalog=JSON.parse(await readFile('public/opening-examples.json','utf8'));
const moves=catalog.games.find(game=>game.id==='LtaxEabX').moves.slice(0,6);
const savedKey='chess-coach.practice.v1',modeKey='chess-coach.coach.v1';
const root=resolve('dist'),artifacts=resolve('test-artifacts');await mkdir(artifacts,{recursive:true});
const fen=moves=>{const board=new Chess();moves.forEach(move=>board.move(move));return board.fen();};
const server=createServer(async(req,res)=>{
 try{const path=new URL(req.url,'http://localhost').pathname,file=resolve(root,`.${path==='/'?'/index.html':path}`);if(!file.startsWith(root+'/'))throw Error();
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml'})[extname(file)]??'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));let browser;const errors=[];
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const [name,viewport] of [['laptop',{width:1440,height:900}],['reference',{width:1080,height:690}],['phone',{width:390,height:844}],['small-phone',{width:320,height:720}]]){
  const context=await browser.newContext({viewport,isMobile:viewport.width<620,hasTouch:viewport.width<620}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(`http://127.0.0.1:${server.address().port}`);
  const settings=page.getByRole('dialog',{name:'Settings',exact:true}),header=page.getByRole('banner'),coach=page.locator('.coach-heading');
  await expect(settings).toBeVisible();await expect(settings.getByRole('heading',{name:'Settings',exact:true})).toHaveCount(1);
  await expect(settings.getByRole('button',{name:'Done',exact:true})).toHaveCount(0);await expect(settings.getByText('Game setup',{exact:true})).toHaveCount(0);
  await expect(settings.getByText('Play as',{exact:true})).toHaveCount(0);await expect(settings.getByRole('button',{name:'Piece style',exact:true})).toHaveCount(0);
  await expect(settings.getByRole('combobox')).toHaveCount(0);
  assert.ok(await settings.getByRole('switch',{name:'Eval bar'}).evaluate(el=>el.getBoundingClientRect().width>=44));
  assert.ok(await settings.getByText('Move annotations',{exact:true}).evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=15));
  const large=settings.getByRole('radiogroup',{name:'Coach involvement'});
  for(const label of ['Off','Light','Detailed'])assert.ok(await large.getByRole('radio',{name:label,exact:true}).evaluate(el=>el.getBoundingClientRect().height>=44));
  await large.getByRole('radio',{name:'Detailed',exact:true}).click();await expect(large.getByRole('radio',{name:'Detailed',exact:true})).toHaveAttribute('aria-checked','true');
  await page.screenshot({path:`${artifacts}/settings-new-${name}.png`,fullPage:true});
  const play=settings.getByRole('button',{name:'Play',exact:true});assert.ok((await play.boundingBox()).width<=160);
  await play.click();await expect(settings).toBeHidden();await expect(coach.getByRole('radio',{name:'Detailed',exact:true})).toHaveAttribute('aria-checked','true');
  const saved=await page.evaluate(key=>localStorage.getItem(key),savedKey);
  await expect(header.locator('.header-game-summary')).toHaveCount(0);
  const pieces=header.getByRole('button',{name:'Piece style',exact:true}),colors=header.getByRole('button',{name:'Board colors',exact:true});
  const palette=header.getByRole('group',{name:'Board colors',exact:true}),styles=header.getByRole('group',{name:'Piece style',exact:true});
  await pieces.click();
  await expect(styles.getByRole('button')).toHaveCount(6);
  await styles.getByRole('button',{name:'Chessnut',exact:true}).click();
  await expect(page.locator('.board img.piece-chessnut')).toHaveCount(32);
  await expect.poll(()=>page.locator('.board img').evaluateAll(images=>images.every(image=>image.complete&&image.naturalWidth>0))).toBe(true);
  await colors.click();
  await expect(palette.getByRole('button')).toHaveCount(6);
  await palette.getByRole('button',{name:'Fjord',exact:true}).focus();
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
  await expect(colors).toBeFocused();
  await colors.click();
  await palette.getByRole('button',{name:'Fjord',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-theme','fjord');
  await expect(page.locator('.board .square.light').first()).toHaveCSS('background-color','rgb(222, 235, 238)');
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),savedKey),saved);
  const group=coach.getByRole('radiogroup',{name:'Coach involvement'}),off=group.getByRole('radio',{name:'Off',exact:true});
  await off.click();await off.focus();const before=await page.locator('.board').getAttribute('data-fen');
  await page.keyboard.press('ArrowRight');await expect(group.getByRole('radio',{name:'Light',exact:true})).toBeFocused();
  await page.keyboard.press('ArrowDown');await expect(group.getByRole('radio',{name:'Detailed',exact:true})).toBeFocused();
  await page.keyboard.press('ArrowRight');await expect(off).toBeFocused();await page.keyboard.press('End');await page.keyboard.press('Home');
  await expect(off).toHaveAttribute('aria-checked','true');assert.equal(await page.locator('.board').getAttribute('data-fen'),before);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),modeKey),'none');
  const setupButton=header.getByRole('button',{name:'Game settings',exact:true});await setupButton.click();await expect(settings).toBeVisible();
  await expect(settings.getByRole('button',{name:'Play',exact:true})).toHaveCount(0);await expect(large.getByRole('radio',{name:'Off',exact:true})).toHaveAttribute('aria-checked','true');
  await large.getByRole('radio',{name:'Light',exact:true}).click();await page.screenshot({path:`${artifacts}/settings-running-${name}.png`,fullPage:true});
  await settings.getByRole('button',{name:'Close settings',exact:true}).click();await expect(settings).toBeHidden();await expect(setupButton).toBeFocused();
  await expect(group.getByRole('radio',{name:'Light',exact:true})).toHaveAttribute('aria-checked','true');
  await page.reload();await expect(settings).toBeHidden();await expect(page.locator('.board img.piece-chessnut')).toHaveCount(32);await expect(page.locator('.board')).toHaveAttribute('data-theme','fjord');
  await expect(group.getByRole('radio',{name:'Light',exact:true})).toHaveAttribute('aria-checked','true');
  const restored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),savedKey),original=JSON.parse(saved);
  for(const field of ['moves','human','strength'])assert.deepEqual(restored[field],original[field]);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page overflow');
  await page.screenshot({path:`${artifacts}/settings-header-${name}.png`,fullPage:true});
  // Revisit successive legal public-game positions with the side to move as learner.
  for(let ply=2;ply<=6;ply++){
   const path=moves.slice(0,ply);await page.evaluate(({key,path,ply})=>localStorage.setItem(key,JSON.stringify({human:ply%2?'b':'w',strength:1200,moves:path})),{key:savedKey,path,ply});
   await page.reload();await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(path));
   const panel=page.getByRole('article',{name:'Opening coaching'}).last();await expect(panel).toBeVisible();
   const text=await panel.locator('p').allTextContents(),narrative=text.join(' ');assert.doesNotMatch(narrative,/This position belongs/);
   if(ply===2)assert.match(narrative,/We have an Open Game/);
   if(ply===3)assert.match(narrative,/And with Nf3, we move into/);
   if(ply===4){assert.match(narrative,/answers the attack on e5/);assert.doesNotMatch(narrative,/King’s Knight Opening/);}
   if(ply===5)assert.match(narrative,/With Bc4, we now have/);
   if(ply===6){assert.match(narrative,/Bc5 develops/);assert.doesNotMatch(narrative,/Italian Game/);}
   assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves.length,savedKey),ply);
  }
  // With real history available, mode arrows must still leave the board untouched.
  await group.getByRole('radio',{name:'Detailed',exact:true}).click();await group.getByRole('radio',{name:'Detailed',exact:true}).focus();
  await page.keyboard.press('ArrowLeft');await expect(group.getByRole('radio',{name:'Light',exact:true})).toBeFocused();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',fen(moves));
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves,savedKey),moves);
  await page.screenshot({path:`${artifacts}/opening-conversation-${name}.png`,fullPage:true});
  console.log(name,'settings, graphic controls, keyboard, persistence, style preview and opening progression passed');await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await new Promise(done=>server.close(done));}
