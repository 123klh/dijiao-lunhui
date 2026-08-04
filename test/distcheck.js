// 校验 dist/ 构建产物能独立启动（不依赖仓库根目录的任何文件）
const { chromium } = require('playwright');
const { pathToFileURL } = require('url');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(String(e)));

  await page.goto(pathToFileURL(path.resolve(__dirname, '..', 'dist', 'index.html')).href);
  await page.waitForTimeout(1200);

  const missing = await page.evaluate(() => [
    'U', 'PAL', 'THEMES', 'FLOORS', 'Art', 'FX', 'Sfx', 'Items', 'Tear',
    'Enemies', 'Bosses', 'Pickups', 'Room', 'RG', 'Bomb', 'Floor', 'Player', 'Input', 'HUD',
  ].filter(k => !window[k]));

  await page.evaluate(() => window.__game.start(4242));
  await page.waitForTimeout(600);
  const s = await page.evaluate(() => ({
    state: __game.state, hp: __game.hp, enemies: __game.enemies,
    rooms: __game.floor.rooms, room: JSON.stringify(__game.room),
  }));

  await page.evaluate(() => __game.fire('up'));
  await page.waitForTimeout(120);
  const tears = await page.evaluate(() => __game.tears);

  await page.screenshot({ path: path.resolve(__dirname, '..', 'screenshots', '23-dist-build.png') });

  console.log('缺失模块      :', missing.length ? missing.join(',') : '无');
  console.log('启动状态      :', s.state, '| HP', s.hp, '| 敌人', s.enemies, '| 房间数', s.rooms, '| 当前房', s.room);
  console.log('射击后眼泪数  :', tears);
  console.log('console 报错  :', errs.length ? errs.join(' | ') : '无');

  const ok = missing.length === 0 && s.state === 'playing' && s.rooms >= 5 && s.rooms <= 8
    && tears > 0 && errs.length === 0;
  console.log(ok ? 'DIST OK — 构建产物可独立运行' : 'DIST FAIL');
  await browser.close();
  process.exit(ok ? 0 : 1);
})();
