/* =====================================================================
   pickups.js — 地上的东西：红心/魂心/金币/钥匙/炸弹、道具基座、宝箱、活板门
   都遵守同一份接口： update(dt,g) / draw(g) / r / x / y / take(g)
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL, A = window.Art, It = window.Items, L = window.I18n;
  const E = A.ell, B = A.blob;

  /* ---------------------- 掉落物 ---------------------- */
  class Pickup {
    constructor(kind, x, y) {
      this.kind = kind;              // heart|halfheart|soul|coin|key|bomb
      this.x = x; this.y = y;
      this.r = 6;
      this.t = Math.random() * 6;
      this.remove = false;
      this.delay = .3;               // 刚掉出来时不能马上被吃，避免"看不见就没了"
      // 掉落时向外弹一下
      const a = Math.random() * U.TAU;
      this.vx = Math.cos(a) * 40; this.vy = Math.sin(a) * 40;
    }

    update(dt, g) {
      this.t += dt;
      if (this.delay > 0) this.delay -= dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.vx -= this.vx * Math.min(1, 6 * dt);
      this.vy -= this.vy * Math.min(1, 6 * dt);
      g.room.clampPoint(this, 8);

      if (this.delay <= 0 && U.hitCC(this.x, this.y, this.r + 2, g.player.x, g.player.y, g.player.r)) {
        if (this.take(g)) { this.remove = true; }
      }
    }

    take(g) {
      const p = g.player;
      switch (this.kind) {
        case 'heart':
          if (p.hearts >= p.maxHearts * 2) return false;
          p.heal(2); Sfx.heal(); g.fx.float(this.x, this.y - 8, '+1', P.heartHi); return true;
        case 'halfheart':
          if (p.hearts >= p.maxHearts * 2) return false;
          p.heal(1); Sfx.heal(); g.fx.float(this.x, this.y - 8, '+½', P.heartHi); return true;
        case 'soul':
          p.soul += 2; Sfx.heal(); g.fx.float(this.x, this.y - 8, '+' + L.value('魂'), P.soulHi); return true;
        case 'coin':
          p.coins++; Sfx.pickup(); g.fx.float(this.x, this.y - 8, '¢', P.goldHi); return true;
        case 'key':
          p.keys++; Sfx.pickup(); g.fx.float(this.x, this.y - 8, L.value('钥匙'), P.goldHi); return true;
        case 'bomb':
          p.bombs++; Sfx.pickup(); g.fx.float(this.x, this.y - 8, L.value('炸弹'), P.uiWarm); return true;
      }
      return false;
    }

    draw(g) {
      const bob = Math.sin(this.t * 3.4) * 1.4;
      g.save(); g.globalAlpha = .26;
      E(g, this.x, this.y + 6, 5, 2, '#000');
      g.restore();
      A.sprite(g, this.x, this.y + bob, 0, (c) => {
        switch (this.kind) {
          case 'heart': It.heartShape(c, 6, P.heart, P.heartHi); break;
          case 'halfheart':
            c.save();
            c.beginPath(); c.rect(-8, -8, 8, 16); c.clip();
            It.heartShape(c, 6, P.heart, P.heartHi);
            c.restore();
            c.strokeStyle = P.heartLo; c.lineWidth = 1.4;
            c.beginPath(); c.moveTo(0, -5); c.lineTo(0, 6); c.stroke();
            break;
          case 'soul':
            c.save(); c.globalAlpha = .35; E(c, 0, 0, 9, 9, P.soulHi); c.restore();
            It.heartShape(c, 6, P.soul, P.soulHi);
            break;
          case 'coin':
            B(c, 0, 0, 5.4, 5.4, P.gold, P.ink, 1.6);
            E(c, 0, 0, 3.4, 3.4, P.goldHi);
            c.fillStyle = P.goldLo; c.font = 'bold 7px monospace'; c.textAlign = 'center';
            c.fillText('¢', 0, 2.6);
            break;
          case 'key':
            B(c, 0, -3, 3.2, 3.2, P.gold, P.ink, 1.5);
            E(c, 0, -3, 1.4, 1.4, P.ink);
            c.fillStyle = P.gold; c.strokeStyle = P.ink; c.lineWidth = 1.3;
            c.beginPath(); c.rect(-1.2, -1, 2.4, 7); c.fill(); c.stroke();
            c.beginPath(); c.rect(1, 3, 3, 1.6); c.fill(); c.stroke();
            break;
          case 'bomb':
            B(c, 0, 1, 5.2, 5, '#2b2724', P.ink, 1.6);
            c.save(); c.globalAlpha = .4; E(c, -1.6, -1, 1.8, 1.2, '#8a8078'); c.restore();
            c.strokeStyle = '#7a5030'; c.lineWidth = 1.4;
            c.beginPath(); c.moveTo(1, -4); c.quadraticCurveTo(4, -6, 3, -8); c.stroke();
            E(c, 0, 1, 2.6, 1.4, P.blood);
            break;
        }
      });
    }
  }

  /* ---------------------- 道具基座 ---------------------- */
  class Pedestal {
    constructor(item, x, y, price) {
      this.item = item;
      this.x = x; this.y = y;
      this.r = 9;
      this.t = 0;
      this.taken = false;
      this.remove = false;
      this.price = price || 0;         // >0 表示商店里要花钱
      this.prompt = 0;
    }
    update(dt, g) {
      this.t += dt;
      if (this.taken) return;
      const near = U.dist(this.x, this.y, g.player.x, g.player.y) < 20;
      this.prompt = U.approach(this.prompt, near ? 1 : 0, dt * 6);
      // 走上去就拿（原作是碰到就拿），商店需要够钱
      if (near && U.dist(this.x, this.y, g.player.x, g.player.y) < 13) {
        if (this.price > 0) {
          if (g.player.coins >= this.price) { g.player.coins -= this.price; this.grab(g); }
          else if (!this.warned) { this.warned = true; g.fx.float(this.x, this.y - 14, L.value('钱不够'), P.gold); Sfx.ui(); }
        } else this.grab(g);
      } else this.warned = false;
    }
    grab(g) {
      this.taken = true; this.remove = true;
      g.pickItem(this.item, this.x, this.y);
    }
    draw(g) {
      const bob = Math.sin(this.t * 2.6) * 1.6;
      // 基座
      A.sprite(g, this.x, this.y, 0, (c) => {
        A.shadow(c, 0, 8, 9, 3.4);
        c.fillStyle = '#4a3e34'; c.strokeStyle = P.ink; c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(-8, 8); c.lineTo(-4.4, -2); c.lineTo(4.4, -2); c.lineTo(8, 8);
        c.closePath(); c.fill(); c.stroke();
        B(c, 0, -3, 6.4, 2.4, '#6a5a4a', P.ink, 1.6);
        c.save(); c.globalAlpha = .3; E(c, -2, -3.6, 2.4, 1, '#c9b28a'); c.restore();
      });
      // 光柱
      g.save();
      g.globalAlpha = .16 + Math.sin(this.t * 3) * .04;
      const grd = g.createLinearGradient(0, this.y - 30, 0, this.y - 2);
      grd.addColorStop(0, 'rgba(255,240,190,0)');
      grd.addColorStop(1, 'rgba(255,240,190,.9)');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(this.x - 3, this.y - 30); g.lineTo(this.x + 3, this.y - 30);
      g.lineTo(this.x + 9, this.y - 2); g.lineTo(this.x - 9, this.y - 2);
      g.closePath(); g.fill();
      g.restore();
      // 道具图标
      A.sprite(g, this.x, this.y - 14 + bob, 0, (c) => {
        c.save(); c.globalAlpha = .3; E(c, 0, 0, 10, 10, '#ffe9a0'); c.restore();
        this.item.icon(c);
      });
      if (this.price > 0) {
        g.fillStyle = P.gold; g.font = '7px monospace'; g.textAlign = 'center';
        g.fillText(this.price + '¢', this.x, this.y + 17);
      }
      if (this.prompt > .1) {
        g.save(); g.globalAlpha = this.prompt;
        g.fillStyle = P.uiWarm; g.font = '7px monospace'; g.textAlign = 'center';
        g.fillText(L.value(this.item.name), this.x, this.y - 28);
        g.restore();
      }
    }
  }

  /* ---------------------- 宝箱 ---------------------- */
  class Chest {
    constructor(x, y, locked, loot) {
      this.x = x; this.y = y; this.r = 9;
      this.locked = !!locked;
      this.loot = loot;              // {type:'item',item} | {type:'drops'}
      this.open = false;
      this.t = 0; this.lid = 0;
      this.remove = false;
      this.prompt = 0;
      this.solid = true;
    }
    update(dt, g) {
      this.t += dt;
      if (this.open) { this.lid = U.approach(this.lid, 1, dt * 5); return; }
      const d = U.dist(this.x, this.y, g.player.x, g.player.y);
      this.prompt = U.approach(this.prompt, d < 24 ? 1 : 0, dt * 6);
      if (d < 15) {
        if (this.locked && g.player.keys <= 0) {
          if (!this.warned) { this.warned = true; g.fx.float(this.x, this.y - 14, L.value('需要钥匙'), P.gold); Sfx.ui(); }
          return;
        }
        if (this.locked) g.player.keys--;
        this.pop(g);
      } else this.warned = false;
    }
    pop(g) {
      this.open = true;
      Sfx.doorOpen();
      g.fx.sparkle(this.x, this.y - 4, 10, P.goldHi);
      if (this.loot && this.loot.type === 'item') {
        g.room.objects.push(new Pedestal(this.loot.item, this.x, this.y + 2));
      } else {
        const n = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const k = ['coin', 'coin', 'heart', 'key', 'bomb', 'halfheart'][Math.floor(Math.random() * 6)];
          g.room.objects.push(new Pickup(k, this.x + (Math.random() - .5) * 8, this.y + (Math.random() - .5) * 8));
        }
      }
    }
    draw(g) {
      A.sprite(g, this.x, this.y, 0, (c) => {
        A.shadow(c, 0, 7, 9, 3.2);
        const body = this.locked ? '#c9a24e' : '#8a6a3a';
        const trim = this.locked ? P.goldHi : '#c9b28a';
        // 箱体
        c.fillStyle = body; c.strokeStyle = P.ink; c.lineWidth = 1.8;
        c.beginPath(); c.rect(-8, -1, 16, 8); c.fill(); c.stroke();
        c.save(); c.globalAlpha = .25; c.fillStyle = '#000';
        c.fillRect(-8, 4, 16, 3); c.restore();
        // 盖子（打开时向后翻）
        c.save();
        c.translate(0, -1);
        c.rotate(-this.lid * 1.5);
        c.fillStyle = body; c.strokeStyle = P.ink; c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(-8, 0); c.lineTo(-8, -3);
        c.quadraticCurveTo(0, -9, 8, -3); c.lineTo(8, 0);
        c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = trim; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(-8, -2); c.quadraticCurveTo(0, -7.4, 8, -2); c.stroke();
        c.restore();
        // 锁
        if (!this.open) {
          c.fillStyle = this.locked ? P.goldHi : '#5a4a3a';
          c.strokeStyle = P.ink; c.lineWidth = 1.2;
          c.beginPath(); c.rect(-2.4, -1.6, 4.8, 4); c.fill(); c.stroke();
          E(c, 0, .4, .9, 1.1, P.ink);
        } else {
          c.save(); c.globalAlpha = .5;
          E(c, 0, 2, 6, 2.4, P.ink); c.restore();
        }
      });
      if (this.prompt > .1 && !this.open && this.locked) {
        g.save(); g.globalAlpha = this.prompt;
        g.fillStyle = P.gold; g.font = '7px monospace'; g.textAlign = 'center';
        g.fillText('钥匙 ' + g.player.keys, this.x, this.y - 14);
        g.restore();
      }
    }
  }

  /* ---------------------- 活板门（通往下一层） ---------------------- */
  class Trapdoor {
    constructor(x, y) {
      this.x = x; this.y = y; this.r = 12;
      this.t = 0; this.open = 0; this.remove = false;
      this.used = false;
    }
    update(dt, g) {
      this.t += dt;
      this.open = U.approach(this.open, 1, dt * 2);
      if (this.open > .9 && !this.used &&
        U.dist(this.x, this.y, g.player.x, g.player.y) < 11) {
        this.used = true;
        g.descend();
      }
    }
    draw(g) {
      const k = this.open;
      A.sprite(g, this.x, this.y, 0, (c) => {
        // 地上一个黑洞
        E(c, 0, 0, 13 * k, 7 * k, '#0a0706');
        c.save(); c.globalAlpha = .5;
        E(c, 0, -1 * k, 10 * k, 4.4 * k, '#000');
        c.restore();
        c.lineWidth = 2; c.strokeStyle = '#3a2f28';
        c.beginPath(); c.ellipse(0, 0, 13 * k, 7 * k, 0, 0, U.TAU); c.stroke();
        // 两片翻开的木板
        c.fillStyle = '#6a5236'; c.strokeStyle = P.ink; c.lineWidth = 1.6;
        [-1, 1].forEach(s => {
          c.save();
          c.translate(s * 12 * k, 0);
          c.rotate(s * k * .5);
          c.beginPath(); c.rect(-4, -5, 8, 10); c.fill(); c.stroke();
          c.restore();
        });
        // 向下的阶梯暗示
        if (k > .6) {
          c.save(); c.globalAlpha = (k - .6) * 2;
          c.strokeStyle = '#4a3e34'; c.lineWidth = 1;
          for (let i = 0; i < 3; i++) {
            c.beginPath();
            c.ellipse(0, 1 + i, 9 - i * 2.4, 4 - i, 0, .2, Math.PI - .2);
            c.stroke();
          }
          c.restore();
        }
      });
      // 提示箭头
      if (this.open > .9) {
        const b = Math.sin(this.t * 4) * 2;
        g.save(); g.globalAlpha = .7;
        g.fillStyle = P.uiWarm;
        g.beginPath();
        g.moveTo(this.x, this.y - 14 + b); g.lineTo(this.x - 4, this.y - 20 + b);
        g.lineTo(this.x + 4, this.y - 20 + b); g.closePath(); g.fill();
        g.restore();
      }
    }
  }

  window.Pickups = { Pickup, Pedestal, Chest, Trapdoor };
})();
