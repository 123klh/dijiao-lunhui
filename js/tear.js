/* =====================================================================
   tear.js — 眼泪 / 子弹。玩家和敌人共用一套，靠 hostile 区分。
   以撒的眼泪特点：抛物线下落感（有 falloff 射程）、命中时炸成小水花
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL;

  class Tear {
    constructor(o) {
      this.x = o.x; this.y = o.y;
      this.vx = o.vx; this.vy = o.vy;
      this.r = o.r || 3.2;
      this.dmg = o.dmg || 3.5;
      this.hostile = !!o.hostile;
      this.life = o.life != null ? o.life : 1.1;
      this.maxLife = this.life;
      this.dead = false;
      this.kind = o.kind || 'tear';       // tear|blood|rock|laser|brim|ring
      this.col = o.col || (this.hostile ? P.blood : P.tear);
      this.pierce = !!o.pierce;
      this.homing = o.homing || 0;
      this.spectral = !!o.spectral;        // 穿墙
      this.bounce = o.bounce || 0;
      this.hitList = null;
      this.spin = Math.random() * U.TAU;
      this.wobble = Math.random() * U.TAU;
      this.grow = o.grow || 0;
      this.knock = o.knock || 1;
      this.poison = o.poison || 0;
      this.trail = o.trail || 0;
      this.tSpin = o.tSpin || 0;           // 环绕
      this.owner = o.owner || null;
      this.scaleR = 1;
    }

    update(dt, game) {
      this.life -= dt;
      if (this.life <= 0) { this.pop(game); return; }
      if (this.grow) { this.scaleR = 1 + (1 - this.life / this.maxLife) * this.grow; }

      // 追踪
      if (this.homing > 0 && !this.hostile) {
        const e = game.room.nearestEnemy(this.x, this.y, 140);
        if (e) {
          const a = U.angleTo(this.x, this.y, e.x, e.y);
          const sp = U.len(this.vx, this.vy);
          const ca = Math.atan2(this.vy, this.vx);
          let d = a - ca;
          while (d > Math.PI) d -= U.TAU;
          while (d < -Math.PI) d += U.TAU;
          const na = ca + U.clamp(d, -this.homing * dt * 9, this.homing * dt * 9);
          this.vx = Math.cos(na) * sp; this.vy = Math.sin(na) * sp;
        }
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.spin += dt * 6;
      this.wobble += dt * 14;

      if (this.trail && Math.random() < this.trail) {
        game.fx.spawn({ x: this.x, y: this.y, vx: 0, vy: 0, r: this.r * .6, life: .22, col: this.col, fade: true });
      }

      // 撞墙
      if (!this.spectral) {
        const hit = game.room.collideTear(this);
        if (hit) {
          if (this.bounce > 0) {
            this.bounce--;
            if (hit === 'x') this.vx *= -1; else if (hit === 'y') this.vy *= -1;
            else { this.vx *= -1; this.vy *= -1; }
            this.x += this.vx * dt * 2; this.y += this.vy * dt * 2;
            Sfx.noise(.04, .06, 1200, 2);
          } else { this.pop(game); return; }
        }
      }
    }

    pop(game) {
      if (this.dead) return;
      this.dead = true;
      const n = this.kind === 'rock' ? 5 : 4;
      game.fx.splash(this.x, this.y, this.col, n);
      if (this.kind === 'brim') game.fx.ring(this.x, this.y, this.r * 2.4, P.bloodHi, .2);
    }

    /** 命中目标：pierce 时记录已命中，避免重复扣血 */
    canHit(target) {
      if (!this.pierce) return true;
      if (!this.hitList) this.hitList = new Set();
      if (this.hitList.has(target)) return false;
      this.hitList.add(target);
      return true;
    }

    draw(g) {
      const r = this.r * this.scaleR;
      const x = this.x, y = this.y;
      // 影子
      g.save(); g.globalAlpha = .22;
      Art.ell(g, x, y + r + 2, r * .9, r * .38, '#000');
      g.restore();

      if (this.kind === 'laser') {
        g.save();
        g.globalAlpha = .85;
        Art.ell(g, x, y, r * 1.5, r * 1.5, this.col);
        g.globalAlpha = 1;
        Art.ell(g, x, y, r * .8, r * .8, '#fff');
        g.restore();
        return;
      }
      if (this.kind === 'rock') {
        g.save();
        g.translate(x, y); g.rotate(this.spin);
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * U.TAU, rr = r * (i % 2 ? .82 : 1.05);
          i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.closePath();
        g.lineWidth = 1.6; g.strokeStyle = P.ink; g.stroke();
        g.fillStyle = this.col; g.fill();
        g.globalAlpha = .4; Art.ell(g, -r * .25, -r * .3, r * .4, r * .3, '#fff');
        g.restore();
        return;
      }

      // 标准眼泪：水滴形，上尖下圆，带高光
      g.save();
      g.translate(x, y);
      const ang = Math.atan2(this.vy, this.vx) + Math.PI * .5;
      g.rotate(ang);
      const sq = 1 + Math.sin(this.wobble) * .06;
      g.beginPath();
      g.moveTo(0, -r * 1.5 * sq);
      g.bezierCurveTo(r * .95, -r * .35, r, r * .72, 0, r * 1.05 * sq);
      g.bezierCurveTo(-r, r * .72, -r * .95, -r * .35, 0, -r * 1.5 * sq);
      g.closePath();
      g.lineWidth = 1.5; g.strokeStyle = this.hostile ? P.bloodDeep : '#2f5f7a';
      g.stroke();
      g.fillStyle = this.col; g.fill();
      // 内部高光
      g.globalAlpha = .8;
      Art.ell(g, -r * .26, r * .12, r * .3, r * .42, '#fff');
      g.restore();
    }
  }

  window.Tear = Tear;
})();
