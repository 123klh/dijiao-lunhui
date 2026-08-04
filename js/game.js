/* =====================================================================
   game.js — 主循环 / 状态机 / 房间切换 / 层推进 / 结算 / window.__game
   状态：title | help | playing | paused | dead | win
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL, A = window.Art, RG = window.RG;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const SCREENS = {
    title: document.getElementById('screenTitle'),
    help: document.getElementById('screenHelp'),
    dead: document.getElementById('screenDead'),
    win: document.getElementById('screenWin'),
    pause: document.getElementById('screenPause'),
  };
  const touchEl = document.getElementById('touch');

  function showScreen(name) {
    for (const k in SCREENS) {
      if (!SCREENS[k]) continue;
      SCREENS[k].classList.toggle('hidden', k !== name);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 画布自适应：内部固定 640×360，外部整数倍放大                        */
  /* ------------------------------------------------------------------ */
  function fitCanvas() {
    const pad = window.innerWidth < 720 ? 0 : 16;
    const aw = window.innerWidth - pad, ah = window.innerHeight - pad;
    // 手机上必须允许缩小到 1 倍以下，否则 640 宽的画布会溢出屏幕
    const scale = Math.max(.35, Math.min(aw / 640, ah / 360));
    canvas.style.width = Math.floor(640 * scale) + 'px';
    canvas.style.height = Math.floor(360 * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvas);

  /* 只在真正的触屏设备上显示虚拟摇杆：桌面浏览器即使支持 touch 事件
     也不该占掉画面。pointer:coarse 才是"手指操作"的可靠信号。 */
  const isTouch =
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    ((('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.innerWidth < 900);

  /* ================================================================== */
  class Game {
    constructor() {
      this.state = 'title';
      this.fx = window.FX;
      this.hud = window.HUD;
      this.tears = [];
      this.player = null;
      this.floor = null;
      this.room = null;
      this.floorIndex = 0;
      this.seed = 0;
      this.time = 0;
      this.roomsSeen = 0;
      this.transition = null;      // 房间切换动画
      this.killer = '';
      this.running = false;
      this.mapOpen = false;
      this.statsOpen = false;
      this.pickupBannerT = 0;
      this.lastPicked = null;
      this.won = false;
      this.acc = 0;
      this.prev = 0;
      this.frame = 0;
      this.bossRef = null;
    }

    /* --------------------------- 开局 --------------------------- */
    start(seed) {
      this.seed = seed == null ? (Math.random() * 1e9) | 0 : seed;
      this.player = new window.Player();
      this.tears.length = 0;
      this.fx.clear(); this.fx.clearDecals();
      this.floorIndex = 0;
      this.time = 0;
      this.roomsSeen = 0;
      this.killer = '';
      this.won = false;
      this.mapOpen = false;
      this.statsOpen = false;
      this.buildFloor();
      this.state = 'playing';
      this.running = true;
      showScreen(null);
      this.hud.setStats(this.player);
      this.hud.hideStats();
      if (isTouch && touchEl) touchEl.classList.remove('hidden');
      Sfx.resume();
      Sfx.descend();
    }

    buildFloor() {
      this.floor = new window.Floor(this.floorIndex, (this.seed + this.floorIndex * 7919) | 0);
      this.room = this.floor.start;
      this.room.visited = true;
      this.roomsSeen++;
      this.player.x = RG.CX; this.player.y = RG.CY;
      this.player.vx = 0; this.player.vy = 0;
      this.tears.length = 0;
      this.fx.clearDecals();
      this.enterRoom(this.room, null, true);
    }

    descend() {
      this.floorIndex++;
      if (this.floorIndex >= window.FLOORS.length) { this.doWin(); return; }
      Sfx.descend();
      this.fx.flash('#000', .5, 1);
      this.buildFloor();
      this.hud.floorBanner(this.floor.name);
    }

    /* --------------------------- 房间 --------------------------- */
    enterRoom(room, fromDir, first) {
      this.room = room;
      room.visited = true;
      room.seen = true;
      this.floor.revealAround(room);
      if (!room.bg) room.buildBg();
      room.populate(this);
      this.tears.length = 0;
      this.fx.clearDecals();
      if (!first && fromDir) {
        // 从对面的门走进来
        const opp = U.OPPOSITE[fromDir];
        const [dx, dy] = room.doorPos(opp);
        const push = 26;
        this.player.x = dx + (opp === 'left' ? push : opp === 'right' ? -push : 0);
        this.player.y = dy + (opp === 'up' ? push : opp === 'down' ? -push : 0);
        this.player.vx = 0; this.player.vy = 0;
        Sfx.doorEnter();
      }
      if (!room.countedSeen) { room.countedSeen = true; if (!first) this.roomsSeen++; }
      this.bossRef = room.type === 'boss' ? room.enemies.find(e => e.isBoss) || null : null;
      if (room.type === 'boss' && this.bossRef) this.hud.bossIntro(this.bossRef);
    }

    tryDoor() {
      const dir = this.room.doorHit(this.player);
      if (!dir) return;
      const d = this.room.doors[dir];
      const nb = this.floor.at(d.to.x, d.to.y);
      if (!nb) return;
      this.transition = { dir, from: this.room, to: nb, t: 0 };
    }

    updateTransition(dt) {
      const tr = this.transition;
      tr.t += dt * 4.2;
      if (tr.t >= .5 && !tr.done) {
        tr.done = true;
        this.enterRoom(tr.to, tr.dir);
      }
      if (tr.t >= 1) this.transition = null;
    }

    /* --------------------------- 事件 --------------------------- */
    addTear(o) {
      const t = new window.Tear(o);
      this.tears.push(t);
      return t;
    }

    onEnemyKilled(e) {
      this.player.kills++;
      // 掉落
      const chance = e.isBoss ? 1 : .12 + this.player.st.luck * .012;
      if (!e.isBoss && Math.random() < chance) {
        const kinds = ['coin', 'coin', 'halfheart', 'bomb', 'key'];
        const k = kinds[Math.floor(Math.random() * kinds.length)];
        this.room.objects.push(new window.Pickups.Pickup(k, e.x, e.y));
      }
    }

    onBossDown(room) {
      // Boss 房清空：掉一个道具 + 一颗心 + 活板门
      const item = this.floor.pool.take();
      room.objects.push(new window.Pickups.Pedestal(item, RG.CX - 46, RG.CY + 6));
      room.objects.push(new window.Pickups.Pickup('heart', RG.CX + 46, RG.CY + 6));
      const last = this.floorIndex >= window.FLOORS.length - 1;
      if (last) {
        setTimeout(() => { if (this.running) this.doWin(); }, 1400);
      } else {
        room.objects.push(new window.Pickups.Trapdoor(RG.CX, RG.CY + 54));
      }
      this.hud.bossDown();
    }

    pickItem(item, x, y) {
      this.player.pick(item);
      this.lastPicked = item;
      this.fx.sparkle(x, y - 10, 18, P.goldHi);
      this.fx.flash('#fff', .2, .3);
      this.fx.shake(2.4, .16);
      Sfx.item();
      this.hud.pickupBanner(item);
      this.hud.setStats(this.player);
    }

    onPlayerDead() {
      const e = this.room.nearestEnemy(this.player.x, this.player.y, 400);
      this.killer = e ? e.name : (this.killer || '地窖');
      setTimeout(() => {
        if (!this.running) return;
        this.state = 'dead';
        this.hud.fillResults('dead', this);
        showScreen('dead');
      }, 1100);
    }

    doWin() {
      if (this.state === 'win') return;
      this.won = true;
      this.state = 'win';
      this.fx.flash('#fff', .8, .8);
      Sfx.win();
      this.hud.fillResults('win', this);
      showScreen('win');
    }

    toTitle() {
      this.running = false;
      this.state = 'title';
      showScreen('title');
      if (touchEl) touchEl.classList.add('hidden');
      this.hud.hideStats();
    }

    /* --------------------------- 主更新 --------------------------- */
    update(dt) {
      const I = window.Input;

      // 全局快捷键
      if (this.state === 'playing' || this.state === 'paused') {
        if (I.consumeKey('KeyP') || I.consumeKey('Escape')) {
          if (this.state === 'playing') { this.state = 'paused'; showScreen('pause'); }
          else { this.state = 'playing'; showScreen(null); }
        }
        if (I.consumeKey('KeyM') || I.isMapBtn()) this.mapOpen = !this.mapOpen;
        if (I.consumeKey('Tab') || I.isStatsBtn()) {
          this.statsOpen = !this.statsOpen;
          this.statsOpen ? this.hud.showStats(this.player) : this.hud.hideStats();
        }
        if (I.consumeKey('KeyE')) this.player && this.player.placeBomb(this);
      }
      if (this.state === 'dead' && I.consumeKey('KeyR')) { this.start(); return; }

      this.hud.tick(dt);
      if (this.state !== 'playing') { this.fx.update(dt); return; }

      this.time += dt;
      this.frame++;

      if (this.transition) {
        this.updateTransition(dt);
        this.fx.update(dt);
        return;
      }

      this.player.update(dt, this, I);
      this.room.update(dt, this);

      // 眼泪
      for (let i = this.tears.length - 1; i >= 0; i--) {
        const t = this.tears[i];
        t.update(dt, this);
        if (!t.dead) this.collideTear(t);
        if (t.dead) {
          if (t.explode) {
            this.fx.boom(t.x, t.y, 34); this.fx.shake(4, .2); Sfx.explode();
            this.room.enemies.forEach(e => {
              if (!e.dead && U.dist(t.x, t.y, e.x, e.y) < 34)
                e.hurt(t.dmg, U.angleTo(t.x, t.y, e.x, e.y), this);
            });
            this.room.breakRocks(t.x, t.y, 34, this);
          }
          this.tears.splice(i, 1);
        }
      }

      this.fx.update(dt);

      // 清房后可以走门
      if (this.room.cleared) this.tryDoor();
    }

    /** 眼泪 vs 敌人/玩家 */
    collideTear(t) {
      if (t.hostile) {
        const p = this.player;
        if (!p.dead && U.hitCC(t.x, t.y, t.r, p.x, p.y - 3, p.r)) {
          if (p.hurt(1, Math.atan2(t.vy, t.vx), this)) { t.pop(this); }
        }
        return;
      }
      const list = this.room.enemies;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.dead || e.spawnT > 0 || e.introT > 0) continue;
        // Boss 的苍蝇盾
        if (e.isBoss && e.d.shield && e.d.shield(e, t, this)) {
          if (!t.pierce) t.pop(this);
          return;
        }
        if (U.hitCC(t.x, t.y, t.r, e.x, e.y, e.r * .92)) {
          if (!t.canHit(e)) continue;
          const before = e.hp;
          e.hurt(t.dmg, Math.atan2(t.vy, t.vx), this);
          this.player.dmgDealt += Math.min(before, t.dmg);
          this.fx.float(e.x, e.y - e.r - 4, String(Math.round(t.dmg)), P.uiWarm);
          if (!t.pierce) { t.pop(this); return; }
        }
      }
    }

    /* --------------------------- 绘制 --------------------------- */
    draw() {
      const g = ctx;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#070504';
      g.fillRect(0, 0, 640, 360);

      if (this.state === 'title' || !this.room) {
        this.drawTitleBg(g);
        return;
      }

      const [sx, sy] = this.fx.shakeOffset();
      g.save();
      g.translate(Math.round(sx), Math.round(sy));

      // 房间切换：整屏滑动
      let ox = 0, oy = 0;
      if (this.transition) {
        const tr = this.transition;
        const k = tr.t;
        const D = U.DIRS[tr.dir];
        // 0→.5 推出去，.5→1 推进来
        const e = k < .5 ? k * 2 : (1 - k) * 2;
        ox = -D.x * e * 90; oy = -D.y * e * 90;
        g.translate(ox, oy);
      }

      // 地板 / 墙
      g.drawImage(this.room.bg, 0, 0);
      this.fx.drawDecals(g);

      // 地面物件（活板门要在最底层）
      this.room.objects.forEach(o => { if (o instanceof window.Pickups.Trapdoor) o.draw(g); });
      this.room.drawRocks(g);
      this.room.objects.forEach(o => { if (!(o instanceof window.Pickups.Trapdoor)) o.draw(g); });

      // 角色：按 y 排序，制造前后遮挡
      const draws = [];
      this.room.enemies.forEach(e => draws.push([e.y, e]));
      if (!this.player.dead || true) draws.push([this.player.y, this.player]);
      draws.sort((a, b) => a[0] - b[0]);
      draws.forEach(d => d[1].draw(g));

      // 眼泪
      this.tears.forEach(t => t.draw(g));
      // 粒子
      this.fx.draw(g);
      // 门（画在最上层，才能盖住走进门洞的角色）
      this.room.drawDoors(g);
      // 氛围光
      this.room.drawAmbient(g);
      this.fx.drawFloats(g);

      g.restore();

      // HUD 不跟随抖动
      this.hud.draw(g, this);
      this.fx.drawFlash(g, 640, 360);

      if (this.state === 'paused') {
        g.save();
        g.fillStyle = 'rgba(6,4,3,.5)';
        g.fillRect(0, 0, 640, 360);
        g.restore();
      }
    }

    /** 标题界面背景：一只在黑暗里发抖的以撒 */
    drawTitleBg(g) {
      const t = performance.now() / 1000;
      const th = window.THEMES.basement;
      g.fillStyle = th.wallLo;
      g.fillRect(0, 0, 640, 360);
      // 地板
      g.fillStyle = th.floor;
      g.fillRect(0, 200, 640, 160);
      const R = new U.RNG(99);
      for (let y = 200; y < 360; y += 40) {
        for (let x = 0; x < 640; x += 40) {
          g.save(); g.globalAlpha = .05 + R.f() * .08;
          g.fillStyle = R.chance(.5) ? '#000' : th.floorHi;
          g.fillRect(x, y, 40, 40); g.restore();
        }
      }
      g.strokeStyle = th.grout; g.lineWidth = 1.2; g.globalAlpha = .6;
      for (let x = 0; x <= 640; x += 40) { g.beginPath(); g.moveTo(x, 200); g.lineTo(x, 360); g.stroke(); }
      for (let y = 200; y <= 360; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(640, y); g.stroke(); }
      g.globalAlpha = 1;

      // 远处的门
      g.fillStyle = '#0d0908';
      g.fillRect(288, 120, 64, 84);
      g.strokeStyle = th.rockLo; g.lineWidth = 4;
      g.strokeRect(288, 120, 64, 84);

      // 以撒站在门前
      A.drawIsaac(g, 320, 268, { dir: 'down', walkT: 0, scale: 2.2 });
      // 几只苍蝇绕圈
      for (let i = 0; i < 3; i++) {
        const a = t * (1 + i * .3) + i * 2.1;
        const x = 320 + Math.cos(a) * (70 + i * 26);
        const y = 250 + Math.sin(a * 1.3) * (24 + i * 8);
        A.sprite(g, x, y, 0, (c) => {
          c.save(); c.globalAlpha = .4;
          A.ell(c, -3, -1, 4, 1.6, P.wing); A.ell(c, 3, -1, 4, 1.6, P.wing);
          c.restore();
          A.blob(c, 0, 0, 4, 3.6, P.fly, P.ink, 1.5);
          A.ell(c, -1.3, -.8, 1, 1.1, P.bloodHi);
          A.ell(c, 1.3, -.8, 1, 1.1, P.bloodHi);
        });
      }
      // 暗角
      const gr = g.createRadialGradient(320, 200, 70, 320, 200, 380);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(1, 'rgba(0,0,0,.9)');
      g.fillStyle = gr; g.fillRect(0, 0, 640, 360);
    }
  }

  /* ================================================================== */
  const game = new Game();

  /* --------------------------- 按钮绑定 --------------------------- */
  document.querySelectorAll('[data-act]').forEach(btn => {
    const act = btn.dataset.act;
    const go = (e) => {
      e && e.preventDefault();
      Sfx.init(); Sfx.resume(); Sfx.ui();
      switch (act) {
        case 'start': game.start(); break;
        case 'help': showScreen('help'); break;
        case 'back': showScreen('title'); break;
        case 'restart': game.start(); break;
        case 'title': game.toTitle(); break;
        case 'resume': game.state = 'playing'; showScreen(null); break;
      }
    };
    btn.addEventListener('click', go);
  });

  // 标题界面按任意键开始
  window.addEventListener('keydown', (e) => {
    if (game.state === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
      Sfx.init(); game.start();
    }
  });

  /* --------------------------- 主循环 --------------------------- */
  const STEP = 1 / 60;
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > .25) dt = .25;              // 切标签页回来不要一次性模拟几百帧
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 6) {
      game.update(STEP);
      acc -= STEP;
    }
    game.draw();
    requestAnimationFrame(loop);
  }

  fitCanvas();
  showScreen('title');
  requestAnimationFrame(loop);

  /* ================================================================== */
  /* 调试接口：供 Playwright 断言                                        */
  /* ================================================================== */
  window.__game = {
    /* --- 状态查询 --- */
    get state() { return game.state; },
    get hp() { return game.player ? game.player.hearts : 0; },
    get maxHp() { return game.player ? game.player.maxHearts * 2 : 0; },
    get soul() { return game.player ? game.player.soul : 0; },
    get enemies() { return game.room ? game.room.aliveCount() : 0; },
    get enemyTypes() { return game.room ? game.room.enemies.filter(e => !e.dead).map(e => e.type) : []; },
    get enemyHp() { return game.room ? game.room.enemies.filter(e => !e.dead).map(e => e.hp) : []; },
    get tears() { return game.tears.length; },
    get room() {
      if (!game.room) return null;
      return {
        gx: game.room.gx, gy: game.room.gy, type: game.room.type,
        cleared: game.room.cleared,
        doors: Object.keys(game.room.doors),
        doorsOpen: Object.keys(game.room.doors).filter(d => game.room.doors[d].anim > .9),
        rocks: game.room.rocks.length,
        objects: game.room.objects.length,
      };
    },
    get floor() {
      if (!game.floor) return null;
      return {
        index: game.floorIndex, name: game.floor.name,
        rooms: game.floor.count(),
        types: game.floor.list().map(r => r.type),
        layout: game.floor.list().map(r => ({
          x: r.gx, y: r.gy, type: r.type, doors: Object.keys(r.doors),
        })),
      };
    },
    get items() { return game.player ? game.player.items.map(i => i.id) : []; },
    get itemNames() { return game.player ? game.player.items.map(i => i.name) : []; },
    get stats() { return game.player ? Object.assign({}, game.player.st) : null; },
    get flags() { return game.player ? Object.assign({}, game.player.fl) : null; },
    get kills() { return game.player ? game.player.kills : 0; },
    get coins() { return game.player ? game.player.coins : 0; },
    get keys() { return game.player ? game.player.keys : 0; },
    get bombs() { return game.player ? game.player.bombs : 0; },
    get time() { return game.time; },
    get pos() { return game.player ? { x: game.player.x, y: game.player.y } : null; },
    get boss() {
      const b = game.room && game.room.enemies.find(e => e.isBoss);
      return b ? { name: b.name, hp: b.hp, maxHp: b.maxHp, phase: b.phase } : null;
    },
    get roomsSeen() { return game.roomsSeen; },
    get particles() { return window.FX.count ? window.FX.count() : 0; },

    /* --- 测试用操作 --- */
    start(seed) { Sfx.init(); game.start(seed); },
    toTitle() { game.toTitle(); },
    fire(dir) { return game.player ? game.player.fire(dir, game) : 0; },
    /** 直接给玩家一个指定 id 的道具 */
    give(id) {
      const it = window.Items.byId[id];
      if (!it || !game.player) return false;
      game.pickItem(it, game.player.x, game.player.y);
      return true;
    },
    /** 杀光当前房间的敌人（测试清房开门） */
    killAll() {
      if (!game.room) return 0;
      const n = game.room.aliveCount();
      game.room.enemies.slice().forEach(e => { if (!e.dead) e.hurt(1e6, 0, game); });
      return n;
    },
    /** 直接伤害当前房间第一个敌人 */
    hitFirstEnemy(dmg) {
      const e = game.room && game.room.enemies.find(x => !x.dead);
      if (!e) return null;
      e.invuln = false;
      const before = e.hp;
      e.hurt(dmg == null ? 5 : dmg, 0, game);
      return { before, after: e.hp, dead: e.dead };
    },
    teleport(x, y) {
      if (!game.player) return false;
      game.player.x = x; game.player.y = y;
      game.player.vx = 0; game.player.vy = 0;
      return true;
    },
    /** 走到某个门口，触发切房 */
    gotoDoor(dir) {
      if (!game.room || !game.room.doors[dir]) return false;
      const [x, y] = game.room.doorPos(dir);
      const D = U.DIRS[dir];
      game.player.x = x - D.x * 4; game.player.y = y - D.y * 4;
      return true;
    },
    /** 直接跳到 Boss 房 */
    gotoBoss() {
      const b = game.floor && game.floor.bossRoom();
      if (!b) return false;
      game.enterRoom(b, null, true);
      game.player.x = RG.CX; game.player.y = RG.CY + 90;
      return true;
    },
    setHp(halves) { if (game.player) game.player.hearts = halves; },
    hurt(n) { return game.player ? game.player.hurt(n == null ? 1 : n, null, game) : false; },
    killPlayer() {
      if (!game.player) return;
      game.player.iframe = 0;
      game.player.hearts = 0; game.player.soul = 0; game.player.lives = 0;
      game.player.die(game);
    },
    descend() { game.descend(); },
    /** 跳到最后一层，用于测试通关 */
    gotoLastFloor() {
      game.floorIndex = window.FLOORS.length - 1;
      game.buildFloor();
      return game.floor.name;
    },
    winNow() { game.doWin(); },
    toggleMap() { game.mapOpen = !game.mapOpen; },
    toggleStats() {
      game.statsOpen = !game.statsOpen;
      game.statsOpen ? window.HUD.showStats(game.player) : window.HUD.hideStats();
    },
    showTouch(on) {
      if (touchEl) touchEl.classList.toggle('hidden', !on);
    },
    /** 让测试可以推进固定帧数（不依赖真实时间） */
    step(frames) {
      const n = frames == null ? 1 : frames;
      for (let i = 0; i < n; i++) game.update(1 / 60);
    },
    _g: game,
  };
})();
