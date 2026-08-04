// 用全新浏览器 profile 模拟访客打开线上版本的真实体验。
const { chromium } = require('playwright');
const URL_ = process.env.VISITOR_URL;

if (!URL_) {
  console.error('Set VISITOR_URL to the deployed site URL before running this test.');
  process.exit(1);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errs = [], fails = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
  page.on('requestfailed', r => fails.push(r.url().slice(0, 80)));

  const resp = await page.goto(URL_, { waitUntil: 'load', timeout: 45000 });
  console.log('最终状态码 :', resp.status());
  console.log('最终地址   :', page.url().replace(/\?.*/, '?<redacted>'));
  console.log('页面标题   :', await page.title());

  await page.waitForTimeout(2500);

  const st = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    return {
      hasCanvas: !!c,
      canvasSize: c ? c.width + 'x' + c.height : '-',
      painted: (() => {
        if (!c) return false;
        try {
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          const s = new Set();
          for (let i = 0; i < d.length; i += 4000) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
          return s.size > 3;
        } catch (e) { return 'err'; }
      })(),
      modules: ['U', 'Art', 'Enemies', 'Bosses', 'Room', 'Player', 'Game'].filter(k => window[k]).length,
      bodyText: document.body.innerText.replace(/\s+/g, ' ').slice(0, 90),
    };
  });
  console.log('canvas     :', st.hasCanvas, st.canvasSize);
  console.log('画面已渲染 :', st.painted);
  console.log('JS 模块    :', st.modules + '/7 已加载');
  console.log('页面文字   :', st.bodyText);

  for (const k of ['ArrowRight', 'ArrowDown', 'KeyW', 'Space']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(800);
  const alive = await page.evaluate(() => !!document.querySelector('canvas'));
  console.log('操作后存活 :', alive);

  console.log('控制台报错 :', errs.length ? errs.slice(0, 3).join(' | ') : '无');
  console.log('资源加载失败:', fails.length ? fails.slice(0, 3).join(' | ') : '无');
  await page.screenshot({ path: 'screenshots/visitor-live.png' });
  console.log('截图       : screenshots/visitor-live.png');
  await browser.close();
  console.log(st.hasCanvas && st.painted === true && st.modules === 7 && !errs.length ? '\n结论: 访客可正常玩' : '\n结论: 有问题');
})();
