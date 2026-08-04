/* 中英文切换回归：静态 DOM + 游戏内动态 HUD */
const { chromium } = require('playwright');
const path = require('path');
const os = require('os');

const URL = 'file:///' + path.resolve(__dirname, '../index.html').replace(/\\/g, '/');
const checks = [];
function ok(label, condition, detail) {
  checks.push({ label, pass: !!condition, detail: detail || '' });
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL);
  await page.waitForTimeout(350);

  ok('默认中文', await page.evaluate(() => window.I18n.language === 'zh'));
  ok('切换按钮显示 EN', await page.locator('#languageToggle').textContent() === 'EN');
  ok('中文开始按钮', await page.locator('[data-act="start"]').textContent() === '开 始 下 降');

  await page.click('#languageToggle');
  await page.waitForTimeout(40);
  ok('切换为英文', await page.evaluate(() => window.I18n.language === 'en'));
  ok('切换按钮显示中文标记', await page.locator('#languageToggle').textContent() === '中');
  ok('英文开始按钮', await page.locator('[data-act="start"]').textContent() === 'B E G I N   D E S C E N T');
  await page.screenshot({ path: path.join(os.tmpdir(), 'dijiao-language-en.png') });

  await page.click('[data-act="help"]');
  ok('英文帮助标题', await page.locator('#screenHelp h2').textContent() === 'C O N T R O L S');
  await page.click('[data-act="back"]');
  await page.evaluate(() => window.__game.start(42));
  await page.waitForTimeout(80);
  await page.evaluate(() => { window.__game.give('sad-onion'); window.__game.toggleStats(); });
  ok('英文属性标题', await page.locator('#statsPanel .sp-title').textContent() === 'S T A T S');
  ok('英文道具名', (await page.locator('#statsPanel .sp-items').textContent()).includes('Sad Onion'));
  const coverage = await page.evaluate(() => ({
    items: window.Items.ITEMS.filter(it => window.I18n.value(it.name) === it.name).map(it => it.name),
    enemies: Object.values(window.Enemies.DEF).filter(it => window.I18n.value(it.name) === it.name).map(it => it.name),
  }));
  ok('全部道具有英文名', coverage.items.length === 0, coverage.items.join(', '));
  ok('全部普通敌人有英文名', coverage.enemies.length === 0, coverage.enemies.join(', '));

  await page.click('#languageToggle');
  await page.waitForTimeout(40);
  ok('切回中文', await page.evaluate(() => window.I18n.language === 'zh'));
  ok('中文属性标题', await page.locator('#statsPanel .sp-title').textContent() === '属 性');
  ok('无运行时错误', errors.length === 0, errors.join(' | '));

  checks.forEach(c => console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.label}${c.detail ? ' — ' + c.detail : ''}`));
  await browser.close();
  process.exit(checks.every(c => c.pass) ? 0 : 1);
})();
