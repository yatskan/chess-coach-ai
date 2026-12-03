import { chromium, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';

// A short-lived static fixture on an OS-assigned port, never the user's dev server.
const root = resolve('dist');
const artifacts = resolve('test-artifacts');
await mkdir(artifacts, { recursive: true });
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!file.startsWith(`${root}/`)) { response.writeHead(403).end(); return; }
    const bytes = await readFile(file);
    response.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' })[extname(file)] ?? 'application/octet-stream');
    response.end(bytes);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}`;
let browser;
const errors = [];
function openingFen(moves) { const board = new Chess(); moves.forEach(move=>board.move(move)); return board.fen(); }
const savedKey = 'chess-coach.practice.v1';
async function ensureSettings(page){const dialog=page.getByRole('dialog',{name:'Settings',exact:true});if(!await dialog.isVisible())await page.getByRole('button',{name:'Game settings',exact:true}).click();return dialog;}
async function closeSettings(page){const dialog=page.getByRole('dialog',{name:'Settings',exact:true});if(await dialog.isVisible())await dialog.getByRole('button',{name:'Close settings',exact:true}).click();}
async function displayPreference(page,name,checked){const dialog=await ensureSettings(page);await dialog.getByRole('switch',{name,exact:true}).setChecked(checked);await closeSettings(page);}
async function showMovePanel(page){const panels=page.getByRole('navigation',{name:'Learning panels'});if(await panels.isVisible())await panels.getByRole('button',{name:'Moves',exact:true}).click();else{const show=page.getByRole('button',{name:'Show moves panel',exact:true});if(await show.isVisible())await show.click();}}
async function selectPieces(page,value){
  await closeSettings(page);
  const trigger=page.getByRole('banner').getByRole('button',{name:'Piece style',exact:true});
  await trigger.click();
  await page.getByRole('group',{name:'Piece style',exact:true}).getByRole('button',{name:value,exact:true}).click();
  await expect(page.locator('.board .piece-'+value.toLowerCase()).first()).toBeVisible();
}
async function selectCoach(page,mode){await page.locator('.coach-heading').getByRole('radiogroup',{name:'Coach involvement'}).getByRole('radio',{name:{none:'Off',light:'Light',heavy:'Detailed'}[mode],exact:true}).click();}
async function checkBoardAlignment(page){await closeSettings(page);const board=await page.locator('.board-frame').boundingBox(),coach=await page.locator('.coach-pane').boundingBox();assert.ok(board&&coach);if((page.viewportSize()?.width??0)>900){assert.ok(Math.abs(board.y-coach.y)<=2,'Coach and board align');const moves=await page.locator('.history-card').boundingBox();assert.ok(moves.y>=coach.y+coach.height,'Moves are below coach');}else assert.ok(coach.y>=board.y+board.height,'Coach follows board on mobile/tablet');await expect(page.locator('.workspace .setup-card')).toHaveCount(0);await expect(page.locator('.board-controls')).toHaveCount(1);}

try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  await context.addInitScript(() => {
    window.__boardMismatches = [];
    window.__engineCommands = [];
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url, options) { super(url, options); this.role = new URL(String(url), location.href).searchParams.get('role'); }
      postMessage(message, ...rest) {
        if (typeof message === 'string' && /^(setoption|go)/.test(message)) window.__engineCommands.push({ role: this.role, message });
        return super.postMessage(message, ...rest);
      }
    };
    new MutationObserver(() => {
      const board = document.querySelector('.board[data-fen]');
      if (!board || board.querySelectorAll('[data-square]').length !== 64) return;
      const placement = board.dataset.fen.split(' ')[0];
      const expected = new Map();
      placement.split('/').forEach((rank, row) => {
        let file = 0;
        for (const char of rank) {
          if (/\d/.test(char)) file += Number(char);
          else { expected.set(`${'abcdefgh'[file++]}${8-row}`, `${char === char.toUpperCase() ? 'w' : 'b'}${char.toLowerCase()}`); }
        }
      });
      for (const square of board.querySelectorAll('[data-square]')) {
        const rendered = [...square.querySelectorAll('[data-piece]')].map(piece => piece.dataset.piece);
        const piece = expected.get(square.dataset.square);
        if (rendered.length !== (piece ? 1 : 0) || (piece && rendered[0] !== piece)) {
          window.__boardMismatches.push({ square: square.dataset.square, expected: piece, rendered });
          console.error('BOARD_RENDER_MISMATCH');
        }
      }
    }).observe(document, { childList: true, attributes: true, subtree: true });
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.text() === 'BOARD_RENDER_MISMATCH') errors.push(message.text()); });
  await page.goto(url);
  await expect(page.locator('.board .piece-classic')).toHaveCount(32);
  await expect(page.getByRole('banner').getByRole('button', { name: 'Piece style', exact: true })).toHaveCount(1);
  await checkBoardAlignment(page);
  await expect(page.getByRole('region', { name: 'Coach', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Ask the coach' })).toBeDisabled();
  await expect(page.locator('.eval-bar')).toHaveAttribute('data-state', 'ready', { timeout: 20000 });
  await page.screenshot({ path: `${artifacts}/laptop-setup.png`, fullPage: true });
  await selectPieces(page, 'Simple');
  await expect(page.locator('.board .piece-simple')).toHaveCount(32);
  await page.screenshot({ path: `${artifacts}/laptop-simple-pieces.png`, fullPage: true });
  await selectPieces(page, 'Classic');
  await expect(page.locator('.board .piece-classic')).toHaveCount(32);
  await ensureSettings(page);
  await page.getByLabel('Difficulty', { exact: true }).fill('500');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const square = name => page.getByRole('button', { name: new RegExp(`^${name},`) });
  await square('e2').click();
  await expect(square('e4')).toHaveAccessibleName(/legal destination/);
  await square('e4').click();
  await expect(page.getByText('Your turn', { exact: true })).toBeVisible({ timeout: 10000 });
  assert.match(await page.locator('tbody td').first().textContent(), /^e4/);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export PGN', exact: true }).click()]);
  const exported = new Chess(); exported.loadPgn(await readFile(await download.path(), 'utf8'));
  assert.equal(exported.history()[0], 'e4');
  await expect(page.getByRole('combobox', { name: 'Board orientation' })).toHaveCount(0);
  const saved = await page.evaluate(key => localStorage.getItem(key), savedKey);
  assert.equal(JSON.parse(saved).moves.length, 2);
  await page.reload();
  assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves.length, savedKey), 2);
  await selectPieces(page, 'Simple');
  await page.reload();
  await ensureSettings(page);
  await expect(page.locator('.board .piece-simple')).toHaveCount(32);
  await closeSettings(page);
  assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves.length, savedKey), 2);
  await selectPieces(page, 'Classic');
  await page.getByRole('button', { name: 'Take back' }).click();
  await expect(page.getByText('No moves yet.')).toBeVisible();
  // Keyboard move input uses the same legal move path as touch and mouse.
  await square('e2').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await expect(square('e3')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'New game', exact: true }).click();
  await page.waitForTimeout(1000);
  await expect(page.getByText('No moves yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  assert.equal(await page.evaluate(key => localStorage.getItem(key), savedKey), null);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('chess-coach.archive.v1')).length), 1);

  // A missing worker must yield a recoverable error, without losing the game.
  await context.route('**/engine/stockfish-19-single.js?role=opponent', route => route.abort());
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await square('e2').click(); await square('e4').click();
  await expect(page.getByRole('button', { name: 'Retry move' })).toBeVisible({ timeout: 12000 });
  assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves, savedKey), ['e4']);
  await context.unroute('**/engine/stockfish-19-single.js?role=opponent');
  await page.getByRole('button', { name: 'Retry move' }).click();
  await expect(page.getByText('Your turn', { exact: true })).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: `${artifacts}/laptop-play.png`, fullPage: true });

  // Real Stockfish evidence, two capture strips and independent display preferences.
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify({ human: 'w', strength: 500,
    moves: ['e4', 'd5', 'exd5', 'Qxd5'] })), savedKey);
  await page.reload();
  await expect(page.getByRole('group', { name: 'You captured pieces', exact: true }).getByRole('img')).toHaveCount(1);
  await expect(page.getByRole('group', { name: 'Computer captured pieces', exact: true }).getByRole('img')).toHaveCount(1);
  const frame = await page.locator('.board-frame').boundingBox();
  const topCaptures = await page.locator('.computer-captures').boundingBox();
  const bottomCaptures = await page.locator('.user-captures').boundingBox();
  assert.ok(topCaptures.y + topCaptures.height <= frame.y);
  assert.ok(bottomCaptures.y >= frame.y + frame.height);
  await expect(page.locator('.eval-bar')).toHaveAttribute('data-state', 'ready', { timeout: 20000 });
  await page.screenshot({ path: `${artifacts}/captures-and-evaluation.png`, fullPage: true });
  const recordedBeforeToggle = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves, savedKey);
  await displayPreference(page, 'Eval bar', false);
  await expect(page.locator('.eval-bar')).toHaveCount(0);
  await displayPreference(page, 'Move annotations', false);
  await page.reload();
  await ensureSettings(page);
  await expect(page.getByRole('switch', { name: 'Eval bar', exact: true })).not.toBeChecked();
  await expect(page.getByRole('switch', { name: 'Move annotations', exact: true })).not.toBeChecked();
  await closeSettings(page);
  assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves, savedKey), recordedBeforeToggle);
  await displayPreference(page, 'Eval bar', true);
  await displayPreference(page, 'Move annotations', true);

  // Black at the bottom, White-perspective negative mate, and an engine-backed ?? for g4.
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify({ human: 'b', strength: 500,
    moves: ['f3', 'e5', 'g4'] })), savedKey);
  await page.reload();
  assert.equal(await page.locator('.board .square').first().getAttribute('aria-label'), 'h1, White rook');
  await expect(page.locator('.eval-bar')).toHaveAccessibleName(/White evaluation −M/ , { timeout: 20000 });
  await expect(page.locator('.move-annotation.blunder')).toHaveText('??', { timeout: 30000 });
  await expect(page.locator('.history-card tbody tr').nth(1).locator('td').first().locator('.history-book')).toHaveCount(0);
  await page.screenshot({ path: `${artifacts}/annotations.png`, fullPage: true });
  await displayPreference(page, 'Move annotations', false);
  await expect(page.locator('.move-annotation')).toHaveCount(0);
  await expect(page.locator('.history-annotation')).toHaveCount(0);
  await displayPreference(page, 'Move annotations', true);
  await expect(page.locator('.move-annotation.blunder')).toHaveText('??', { timeout: 30000 });
  await square('d8').click(); await square('h4').click();
  await expect(page.locator('.eval-value')).toHaveText('−M0', { timeout: 10000 });
  await expect(page.locator('[data-square="h4"] .book-annotation')).toBeVisible();
  await expect(page.locator('[data-square="h4"] .move-annotation.best')).toHaveCount(0);
  await expect(page.locator('.history-card tbody tr').last().locator('.history-book')).toHaveCount(1);
  await page.getByRole('button', { name: 'Take back', exact: true }).click();
  await expect(page.locator('.eval-bar')).toHaveAccessibleName(/White evaluation −M1/, { timeout: 20000 });
  await expect(page.locator('.move-annotation.blunder')).toHaveText('??', { timeout: 30000 });

  // An unbooked best move keeps the white star inside a fixed green circle.
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({human:'b',strength:500,moves:['f3','e5','a3','a6','g4']})),savedKey);
  await page.reload();
  await square('d8').click(); await square('h4').click();
  const compactStar = page.locator('[data-square="h4"] .move-annotation.best');
  await expect(compactStar).toHaveText('★',{timeout:30000});
  assert.deepEqual(await compactStar.evaluate(el=>{const s=getComputedStyle(el);return [s.width,s.height,s.backgroundColor,s.borderTopWidth,s.fontSize];}),['20px','20px','rgb(39, 130, 70)','0px','14px']);
  await page.screenshot({path:`${artifacts}/compact-best-star.png`,fullPage:true});

  // A missed mate uses a red circle and larger white cross, distinct from ? mistakes.
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({human:'w',strength:500,moves:['f3','e5','g4','Nc6']})),savedKey);
  await page.reload();
  const missedMate = page.locator('[data-square="c6"] .move-annotation.miss');
  await expect(missedMate).toHaveText('×',{timeout:30000});
  assert.deepEqual(await missedMate.evaluate(el=>{const s=getComputedStyle(el);return [s.width,s.height,s.backgroundColor,s.color,s.fontSize,s.borderRadius];}),['20px','20px','rgb(217, 71, 64)','rgb(255, 255, 255)','20px','50%']);
  await expect(page.locator('.history-annotation.miss')).toHaveText('×');
  await page.screenshot({path:`${artifacts}/missed-mate-circle.png`,fullPage:true});

  // Missing analysis assets show an unavailable bar; the game remains playable.
  await context.route('**/engine/stockfish-19-single.js?role=analysis', route => route.abort());
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify({ human: 'w', strength: 500, moves: [] })), savedKey);
  await page.reload();
  await expect(page.locator('.eval-bar')).toHaveAttribute('data-state', 'error', { timeout: 20000 });
  await expect(page.locator('.eval-value')).toHaveText('—');
  await square('e2').click(); await square('e4').click();
  await expect(page.getByText('Your turn', { exact: true })).toBeVisible({ timeout: 10000 });
  await context.unroute('**/engine/stockfish-19-single.js?role=analysis');

  // UI promotion selector must apply the chosen underpromotion.
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify({ human: 'w', strength: 500,
    moves: ['a4', 'h5', 'a5', 'h4', 'a6', 'h3', 'axb7', 'hxg2'] })), savedKey);
  await page.reload();
  await square('b7').click(); await square('a8').click();
  await expect(page.getByRole('dialog', { name: 'Choose your promotion' })).toBeVisible();
  await page.getByRole('button', { name: 'Knight', exact: true }).click();
  await expect(square('a8')).toHaveAccessibleName(/White knight/);
  assert.match(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves[8], savedKey), /=N/);

  // Laptop integrity audit: all rendered pieces versus FEN and legal saved history after every turn.
  await page.evaluate(key => {
    localStorage.setItem(key, JSON.stringify({ human: 'w', strength: 2500, moves: [] }));
    localStorage.setItem('chess-coach.display.v1', JSON.stringify({eval:true,annotations:false}));
  }, savedKey);
  await page.reload();
  async function assertSavedBoard() {
    await expect.poll(async () => {
      const state = await page.evaluate(key => ({ saved: localStorage.getItem(key), fen: document.querySelector('.board').dataset.fen }), savedKey);
      const replayed = new Chess(); for (const move of JSON.parse(state.saved).moves) replayed.move(move);
      return replayed.fen() === state.fen;
    }).toBe(true);
    assert.deepEqual(await page.evaluate(() => window.__boardMismatches), [], 'Every rendered piece matches the board FEN');
  }
  const opening = ['e4','Nf3','Bc4','d3','Nc3','O-O'];
  for (let turn = 0; turn < 12; turn++) {
    await assertSavedBoard();
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), savedKey);
    const oracle = new Chess(); saved.moves.forEach(move => oracle.move(move));
    if (oracle.isGameOver()) break;
    assert.equal(oracle.turn(), 'w');
    const legal = oracle.moves({verbose:true});
    const move = legal.find(move => move.san === opening[turn]) ?? legal.find(move => move.captured) ?? legal[(turn * 7 + 3) % legal.length];
    await square(move.from).click(); await square(move.to).click();
    if (move.promotion) await page.getByRole('dialog').getByRole('button', { name: 'Queen', exact: true }).click();
    await assertSavedBoard();
    await selectPieces(page, turn % 2 ? 'Classic' : 'Simple');
    await assertSavedBoard();
    await expect.poll(async () => {
      const moves = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves, savedKey);
      const current = new Chess(); moves.forEach(move => current.move(move));
      return current.isGameOver() || moves.length >= saved.moves.length + 2;
    }, {timeout:15000}).toBe(true);
    await assertSavedBoard();
  }
  const commands = await page.evaluate(() => window.__engineCommands);
  assert.ok(commands.some(item => item.role === 'opponent' && item.message === 'setoption name UCI_Elo value 2500'));
  assert.ok(commands.some(item => item.role === 'opponent' && item.message === 'setoption name UCI_LimitStrength value true'));
  assert.ok(commands.some(item => item.role === 'analysis' && item.message === 'setoption name UCI_LimitStrength value false'));
  assert.ok(!commands.some(item => item.role === 'analysis' && /UCI_Elo/.test(item.message)));
  await page.screenshot({path:`${artifacts}/laptop-integrity.png`,fullPage:true});
  // Both-side tactical sanity: a 2500-target opponent finds elementary mate in one.
  for (const fixture of [
    {human:'w', moves:['f3','e5','g4'], mate:'Qh4#'},
    {human:'b', moves:['e4','e5','Bc4','Nc6','Qh5','Nf6'], mate:'Qxf7#'},
  ]) {
    await page.evaluate(({key,fixture}) => {localStorage.setItem(key, JSON.stringify({...fixture,strength:2500}));localStorage.setItem('chess-coach.display.v1',JSON.stringify({eval:true,annotations:true}));}, {key:savedKey,fixture});
    await page.reload();
    await expect.poll(async () => (await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves, savedKey)).at(-1), {timeout:15000}).toBe(fixture.mate);
    await assertSavedBoard();

    if(fixture.mate==='Qh4#') {
      await expect(page.locator('[data-square="g4"] .move-annotation.blunder')).toHaveText('??',{timeout:30000});
      const hintMessage=page.locator('.coach-message').filter({hasText:'Blunder (??)'}).last();
      await hintMessage.locator('[data-coach-action="demonstrate"]').click();
      const hintGuide=page.getByRole('article',{name:'Coach demonstration',exact:true});
      await expect(hintGuide.locator('.continuation-status')).toHaveText('Continuation checked',{timeout:180000});
      await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(['f3','e5','g4']));
      await expect(hintGuide).toContainText('Step 0 of 1');
      await expect(hintGuide).toContainText('g4 lets the computer force mate');
      await expect(page.locator('.tactic-overlay path')).toHaveCount(1);
      const originalSave=await page.evaluate(key=>localStorage.getItem(key),savedKey);
      await hintGuide.getByRole('button',{name:'Next explanation step',exact:true}).click();
      await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(['f3','e5','g4','Qh4#']));
      await expect(hintGuide).toContainText('The computer moves the queen');
      await expect(hintGuide).toContainText('checkmate');
      assert.equal(await page.evaluate(key=>localStorage.getItem(key),savedKey),originalSave);
      await page.screenshot({path:`${artifacts}/tactical-continuation.png`,fullPage:true});
      await hintGuide.getByRole('button',{name:'Close coach demonstration',exact:true}).click();
      await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(['f3','e5','g4','Qh4#']));
    }

  }

  // A non-terminal error opens a full main line; every coach/history move immediately selects its position.
  const queenError=['e4','e5','Qh5','Nc6','Qxe5+'];
  await page.evaluate(({key,moves})=>{localStorage.setItem(key,JSON.stringify({human:'w',strength:2500,moves}));localStorage.setItem('chess-coach.coach.v1','light');},{key:savedKey,moves:queenError});
  await page.reload();
  await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves.length,savedKey),{timeout:15000}).toBe(6);
  const queenSave=await page.evaluate(key=>localStorage.getItem(key),savedKey);
  const actualQueenMoves=JSON.parse(queenSave).moves;
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('why was 3.Qxe5+ a blunder?');
  await page.getByRole('button',{name:'Send to coach'}).click();
  const queenReply=page.locator('[data-coach-target="3.Qxe5+"]').last();
  await expect(queenReply.locator('[data-coach-action="demonstrate"]')).toBeVisible({timeout:30000});
  await queenReply.locator('[data-coach-action="demonstrate"]').click();
  const mainGuide=page.getByRole('article',{name:'Coach demonstration',exact:true});
  // Each node has its own 12-second search; a long two-branch guide can exceed three minutes.
  await expect(mainGuide.locator('.continuation-status')).toHaveText('Continuation checked',{timeout:720000});
  const variation=mainGuide.getByRole('navigation',{name:'Suggested continuation'});
  const guideViewport=await page.locator('.coach-conversation').boundingBox();
  const nextButtonRect=await mainGuide.getByRole('button',{name:'Next explanation step',exact:true}).boundingBox();
  assert.ok(nextButtonRect.y>=guideViewport.y && nextButtonRect.y+nextButtonRect.height<=guideViewport.y+guideViewport.height,'Guide navigation is visible within the coach area');
  const lineLabels=await variation.getByRole('button').allTextContents();
  assert.ok(lineLabels.length>=4,'A non-terminal error supplies multiple reply pairs, not a one-move hint');
  const majorLine=lineLabels.map(text=>text.replace(/^\d+\.{1,3}/,''));
  assert.equal(majorLine[0],'Nxe5');
  const detailBox=mainGuide.locator('.coach-details');
  await expect(detailBox).not.toHaveAttribute('open');
  const shortOverview=await mainGuide.locator(':scope > p').first().textContent();
  assert.ok(shortOverview.trim().split(/\s+/).length<=70,'The default coach explanation stays concise');
  await detailBox.getByText('More detail',{exact:true}).click();
  await expect(detailBox).toHaveAttribute('open','');
  await page.locator('.coach-conversation').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError,majorLine[0]]));
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(queenError));
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(queenError));
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('draft');
  await page.getByRole('textbox',{name:'Ask the coach'}).evaluate(input=>input.setSelectionRange(0,0));
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(queenError));
  assert.equal(await page.getByRole('textbox',{name:'Ask the coach'}).evaluate(input=>input.selectionStart),1,'Typing keeps normal caret navigation');
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('');
  await page.locator('[data-square="c6"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError,majorLine[0]]));
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(queenError));

  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(queenError));
  assert.equal((await page.locator('.tactic-overlay path').getAttribute('d')).match(/L/g).length,2,'Knight arrow is L-shaped');
  await variation.getByRole('button').first().click();
  await mainGuide.getByRole('button',{name:'Next explanation step',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError,...majorLine.slice(0,2)]));
  for(let index=0;index<majorLine.length;index++) {
    await variation.getByRole('button').nth(index).click();
    await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError,...majorLine.slice(0,index+1)]));
    await expect(variation.getByRole('button').nth(index)).toHaveAttribute('aria-current','step');
  }
  await mainGuide.getByRole('button',{name:'Next explanation step',exact:true}).isDisabled().then(value=>assert.ok(value));
  await mainGuide.getByRole('button',{name:'Show position after 3...Nxe5',exact:true}).first().click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError,majorLine[0]]));
  await showMovePanel(page);
  await page.getByRole('button',{name:`View position after 4. ${majorLine[1]}`,exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError,...majorLine.slice(0,2)]));
  // Navigation preserves both the document and independently scrollable coach position.
  await page.setViewportSize({width:1440,height:800});
  await variation.getByRole('button').first().scrollIntoViewIfNeeded();
  await page.evaluate(()=>window.scrollTo(0,100));
  const readScroll=()=>page.evaluate(()=>{const panel=document.querySelector('.coach-conversation');return {page:window.scrollY,coach:panel.scrollTop,max:panel.scrollHeight-panel.clientHeight};});
  const checkScroll=async(before)=>{const after=await readScroll();assert.ok(Math.abs(after.page-before.page)<=2,'Move navigation keeps document scroll');assert.ok(Math.abs(after.coach-Math.min(before.coach,after.max))<=2,'Move navigation keeps coach scroll');return after;};
  let scroll=await readScroll();assert.ok(scroll.coach>80,'The regression starts away from the top');
  await variation.getByRole('button').first().click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError,majorLine[0]]));
  scroll=await checkScroll(scroll);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError,...majorLine.slice(0,2)]));
  await checkScroll(scroll);
  await expect(detailBox).toHaveAttribute('open','');
  await page.setViewportSize({width:1440,height:1100});
  const betterNav=mainGuide.getByRole('navigation',{name:'Alternative line',exact:true});
  await expect(betterNav).toBeVisible();
  const betterFirst=(await betterNav.getByRole('button').first().textContent()).trim();
  await mainGuide.getByRole('button',{name:`Show position after 3.${betterFirst}`,exact:true}).first().click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError.slice(0,-1),betterFirst]));
  await expect(mainGuide.locator('small').first()).toContainText('Alternative line');
  await page.getByRole('button',{name:'Last analysis position',exact:true}).click();
  await expect(page.locator('.eval-bar')).toHaveAttribute('data-state','ready',{timeout:45000});
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('I do not understand why 3.Qxe5+ was bad given the score at the end');
  await page.getByRole('button',{name:'Send to coach'}).click();
  const challenge=page.locator('[data-coach-target="3.Qxe5+"]').last();
  await expect(challenge).toContainText('same position and at the same search depth');
  await expect(challenge).toContainText('in the alternative line');
  await expect(challenge).not.toContainText('Positive favors');
  await expect(challenge).not.toContainText('The engine evaluation is');
  await challenge.getByRole('button',{name:`Show position after 3.${betterFirst}`,exact:true}).first().click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...queenError.slice(0,-1),betterFirst]));
  await page.screenshot({path:`${artifacts}/full-clickable-variation.png`,fullPage:true});
  await mainGuide.getByRole('button',{name:'Close coach demonstration',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(actualQueenMoves));
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),savedKey),queenSave);
  await queenReply.locator('[data-coach-action="demonstrate"]').click();
  await expect(mainGuide.getByRole('navigation',{name:'Suggested continuation'}).getByRole('button')).toHaveCount(majorLine.length);
  await mainGuide.getByRole('button',{name:'Close coach demonstration',exact:true}).click();

  // Enter review while an actual opponent job is pending; cancellation must hold until live return.
  await page.evaluate(key => localStorage.setItem(key,JSON.stringify({human:'w',strength:2500,moves:['e4']})),savedKey);
  await page.reload();
  await page.getByRole('button',{name:'First position',exact:true}).click();
  await page.waitForTimeout(2200);
  await expect(page.locator('.board')).toHaveAttribute('data-fen',new Chess().fen());
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves,savedKey),['e4']);
  await page.getByRole('button',{name:'Latest position',exact:true}).click();
  await expect.poll(async()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves.length,savedKey),{timeout:12000}).toBe(2);

  // Analyze must cancel an already pending opponent, then resume the original game on exit.
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({human:'w',strength:2500,moves:['e4']})),savedKey);
  await page.reload();
  await page.getByRole('tab',{name:'Analysis',exact:true}).click();
  const positionPanel=page.getByRole('article',{name:'Position coaching',exact:true});
  await expect(positionPanel).toHaveAttribute('data-learner','w');
  await expect(positionPanel).toContainText('Black to move — let’s prepare your response.');
  const attemptPanel=page.getByRole('region',{name:'Feedback on your move',exact:true});
  await expect(attemptPanel).toHaveCount(0);
  await expect(positionPanel.getByRole('button',{name:'Try another move',exact:true})).toHaveCount(0);
  await expect(positionPanel.locator('.position-choices')).toHaveCount(0);
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('Show candidate moves');
  await page.getByRole('button',{name:'Send to coach'}).click();
  const linePanel=page.getByRole('region',{name:'Explore variations',exact:true});
  await expect(linePanel.getByRole('status')).toHaveText('Available continuations checked',{timeout:360000});
  assert.ok(await linePanel.locator('.annotated-line li').count()>=12,'requested candidates include six full moves with commentary');
  await expect(linePanel.getByRole('tab').first().locator('small')).toBeVisible();
  await expect(page.locator('.coach-message')).toHaveCount(0);
  await expect(page.locator('.coach-panel')).toHaveAttribute('data-learner','w');
  await linePanel.getByRole('button',{name:'Next line move',exact:true}).click();
  await expect(page.locator('.coach-panel')).toHaveAttribute('data-learner','w');
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves,savedKey),['e4']);
  await page.getByRole('navigation',{name:'Study navigation'}).getByRole('button',{name:'Back to analysis',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(['e4']));
  await expect(positionPanel.locator('.position-choices')).toHaveCount(0);
  await page.waitForTimeout(2200);
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves,savedKey),['e4']);
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(['e4']));
  await page.getByRole('button',{name:'Return to game',exact:true}).click();
  await expect.poll(async()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves.length,savedKey),{timeout:12000}).toBe(2);

  // Book icons use local published lines, not a remote lookup or carried-over opening name.
  await context.route('**/engine/stockfish-19-single.js?role=analysis',route=>route.abort());
  const openingData = JSON.parse(await readFile(resolve('dist/opening-book.json'), 'utf8'));
  const theoryMoves = ['e4','e5','Nf3','Nc6','Bc4'];
  await page.evaluate(({key,moves}) => {
    localStorage.setItem(key, JSON.stringify({human:'b',strength:1500,moves}));
    localStorage.setItem('chess-coach.display.v1', JSON.stringify({eval:true,annotations:true}));
  }, {key:savedKey,moves:theoryMoves});
  await page.reload();
  await expect(page.locator('[data-square="c4"] .book-annotation')).toBeVisible();
  await expect(page.locator('[data-square="c4"] .book-annotation')).toHaveAttribute('title', /Italian Game/);
  await expect(page.locator('.history-book')).toHaveCount(5);
  await page.screenshot({path:`${artifacts}/book-moves.png`,fullPage:true});
  // Review is a separate cursor, not an edit to the saved game. Opponent must stay paused.
  const liveFen = openingFen(theoryMoves);
  await page.getByRole('button', {name:'View position after 2... Nc6',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(theoryMoves.slice(0,4)));
  await expect(page.getByRole('button',{name:'View position after 2... Nc6',exact:true})).toHaveAttribute('aria-current','step');
  await page.waitForTimeout(1800);
  await page.screenshot({path:`${artifacts}/history-review.png`,fullPage:true});
  assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves,savedKey),theoryMoves);
  await page.getByRole('button',{name:'Previous move',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(theoryMoves.slice(0,3)));
  await page.getByRole('button',{name:'Next move',exact:true}).click();
  await page.getByRole('button',{name:'First position',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',new Chess().fen());
  await page.getByRole('button',{name:'Latest position',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',liveFen);
  await selectCoach(page,'heavy');
  await expect(page.locator('.coach-message')).toHaveCount(5);
  await expect(page.locator('.coach-conversation')).toContainText('Bc4 develops the bishop and attacks Black’s pawn on f7');
  await page.screenshot({path:`${artifacts}/heavy-coach.png`,fullPage:true});
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('What opening is this?');
  await page.getByRole('button',{name:'Send to coach'}).click();
  await expect(page.locator('.coach-conversation')).toContainText('opening began as the Italian Game');
  await selectCoach(page,'none');
  await expect(page.locator('.coach-move-link')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.coach-heading').getByRole('radio',{name:'Off',exact:true})).toHaveAttribute('aria-checked','true');
  await displayPreference(page, 'Eval bar', false);
  await displayPreference(page, 'Move annotations', false);
  await context.unroute('**/engine/stockfish-19-single.js?role=analysis');
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('evaluation?');
  await page.getByRole('button',{name:'Send to coach'}).click();
  await expect(page.locator('.coach-conversation')).toContainText('The engine evaluation is',{timeout:25000});
  await displayPreference(page, 'Eval bar', true);
  await displayPreference(page, 'Move annotations', true);
  await selectCoach(page,'light');
  await page.screenshot({path:`${artifacts}/move-review-coach.png`,fullPage:true});

  await displayPreference(page, 'Move annotations', false);
  await expect(page.locator('.history-book')).toHaveCount(0);
  await expect(page.locator('.book-annotation')).toHaveCount(0);
  assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).moves, savedKey), theoryMoves);
  await displayPreference(page, 'Move annotations', true);
  await expect(page.locator('.history-book, .history-annotation')).toHaveCount(5);
  const openingOracle = new Chess(); theoryMoves.forEach(move=>openingOracle.move(move));
  const openingKey = openingOracle.fen().split(' ').slice(0,4).join(' ');
  const novelty = openingOracle.moves({verbose:true}).find(move => openingData.positions[openingKey]?.[move.lan] === undefined);
  assert.ok(novelty);
  await page.evaluate(({key,moves}) => localStorage.setItem(key,JSON.stringify({human:'w',strength:1500,moves})), {key:savedKey,moves:[...theoryMoves,novelty.san]});
  await page.reload();
  await expect(page.locator('[data-square="'+novelty.to+'"] .book-annotation')).toHaveCount(0);
  await expect(page.locator('.coach-half-move[data-ply="6"] .opening-coach')).toHaveCount(0);
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('What is the opening idea?');
  await page.getByRole('button',{name:'Send to coach'}).click();
  await expect(page.locator('.coach-conversation')).toContainText('Italian Game');
  await expect(page.locator('.coach-conversation .coach-notation').first()).toBeVisible();
  await expect(page.locator('.coach-conversation')).toContainText('support d4');
  await page.screenshot({path:`${artifacts}/conversational-opening.png`,fullPage:true});

  // Exact question targets survive the computer reply; demonstrations and free branches never edit the game.
  const learningMoves=['e4','e5','Nf3','Nc6','Bc4','Bc5','O-O','Nf6','Nc3','d6','h3','h6','d3','g5'];
  await page.evaluate(({key,moves})=>{
    localStorage.setItem(key,JSON.stringify({human:'w',strength:500,moves}));
    localStorage.setItem('chess-coach.coach.v1','light');
  },{key:savedKey,moves:learningMoves});
  await page.reload();
  const preserved=await page.evaluate(key=>localStorage.getItem(key),savedKey);
  const originalLearningFen=openingFen(learningMoves);
  const originalSquareColor=await page.locator('.square.light').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('you said 7.**d3** ?! - can you say why?');
  await page.getByRole('button',{name:'Send to coach'}).click();
  const targetReply=page.locator('[data-coach-target="7.d3"]').last();
  await expect(targetReply).toBeVisible();
  await expect(targetReply).not.toContainText('Your opponent played g5');
  await expect(targetReply).toContainText('d3');
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('what opening is this?');
  await page.getByRole('button',{name:'Send to coach'}).click();
  const openingReply=page.locator('[data-coach-target="7...g5"]').last();
  await expect(openingReply).toContainText('Italian Game');
  const showLesson=openingReply.locator('[data-coach-action="demonstrate"]');
  await showLesson.click();
  await expect(page.locator('.analysis-mode')).toBeVisible();
  const guide=page.getByRole('article',{name:'Coach demonstration',exact:true});
  await expect(guide).toBeVisible();
  await expect(guide).toContainText('starting position');
  await expect(guide).toContainText('support d4');
  await expect(page.locator('.analysis-moves')).toBeHidden();
  await expect(page.locator('.history-card')).toBeHidden();
  await expect(page.locator('.play-area').getByRole('tab',{name:'Analysis',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Find related games',exact:true})).toHaveCount(0);
  await expect(page.getByRole('tab',{name:'Analysis',exact:true})).toBeVisible();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',new Chess().fen());
  assert.notEqual(await page.locator('.square.light').first().evaluate(el=>getComputedStyle(el).backgroundColor),originalSquareColor);
  await expect(page.getByRole('button',{name:'Previous analysis move',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Next explanation step',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(['e4']));
  await expect(guide).toContainText('You played e4');
  await page.getByRole('button',{name:'Next analysis move',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(['e4','e5']));
  await page.getByRole('button',{name:'Previous analysis move',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(['e4']));
  await page.screenshot({path:`${artifacts}/show-me-opening.png`,fullPage:true});
  await showLesson.click();
  await expect(page.locator('.analysis-mode')).toHaveCount(0);
  await expect(page.locator('.board')).toHaveAttribute('data-fen',originalLearningFen);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),savedKey),preserved);
  await page.getByRole('tab',{name:'Analysis',exact:true}).click();
  await square('d3').click();await square('d4').click();
  const firstVariation=openingFen([...learningMoves,'d4']);
  await expect(page.locator('.board')).toHaveAttribute('data-fen',firstVariation);
  await page.waitForTimeout(1200);
  await expect(page.locator('.board')).toHaveAttribute('data-fen',firstVariation);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),savedKey),preserved);
  await expect(page.locator('.move-review-status')).toHaveCount(0,{timeout:30000});
  await expect(page.locator('.eval-bar')).toHaveAttribute('data-state','ready',{timeout:25000});
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('evaluation here');
  await page.getByRole('button',{name:'Send to coach'}).click();
  await expect(page.locator('[data-coach-target="8.d4"]').last()).toContainText('engine evaluation');
  await page.getByRole('button',{name:'Previous analysis move',exact:true}).click();
  await square('f1').click();await square('e1').click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen([...learningMoves,'Re1']));
  await page.getByRole('combobox',{name:'Saved analysis lines'}).selectOption('0');
  await expect(page.locator('.board')).toHaveAttribute('data-fen',firstVariation);
  await page.locator('.history-card').getByRole('button',{name:'View position after 3. Bc4',exact:true}).click();
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('Find a similar game for this position');
  await page.getByRole('button',{name:'Send to coach'}).click();
  await expect(page.locator('.related-game').first()).toContainText('Nepomniachtchi',{timeout:10000});
  await expect(page.locator('.related-game').first()).toContainText('tactics may differ');
  await page.locator('.related-game').first().getByRole('button',{name:'Show me',exact:true}).click();
  await expect(page.locator('.opponent-row')).toContainText('Nepomniachtchi');
  await expect(page.locator('.analysis-toolbar small')).toHaveCount(0);
  await page.getByRole('textbox',{name:'Ask the coach'}).fill('what piece moved here?');
  await page.getByRole('button',{name:'Send to coach'}).click();
  await expect(page.locator('[data-coach-target="3.Bb5"]').last()).toContainText('White played Bb5');
  await page.screenshot({path:`${artifacts}/related-game-study.png`,fullPage:true});
  await page.getByRole('button',{name:'Back to previous analysis',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',openingFen(learningMoves.slice(0,5)));
  await page.getByRole('button',{name:'Return to game',exact:true}).click();
  await expect(page.locator('.board')).toHaveAttribute('data-fen',originalLearningFen);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),savedKey),preserved);

  // Review tablet and touch-enabled mobile layouts; these are emulation, not a physical device.
  for (const [name, width, height, touch] of [['tablet', 820, 1180, true], ['phone', 390, 844, true], ['small-phone', 320, 720, true]]) {
    const device = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: width < 620 });
    const mobile = await device.newPage();
    mobile.on('pageerror', error => errors.push(error.message));
    await mobile.goto(url);
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} has no horizontal overflow`);
    await closeSettings(mobile);
    if (width > 900) await checkBoardAlignment(mobile);
    if (width <= 620) {
      await expect(mobile.getByRole('banner')).toBeVisible();
      await expect(mobile.locator('.desktop-tools')).toBeHidden();
      const coach = await mobile.getByRole('region', { name: 'Coach', exact: true }).boundingBox();
      const board = await mobile.locator('.board-frame').boundingBox();
      assert.ok(board.y + board.height <= coach.y, 'Mobile coach follows board');
      const panels = mobile.getByRole('navigation', { name: 'Learning panels' });
      await panels.getByRole('button', { name: 'Coach', exact: true }).tap();
      const menu = mobile.getByRole('banner');
      await expect.poll(()=>menu.evaluate(element=>element.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
      const fittedQuestion = await mobile.getByRole('form', { name: 'Coach question' }).boundingBox();
      const fittedTranscript = await mobile.locator('.coach-conversation').boundingBox();
      const fittedBoard = await mobile.locator('.board-frame').boundingBox();
      assert.ok(fittedBoard.y >= 0 && fittedQuestion.y + fittedQuestion.height <= height+3, 'The full board and question box are visible together');
      assert.ok(fittedTranscript.height >= 120, 'The fitted coach has room for text');
      const boardSize = mobile.getByRole('button', { name: 'Large board', exact: true });
      const currentFen = await mobile.locator('.board').getAttribute('data-fen');
      await boardSize.tap();
      await expect(boardSize).toHaveAttribute('aria-pressed', 'true');
      const largeBoard = await mobile.locator('.board-frame').boundingBox();
      assert.ok(largeBoard.width > fittedBoard.width, 'Larger board uses more of the phone width');
      assert.ok(largeBoard.y >= 0 && largeBoard.y + largeBoard.height <= height, 'Larger board stays fully visible');
      assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Larger board has no horizontal overflow');
      await boardSize.tap();
      await expect(boardSize).toHaveAttribute('aria-pressed', 'false');
      await expect(mobile.locator('.board')).toHaveAttribute('data-fen', currentFen);
      assert.equal((await mobile.locator('.board-frame').boundingBox()).width, fittedBoard.width);
      await panels.getByRole('button', { name: 'Expand panel', exact: true }).tap();
      const transcript = await mobile.locator('.coach-conversation').boundingBox();
      const question = await mobile.getByRole('form', { name: 'Coach question' }).boundingBox();
      const send = await mobile.getByRole('button', { name: 'Send to coach' }).boundingBox();
      assert.ok(transcript.height >= 300, 'Mobile coach has room for several paragraphs');
      assert.ok(transcript.y >= 0 && question.y + question.height <= height+3, 'Reading and asking fit in the viewport after opening Coach');
      assert.ok(send.height >= 44 && send.width >= 44, 'Coach send button is a full-size touch target');
      await panels.getByRole('button', { name: 'Board ↑', exact: true }).tap();
      const boardAfterJump = await mobile.locator('.board-frame').boundingBox();
      assert.ok(boardAfterJump.y >= 0 && boardAfterJump.y + boardAfterJump.height <= height, 'Board jump brings the entire board back into view');
      await panels.getByRole('button', { name: 'Fit screen', exact: true }).tap();
      await expect(mobile.locator('.workspace')).toHaveAttribute('data-phone-layout','fit');
      await mobile.evaluate(()=>window.scrollTo(0,0));
      await expect(menu).toBeInViewport();
    }
    if (name === 'phone') {
      await mobile.getByRole('button', { name: 'Game settings', exact: true }).tap();
      const settings = mobile.getByRole('dialog', { name: 'Settings', exact: true });
      await settings.getByLabel('Black', { exact: true }).check();
      await settings.getByLabel('Difficulty', { exact: true }).fill('500');
      const liteOpponent = mobile.waitForEvent('worker', {
        predicate: worker => worker.url().endsWith('/engine/stockfish-19-lite-single.js?role=opponent'),
      });
      await settings.getByRole('button', { name: 'Play', exact: true }).tap();
      await liteOpponent;
      await expect(settings).not.toBeVisible();
      await expect(mobile.getByText('Your turn', { exact: true })).toBeVisible({ timeout: 10000 });
      await mobile.getByRole('button', { name: /^e7,/ }).tap();
      await mobile.getByRole('button', { name: /^e5,/ }).tap();
      await expect(mobile.getByText('Your turn', { exact: true })).toBeVisible({ timeout: 10000 });
      const recorded = await mobile.evaluate(key => JSON.parse(localStorage.getItem(key)).moves, savedKey);
      assert.ok(recorded.length >= 3);
      assert.equal(recorded[1], 'e5');
      await mobile.getByRole('button', { name: 'Game settings', exact: true }).tap();
      await settings.getByRole('button', { name: 'Close settings', exact: true }).tap();
      await mobile.getByRole('banner').getByRole('button', { name: 'Piece style', exact: true }).tap();
      await mobile.getByRole('group', { name: 'Piece style', exact: true }).getByRole('button', { name: 'Simple', exact: true }).tap();
      await expect(mobile.locator('.board .piece-classic')).toHaveCount(0);
      await mobile.reload();
      await expect(mobile.locator('.board .piece-classic')).toHaveCount(0);
      assert.deepEqual(await mobile.evaluate(key => JSON.parse(localStorage.getItem(key)).moves, savedKey), recorded);
      await mobile.getByRole('tab',{name:'Analysis',exact:true}).tap();
      await expect(settings).not.toBeVisible();
      await expect(mobile.locator('.analysis-mode')).toBeVisible();
      await expect(mobile.locator('.analysis-moves')).toHaveCount(0);
      await mobile.getByRole('navigation',{name:'Learning panels'}).getByRole('button',{name:'Moves',exact:true}).tap();
      await expect(mobile.locator('.history-card')).toBeVisible();
      await mobile.getByRole('button',{name:'Previous analysis move',exact:true}).tap();
      await expect(mobile.locator('.board')).toHaveAttribute('data-fen',openingFen(recorded.slice(0,-1)));
      await mobile.screenshot({path:`${artifacts}/phone-analysis.png`,fullPage:true});
      await mobile.getByRole('button',{name:'Return to game',exact:true}).tap();
      await expect(mobile.locator('.board')).toHaveAttribute('data-fen',openingFen(recorded));
      assert.deepEqual(await mobile.evaluate(key=>JSON.parse(localStorage.getItem(key)).moves,savedKey),recorded);
      await mobile.evaluate(key=>localStorage.setItem(key,JSON.stringify({human:'b',strength:500,moves:['e4','e5','Nf3']})),savedKey);
      await mobile.reload();
      await mobile.getByRole('textbox',{name:'Ask the coach'}).fill('What opening is this?');
      await mobile.getByRole('button',{name:'Send to coach'}).tap();
      const mobileOpening=mobile.locator('.coach-message').filter({hasText:'What opening is this?'}).last();
      await mobileOpening.locator('[data-coach-action="demonstrate"]').tap();
      const mobileGuide=mobile.getByRole('article',{name:'Coach demonstration',exact:true});
      await expect(mobileGuide).toContainText('starting position');
      await mobileGuide.getByRole('button',{name:'Next explanation step',exact:true}).tap();
      await expect(mobile.locator('.board')).toHaveAttribute('data-fen',openingFen(['e4']));
      await expect(mobileGuide).toContainText('The computer played e4');
      await mobile.screenshot({path:`${artifacts}/phone-show-me.png`,fullPage:true});
      await mobileGuide.getByRole('button',{name:'Close coach demonstration',exact:true}).tap();
      await expect(mobile.locator('.board')).toHaveAttribute('data-fen',openingFen(['e4','e5','Nf3']));
      const bookSquare = mobile.locator('[data-square="f3"]');
      const bookBadge = bookSquare.locator('.book-annotation');
      await expect(bookBadge).toBeVisible();
      const squareRect = await bookSquare.boundingBox();
      const badgeRect = await bookBadge.boundingBox();
      assert.ok(Math.abs(badgeRect.width-badgeRect.height)<1 && badgeRect.width<=squareRect.width*.42,
        'The phone badge stays circular and scales to the board square');
      assert.ok(badgeRect.y-squareRect.y<=2 && squareRect.x+squareRect.width-badgeRect.x-badgeRect.width<=2,
        'The phone badge sits in the upper-right corner');
    }
    await expect(mobile.locator('.eval-bar')).toHaveAttribute('data-state', 'ready', { timeout: 20000 });
    await mobile.screenshot({ path: `${artifacts}/${name}.png`, fullPage: true });
    await device.close();
  }
  assert.deepEqual(errors, [], 'No uncaught browser errors');
  console.log('Chrome checks passed: legal mouse/keyboard/touch play, save/restore, takeback, restart cancellation, worker failure/retry, underpromotion and responsive widths 1440/820/390/320.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
