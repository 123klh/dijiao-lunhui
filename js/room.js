/* =====================================================================
   room.js — 单个房间。负责：
     · 13×7 网格布局（和原作同规格），石头/尖刺/便便障碍
     · 地板与墙壁的程序化贴图（缓存到离屏画布，每房间只画一次）
     · 门：有邻居才有门；清房前关闭，清房后打开
     · 碰撞：墙、障碍、敌人互斥、眼泪撞墙
     · 炸弹
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL, A = window.Art;
  const E = A.ell, B = A.blob;

  /* 房间几何（内部分辨率 640×360） */
  const TILE = 40, COLS = 13, ROWS = 7;
  const X0 = 60, Y0 = 50;
  const W = COLS * TILE, H = ROWS * TILE;      // 520 × 280
  const X1 = X0 + W, Y1 = Y0 + H;              // 580 , 330
  const CX = X0 + W / 2, CY = Y0 + H / 2;
  const WALL = 26;                              // 墙的视觉厚度
  const DOOR_W = 56;

  const G = {
    TILE, COLS, ROWS, X0, Y0, X1, Y1, W, H, CX, CY, WALL, DOOR_W,
    cell(c, r) { return [X0 + c * TILE + TILE / 2, Y0 + r * TILE + TILE / 2]; },
  };

  /* ------------------------------------------------------------------ */
  /* 炸弹                                                                */
  /* ------------------------------------------------------------------ */
  class Bomb {
    constructor(x, y) {
      this.x = x; this.y = y; this.r = 6;
      this.fuse = 1.5; this.remove = false; this.t = 0;
      this.vx = 0; this.vy = 0;
    }
    update(dt, g) {
      this.t += dt; this.fuse -= dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.vx -= this.vx * Math.min(1, 5 * dt);
      this.vy -= this.vy * Math.min(1, 5 * dt);
      g.room.clampPoint(this, 8);
      if (this.fuse <= 0) this.blow(g);
    }
    blow(g) {
      this.remove = true;
      const R = 46;
      g.fx.boom(this.x, this.y, R);
      g.fx.shake(6, .3);
      g.fx.addDecal(this.x, this.y, 20, '#1a1210');
      Sfx.explode();
      g.room.enemies.forEach(e => {
        if (!e.dead && U.dist(this.x, this.y, e.x, e.y) < R)
          e.hurt(60, U.angleTo(this.x, this.y, e.x, e.y), g);
      });
      if (U.dist(this.x, this.y, g.player.x, g.player.y) < R * .8)
        g.player.hurt(1, U.angleTo(this.x, this.y, g.player.x, g.player.y), g);
      g.room.breakRocks(this.x, this.y, R, g);
    }
    draw(g) {
      const near = this.fuse < .6;
      const bl = near ? (Math.sin(this.t * 26) + 1) * .5 : 0;
      A.sprite(g, this.x, this.y, bl * .7, (c) => {
        A.shadow(c, 0, 6, 6, 2.4);
        B(c, 0, 0, 5.6, 5.4, '#2b2724', P.ink, 1.7);
        c.save(); c.globalAlpha = .35; E(c, -1.8, -1.4, 2, 1.3, '#8a8078'); c.restore();
        E(c, 0, .6, 2.8, 1.5, P.blood);
        c.strokeStyle = '#7a5030'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(1, -4.4); c.quadraticCurveTo(4, -6.6, 3, -8.6); c.stroke();
        const sp = (Math.sin(this.t * 22) + 1) * .5;
        c.save(); c.globalAlpha = .6 + sp * .4;
        E(c, 3, -9.2, 1.4 + sp, 1.4 + sp, '#ffcf6a');
        E(c, 3, -9.2, .7, .7, '#fff');
        c.restore();
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* 房间                                                                */
  /* ------------------------------------------------------------------ */
  class Room {
    constructor(o) {
      this.gx = o.gx; this.gy = o.gy;
      this.type = o.type || 'normal';      // start|normal|boss|treasure|shop|super
      this.theme = o.theme;
      this.tier = o.tier || 0;
      this.rng = o.rng;
      this.doors = {};                     // dir -> {dir, open, anim, locked, to}
      this.rocks = [];
      this.enemies = [];
      this.objects = [];
      this.cleared = this.type === 'start';
      this.visited = false;
      this.seen = false;                   // 地图上是否已知（相邻即已知）
      this.populated = false;
      this.bg = null;
      this.decals = [];
      this.bossType = o.bossType || null;
      this.t = 0;
    }

    /* ----------------------- 布局生成 ----------------------- */
    addRock(c, r, kind) {
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
      // 门口和房间正中留空，避免堵死
      const isDoorLane =
        (r === 3 && (c <= 1 || c >= COLS - 2)) ||
        (c === 6 && (r <= 1 || r >= ROWS - 2));
      if (isDoorLane) return;
      if (this.rocks.some(k => k.c === c && k.r === r)) return;
      const [x, y] = G.cell(c, r);
      this.rocks.push({
        c, r, x, y, w: TILE, h: TILE, kind: kind || 'rock',
        hp: kind === 'poop' ? 3 : 1,
        seed: this.rng.f() * 100,
      });
    }

    /** 障碍布局：几种手工模板，选一个再随机加料 */
    layoutRocks() {
      if (this.type === 'boss' || this.type === 'shop') return;
      const R = this.rng;
      const pat = R.int(this.type === 'treasure' ? 3 : 7);
      const put = (c, r, k) => this.addRock(c, r, k);
      switch (pat) {
        case 0: break;                                       // 空房
        case 1:                                              // 四角方块
          [[2, 1], [3, 1], [2, 2], [10, 1], [9, 1], [10, 2],
            [2, 5], [3, 5], [2, 4], [10, 5], [9, 5], [10, 4]].forEach(v => put(v[0], v[1]));
          break;
        case 2:                                              // 中央十字
          [[6, 2], [6, 4], [5, 3], [7, 3], [4, 2], [8, 4]].forEach(v => put(v[0], v[1]));
          break;
        case 3:                                              // 两道竖墙留缝
          for (let r = 0; r < ROWS; r++) {
            if (r === 3) continue;
            put(3, r); put(9, r);
          }
          break;
        case 4:                                              // 斜向散布
          for (let i = 0; i < 6; i++) put(2 + i * 2, 1 + (i % 3));
          break;
        case 5:                                              // 环形
          for (let c = 3; c <= 9; c++) { put(c, 1); put(c, 5); }
          put(3, 2); put(9, 2); put(3, 4); put(9, 4);
          break;
        default:                                             // 纯随机
          for (let i = 0; i < 4 + R.int(6); i++) put(1 + R.int(COLS - 2), R.int(ROWS));
      }
      // 加一点便便和尖刺当点缀
      for (let i = 0; i < R.int(3); i++)
        this.addRock(1 + R.int(COLS - 2), R.int(ROWS), 'poop');
      if (R.chance(.3) && this.type === 'normal')
        for (let i = 0; i < 1 + R.int(2); i++)
          this.addRock(1 + R.int(COLS - 2), R.int(ROWS), 'spike');
    }

    /** 敌人编队：不同房间给出不同的战斗组合 */
    layoutEnemies(g) {
      if (this.type !== 'normal' && this.type !== 'super') return;
      const R = this.rng;
      const pool = window.Enemies.TIER_POOL[Math.min(4, this.tier)];
      const budget = (this.type === 'super' ? 13 : 7) + this.tier * 2 + R.int(4);
      let spent = 0, guard = 0;
      const spots = [];
      // 候选位置：避开障碍与房间中心（玩家进门位置）
      for (let c = 1; c < COLS - 1; c++) {
        for (let r = 0; r < ROWS; r++) {
          if (this.rocks.some(k => k.c === c && k.r === r)) continue;
          const [x, y] = G.cell(c, r);
          spots.push([x, y]);
        }
      }
      R.shuffle(spots);
      let si = 0;
      while (spent < budget && guard++ < 40 && si < spots.length) {
        const type = R.pick(pool);
        const def = window.Enemies.DEF[type];
        const cost = def.w ? Math.max(1, 12 - def.w) : 4;
        const sp = spots[si++];
        // 固定炮台贴边放，移动怪随机放
        this.spawnRaw(type, sp[0], sp[1]);
        spent += cost;
      }
    }

    /** 首次进入时才生成内容（省性能，也让首层进入更快） */
    populate(g) {
      if (this.populated) return;
      this.populated = true;
      if (this.type === 'boss') {
        const b = new window.Bosses.Boss(this.bossType, CX, CY - 20, this.tier, this.theme);
        this.enemies.push(b);
        this.cleared = false;
      } else {
        this.layoutEnemies(g);
        this.cleared = this.enemies.length === 0;
      }
      if (this.enemies.length === 0 && this.type !== 'boss') this.cleared = true;
    }

    spawnRaw(type, x, y) {
      const e = new window.Enemies.Enemy(type, x, y, this.tier, this.theme);
      this.enemies.push(e);
      return e;
    }
    /** 运行时召唤（大肚怪炸苍蝇、Boss 召唤） */
    spawn(type, x, y) {
      const e = this.spawnRaw(type,
        U.clamp(x, X0 + 14, X1 - 14), U.clamp(y, Y0 + 14, Y1 - 14));
      e.spawnT = .28;
      return e;
    }

    /* ----------------------- 碰撞 ----------------------- */
    /** 门口是否可通行：房间已清空 + 该方向有门 + 横向对齐门洞 */
    inDoorLane(e, dir) {
      if (!this.cleared) return false;
      const d = this.doors[dir];
      if (!d || d.anim < .9) return false;
      const [dx, dy] = this.doorPos(dir);
      const half = DOOR_W / 2 - 10;
      return (dir === 'up' || dir === 'down')
        ? Math.abs(e.x - dx) < half
        : Math.abs(e.y - dy) < half;
    }

    /**
     * 把实体限制在房间内并推出障碍；返回撞到的轴 'x'|'y'|'both'|null
     * allowDoors=true 时（只给玩家用）允许走进门洞，越过墙线，
     * 这样 doorHit 才可能触发 —— 否则玩家会被自己的半径挡在门外。
     */
    confine(e, allowDoors) {
      let ax = null, ay = null;
      const pad = e.r;
      // 走进门洞时允许再往里 (WALL) 那么深
      const over = WALL - 4;
      const canUp = allowDoors && this.inDoorLane(e, 'up');
      const canDown = allowDoors && this.inDoorLane(e, 'down');
      const canLeft = allowDoors && this.inDoorLane(e, 'left');
      const canRight = allowDoors && this.inDoorLane(e, 'right');

      if (e.x < X0 + pad) {
        if (canLeft) { if (e.x < X0 - over) e.x = X0 - over; }
        else { e.x = X0 + pad; ax = 1; }
      } else if (e.x > X1 - pad) {
        if (canRight) { if (e.x > X1 + over) e.x = X1 + over; }
        else { e.x = X1 - pad; ax = 1; }
      }
      if (e.y < Y0 + pad) {
        if (canUp) { if (e.y < Y0 - over) e.y = Y0 - over; }
        else { e.y = Y0 + pad; ay = 1; }
      } else if (e.y > Y1 - pad) {
        if (canDown) { if (e.y > Y1 + over) e.y = Y1 + over; }
        else { e.y = Y1 - pad; ay = 1; }
      }

      if (!e.flying) {
        for (let i = 0; i < this.rocks.length; i++) {
          const k = this.rocks[i];
          if (k.kind === 'spike') continue;
          const c = U.pushOutRect(e.x, e.y, pad, k.x - k.w / 2, k.y - k.h / 2, k.w, k.h);
          if (c) {
            e.x += c[0]; e.y += c[1];
            if (Math.abs(c[0]) > Math.abs(c[1])) ax = 1; else ay = 1;
          }
        }
      }
      return ax && ay ? 'both' : ax ? 'x' : ay ? 'y' : null;
    }

    /** 只做边界限制（掉落物/炸弹） */
    clampPoint(o, pad) {
      o.x = U.clamp(o.x, X0 + pad, X1 - pad);
      o.y = U.clamp(o.y, Y0 + pad, Y1 - pad);
    }

    /** 眼泪撞墙/撞石头 */
    collideTear(t) {
      if (t.x < X0 + t.r * .4 || t.x > X1 - t.r * .4) return 'x';
      if (t.y < Y0 + t.r * .4 || t.y > Y1 - t.r * .4) return 'y';
      for (let i = 0; i < this.rocks.length; i++) {
        const k = this.rocks[i];
        if (k.kind === 'spike') continue;
        if (U.hitCR(t.x, t.y, t.r * .7, k.x - k.w / 2 + 3, k.y - k.h / 2 + 3, k.w - 6, k.h - 6)) {
          // 便便会被打碎
          if (k.kind === 'poop' && !t.hostile) {
            k.hp -= 1;
            if (k.hp <= 0) this.removeRock(k, null);
          }
          const dx = Math.abs(t.x - k.x) / k.w, dy = Math.abs(t.y - k.y) / k.h;
          return dx > dy ? 'x' : 'y';
        }
      }
      return null;
    }

    removeRock(k, g) {
      const i = this.rocks.indexOf(k);
      if (i >= 0) this.rocks.splice(i, 1);
      if (g) {
        g.fx.dust(k.x, k.y, 8, k.kind === 'poop' ? '#7a5a2a' : (this.theme.rock));
        if (k.kind === 'poop') g.fx.splash(k.x, k.y, '#8a6a2a', 5);
      }
      Sfx.noise(.14, .09, 800, 1.4);
      // 少量掉落
      if (this.rng.chance(k.kind === 'poop' ? .25 : .12)) {
        const kind = this.rng.pick(['coin', 'halfheart', 'bomb', 'key']);
        this.objects.push(new window.Pickups.Pickup(kind, k.x, k.y));
      }
    }

    breakRocks(x, y, R, g) {
      this.rocks.slice().forEach(k => {
        if (U.dist(x, y, k.x, k.y) < R + 12 && k.kind !== 'spike') this.removeRock(k, g);
      });
    }

    nearestEnemy(x, y, maxD) {
      let best = null, bd = (maxD || 1e9) ** 2;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.dead || e.spawnT > 0 || e.introT > 0) continue;
        const d = U.dist2(x, y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      return best;
    }

    aliveCount() {
      let n = 0;
      for (const e of this.enemies) if (!e.dead) n++;
      return n;
    }

    /* ----------------------- 门 ----------------------- */
    addDoor(dir, to, kind) {
      this.doors[dir] = { dir, to, kind: kind || 'normal', anim: this.cleared ? 1 : 0 };
    }
    doorPos(dir) {
      switch (dir) {
        case 'up': return [CX, Y0];
        case 'down': return [CX, Y1];
        case 'left': return [X0, CY];
        default: return [X1, CY];
      }
    }
    /** 玩家是否踩到某个开着的门 → 返回 dir */
    doorHit(p) {
      for (const dir in this.doors) {
        const d = this.doors[dir];
        if (d.anim < .9) continue;
        const [dx, dy] = this.doorPos(dir);
        if (dir === 'up' && p.y < Y0 + 6 && Math.abs(p.x - dx) < 22) return dir;
        if (dir === 'down' && p.y > Y1 - 6 && Math.abs(p.x - dx) < 22) return dir;
        if (dir === 'left' && p.x < X0 + 6 && Math.abs(p.y - dy) < 22) return dir;
        if (dir === 'right' && p.x > X1 - 6 && Math.abs(p.y - dy) < 22) return dir;
      }
      return null;
    }

    onCleared(g) {
      this.cleared = true;
      Sfx.clear();
      g.fx.flash('#fff', .12, .16);
      // 奖励：普通房有几率掉落
      if (this.type === 'normal' && this.rng.chance(.34)) {
        const kind = this.rng.weighted(
          ['coin', 'coin', 'halfheart', 'heart', 'key', 'bomb', 'soul'],
          k => (k === 'coin' ? 3 : k === 'heart' ? 1.2 : k === 'soul' ? .8 : 2));
        this.objects.push(new window.Pickups.Pickup(kind, CX, CY));
      }
      if (this.type === 'super') {
        this.objects.push(new window.Pickups.Chest(CX, CY, false, { type: 'drops' }));
      }
      if (this.type === 'boss') g.onBossDown(this);
    }

    /* ----------------------- 更新 ----------------------- */
    update(dt, g) {
      this.t += dt;
      for (const dir in this.doors) {
        const d = this.doors[dir];
        const want = this.cleared ? 1 : 0;
        if (d.anim !== want) {
          const before = d.anim;
          d.anim = U.approach(d.anim, want, dt * 3.4);
          if (before < .5 && d.anim >= .5) Sfx.doorOpen();
        }
      }

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        e.update(dt, g);
        if (e.remove) this.enemies.splice(i, 1);
      }
      for (let i = this.objects.length - 1; i >= 0; i--) {
        const o = this.objects[i];
        o.update(dt, g);
        if (o.remove) this.objects.splice(i, 1);
      }

      // 尖刺伤害
      if (!g.player.fl.fly) {
        for (const k of this.rocks) {
          if (k.kind !== 'spike') continue;
          if (U.hitCR(g.player.x, g.player.y, g.player.r * .7,
            k.x - 12, k.y - 12, 24, 24)) {
            g.player.hurt(1, U.angleTo(k.x, k.y, g.player.x, g.player.y), g);
          }
        }
      }

      if (!this.cleared && this.aliveCount() === 0 && this.populated) this.onCleared(g);
    }

    /* ----------------------- 绘制 ----------------------- */
    /** 地板 + 墙壁烘焙成一张离屏图 */
    buildBg() {
      const th = this.theme;
      const c = U.makeCanvas(640, 360);
      const g = c.getContext('2d');
      const R = new U.RNG(this.gx * 7919 + this.gy * 104729 + 13);

      /* --- 地板：大块石板 + 勾缝 + 污渍 --- */
      g.fillStyle = th.floor;
      g.fillRect(X0, Y0, W, H);
      for (let r = 0; r < ROWS; r++) {
        for (let cc = 0; cc < COLS; cc++) {
          const x = X0 + cc * TILE, y = Y0 + r * TILE;
          // 每块砖轻微色差，形成手绘不均匀感
          g.fillStyle = R.chance(.5) ? th.floorAlt : th.floor;
          g.fillRect(x, y, TILE, TILE);
          g.save();
          g.globalAlpha = .06 + R.f() * .07;
          g.fillStyle = R.chance(.5) ? '#000' : th.floorHi;
          g.fillRect(x, y, TILE, TILE);
          g.restore();
          // 砖面颗粒
          g.save();
          for (let i = 0; i < 7; i++) {
            g.globalAlpha = .05 + R.f() * .09;
            g.fillStyle = R.chance(.6) ? '#000' : th.floorHi;
            const s = 1 + R.int(3);
            g.fillRect(x + R.int(TILE - s), y + R.int(TILE - s), s, s);
          }
          g.restore();
        }
      }
      // 勾缝
      g.strokeStyle = th.grout; g.lineWidth = 1.4;
      g.globalAlpha = .8;
      for (let cc = 1; cc < COLS; cc++) {
        g.beginPath(); g.moveTo(X0 + cc * TILE, Y0); g.lineTo(X0 + cc * TILE, Y1); g.stroke();
      }
      for (let r = 1; r < ROWS; r++) {
        g.beginPath(); g.moveTo(X0, Y0 + r * TILE); g.lineTo(X1, Y0 + r * TILE); g.stroke();
      }
      g.globalAlpha = 1;
      // 陈旧污渍（房间自带的血迹）
      for (let i = 0; i < 5 + R.int(6); i++) {
        g.save();
        g.globalAlpha = .06 + R.f() * .1;
        g.fillStyle = th.stain;
        const x = X0 + R.f() * W, y = Y0 + R.f() * H, rr = 6 + R.f() * 22;
        g.beginPath(); g.ellipse(x, y, rr, rr * (.4 + R.f() * .5), R.f() * 3, 0, U.TAU);
        g.fill();
        g.restore();
      }

      /* --- 墙壁：厚砖墙 + 顶面高光 + 内投影 --- */
      const drawWallBand = (x, y, w, h, horiz) => {
        g.fillStyle = th.wall;
        g.fillRect(x, y, w, h);
        // 砖块
        const bw = 26, bh = 13;
        let row = 0;
        for (let by = y; by < y + h; by += bh, row++) {
          for (let bx = x - (row % 2 ? bw / 2 : 0); bx < x + w; bx += bw) {
            const w2 = Math.min(bw - 2, x + w - bx);
            if (w2 <= 1) continue;
            g.fillStyle = R.chance(.45) ? th.brick : th.brickLo;
            g.fillRect(Math.max(x, bx), by, Math.min(w2, bw - 2), bh - 2);
            g.save();
            g.globalAlpha = .16;
            g.fillStyle = th.wallHi;
            g.fillRect(Math.max(x, bx), by, Math.min(w2, bw - 2), 2);
            g.restore();
          }
        }
        // 深色底边
        g.save(); g.globalAlpha = .5; g.fillStyle = th.wallLo;
        if (horiz) g.fillRect(x, y + h - 4, w, 4);
        else g.fillRect(x, y, w, h);
        g.restore();
      };

      // 四条墙带（含房间外整片填充，避免边缘露底）
      g.fillStyle = th.wallLo;
      g.fillRect(0, 0, 640, Y0);
      g.fillRect(0, Y1, 640, 360 - Y1);
      g.fillRect(0, 0, X0, 360);
      g.fillRect(X1, 0, 640 - X1, 360);
      drawWallBand(0, Y0 - WALL, 640, WALL, true);
      drawWallBand(0, Y1, 640, WALL, true);
      drawWallBand(X0 - WALL, 0, WALL, 360, false);
      drawWallBand(X1, 0, WALL, 360, false);
      // 外侧压暗
      g.save(); g.globalAlpha = .55; g.fillStyle = '#000';
      g.fillRect(0, 0, 640, Y0 - WALL);
      g.fillRect(0, Y1 + WALL, 640, 360);
      g.fillRect(0, 0, X0 - WALL, 360);
      g.fillRect(X1 + WALL, 0, 640, 360);
      g.restore();

      // 墙脚内投影，让地板"陷"进去
      const shade = (x, y, w, h, dir) => {
        const gr = dir === 'v'
          ? g.createLinearGradient(0, y, 0, y + h)
          : g.createLinearGradient(x, 0, x + w, 0);
        gr.addColorStop(0, 'rgba(0,0,0,.55)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x, y, w, h);
      };
      shade(X0, Y0, W, 16, 'v');
      shade(X0, Y0, 14, H, 'h');
      g.save(); g.translate(X1, 0); g.scale(-1, 1);
      shade(0, Y0, 14, H, 'h'); g.restore();
      g.save(); g.translate(0, Y1); g.scale(1, -1);
      shade(X0, 0, W, 12, 'v'); g.restore();

      // 墙面边缘描边
      g.strokeStyle = th.wallEdge || P.ink; g.lineWidth = 2;
      g.strokeRect(X0 - 1, Y0 - 1, W + 2, H + 2);

      /* --- 门框：把墙上的洞挖出来 --- */
      for (const dir in this.doors) {
        const [dx, dy] = this.doorPos(dir);
        g.save();
        g.translate(dx, dy);
        if (dir === 'left') g.rotate(-Math.PI / 2);
        else if (dir === 'right') g.rotate(Math.PI / 2);
        else if (dir === 'down') g.rotate(Math.PI);
        // 此后统一按"上门"处理：洞在 y<0
        g.fillStyle = '#0d0908';
        g.fillRect(-DOOR_W / 2, -WALL - 2, DOOR_W, WALL + 4);
        // 门洞拱形石框
        g.strokeStyle = th.rockLo; g.lineWidth = 3;
        g.beginPath();
        g.moveTo(-DOOR_W / 2, 1); g.lineTo(-DOOR_W / 2, -WALL);
        g.lineTo(DOOR_W / 2, -WALL); g.lineTo(DOOR_W / 2, 1);
        g.stroke();
        g.fillStyle = th.rock;
        g.fillRect(-DOOR_W / 2 - 5, -WALL - 3, 6, WALL + 5);
        g.fillRect(DOOR_W / 2 - 1, -WALL - 3, 6, WALL + 5);
        g.save(); g.globalAlpha = .25; g.fillStyle = '#fff';
        g.fillRect(-DOOR_W / 2 - 5, -WALL - 3, 6, 2);
        g.fillRect(DOOR_W / 2 - 1, -WALL - 3, 6, 2);
        g.restore();
        g.restore();
      }

      this.bg = c;
    }

    /** 障碍 */
    drawRocks(g) {
      const th = this.theme;
      this.rocks.forEach(k => {
        if (k.kind === 'spike') {
          A.sprite(g, k.x, k.y, 0, (c) => {
            A.shadow(c, 0, 8, 12, 4, .28);
            c.fillStyle = th.rockLo;
            c.fillRect(-13, 2, 26, 7);
            c.strokeStyle = P.ink; c.lineWidth = 1.4;
            c.strokeRect(-13, 2, 26, 7);
            for (let i = -1; i <= 1; i++) {
              c.beginPath();
              c.moveTo(i * 8 - 4, 3); c.lineTo(i * 8, -9); c.lineTo(i * 8 + 4, 3);
              c.closePath();
              c.fillStyle = P.silver; c.fill();
              c.strokeStyle = P.ink; c.lineWidth = 1.2; c.stroke();
              c.save(); c.globalAlpha = .5;
              c.fillStyle = '#fff';
              c.beginPath(); c.moveTo(i * 8 - 1.4, 2); c.lineTo(i * 8, -8); c.lineTo(i * 8 + .6, 2);
              c.closePath(); c.fill(); c.restore();
            }
          });
          return;
        }
        if (k.kind === 'poop') {
          A.sprite(g, k.x, k.y, 0, (c) => {
            A.shadow(c, 0, 10, 11, 4);
            const dmg = 3 - k.hp;
            const col = '#8a6a3a', colLo = '#5e4520';
            for (let i = 2; i >= 0; i--) {
              if (i < dmg) continue;
              const yy = 6 - i * 5;
              B(c, (i % 2 ? 1.6 : -1.6), yy, 10 - i * 2.2, 4.4 - i * .5, col, P.ink, 1.7);
              c.save(); c.globalAlpha = .35;
              E(c, (i % 2 ? 1.6 : -1.6) - 2, yy - 1.4, 3, 1.2, '#c9a24e');
              c.restore();
              c.save(); c.globalAlpha = .3;
              E(c, (i % 2 ? 1.6 : -1.6), yy + 1.6, 6, 1.4, colLo);
              c.restore();
            }
            // 顶上一撮
            if (dmg < 3) {
              c.strokeStyle = P.ink; c.lineWidth = 1.4;
              c.beginPath(); c.moveTo(0, -6); c.quadraticCurveTo(2.4, -9, 0, -11); c.stroke();
            }
          });
          return;
        }
        // 石头：多边形 + 顶面高光 + 裂纹
        A.sprite(g, k.x, k.y, 0, (c) => {
          const R = new U.RNG(k.seed * 1000 + 7);
          A.shadow(c, 0, 12, 14, 5, .32);
          c.beginPath();
          const n = 7;
          for (let i = 0; i < n; i++) {
            const a = i / n * U.TAU;
            const rr = 14 + R.f() * 4;
            const x = Math.cos(a) * rr, y = Math.sin(a) * rr * .82 + 2;
            i ? c.lineTo(x, y) : c.moveTo(x, y);
          }
          c.closePath();
          c.lineWidth = 2.2; c.strokeStyle = P.ink; c.stroke();
          c.fillStyle = th.rock; c.fill();
          // 顶面亮部
          c.save(); c.globalAlpha = .5;
          c.beginPath();
          c.ellipse(-1.6, -4, 9.6, 5.4, -.2, 0, U.TAU);
          c.fillStyle = th.rockHi; c.fill();
          c.restore();
          // 底部暗
          c.save(); c.globalAlpha = .34;
          c.beginPath(); c.ellipse(0, 7, 11, 3.6, 0, 0, U.TAU);
          c.fillStyle = '#000'; c.fill(); c.restore();
          // 裂纹
          c.strokeStyle = th.rockLo; c.lineWidth = 1.2; c.lineCap = 'round';
          c.beginPath();
          c.moveTo(-5 + R.f() * 3, -2);
          c.lineTo(-1 + R.f() * 2, 3); c.lineTo(4, 1 + R.f() * 3);
          c.stroke();
        });
      });
    }

    /** 门 */
    drawDoors(g) {
      const th = this.theme;
      for (const dir in this.doors) {
        const d = this.doors[dir];
        const [dx, dy] = this.doorPos(dir);
        g.save();
        g.translate(dx, dy);
        if (dir === 'left') g.rotate(-Math.PI / 2);
        else if (dir === 'right') g.rotate(Math.PI / 2);
        else if (dir === 'down') g.rotate(Math.PI);

        const open = d.anim;
        // 门后的黑暗通道（开门时能看到）
        g.save();
        g.globalAlpha = open;
        g.fillStyle = '#080605';
        g.fillRect(-DOOR_W / 2 + 4, -WALL - 2, DOOR_W - 8, WALL + 2);
        g.restore();

        // 两扇门板向两侧滑开
        const slide = open * (DOOR_W / 2 - 3);
        const isTreasure = d.kind === 'treasure';
        const isBoss = d.kind === 'boss';
        const isShop = d.kind === 'shop';
        const face = isTreasure ? '#c9a24e' : isBoss ? '#6a2a2a' : isShop ? '#7a6a48' : th.rock;
        const faceLo = isTreasure ? '#8f6a1c' : isBoss ? '#3a1414' : isShop ? '#4a3e28' : th.rockLo;

        [-1, 1].forEach(s => {
          g.save();
          g.translate(s * slide, 0);
          g.fillStyle = face;
          g.strokeStyle = P.ink; g.lineWidth = 2;
          g.beginPath();
          g.rect(s === -1 ? -DOOR_W / 2 : 0, -WALL - 1, DOOR_W / 2, WALL + 1);
          g.fill(); g.stroke();
          // 门板纹理
          g.save(); g.globalAlpha = .4; g.fillStyle = faceLo;
          for (let i = 0; i < 3; i++)
            g.fillRect(s === -1 ? -DOOR_W / 2 + 2 : 2, -WALL + 2 + i * 8, DOOR_W / 2 - 4, 3);
          g.restore();
          g.save(); g.globalAlpha = .3; g.fillStyle = '#fff';
          g.fillRect(s === -1 ? -DOOR_W / 2 : 0, -WALL - 1, DOOR_W / 2, 2);
          g.restore();
          g.restore();
        });

        // 门上的标记
        if (open < .5) {
          g.save();
          g.globalAlpha = 1 - open * 2;
          if (isBoss) {
            // 血色骷髅
            B(g, 0, -WALL / 2 - 1, 7, 6.4, P.pale, P.ink, 1.6);
            E(g, -2.6, -WALL / 2 - 2, 1.8, 2, P.ink);
            E(g, 2.6, -WALL / 2 - 2, 1.8, 2, P.ink);
            A.teeth(g, 0, -WALL / 2 + 3, 6, 3, P.paleDark);
          } else if (isTreasure) {
            // 金色锁孔
            B(g, 0, -WALL / 2 - 2, 3, 3, P.goldHi, P.ink, 1.4);
            g.fillStyle = P.goldHi;
            g.beginPath(); g.moveTo(-2, -WALL / 2); g.lineTo(2, -WALL / 2);
            g.lineTo(1.2, -WALL / 2 + 5); g.lineTo(-1.2, -WALL / 2 + 5);
            g.closePath(); g.fill();
          } else if (isShop) {
            g.fillStyle = P.gold; g.font = 'bold 9px monospace'; g.textAlign = 'center';
            g.fillText('¢', 0, -WALL / 2 + 3);
          } else {
            g.fillStyle = faceLo;
            g.fillRect(-6, -WALL / 2 - 1, 12, 3);
          }
          g.restore();
        }
        g.restore();
      }
    }

    /** 房间氛围：暗角 + 顶光 */
    drawAmbient(g) {
      const th = this.theme;
      g.save();
      const gr = g.createRadialGradient(CX, CY - 20, 60, CX, CY, 330);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(1, th.vignette);
      g.fillStyle = gr;
      g.fillRect(X0, Y0, W, H);
      if (th.ambient) {
        g.globalAlpha = .1;
        g.fillStyle = th.ambient;
        g.fillRect(X0, Y0, W, H);
      }
      g.restore();
    }
  }

  window.Room = Room;
  window.RG = G;
  window.Bomb = Bomb;
})();
