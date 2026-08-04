/* =====================================================================
   hud.js — 画布内 HUD（心/资源/小地图/Boss 血条/层名）+ DOM 面板同步
   布局参考原作：左上角是心 + 资源，右上角是小地图，Boss 血条在底部
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL, A = window.Art, It = window.Items, L = window.I18n;
  const E = A.ell, B = A.blob;

  /* --------------------- DOM 引用 --------------------- */
  const dom = {
    banner: document.getElementById('pickupBanner'),
    bannerName: document.querySelector('#pickupBanner .banner-name'),
    bannerDesc: document.querySelector('#pickupBanner .banner-desc'),
    stats: document.getElementById('statsPanel'),
    spItems: document.querySelector('#statsPanel .sp-items'),
    statEls: {},
  };
  ['speed', 'tears', 'damage', 'range', 'shotSpeed', 'luck'].forEach(k => {
    dom.statEls[k] = document.querySelector(`#statsPanel b[data-stat="${k}"]`);
  });

  /* HUD 自己持有的计时器，game.js 只管调用事件方法 */
  const S = {
    bannerT: 0,
    labelT: 0, labelName: '',
    hintT: 0, hintText: '',
    bossT: 0, bossName: '',
    clearT: 0,
  };

  /* --------------------- 心 --------------------- */
  function drawHearts(g, p) {
    const x0 = 8, y0 = 8, step = 13;
    const rows = Math.ceil(p.maxHearts / 6);
    for (let i = 0; i < p.maxHearts; i++) {
      const col = i % 6, row = Math.floor(i / 6);
      const x = x0 + col * step, y = y0 + row * 12;
      const filled = p.hearts - i * 2;      // 2 / 1 / <=0
      g.save();
      g.translate(x + 5, y + 5);
      // 空容器
      g.save(); g.globalAlpha = .85;
      It.heartShape(g, 5.2, '#3a1416', '#5a2022');
      g.restore();
      if (filled >= 2) {
        It.heartShape(g, 5.2, P.heart, P.heartHi);
      } else if (filled === 1) {
        g.save();
        g.beginPath(); g.rect(-7, -8, 7, 16); g.clip();
        It.heartShape(g, 5.2, P.heart, P.heartHi);
        g.restore();
      }
      g.restore();
    }
    // 魂心接在红心后面
    const soulCount = Math.ceil(p.soul / 2);
    for (let i = 0; i < soulCount; i++) {
      const idx = p.maxHearts + i;
      const col = idx % 6, row = Math.floor(idx / 6);
      const x = x0 + col * step, y = y0 + row * 12;
      g.save();
      g.translate(x + 5, y + 5);
      const half = (p.soul - i * 2) === 1;
      if (half) {
        g.save(); g.beginPath(); g.rect(-7, -8, 7, 16); g.clip();
        It.heartShape(g, 5.2, P.soul, P.soulHi);
        g.restore();
      } else {
        It.heartShape(g, 5.2, P.soul, P.soulHi);
      }
      g.restore();
    }
    return y0 + rows * 12 + Math.ceil(soulCount / 6) * 0;
  }

  /* --------------------- 资源（币/钥匙/弹） --------------------- */
  function drawRes(g, p, y) {
    const x = 10;
    g.font = '8px monospace'; g.textAlign = 'left';
    const row = (yy, drawIcon, val) => {
      g.save(); g.translate(x, yy); drawIcon(g); g.restore();
      g.fillStyle = P.uiWarm;
      g.fillText('×' + val, x + 7, yy + 3);
    };
    row(y + 6, (c) => {
      B(c, 0, 0, 4, 4, P.gold, P.ink, 1.4);
      c.fillStyle = P.goldLo; c.font = 'bold 6px monospace'; c.textAlign = 'center';
      c.fillText('¢', 0, 2.2);
    }, p.coins);
    row(y + 18, (c) => {
      B(c, 0, -1.6, 2.4, 2.4, P.gold, P.ink, 1.2);
      E(c, 0, -1.6, 1, 1, P.ink);
      c.fillStyle = P.gold; c.strokeStyle = P.ink; c.lineWidth = 1.1;
      c.beginPath(); c.rect(-.9, 0, 1.8, 4.6); c.fill(); c.stroke();
      c.beginPath(); c.rect(.8, 2.6, 2.2, 1.2); c.fill(); c.stroke();
    }, p.keys);
    row(y + 30, (c) => {
      B(c, 0, .6, 3.8, 3.6, '#2b2724', P.ink, 1.4);
      c.strokeStyle = '#7a5030'; c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(.8, -2.8); c.quadraticCurveTo(3, -4.4, 2.2, -5.8); c.stroke();
      E(c, 0, .8, 1.8, 1, P.blood);
    }, p.bombs);
  }

  /* --------------------- 小地图 --------------------- */
  function drawMap(g, game, big) {
    const fl = game.floor;
    const b = fl.bounds();
    const cw = big ? 22 : 11, ch = big ? 15 : 8, gap = 2;
    const gw = (b.x1 - b.x0 + 1) * (cw + gap) - gap;
    const gh = (b.y1 - b.y0 + 1) * (ch + gap) - gap;
    const x0 = big ? (640 - gw) / 2 : 640 - gw - 10;
    const y0 = big ? (360 - gh) / 2 : 10;

    g.save();
    if (big) {
      g.fillStyle = 'rgba(8,6,5,.82)';
      g.fillRect(x0 - 14, y0 - 24, gw + 28, gh + 38);
      g.strokeStyle = P.ink2; g.lineWidth = 2;
      g.strokeRect(x0 - 14, y0 - 24, gw + 28, gh + 38);
      g.fillStyle = P.uiWarm; g.font = '9px monospace'; g.textAlign = 'center';
      g.fillText(L.value(fl.name) + '  ·  ' + fl.count() + ' ' + L.text('hud.rooms'), x0 + gw / 2, y0 - 10);
    } else {
      g.globalAlpha = .78;
      g.fillStyle = 'rgba(8,6,5,.6)';
      g.fillRect(x0 - 4, y0 - 4, gw + 8, gh + 8);
    }

    fl.rooms.forEach(r => {
      if (!r.seen && !r.visited) return;
      const x = x0 + (r.gx - b.x0) * (cw + gap);
      const y = y0 + (r.gy - b.y0) * (ch + gap);
      const cur = r === game.room;
      const known = r.visited;
      let col = known ? '#6a5a48' : '#3a3229';
      if (r.type === 'boss') col = known || r.seen ? '#7a2222' : '#3a1a1a';
      if (r.type === 'treasure') col = '#8f6a1c';
      if (r.type === 'shop') col = '#4a5a3a';
      if (cur) col = '#d8cbb0';
      g.fillStyle = col;
      g.fillRect(x, y, cw, ch);
      g.strokeStyle = 'rgba(10,7,6,.9)'; g.lineWidth = 1;
      g.strokeRect(x + .5, y + .5, cw - 1, ch - 1);
      // 未清空的房间打个点
      if (known && !r.cleared) {
        g.fillStyle = P.bloodHi;
        g.fillRect(x + cw / 2 - 1, y + ch / 2 - 1, 2, 2);
      }
      // 图标
      const cx = x + cw / 2, cy = y + ch / 2;
      if (r.type === 'boss' && (r.seen || known)) {
        g.fillStyle = cur ? '#7a1414' : P.pale;
        g.beginPath(); g.arc(cx, cy - (big ? 1 : 0), big ? 3.4 : 1.8, 0, U.TAU); g.fill();
        if (big) {
          g.fillStyle = '#1a0e0c';
          g.fillRect(cx - 2, cy - 2, 1.4, 1.4); g.fillRect(cx + .6, cy - 2, 1.4, 1.4);
        }
      } else if (r.type === 'treasure') {
        g.fillStyle = cur ? '#8f6a1c' : P.goldHi;
        g.fillRect(cx - (big ? 3 : 1.5), cy - (big ? 2 : 1), big ? 6 : 3, big ? 4 : 2);
      } else if (r.type === 'shop') {
        g.fillStyle = cur ? '#3a4a2a' : P.gold;
        g.font = (big ? 9 : 6) + 'px monospace'; g.textAlign = 'center';
        g.fillText('¢', cx, cy + (big ? 3 : 2));
      } else if (cur) {
        g.fillStyle = '#3a2f28';
        g.beginPath(); g.arc(cx, cy, big ? 2.6 : 1.6, 0, U.TAU); g.fill();
      }
      // 门（大地图上画连线）
      if (big) {
        g.strokeStyle = 'rgba(216,203,176,.5)'; g.lineWidth = 1.4;
        for (const dir in r.doors) {
          const d = U.DIRS[dir];
          const nb = fl.at(r.gx + d.x, r.gy + d.y);
          if (!nb || (!nb.seen && !nb.visited)) continue;
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + d.x * (cw + gap) / 2, cy + d.y * (ch + gap) / 2);
          g.stroke();
        }
      }
    });
    g.restore();
  }

  /* --------------------- Boss 血条 --------------------- */
  function drawBossBar(g, boss) {
    // 画在房间地板内侧（y<Y1=330），否则会盖住下方的门
    const w = 268, h = 8, x = (640 - w) / 2, y = 314;
    g.save();
    g.fillStyle = 'rgba(8,6,5,.8)';
    g.fillRect(x - 3, y - 3, w + 6, h + 6);
    g.fillStyle = '#2a1010';
    g.fillRect(x, y, w, h);
    const k = U.clamp(boss.hp / boss.maxHp, 0, 1);
    const grd = g.createLinearGradient(0, y, 0, y + h);
    grd.addColorStop(0, P.bloodHi);
    grd.addColorStop(1, P.bloodLo);
    g.fillStyle = grd;
    g.fillRect(x, y, w * k, h);
    // 阶段分界线
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke();
    g.strokeStyle = P.ink; g.lineWidth = 1.4;
    g.strokeRect(x - .5, y - .5, w + 1, h + 1);
    g.fillStyle = P.uiWarm; g.font = '7px monospace'; g.textAlign = 'center';
    g.fillText(L.value(boss.title || boss.name), 320, y - 5);
    g.restore();
  }

  /* --------------------- 层名飘字 --------------------- */
  function drawFloorLabel(g, game) {
    if (S.labelT <= 0) return;
    const a = U.clamp(S.labelT / 1.6, 0, 1);
    g.save();
    g.globalAlpha = Math.min(1, a * 2);
    g.textAlign = 'center';
    g.fillStyle = P.uiWarm;
    g.font = 'bold 16px monospace';
    g.fillText(L.value(S.labelName || game.floor.name), 320, 176);
    g.font = '8px monospace';
    g.globalAlpha *= .8;
    const floorText = L.language === 'en'
      ? L.text('hud.floor') + ' ' + (game.floorIndex + 1) + ' · ' + game.floor.count() + ' ' + L.text('hud.rooms')
      : '第 ' + (game.floorIndex + 1) + ' 层 · ' + game.floor.count() + ' 个房间';
    g.fillText(floorText, 320, 190);
    g.restore();
  }

  /* --------------------- Boss 入场标题 --------------------- */
  function drawBossIntro(g) {
    if (S.bossT <= 0) return;
    const k = U.clamp(S.bossT / 1.5, 0, 1);
    g.save();
    g.globalAlpha = Math.min(1, k * 2.2);
    // 上下两条黑边，像原作的 Boss 介绍卡
    const h = 34 * Math.min(1, (1 - k) * 4 + .3);
    g.fillStyle = 'rgba(8,5,4,.78)';
    g.fillRect(0, 148, 640, h);
    g.textAlign = 'center';
    g.fillStyle = P.bloodHi;
    g.font = 'bold 15px monospace';
    g.fillText(L.value(S.bossName), 320, 170);
    g.fillStyle = P.uiWarm;
    g.font = '7px monospace';
    g.globalAlpha *= .7;
    g.fillText('B O S S', 320, 179);
    g.restore();
  }

  /* --------------------- 清房 / Boss 击杀提示 --------------------- */
  function drawClearFlash(g) {
    if (S.clearT <= 0) return;
    const k = U.clamp(S.clearT / 1.8, 0, 1);
    g.save();
    g.globalAlpha = Math.min(1, k * 2);
    g.textAlign = 'center';
    g.fillStyle = P.goldHi;
    g.font = 'bold 11px monospace';
    g.fillText(L.text('hud.bossDown'), 320, 132);
    g.font = '7px monospace';
    g.globalAlpha *= .8;
    g.fillStyle = P.uiWarm;
    g.fillText(L.text('hud.descend'), 320, 144);
    g.restore();
  }

  /* --------------------- 已拾道具条 --------------------- */
  function drawItemStrip(g, p) {
    const n = p.items.length;
    if (!n) return;
    const max = 10;
    const show = p.items.slice(-max);
    const y = 348;
    show.forEach((it, i) => {
      const x = 12 + i * 15;
      g.save();
      g.globalAlpha = .9;
      g.fillStyle = 'rgba(8,6,5,.5)';
      g.fillRect(x - 7, y - 7, 14, 14);
      g.translate(x, y);
      g.scale(.62, .62);
      it.icon(g);
      g.restore();
    });
    if (n > max) {
      g.fillStyle = P.uiWarm; g.font = '7px monospace'; g.textAlign = 'left';
      g.fillText('+' + (n - max), 12 + max * 15 - 4, y + 3);
    }
  }

  /* --------------------- 提示 --------------------- */
  function drawHints(g, game) {
    if (S.hintT > 0) {
      g.save();
      g.globalAlpha = U.clamp(S.hintT, 0, 1) * .9;
      g.fillStyle = P.uiWarm; g.font = '8px monospace'; g.textAlign = 'center';
      g.fillText(L.value(S.hintText), 320, 44);
      g.restore();
    }
    // 房间未清空时，门口画一个"锁着"的暗示
    const r = game.room;
    if (r && !r.cleared) {
      g.save();
      g.globalAlpha = .5 + Math.sin(r.t * 4) * .12;
      g.fillStyle = P.bloodHi;
      g.font = '7px monospace'; g.textAlign = 'center';
      g.fillText(L.text('hud.roomLocked'), 320, 344);
      g.restore();
    }
  }

  /* --------------------- DOM 同步 --------------------- */
  function syncStats(p) {
    const st = p.st;
    const set = (k, v) => { if (dom.statEls[k]) dom.statEls[k].textContent = v; };
    set('speed', U.fmt2(st.speed));
    set('tears', U.fmt2(st.tears));
    set('damage', U.fmt2(st.damage));
    set('range', U.fmt2(st.range));
    set('shotSpeed', U.fmt2(st.shotSpeed));
    set('luck', (st.luck > 0 ? '+' : '') + st.luck);
    if (dom.spItems) {
      if (!p.items.length) dom.spItems.textContent = L.text('no.items');
      else dom.spItems.textContent = p.items.map(i => L.value(i.name)).join(' · ');
    }
  }

  /* --------------------- 事件型 UI --------------------- */
  function pickupBanner(item) {
    if (!dom.banner) return;
    dom.bannerName.textContent = L.value(item.name);
    dom.bannerDesc.textContent = L.value(item.desc);
    dom.banner.classList.remove('hidden');
    S.bannerT = 2.6;
  }
  function showStats(p) {
    syncStats(p);
    if (dom.stats) dom.stats.classList.remove('hidden');
  }
  function hideStats() {
    if (dom.stats) dom.stats.classList.add('hidden');
  }
  function floorBanner(name) { S.labelName = name; S.labelT = 1.6; }
  function bossIntro(boss) { S.bossName = boss.title || boss.name; S.bossT = 1.5; }
  function bossDown() { S.clearT = 1.8; }
  function hint(text) { S.hintText = text; S.hintT = 1.6; }

  window.addEventListener('languagechange', () => {
    const game = window.__game && window.__game._g;
    if (!game || !game.player) return;
    syncStats(game.player);
    if (S.bannerT > 0 && game.lastPicked) {
      dom.bannerName.textContent = L.value(game.lastPicked.name);
      dom.bannerDesc.textContent = L.value(game.lastPicked.desc);
    }
    if (game.state === 'dead' || game.state === 'win') fillResults(game.state, game);
  });

  /** 每帧推进 HUD 自己的计时器 */
  function tick(dt) {
    if (S.bannerT > 0) {
      S.bannerT -= dt;
      if (S.bannerT <= 0 && dom.banner) dom.banner.classList.add('hidden');
    }
    if (S.labelT > 0) S.labelT -= dt;
    if (S.hintT > 0) S.hintT -= dt;
    if (S.bossT > 0) S.bossT -= dt;
    if (S.clearT > 0) S.clearT -= dt;
  }

  /* --------------------- 结算界面填数 --------------------- */
  function fillResults(kind, game) {
    const root = document.getElementById(kind === 'win' ? 'screenWin' : 'screenDead');
    if (!root) return;
    const p = game.player;
    const set = (k, v) => {
      const el = root.querySelector(`b[data-res="${k}"]`);
      if (el) el.textContent = v;
    };
    set('depth', game.floor ? L.value(game.floor.name) : '—');
    set('kills', p.kills);
    set('items', p.items.length);
    set('time', U.mmss(game.time));
    set('rooms', game.roomsSeen);
    set('dmg', Math.round(p.dmgDealt));

    // 道具图标条
    const strip = root.querySelector('[data-res="itemlist"]');
    if (strip) {
      strip.innerHTML = '';
      if (!p.items.length) {
        const em = document.createElement('span');
        em.className = 'strip-empty';
        em.textContent = L.text('no.items.collected');
        strip.appendChild(em);
      } else {
        p.items.forEach(it => {
          const c = document.createElement('canvas');
          c.width = 26; c.height = 26;
          c.title = L.value(it.name) + ' — ' + L.value(it.desc);
          const cg = c.getContext('2d');
          cg.imageSmoothingEnabled = false;
          cg.save(); cg.translate(13, 13); cg.scale(1.15, 1.15);
          it.icon(cg); cg.restore();
          strip.appendChild(c);
        });
      }
    }
    const killer = root.querySelector('[data-res="killer"]');
    if (killer) killer.textContent = game.killer ? L.format('killed.by', { name: L.value(game.killer) }) : '';

    drawPortrait(root.querySelector('canvas.portrait'), game, kind !== 'win');
  }

  /* --------------------- 结算界面画像 --------------------- */
  function drawPortrait(canvas, game, dead) {
    if (!canvas) return;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.translate(canvas.width / 2, canvas.height / 2 + 14);
    g.scale(2.6, 2.6);
    if (dead) {
      // 墓碑 + 躺平的以撒
      g.fillStyle = '#6a6258'; g.strokeStyle = P.ink; g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(-9, 4); g.lineTo(-9, -6);
      g.quadraticCurveTo(0, -15, 9, -6); g.lineTo(9, 4);
      g.closePath(); g.fill(); g.stroke();
      g.save(); g.globalAlpha = .3;
      E(g, -3, -6, 3, 4, '#a8a094'); g.restore();
      g.fillStyle = '#3a352f'; g.font = 'bold 5px monospace'; g.textAlign = 'center';
      g.fillText('RIP', 0, -3);
      g.strokeStyle = '#3a352f'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-4, 0); g.lineTo(4, 0); g.stroke();
      g.beginPath(); g.moveTo(-4, 2); g.lineTo(2, 2); g.stroke();
      // 地上的血
      g.save(); g.globalAlpha = .5;
      E(g, 0, 5, 12, 2.6, P.bloodLo); g.restore();
    } else {
      // 通关：举着心的以撒
      A.drawIsaac(g, 0, -2, { dir: 'down', walkT: 0 });
      g.save(); g.translate(0, -20); g.scale(.8, .8);
      It.heartShape(g, 5, P.heart, P.heartHi);
      g.restore();
      g.save(); g.globalAlpha = .3;
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * U.TAU;
        E(g, Math.cos(a) * 16, Math.sin(a) * 14 - 4, 1.4, 1.4, P.goldHi);
      }
      g.restore();
    }
    g.restore();
  }

  window.HUD = {
    dom, S,
    /* game.js 调用的事件接口 */
    setStats: syncStats,
    showStats, hideStats, pickupBanner, floorBanner, bossIntro, bossDown,
    hint, tick, fillResults, drawPortrait,
    /* 绘制零件（测试/复用） */
    drawHearts, drawRes, drawMap, drawBossBar, drawFloorLabel, drawItemStrip,

    draw(g, game) {
      const p = game.player;
      if (!p) return;
      const y = drawHearts(g, p);
      drawRes(g, p, y);
      drawMap(g, game, game.mapOpen);
      const boss = game.room && game.room.enemies.find(e => e.isBoss && !e.dead);
      if (boss && boss.introT <= 0) drawBossBar(g, boss);
      else drawItemStrip(g, p);
      drawFloorLabel(g, game);
      drawBossIntro(g);
      drawClearFlash(g);
      drawHints(g, game);
    },
  };
})();
