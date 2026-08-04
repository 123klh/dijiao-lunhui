/* 第一轮自测：能否加载、有没有 console 报错、标题画面长什么样 */
const { chromium } = require('playwright');
const path = require('path');

const URL = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
const SHOT = path.resolve(__dirname, '../screenshots');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('[console] ' + m.text()); });
  page.on('pageerror', e => errors.push('[pageerror] ' + e.message + '\n' + (e.stack || '')));

  await page.goto(URL);
  await page.waitForTimeout(900);

  const loaded = await page.evaluate(() => ({
    modules: {
      U: !!window.U, PAL: !!window.PAL, Art: !!window.Art, FX: !!window.FX,
      Sfx: !!window.Sfx, Items: !!window.Items, Tear: !!window.Tear,
      Enemies: !!window.Enemies, Bosses: !!window.Bosses, Pickups: !!window.Pickups,
      Room: !!window.Room, Floor: !!window.Floor, Player: !!window.Player,
      Input: !!window.Input, HUD: !!window.HUD, game: !!window.__game,
    },
    state: window.__game ? window.__game.state : null,
  }));

  console.log('模块加载:', JSON.stringify(loaded, null, 2));
  await page.screenshot({ path: path.join(SHOT, '01-title.png') });

  if (errors.length) {
    console.log('\n=== 报错 ' + errors.length + ' 条 ===');
    errors.forEach(e => console.log(e));
  } else {
    console.log('\n无 console 报错');
  }

  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
