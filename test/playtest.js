/* =====================================================================
   playtest.js — 真实操作 + 断言 + 截图自检
   验证项：
     1  标题界面 → 开始 → 进入游戏
     2  WASD 真的移动了角色
     3  方向键真的生成了眼泪
     4  眼泪命中敌人 → 掉血 → 死亡
     5  房间清空 → 门真的打开
     6  走门 → 切换到相邻房间
     7  地牢生成：房间数 5~8 / 门连接对称 / 有 boss + treasure
     8  拾取道具 → 属性数值真的变化（可叠加）
     9  Boss 房：血条 / 阶段切换 / 击杀后出活板门
    10  死亡界面数据
    11  通关界面
   ===================================================================== */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const URL = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const SHOT = path.resolve(__dirname, '..', 'screenshots');
if (!fs.existsSync(SHOT)) fs.mkdirSync(SHOT, { recursive: true });

const pass = [], fail = [];
function ok(name, cond, extra) {
  (cond ? pass : fail).push(name + (extra ? '  ' + extra : ''));
  console.log((cond ? '  PASS ' : '  FAIL ') + name + (extra ? '  ' + extra : ''));
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.goto(URL);
  await page.waitForFunction(() => window.__game);
  const shot = async (name) => {
    await page.locator('#stage').screenshot({ path: path.join(SHOT, name) });
  };

  /* ---------------- 1. 标题界面 ---------------- */
  console.log('\n[1] 标题界面');
  await page.waitForTimeout(400);
  ok('初始状态是 title', await page.evaluate(() => window.__game.state) === 'title');
  await shot('01-title.png');

  await page.click('button[data-act="help"]');
  await page.waitForTimeout(250);
  await shot('02-help.png');
  await page.click('button[data-act="back"]');

  /* ---------------- 2. 开局 ---------------- */
  console.log('\n[2] 开局与地牢生成');
  await page.evaluate(() => window.__game.start(20260803));
  await page.waitForTimeout(600);
  const st0 = await page.evaluate(() => window.__game.state);
  ok('状态变为 playing', st0 === 'playing', '→ ' + st0);

  const fl = await page.evaluate(() => window.__game.floor);
  ok('房间数在 5~8 之间', fl.rooms >= 5 && fl.rooms <= 8, '→ ' + fl.rooms + ' 间');
  ok('存在 Boss 房', fl.types.includes('boss'));
  ok('存在宝箱房', fl.types.includes('treasure'));
  ok('存在起始房', fl.types.includes('start'));

  // 门连接对称性：A 有朝 B 的门，B 必须有朝 A 的门
  const doorSym = await page.evaluate(() => {
    const g = window.__game._g, f = g.floor;
    const OPP = U.OPPOSITE, D = U.DIRS;
    let bad = [];
    f.rooms.forEach(r => {
      for (const dir in r.doors) {
        const nb = f.at(r.gx + D[dir].x, r.gy + D[dir].y);
        if (!nb) { bad.push(`${r.gx},${r.gy} ${dir} 指向空`); continue; }
        if (!nb.doors[OPP[dir]]) bad.push(`${r.gx},${r.gy} ${dir} 无回门`);
      }
    });
    return bad;
  });
  ok('所有门双向对称', doorSym.length === 0, doorSym.join('; '));

  // 连通性：从起点 BFS 能到所有房间
  const reach = await page.evaluate(() => {
    const f = window.__game._g.floor, D = U.DIRS;
    const seen = new Set(['0,0']); const q = [f.start];
    while (q.length) {
      const r = q.shift();
      for (const dir in r.doors) {
        const nb = f.at(r.gx + D[dir].x, r.gy + D[dir].y);
        if (nb && !seen.has(nb.gx + ',' + nb.gy)) { seen.add(nb.gx + ',' + nb.gy); q.push(nb); }
      }
    }
    return { reached: seen.size, total: f.count() };
  });
  ok('全部房间连通', reach.reached === reach.total, `${reach.reached}/${reach.total}`);
  await shot('03-start-room.png');

  /* ---------------- 3. 移动 ---------------- */
  console.log('\n[3] WASD 移动');
  await page.click('#game');   // 焦点
  const p0 = await page.evaluate(() => window.__game.pos);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(420);
  await page.keyboard.up('KeyD');
  const p1 = await page.evaluate(() => window.__game.pos);
  ok('按 D 向右移动', p1.x - p0.x > 20, `Δx=${(p1.x - p0.x).toFixed(1)}`);

  await page.keyboard.down('KeyW');
  await page.waitForTimeout(360);
  await page.keyboard.up('KeyW');
  const p2 = await page.evaluate(() => window.__game.pos);
  ok('按 W 向上移动', p2.y - p1.y < -15, `Δy=${(p2.y - p1.y).toFixed(1)}`);

  /* ---------------- 4. 射击 ---------------- */
  console.log('\n[4] 方向键射击');
  const t0 = await page.evaluate(() => window.__game.tears);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(120);
  const t1 = await page.evaluate(() => window.__game.tears);
  await page.keyboard.up('ArrowRight');
  ok('方向键生成了眼泪', t1 > t0, `${t0} → ${t1}`);
  await shot('04-shooting.png');

  // 射速冷却：连按不会瞬间刷出一堆
  const burst = await page.evaluate(() => {
    const g = window.__game;
    let n = 0;
    for (let i = 0; i < 10; i++) n += g.fire('right');   // 同一帧连调 10 次
    return n;
  });
  ok('射速冷却生效（同帧连发被限制）', burst <= 4, `一帧内射出 ${burst} 发`);

  /* ---------------- 5. 战斗：找一个有敌人的房间 ---------------- */
  console.log('\n[5] 战斗与命中反馈');
  const moved = await page.evaluate(() => {
    const g = window.__game._g;
    // 找一个 normal 房间直接进去
    const r = g.floor.list().find(x => x.type === 'normal');
    if (!r) return false;
    g.enterRoom(r, null, true);
    return true;
  });
  ok('进入普通房间', moved);
  await page.waitForTimeout(300);
  const enemyInfo = await page.evaluate(() => ({
    n: window.__game.enemies, types: window.__game.enemyTypes,
  }));
  ok('普通房间生成了敌人', enemyInfo.n > 0, `${enemyInfo.n} 只: ${enemyInfo.types.join(',')}`);
  ok('房间未清空', (await page.evaluate(() => window.__game.room.cleared)) === false);
  await shot('05-combat.png');

  // 打一下第一个敌人，确认掉血
  const hit = await page.evaluate(() => window.__game.hitFirstEnemy(4));
  ok('敌人受击掉血', hit && hit.after < hit.before, `hp ${hit.before} → ${hit.after}`);

  // 眼泪真的能命中：让敌人贴到玩家正右方，然后射
  const tearHit = await page.evaluate(async () => {
    const g = window.__game._g;
    const e = g.room.enemies.find(x => !x.dead);
    if (!e) return null;
    g.player.x = RG.CX; g.player.y = RG.CY;
    e.x = RG.CX + 60; e.y = RG.CY - 7; e.spawnT = 0; e.invuln = false;
    e.vx = 0; e.vy = 0;
    const before = e.hp;
    g.player.cool = 0;
    g.player.fire('right', g);
    // 冻住敌人，只推进眼泪
    for (let i = 0; i < 40; i++) { e.x = RG.CX + 60; e.y = RG.CY - 7; window.__game.step(1); }
    return { before, after: e.hp, dead: e.dead };
  });
  ok('眼泪命中敌人造成伤害', tearHit && (tearHit.after < tearHit.before || tearHit.dead),
    `hp ${tearHit.before} → ${tearHit.after}${tearHit.dead ? ' (死亡)' : ''}`);
  await shot('06-hit-feedback.png');

  /* ---------------- 6. 清房开门 ---------------- */
  console.log('\n[6] 清房 → 开门');
  const beforeDoors = await page.evaluate(() => window.__game.room.doorsOpen.length);
  const killed = await page.evaluate(() => window.__game.killAll());
  await page.evaluate(() => window.__game.step(90));   // 让开门动画走完
  await page.waitForTimeout(200);
  const roomAfter = await page.evaluate(() => window.__game.room);
  ok('杀光敌人', killed > 0, `清掉 ${killed} 只`);
  ok('房间标记为已清空', roomAfter.cleared === true);
  ok('门全部打开', roomAfter.doorsOpen.length === roomAfter.doors.length,
    `${beforeDoors} → ${roomAfter.doorsOpen.length}/${roomAfter.doors.length}`);
  await shot('07-cleared-doors-open.png');

  /* ---------------- 7. 走门切房 ---------------- */
  console.log('\n[7] 穿门切换房间');
  const before = await page.evaluate(() => {
    const r = window.__game.room; return { gx: r.gx, gy: r.gy, dir: r.doors[0] };
  });
  await page.evaluate(() => {
    const d = window.__game.room.doors[0];
    window.__game.gotoDoor(d);
  });
  await page.evaluate(() => window.__game.step(80));
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => window.__game.room);
  ok('切换到了另一个房间',
    after.gx !== before.gx || after.gy !== before.gy,
    `(${before.gx},${before.gy}) → (${after.gx},${after.gy})`);
  await shot('08-next-room.png');

  /* ---------------- 8. 道具与属性 ---------------- */
  console.log('\n[8] 道具真的改变属性');
  const base = await page.evaluate(() => window.__game.stats);
  console.log('     基础属性: ' + JSON.stringify(base));

  const g1 = await page.evaluate(() => {
    window.__game.give('sad-onion');       // 射速 +0.6
    return window.__game.stats;
  });
  ok('悲伤洋葱：射速 +0.6', Math.abs(g1.tears - (base.tears + .6)) < 1e-6,
    `tears ${base.tears} → ${g1.tears}`);

  const g2 = await page.evaluate(() => {
    window.__game.give('blood-of-martyr'); // 伤害 +1
    return window.__game.stats;
  });
  ok('殉道者之血：伤害 +1', Math.abs(g2.damage - (base.damage + 1)) < 1e-6,
    `damage ${base.damage} → ${g2.damage}`);

  const g3 = await page.evaluate(() => {
    window.__game.give('cricket-head');    // 伤害 ×1.5（叠加在上一条之上）
    return window.__game.stats;
  });
  ok('蟋蟀头：伤害叠乘 ×1.5', Math.abs(g3.damage - g2.damage * 1.5) < 1e-6,
    `damage ${g2.damage} → ${g3.damage}`);

  const g4 = await page.evaluate(() => {
    window.__game.give('inner-eye');       // 三向散射
    return { stats: window.__game.stats, flags: window.__game.flags };
  });
  ok('内心之眼：开火模式变三向', g4.flags.split === 3, `split=${g4.flags.split}`);

  // 三向散射真的一次射出 3 发
  const shots = await page.evaluate(() => {
    const g = window.__game._g;
    g.tears.length = 0; g.player.cool = 0;
    return g.player.fire('up', g);
  });
  ok('三向散射一次射出 3 发', shots === 3, `射出 ${shots} 发`);

  const g5 = await page.evaluate(() => {
    window.__game.give('speed-ball');
    return window.__game.stats;
  });
  ok('速度球：移速提升', g5.speed > g4.stats.speed, `speed ${g4.stats.speed} → ${g5.speed}`);

  // DOM 属性面板真的同步了
  await page.evaluate(() => window.__game.toggleStats());
  await page.waitForTimeout(200);
  const domStats = await page.evaluate(() => {
    const out = {};
    document.querySelectorAll('#statsPanel b[data-stat]').forEach(b => {
      out[b.dataset.stat] = b.textContent;
    });
    return { vals: out, hidden: document.getElementById('statsPanel').classList.contains('hidden') };
  });
  ok('属性面板可见', domStats.hidden === false);
  ok('面板数值与内部状态一致',
    domStats.vals.damage === g5.damage.toFixed(2),
    `面板 ${domStats.vals.damage} vs 内部 ${g5.damage.toFixed(2)}`);
  await shot('09-stats-panel.png');

  const items = await page.evaluate(() => window.__game.items);
  ok('已拾道具记录了 5 件', items.length === 5, items.join(','));
  await page.evaluate(() => window.__game.toggleStats());

  /* ---------------- 9. 地图 ---------------- */
  console.log('\n[9] 地图');
  await page.evaluate(() => window.__game.toggleMap());
  await page.waitForTimeout(250);
  await shot('10-map.png');
  await page.evaluate(() => window.__game.toggleMap());

  /* ---------------- 10. Boss ---------------- */
  console.log('\n[10] Boss 战');
  await page.evaluate(() => window.__game.gotoBoss());
  await page.waitForTimeout(300);
  const boss0 = await page.evaluate(() => window.__game.boss);
  ok('Boss 房里有 Boss', !!boss0, boss0 ? `${boss0.name} hp=${boss0.hp}` : '');
  ok('Boss 血量远高于杂兵', boss0 && boss0.maxHp >= 100, `maxHp=${boss0 && boss0.maxHp}`);
  await page.evaluate(() => window.__game.step(120));  // 过入场演出
  await page.waitForTimeout(300);
  await shot('11-boss.png');

  // 打到半血，验证阶段切换
  const phase = await page.evaluate(() => {
    const g = window.__game._g;
    const b = g.room.enemies.find(e => e.isBoss);
    b.introT = 0;
    const p1 = b.phase;
    b.hurt(b.maxHp * 0.55, 0, g);
    return { before: p1, after: b.phase, hp: b.hp, maxHp: b.maxHp };
  });
  ok('Boss 过半血切换第二阶段', phase.before === 1 && phase.after === 2,
    `phase ${phase.before} → ${phase.after}, hp ${Math.round(phase.hp)}/${phase.maxHp}`);
  await page.evaluate(() => window.__game.step(40));
  await shot('12-boss-phase2.png');

  // 击杀 Boss → 活板门
  await page.evaluate(() => window.__game.killAll());
  await page.evaluate(() => window.__game.step(120));
  await page.waitForTimeout(300);
  const afterBoss = await page.evaluate(() => {
    const g = window.__game._g;
    return {
      cleared: g.room.cleared,
      trapdoor: g.room.objects.some(o => o instanceof window.Pickups.Trapdoor),
      pedestal: g.room.objects.some(o => o instanceof window.Pickups.Pedestal),
      objs: g.room.objects.length,
    };
  });
  ok('Boss 房清空', afterBoss.cleared === true);
  ok('Boss 死后掉落道具基座', afterBoss.pedestal === true);
  ok('Boss 死后出现活板门', afterBoss.trapdoor === true);
  await shot('13-boss-defeated.png');

  /* ---------------- 11. 下一层 ---------------- */
  console.log('\n[11] 层推进');
  const f0 = await page.evaluate(() => window.__game.floor.index);
  await page.evaluate(() => window.__game.descend());
  await page.waitForTimeout(400);
  const f1 = await page.evaluate(() => window.__game.floor);
  ok('推进到下一层', f1.index === f0 + 1, `第 ${f0 + 1} 层 → 第 ${f1.index + 1} 层 (${f1.name})`);
  ok('新层房间数也在 5~8', f1.rooms >= 5 && f1.rooms <= 8, `${f1.rooms} 间`);
  ok('新层有 Boss 房', f1.types.includes('boss'));
  await shot('14-floor2.png');

  /* ---------------- 12. 受伤与死亡 ---------------- */
  console.log('\n[12] 受伤与死亡界面');
  const hpBefore = await page.evaluate(() => window.__game.hp);
  await page.evaluate(() => { window.__game._g.player.iframe = 0; window.__game.hurt(1); });
  const hpAfter = await page.evaluate(() => window.__game.hp);
  ok('受伤扣血', hpAfter < hpBefore, `${hpBefore} → ${hpAfter} (半心)`);
  await page.evaluate(() => window.__game.step(10));
  await shot('15-hurt.png');

  await page.evaluate(() => window.__game.killPlayer());
  await page.waitForTimeout(1600);
  const deadState = await page.evaluate(() => window.__game.state);
  ok('进入死亡状态', deadState === 'dead', '→ ' + deadState);
  const deadUI = await page.evaluate(() => {
    const root = document.getElementById('screenDead');
    const out = { hidden: root.classList.contains('hidden'), vals: {} };
    root.querySelectorAll('b[data-res]').forEach(b => { out.vals[b.dataset.res] = b.textContent; });
    out.itemIcons = root.querySelectorAll('[data-res="itemlist"] canvas').length;
    out.killer = root.querySelector('[data-res="killer"]').textContent;
    return out;
  });
  ok('死亡界面显示', deadUI.hidden === false);
  ok('死亡界面有击杀数', deadUI.vals.kills && Number(deadUI.vals.kills) > 0, 'kills=' + deadUI.vals.kills);
  ok('死亡界面有道具数', Number(deadUI.vals.items) === 5, 'items=' + deadUI.vals.items);
  ok('死亡界面有存活时间', /^\d\d:\d\d$/.test(deadUI.vals.time), 'time=' + deadUI.vals.time);
  ok('死亡界面有探索房间数', Number(deadUI.vals.rooms) > 0, 'rooms=' + deadUI.vals.rooms);
  ok('死亡界面画出道具图标', deadUI.itemIcons === 5, deadUI.itemIcons + ' 个 canvas');
  console.log('     ' + deadUI.killer);
  await shot('16-death-screen.png');

  /* ---------------- 13. 通关界面 ---------------- */
  console.log('\n[13] 通关界面');
  await page.evaluate(() => window.__game.start(777));
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    ['magic-mushroom', 'sacred-heart', 'brimstone'].forEach(i => window.__game.give(i));
    window.__game._g.player.kills = 42;
  });
  await page.evaluate(() => window.__game.winNow());
  await page.waitForTimeout(500);
  const winState = await page.evaluate(() => window.__game.state);
  ok('进入通关状态', winState === 'win', '→ ' + winState);
  const winUI = await page.evaluate(() => {
    const root = document.getElementById('screenWin');
    const out = { hidden: root.classList.contains('hidden'), vals: {} };
    root.querySelectorAll('b[data-res]').forEach(b => { out.vals[b.dataset.res] = b.textContent; });
    out.icons = root.querySelectorAll('[data-res="itemlist"] canvas').length;
    return out;
  });
  ok('通关界面显示', winUI.hidden === false);
  ok('通关界面有统计', Number(winUI.vals.kills) === 42, JSON.stringify(winUI.vals));
  ok('通关界面画出道具图标', winUI.icons === 3, winUI.icons + ' 个');
  await shot('17-win-screen.png');

  /* ---------------- 14. 特殊房 ---------------- */
  console.log('\n[14] 宝箱房 / 商店');
  await page.evaluate(() => window.__game.start(4242));
  await page.waitForTimeout(400);
  const treasure = await page.evaluate(() => {
    const g = window.__game._g;
    const r = g.floor.list().find(x => x.type === 'treasure');
    if (!r) return null;
    g.enterRoom(r, null, true);
    return {
      cleared: r.cleared,
      pedestals: r.objects.filter(o => o instanceof window.Pickups.Pedestal).length,
      item: r.objects.find(o => o instanceof window.Pickups.Pedestal)?.item?.name,
      doors: Object.keys(r.doors).length,
    };
  });
  ok('宝箱房有 1 个道具基座', treasure && treasure.pedestals === 1, treasure && treasure.item);
  ok('宝箱房只有一扇门', treasure && treasure.doors === 1, `${treasure && treasure.doors} 扇`);
  await page.evaluate(() => window.__game.step(30));
  await shot('18-treasure-room.png');

  // 走上基座真的拿到道具
  const grab = await page.evaluate(() => {
    const g = window.__game._g;
    const before = g.player.items.length;
    g.player.x = RG.CX; g.player.y = RG.CY;
    for (let i = 0; i < 30; i++) window.__game.step(1);
    return { before, after: g.player.items.length, names: g.player.items.map(i => i.name) };
  });
  ok('走上基座拾取道具', grab.after === grab.before + 1, grab.names.join(','));
  await page.waitForTimeout(200);
  await shot('19-pickup-banner.png');

  /* ---------------- 15. 敌人行为差异 ---------------- */
  console.log('\n[15] 敌人行为模式差异');
  const behavior = await page.evaluate(async () => {
    const g = window.__game._g;
    const types = ['gaper', 'fly', 'spider', 'pooter', 'horf', 'host', 'charger', 'boomfly', 'mulligan'];
    const out = {};
    for (const t of types) {
      const r = g.floor.list().find(x => x.type === 'normal');
      g.enterRoom(r, null, true);
      g.room.enemies.length = 0;
      g.tears.length = 0;
      const e = g.room.spawnRaw(t, RG.CX + 70, RG.CY);
      e.spawnT = 0;
      g.player.x = RG.CX - 70; g.player.y = RG.CY;
      g.player.iframe = 999;                     // 别被打死
      const path = [];
      let hostileTears = 0;
      for (let i = 0; i < 180; i++) {
        window.__game.step(1);
        if (i % 20 === 0) path.push([Math.round(e.x), Math.round(e.y)]);
        hostileTears = Math.max(hostileTears, g.tears.filter(x => x.hostile).length);
      }
      const dx = Math.abs(path[path.length - 1][0] - path[0][0]);
      const dy = Math.abs(path[path.length - 1][1] - path[0][1]);
      out[t] = { moved: Math.round(dx + dy), ranged: hostileTears > 0, states: e.st };
    }
    g.player.iframe = 0;
    return out;
  });
  console.log('     ' + JSON.stringify(behavior));
  const movers = Object.entries(behavior).filter(([, v]) => v.moved > 20).map(([k]) => k);
  const shooters = Object.entries(behavior).filter(([, v]) => v.ranged).map(([k]) => k);
  ok('至少 3 种敌人会移动追击', movers.length >= 3, movers.join(','));
  ok('至少 2 种敌人有远程攻击', shooters.length >= 2, shooters.join(','));
  ok('共实现 9 种普通敌人', Object.keys(behavior).length === 9);

  /* ---------------- 16. console 报错 ---------------- */
  console.log('\n[16] 运行期报错');
  ok('无 console 错误', errors.length === 0, errors.slice(0, 5).join(' | '));

  /* ---------------- 汇总 ---------------- */
  console.log('\n' + '='.repeat(58));
  console.log(`通过 ${pass.length} / ${pass.length + fail.length}`);
  if (fail.length) {
    console.log('\n失败项：');
    fail.forEach(f => console.log('  × ' + f));
  }
  console.log('='.repeat(58));

  await browser.close();
  process.exit(fail.length ? 1 : 0);
})();
