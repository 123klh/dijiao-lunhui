/* =====================================================================
   mobile.js — 移动端验证：真实手机 viewport + 真实触控事件
   断言：
     1. 触控层在触屏设备上自动出现，桌面不出现
     2. Canvas 不溢出屏幕（竖屏 / 横屏）
     3. 虚拟摇杆真的能让角色移动（不是摆设）
     4. 四个射击按钮真的能射出眼泪
     5. 摇杆松手后角色停下
     6. 地图 / 属性小按钮可点
   ===================================================================== */
const path = require('path');
const { chromium, devices } = require('playwright');

const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const SHOTS = path.resolve(__dirname, '..', 'screenshots');

let pass = 0, fail = 0;
const fails = [];
function ok(cond, name, detail) {
  if (cond) { pass++; console.log(`  PASS ${name}${detail ? '  ' + detail : ''}`); }
  else { fail++; fails.push(name + (detail ? '  ' + detail : '')); console.log(`  FAIL ${name}${detail ? '  ' + detail : ''}`); }
}
function head(t) { console.log('\n' + t); }

/** 在元素中心按下 → 拖到偏移位置 → 可选松手，全部走真实 touch 事件 */
async function touchDrag(page, selector, dx, dy, release) {
  const box = await page.locator(selector).boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.dispatchEvent(selector, 'touchstart', {
    touches: [{ identifier: 1, clientX: cx, clientY: cy }],
    changedTouches: [{ identifier: 1, clientX: cx, clientY: cy }],
    targetTouches: [{ identifier: 1, clientX: cx, clientY: cy }],
  });
  await page.dispatchEvent(selector, 'touchmove', {
    touches: [{ identifier: 1, clientX: cx + dx, clientY: cy + dy }],
    changedTouches: [{ identifier: 1, clientX: cx + dx, clientY: cy + dy }],
    targetTouches: [{ identifier: 1, clientX: cx + dx, clientY: cy + dy }],
  });
  if (release) {
    await page.dispatchEvent(selector, 'touchend', {
      touches: [], changedTouches: [{ identifier: 1, clientX: cx + dx, clientY: cy + dy }], targetTouches: [],
    });
  }
}
async function touchTap(page, selector, holdFrames, page2) {
  const box = await page.locator(selector).boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.dispatchEvent(selector, 'touchstart', {
    touches: [{ identifier: 2, clientX: cx, clientY: cy }],
    changedTouches: [{ identifier: 2, clientX: cx, clientY: cy }],
    targetTouches: [{ identifier: 2, clientX: cx, clientY: cy }],
  });
  if (holdFrames) await page.evaluate(n => window.__game.step(n), holdFrames);
  await page.dispatchEvent(selector, 'touchend', {
    touches: [], changedTouches: [{ identifier: 2, clientX: cx, clientY: cy }], targetTouches: [],
  });
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  /* ============ 1. 桌面：不应出现触控层 ============ */
  head('[1] 桌面浏览器不显示虚拟摇杆');
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
    const page = await ctx.newPage();
    await page.goto(URL);
    await page.waitForFunction(() => window.__game);
    await page.evaluate(() => window.__game.start(20260803));
    await page.evaluate(() => window.__game.step(10));
    const touchHidden = await page.locator('#touch').evaluate(el => el.classList.contains('hidden'));
    ok(touchHidden, '桌面不显示触控层（pointer:coarse 检测）');
    await ctx.close();
  }

  /* ============ 2. iPhone 竖屏 ============ */
  head('[2] iPhone 13 竖屏：布局不溢出');
  const iphone = devices['iPhone 13'];
  {
    const ctx = await browser.newContext({ ...iphone });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(URL);
    await page.waitForFunction(() => window.__game);

    const hasTouchApi = await page.evaluate(() => 'ontouchstart' in window || navigator.maxTouchPoints > 0);
    ok(hasTouchApi, '模拟设备提供真实触控 API', 'maxTouchPoints>0');

    await page.evaluate(() => window.__game.start(20260803));
    await page.evaluate(() => window.__game.step(10));

    const shown = await page.locator('#touch').evaluate(el => !el.classList.contains('hidden'));
    ok(shown, '触屏设备自动显示摇杆与射击按钮');

    const fit = await page.evaluate(() => {
      const c = document.getElementById('game');
      const r = c.getBoundingClientRect();
      return { w: r.width, h: r.height, vw: window.innerWidth, vh: window.innerHeight };
    });
    ok(fit.w <= fit.vw + 1, 'Canvas 宽度不溢出屏幕', `${Math.round(fit.w)}px ≤ ${fit.vw}px`);
    ok(fit.h <= fit.vh + 1, 'Canvas 高度不溢出屏幕', `${Math.round(fit.h)}px ≤ ${fit.vh}px`);

    // 摇杆和射击按钮必须都在可视范围内，否则手指点不到
    const inView = await page.evaluate(() => {
      const out = {};
      [['stick', '#stick'], ['firepad', '#firepad']].forEach(([k, sel]) => {
        const r = document.querySelector(sel).getBoundingClientRect();
        out[k] = r.left >= 0 && r.top >= 0 &&
          r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1;
      });
      return out;
    });
    ok(inView.stick, '虚拟摇杆完整位于屏幕内');
    ok(inView.firepad, '射击按钮完整位于屏幕内');

    await page.screenshot({ path: path.join(SHOTS, '20-mobile-portrait.png') });
    await ctx.close();
  }

  /* ============ 3. iPhone 横屏：真实触控操作 ============ */
  head('[3] iPhone 横屏：虚拟摇杆真的能操控');
  {
    const ctx = await browser.newContext({
      ...iphone,
      viewport: { width: iphone.viewport.height, height: iphone.viewport.width },
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(URL);
    await page.waitForFunction(() => window.__game);
    await page.evaluate(() => window.__game.start(20260803));
    await page.evaluate(() => window.__game.step(10));

    /* --- 摇杆向右 --- */
    const p0 = await page.evaluate(() => window.__game.pos);
    await touchDrag(page, '#stick', 40, 0, false);
    const stickVal = await page.evaluate(() => {
      // 摇杆状态通过 Input.move() 暴露
      return window.Input.move();
    });
    ok(stickVal.x > .5, '摇杆右推 → move().x 为正', `x=${stickVal.x.toFixed(2)}`);

    await page.evaluate(() => window.__game.step(40));
    const p1 = await page.evaluate(() => window.__game.pos);
    ok(p1.x - p0.x > 15, '摇杆右推真的让角色右移', `Δx=${(p1.x - p0.x).toFixed(1)}`);

    /* --- 摇杆向上 --- */
    await touchDrag(page, '#stick', 0, -40, false);
    await page.evaluate(() => window.__game.step(40));
    const p2 = await page.evaluate(() => window.__game.pos);
    ok(p2.y - p1.y < -15, '摇杆上推真的让角色上移', `Δy=${(p2.y - p1.y).toFixed(1)}`);

    /* --- 斜向：对角推 --- */
    await touchDrag(page, '#stick', 30, 30, false);
    const diag = await page.evaluate(() => window.Input.move());
    ok(diag.x > .3 && diag.y > .3, '摇杆支持八方向斜推', `(${diag.x.toFixed(2)},${diag.y.toFixed(2)})`);
    // 斜推时向量已归一化，不该超过 1
    const mag = Math.hypot(diag.x, diag.y);
    ok(mag <= 1.02, '斜推速度不超过直推（已归一化）', `|v|=${mag.toFixed(2)}`);

    /* --- 松手停下 --- */
    await touchDrag(page, '#stick', 40, 0, true);
    const released = await page.evaluate(() => window.Input.move());
    ok(released.x === 0 && released.y === 0, '松手后摇杆归零', `(${released.x},${released.y})`);
    await page.evaluate(() => window.__game.step(30));
    const p3 = await page.evaluate(() => window.__game.pos);
    await page.evaluate(() => window.__game.step(30));
    const p4 = await page.evaluate(() => window.__game.pos);
    ok(Math.abs(p4.x - p3.x) < 2 && Math.abs(p4.y - p3.y) < 2,
      '松手后角色停下（惯性衰减完毕）', `残余 Δ=${Math.hypot(p4.x - p3.x, p4.y - p3.y).toFixed(2)}`);

    /* --- 四个射击按钮 --- */
    head('[4] 四向射击按钮真的能开火');
    for (const dir of ['up', 'down', 'left', 'right']) {
      await page.evaluate(() => {
        const g = window.__game;
        // 每个方向都从房间正中、无冷却、无切房动画的干净状态开始：
        // 否则上一发的后坐力会把角色推进门里触发切房，切房期间不处理开火。
        g._g.transition = null;
        g.teleport(640 / 2, 360 / 2);
        g._g.tears.length = 0;
        g._g.player.cool = 0;
      });
      const before = await page.evaluate(() => window.__game.tears);
      await touchTap(page, `.fb-${dir}`, 3);
      const after = await page.evaluate(() => window.__game.tears);
      ok(after > before, `按 ${dir} 键射出眼泪`, `${before} → ${after}`);
      // 验证眼泪方向正确
      const vel = await page.evaluate(() => {
        const t = window.__game._g.tears[0];
        return t ? { vx: t.vx, vy: t.vy } : null;
      });
      if (vel) {
        const okDir =
          dir === 'up' ? vel.vy < -50 : dir === 'down' ? vel.vy > 50 :
            dir === 'left' ? vel.vx < -50 : vel.vx > 50;
        ok(okDir, `${dir} 键眼泪飞向正确方向`, `v=(${vel.vx.toFixed(0)},${vel.vy.toFixed(0)})`);
      }
      await page.evaluate(() => window.__game.step(30));
    }

    /* --- 边走边射（双指同时操作） --- */
    head('[5] 双指同时移动 + 射击');
    await page.evaluate(() => {
      window.__game._g.tears.length = 0;
      window.__game._g.player.cool = 0;
      // 前面的测试把角色一路推到了右墙门口，再往右推会触发切房（并清空眼泪）。
      // 先回到房间正中，留足左右空间。
      window.__game.teleport(window.RG.CX - 60, window.RG.CY);
    });
    await page.evaluate(() => window.__game.step(2));
    const q0 = await page.evaluate(() => window.__game.pos);
    await touchDrag(page, '#stick', 40, 0, false);         // 左手推摇杆
    await page.waitForTimeout(50);                          // 让摇杆状态传入 Input
    await touchTap(page, '.fb-up', 4);                      // 右手按射击
    await page.evaluate(() => window.__game.step(30));      // 推进更多帧，让移动明显
    const q1 = await page.evaluate(() => window.__game.pos);
    const tearsWhileMoving = await page.evaluate(() => window.__game.tears);
    ok(q1.x - q0.x > 8, '双指操作时仍在移动', `Δx=${(q1.x - q0.x).toFixed(1)}`);
    ok(tearsWhileMoving > 0, '双指操作时仍能射击', `${tearsWhileMoving} 发在飞`);
    await touchDrag(page, '#stick', 0, 0, true);

    /* --- 小按钮 --- */
    head('[6] 地图 / 属性小按钮');
    await touchTap(page, '#tbStats', 2);
    await page.evaluate(() => window.__game.step(3));
    const statsShown = await page.locator('#statsPanel').evaluate(el => !el.classList.contains('hidden'));
    ok(statsShown, '点「属性」打开属性面板');
    await touchTap(page, '#tbStats', 2);
    await page.evaluate(() => window.__game.step(3));
    const statsHidden = await page.locator('#statsPanel').evaluate(el => el.classList.contains('hidden'));
    ok(statsHidden, '再点「属性」关闭面板');

    await touchTap(page, '#tbMap', 2);
    await page.evaluate(() => window.__game.step(3));
    const mapOpen = await page.evaluate(() => window.__game._g.mapOpen);
    ok(mapOpen === true, '点「地图」打开大地图');

    await page.evaluate(() => window.__game.step(3));
    await page.screenshot({ path: path.join(SHOTS, '21-mobile-landscape.png') });

    // 关掉地图，截一张正常战斗画面
    await touchTap(page, '#tbMap', 2);
    await page.evaluate(() => {
      const g = window.__game;
      g.toTitle(); g.start(777);
    });
    await page.evaluate(() => window.__game.step(10));
    // 走到有敌人的房间
    await page.evaluate(() => {
      const g = window.__game._g;
      const nb = g.floor.list().find(r => r.type === 'normal');
      if (nb) g.enterRoom(nb, null, true);
    });
    await page.evaluate(() => window.__game.step(20));
    await touchDrag(page, '#stick', 30, -20, false);
    await touchTap(page, '.fb-right', 6);
    await page.evaluate(() => window.__game.step(6));
    await page.screenshot({ path: path.join(SHOTS, '22-mobile-combat.png') });

    await ctx.close();
  }

  /* ============ 7. 小屏 Android ============ */
  head('[7] Android 小屏（Pixel 5）');
  {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(URL);
    await page.waitForFunction(() => window.__game);
    await page.evaluate(() => window.__game.start(20260803));
    await page.evaluate(() => window.__game.step(10));
    const fit = await page.evaluate(() => {
      const r = document.getElementById('game').getBoundingClientRect();
      return { w: r.width, h: r.height, vw: window.innerWidth, vh: window.innerHeight };
    });
    ok(fit.w <= fit.vw + 1 && fit.h <= fit.vh + 1,
      'Pixel 5 上 Canvas 不溢出', `${Math.round(fit.w)}×${Math.round(fit.h)} ≤ ${fit.vw}×${fit.vh}`);
    await touchDrag(page, '#stick', 35, 0, false);
    const before = await page.evaluate(() => window.__game.pos);
    await page.evaluate(() => window.__game.step(40));
    const after = await page.evaluate(() => window.__game.pos);
    ok(after.x - before.x > 10, 'Pixel 5 上摇杆可操控', `Δx=${(after.x - before.x).toFixed(1)}`);
    await ctx.close();
  }

  head('[8] 运行期报错');
  ok(errors.length === 0, '移动端无 console 报错', errors.length ? errors.slice(0, 3).join(' | ') : '');

  await browser.close();

  console.log('\n' + '='.repeat(58));
  console.log(`移动端测试  通过 ${pass} / ${pass + fail}`);
  if (fails.length) {
    console.log('\n失败项：');
    fails.forEach(f => console.log('  × ' + f));
  }
  console.log('='.repeat(58));
  process.exit(fail ? 1 : 0);
})();
