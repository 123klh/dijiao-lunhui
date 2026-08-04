/* =====================================================================
   player.js — 以撒本人。
   属性系统（字段名与 HUD 面板 data-stat 一一对应）：
     speed     移速倍率      base 1.00  → 实际 px/s = 132 * speed
     tears     每秒射出数    base 2.73  → 冷却 = 1 / tears
     damage    单发伤害      base 3.50
     range     射程          base 6.50  → 眼泪存活 = range * 0.17 秒
     shotSpeed 弹速倍率      base 1.00  → 208 * shotSpeed
     luck      运气          base 0     → 影响特殊效果触发率
   开火模式由 fl（flags）决定，全部可叠加：
     split 散射数 / cross 十字 / back 背射 / pierce 穿透 / bounce 弹墙
     homing 追踪 / laser 激光 / brimstone 蓄力血光 / bigTear 巨型 / explode 爆炸
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL, A = window.Art;
  const E = A.ell, B = A.blob;

  const BASE = {
    speed: 1.00, tears: 2.73, damage: 3.50,
    range: 6.50, shotSpeed: 1.00, luck: 0,
  };

  class Player {
    constructor() {
      this.x = window.RG.CX; this.y = window.RG.CY;
      this.r = 7.5;
      this.vx = 0; this.vy = 0;
      this.dir = 'down';                // 身体朝向（无射击时跟随移动）
      this.shootDir = null;
      this.walkT = 0;
      this.st = Object.assign({}, BASE);
      this.fl = {
        split: 1, cross: false, back: false, pierce: false, bounce: 0,
        homing: 0, laser: false, brimstone: false, bigTear: false,
        explode: false, tooth: false, fly: false, wafer: false,
        halo: false, compass: false, lust: false,
      };
      this.skin = null;                 // 道具改变外观：brim|sick|cat
      this.bodyScale = 1;

      this.maxHearts = 3;
      this.hearts = 6;                  // 半心为单位
      this.soul = 0;                    // 魂心（半心为单位）
      this.lives = 0;
      this.coins = 0; this.keys = 1; this.bombs = 1;

      this.cool = 0;
      this.iframe = 0;
      this.flash = 0;
      this.dead = false;
      this.charge = 0;                  // 硫磺火蓄力
      this.chargeShot = 0;
      this.items = [];                  // 已拾道具（对象引用）
      this.kills = 0;
      this.dmgDealt = 0;
      this.hurtCount = 0;
      this.tearFlip = 1;                // 左右眼交替
      this.blink = 0;
    }

    /* ------------------------- 属性 ------------------------- */
    get moveSpeed() { return 132 * U.clamp(this.st.speed, .3, 2.6); }
    get fireDelay() { return U.clamp(1 / Math.max(.4, this.st.tears), .055, 2.4); }
    get tearLife() { return U.clamp(this.st.range * .17, .28, 3.2); }
    get tearSpeed() { return 208 * U.clamp(this.st.shotSpeed, .4, 2.4); }
    get totalHp() { return this.hearts + this.soul; }

    addMaxHeart(n) {
      this.maxHearts = U.clamp(this.maxHearts + n, 1, 12);
    }
    heal(halves) {
      this.hearts = Math.min(this.maxHearts * 2, this.hearts + halves);
    }

    /** 拾取道具：真的改数值，可叠加 */
    pick(item) {
      this.items.push(item);
      item.apply(this);
      // 属性夹在合理区间，避免道具堆叠后彻底崩坏
      this.st.tears = U.clamp(this.st.tears, .5, 14);
      this.st.damage = Math.max(.6, this.st.damage);
      this.st.speed = U.clamp(this.st.speed, .4, 2.4);
      this.st.range = U.clamp(this.st.range, 2.5, 22);
      this.st.shotSpeed = U.clamp(this.st.shotSpeed, .5, 2.2);
      if (this.fl.split > 1) this.fl.split = Math.min(4, this.fl.split);
      this.hearts = Math.min(this.hearts, this.maxHearts * 2);
    }

    /* ------------------------- 受伤 ------------------------- */
    hurt(dmg, ang, g) {
      if (this.dead || this.iframe > 0) return false;
      let d = dmg;
      if (this.fl.wafer) d = Math.max(1, Math.round(d / 2));
      // 先扣魂心
      let left = d * 2;                 // 以半心为单位
      if (this.soul > 0) {
        const use = Math.min(this.soul, left);
        this.soul -= use; left -= use;
      }
      if (left > 0) this.hearts -= left;

      this.iframe = 1.05;
      this.flash = .3;
      this.hurtCount++;
      if (this.fl.lust) { this.st.damage += .8; g.fx.float(this.x, this.y - 20, window.I18n.value('伤害+'), P.bloodHi); }
      if (ang != null) {
        this.vx += Math.cos(ang) * 132;
        this.vy += Math.sin(ang) * 132;
      }
      g.fx.blood(this.x, this.y, 8, { spread: 90 });
      g.fx.shake(5.5, .26);
      g.fx.flash(P.blood, .18, .3);
      g.fx.float(this.x, this.y - 18, '-' + d, P.bloodHi);
      Sfx.hurt();

      if (this.hearts <= 0) {
        if (this.lives > 0) {
          this.lives--;
          this.hearts = 2; this.iframe = 2;
          g.fx.flash('#fff', .4, .5);
          g.fx.sparkle(this.x, this.y, 16, P.soulHi);
          Sfx.heal();
        } else {
          this.hearts = 0;
          this.die(g);
        }
      }
      return true;
    }

    die(g) {
      if (this.dead) return;
      this.dead = true;
      g.fx.blood(this.x, this.y, 22, { spread: 140 });
      g.fx.gibs(this.x, this.y, 8, P.blood);
      g.fx.addDecal(this.x, this.y, 22, P.bloodLo);
      g.fx.shake(8, .5);
      g.fx.flash(P.bloodDeep, .5, .6);
      Sfx.die();
      g.onPlayerDead();
    }

    /* ------------------------- 开火 ------------------------- */
    /** 返回本帧射出的眼泪数（用于测试断言） */
    fire(dirName, g) {
      if (this.dead) return 0;
      const D = U.DIRS[dirName];
      if (!D) return 0;

      // 硫磺火：蓄力
      if (this.fl.brimstone) {
        this.charge += 1 / 60;
        return 0;
      }
      if (this.cool > 0) return 0;
      this.cool = this.fireDelay;

      const base = Math.atan2(D.y, D.x);
      const sp = this.tearSpeed;
      const angles = [];
      const n = this.fl.split;
      if (n <= 1) angles.push(base);
      else {
        const arc = n === 3 ? .34 : .5;
        for (let i = 0; i < n; i++) angles.push(base + (i - (n - 1) / 2) * (arc / (n - 1)) * 2);
      }
      if (this.fl.cross) {
        [Math.PI / 2, Math.PI, -Math.PI / 2].forEach(o => angles.push(base + o));
      } else if (this.fl.back) {
        angles.push(base + Math.PI);
      }

      // 从眼睛的位置射出（左右眼交替，原作的细节）
      this.tearFlip *= -1;
      const ox = (dirName === 'up' || dirName === 'down') ? this.tearFlip * 3 : 0;
      const oy = (dirName === 'left' || dirName === 'right') ? -6 : 0;

      let count = 0;
      angles.forEach(a => {
        const big = this.fl.bigTear;
        const tooth = this.fl.tooth && Math.random() < .1 + this.st.luck * .02;
        const t = new window.Tear({
          x: this.x + ox + Math.cos(a) * 6,
          y: this.y - 7 + oy + Math.sin(a) * 6,
          vx: Math.cos(a) * sp + this.vx * .28,
          vy: Math.sin(a) * sp + this.vy * .28,
          r: (big ? 6.2 : 3.2) * (tooth ? 1.2 : 1),
          dmg: this.st.damage * (tooth ? 3.5 : 1),
          life: this.tearLife,
          kind: this.fl.laser ? 'laser' : tooth ? 'rock' : 'tear',
          col: this.fl.laser ? '#ffd9a0' : tooth ? P.pale : P.tear,
          pierce: this.fl.pierce || this.fl.laser,
          bounce: this.fl.bounce,
          homing: this.fl.homing,
          explode: this.fl.explode,
          trail: this.fl.laser ? .6 : 0,
          owner: this,
        });
        t.explode = this.fl.explode;
        g.tears.push(t);
        count++;
      });
      this.dir = dirName;
      Sfx.shoot(this.fl.bigTear ? .7 : 1);
      // 后坐力
      this.vx -= D.x * (this.fl.bigTear ? 26 : 9);
      this.vy -= D.y * (this.fl.bigTear ? 26 : 9);
      return count;
    }

    /** 松开射击键：硫磺火发射 */
    releaseFire(g) {
      if (!this.fl.brimstone || this.charge <= 0) { this.charge = 0; return; }
      const need = .38;
      if (this.charge >= need) {
        const dirName = this.dir;
        const D = U.DIRS[dirName] || U.DIRS.down;
        const a = Math.atan2(D.y, D.x);
        const power = U.clamp(this.charge / need, 1, 2.4);
        // 一串高速穿透血弹模拟激光
        for (let i = 0; i < 9; i++) {
          const t = new window.Tear({
            x: this.x + Math.cos(a) * (7 + i * 5),
            y: this.y - 7 + Math.sin(a) * (7 + i * 5),
            vx: Math.cos(a) * 400, vy: Math.sin(a) * 400,
            r: 5.4, dmg: this.st.damage * .85,
            life: this.tearLife * 1.2, kind: 'brim',
            col: P.bloodHi, pierce: true, spectral: false,
            trail: .8, owner: this,
          });
          g.tears.push(t);
        }
        g.fx.flash(P.bloodHi, .12, .16);
        g.fx.shake(4 * power, .2);
        Sfx.laser();
        this.vx -= D.x * 60; this.vy -= D.y * 60;
      }
      this.charge = 0;
      this.cool = this.fireDelay * 1.6;
    }

    placeBomb(g) {
      if (this.bombs <= 0 || this.dead) return false;
      this.bombs--;
      const b = new window.Bomb(this.x, this.y + 4);
      g.room.objects.push(b);
      Sfx.ui();
      return true;
    }

    /* ------------------------- 每帧 ------------------------- */
    update(dt, g, input) {
      if (this.dead) return;
      this.blink -= dt;
      if (this.blink < -3) this.blink = .14;
      if (this.cool > 0) this.cool -= dt;
      if (this.iframe > 0) this.iframe -= dt;
      if (this.flash > 0) this.flash -= dt;

      /* --- 移动：加速/减速有惯性，但很短，保证响应 --- */
      const mv = input.move();
      const acc = 15, dec = 13;
      const tx = mv.x * this.moveSpeed, ty = mv.y * this.moveSpeed;
      const k = (mv.x || mv.y) ? acc : dec;
      this.vx += (tx - this.vx) * Math.min(1, k * dt);
      this.vy += (ty - this.vy) * Math.min(1, k * dt);

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // 碰撞：飞行道具可以越过石头；allowDoors 让玩家能走进门洞
      const savedFly = this.flying;
      this.flying = this.fl.fly;
      g.room.confine(this, true);
      this.flying = savedFly;
      // 宝箱是实体
      g.room.objects.forEach(o => {
        if (!o.solid) return;
        const c = U.pushOutRect(this.x, this.y, this.r, o.x - 9, o.y - 7, 18, 14);
        if (c) { this.x += c[0]; this.y += c[1]; }
      });

      if (mv.x || mv.y) {
        this.walkT += dt * 9 * U.clamp(U.len(this.vx, this.vy) / 120, .3, 1.8);
        if (Math.abs(mv.x) > Math.abs(mv.y)) this.dir = mv.x < 0 ? 'left' : 'right';
        else this.dir = mv.y < 0 ? 'up' : 'down';
      }

      /* --- 射击：方向键优先决定朝向 --- */
      const sd = input.shootDir();
      this.shootDir = sd;
      if (sd) {
        this.dir = sd;
        this.fire(sd, g);
      } else if (this.charge > 0) {
        this.releaseFire(g);
      }
    }

    /* ------------------------- 绘制 ------------------------- */
    draw(g) {
      if (this.dead) {
        A.drawIsaac(g, this.x, this.y, { dead: true });
        return;
      }
      // 无敌闪烁
      const blinkOff = this.iframe > 0 && Math.floor(this.iframe * 14) % 2 === 0;
      if (blinkOff) { g.save(); g.globalAlpha = .4; }

      const skinSet = this.skin === 'brim'
        ? { skin: '#e0b0a4', skinMid: '#c08a80', skinDark: '#9a6058' }
        : this.skin === 'sick'
          ? { skin: '#cfd9a4', skinMid: '#a8b57e', skinDark: '#7a8a52' }
          : this.skin === 'cat'
            ? { skin: '#d8cfc2', skinMid: '#b8ada0', skinDark: '#8a7f72' }
            : {};

      A.drawIsaac(g, this.x, this.y, Object.assign({
        dir: this.dir, walkT: this.walkT,
        flash: this.flash > 0 ? this.flash / .3 * .8 : 0,
        scale: this.bodyScale,
      }, skinSet));

      // 光环
      if (this.fl.halo) {
        g.save();
        g.globalAlpha = .75;
        g.strokeStyle = P.goldHi; g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(this.x, this.y - 16 - this.bodyScale * 2, 7, 2.4, 0, 0, U.TAU);
        g.stroke();
        g.restore();
      }
      // 硫磺火蓄力
      if (this.charge > 0) {
        const k = U.clamp(this.charge / .38, 0, 1);
        g.save();
        g.globalAlpha = .5 + k * .5;
        E(g, this.x, this.y - 7, 3 + k * 5, 3 + k * 5, k >= 1 ? P.bloodHi : P.blood);
        if (k >= 1) { E(g, this.x, this.y - 7, 2, 2, '#ffd9d0'); }
        g.restore();
      }
      if (blinkOff) g.restore();
    }
  }

  window.Player = Player;
  window.PLAYER_BASE = BASE;
})();
