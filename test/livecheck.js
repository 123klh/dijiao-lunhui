// 校验线上部署真的能玩（不是只返回 200）
const { chromium } = require('playwright');
const path = require('path');

const URL = process.argv[2];
if (!URL) { console.error('用法: node test/livecheck.js <url>'); process.exit(1); }

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [], failed = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('requestfailed', r => failed.push(r.url() + ' — ' + (r.failure() || {}).errorText));

  const resp = await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  console.log('HTTP 状态      :', resp.status());
  console.log('最终 URL       :', page.url().replace(/eo_token=[^&]+/, 'eo_token=***'));
  await page.waitForTimeout(1500);

  // 19 个模块必须全部从 CDN 加载成功
  const missing = await page.evaluate(() => [
    'U', 'PAL', 'THEMES', 'FLOORS', 'Art', 'FX', 'Sfx', 'Items', 'Tear',
    'Enemies', 'Bosses', 'Pickups', 'Room', 'RG', 'Bomb', 'Floor', 'Player', 'Input', 'HUD',
  ].filter(k => !window[k]));
  console.log('缺失模块       :', missing.length ? missing.join(',') : '无');

  // 真的开一局
  await page.evaluate(() => window.__game.start(20260803));
  await page.waitForTimeout(700);
  const s = await page.evaluate(() => ({
    state: __game.state, hp: __game.hp, rooms: __game.floor.rooms,
    types: __game.floor.types, room: __game.room,
  }));
  console.log('开局           :', s.state, '| HP', s.hp, '| 房间数', s.rooms);
  console.log('房间类型       :', s.types.join(','));

  // 真的走一步 + 射一发
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(350);
  await page.keyboard.up('KeyD');
  const moved = await page.evaluate(() => __game.pos.x);
  await page.evaluate(() => __game.fire('right'));
  await page.waitForTimeout(150);
  const tears = await page.evaluate(() => __game.tears);
  console.log('移动后 x       :', moved.toFixed(1));
  console.log('射击后眼泪数   :', tears);

  // 真的打死一只敌人
  await page.evaluate(() => __game.gotoDoor(Object.keys(__game._g.room.doors)[0]));
  await page.waitForTimeout(900);
  const before = await page.evaluate(() => __game.enemies);
  await page.evaluate(() => __game.killAll());
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => ({ e: __game.enemies, cleared: __game.room.cleared, open: __game.room.doorsOpen.length }));
  console.log('相邻房敌人     :', before, '→', after.e, '| cleared', after.cleared, '| 开门', after.open);

  await page.screenshot({ path: path.resolve(__dirname, '..', 'screenshots', '24-live-deploy.png') });

  console.log('失败请求       :', failed.length ? failed.join(' | ') : '无');
  console.log('console 报错   :', errs.length ? errs.join(' | ') : '无');

  const ok = resp.status() === 200 && missing.length === 0 && s.state === 'playing'
    && s.rooms >= 5 && s.rooms <= 8 && moved > 320 && tears > 0
    && after.cleared === true && failed.length === 0 && errs.length === 0;
  console.log(ok ? '\nLIVE OK — 线上部署真的可玩' : '\nLIVE FAIL');
  await browser.close();
  process.exit(ok ? 0 : 1);
})();
