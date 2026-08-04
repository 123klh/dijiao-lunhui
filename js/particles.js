/* =====================================================================
   particles.js — 血滴 / 碎肉 / 溅射 / 地面血迹 / 飘字 / 屏幕震动
   全部程序绘制，负责命中反馈的"汁水感"
   ===================================================================== */
(function () {
  'use strict';
  const { clamp, TAU } = U;

  class FX {
    constructor() {
      this.parts = [];      // 空中粒子
      this.decals = [];     // 地面血迹（贴在房间地板上）
      this.floats = [];     // 飘字
      this.shakeT = 0; this.shakeMag = 0;
      this.flashT = 0; this.flashCol = '#fff'; this.flashMax = 0;
    }
    clear() { this.parts.length = 0; this.floats.length = 0; }
    clearDecals() { this.decals.length = 0; }
    count() { return this.parts.length; }

    shake(mag, time) {
      if (mag > this.shakeMag || this.shakeT <= 0) { this.shakeMag = mag; this.shakeT = time; this.shakeDur = time; }
      else { this.shakeMag = Math.max(this.shakeMag, mag); this.shakeT = Math.max(this.shakeT, time); }
    }
    flash(col, time, alpha) {
      this.flashCol = col; this.flashT = time; this.flashMax = time; this.flashA = alpha == null ? 0.5 : alpha;
    }

    /** 通用粒子 */
    spawn(o) {
      if (this.parts.length > 420) this.parts.shift();
      this.parts.push(Object.assign({
        x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, g: 0,
        r: 2, col: '#fff', life: .5, max: .5,
        kind: 'dot', spin: 0, rot: 0, drag: 1, decal: null, fade: true,
      }, o));
    }

    /** 血爆：受击 / 死亡 */
    blood(x, y, n, opts) {
      opts = opts || {};
      const col = opts.col || PAL.blood, hi = opts.hi || PAL.bloodHi;
      const pow = opts.power || 1;
      for (let i = 0; i < n; i++) {
        const a = opts.dir != null ? opts.dir + (Math.random() - .5) * (opts.spread || 2.2) : Math.random() * TAU;
        const sp = (28 + Math.random() * 92) * pow;
        this.spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .62,
          z: 2 + Math.random() * 5, vz: 34 + Math.random() * 92, g: 380,
          r: 1 + Math.random() * 2.6, col: Math.random() < .35 ? hi : col,
          life: .34 + Math.random() * .5, kind: 'blob', drag: .93,
          decal: opts.decal === false ? null : (opts.decalCol || PAL.bloodLo),
        });
      }
    }

    /** 碎肉块（死亡） */
    gibs(x, y, n, col) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, sp = 40 + Math.random() * 120;
        this.spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .6,
          z: 3 + Math.random() * 6, vz: 60 + Math.random() * 110, g: 420,
          r: 2.4 + Math.random() * 3.4, col: col || PAL.gut,
          life: .55 + Math.random() * .55, kind: 'gib', drag: .94,
          rot: Math.random() * TAU, spin: (Math.random() - .5) * 16,
          decal: PAL.bloodLo,
        });
      }
    }

    /** 眼泪碎裂 */
    splash(x, y, col, n) {
      n = n || 6;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, sp = 22 + Math.random() * 60;
        this.spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .6,
          z: 1, vz: 16 + Math.random() * 40, g: 300,
          r: .9 + Math.random() * 1.7, col: col || PAL.tearMid,
          life: .2 + Math.random() * .22, kind: 'blob', drag: .9,
        });
      }
    }

    /** 灰尘（脚步 / 落地） */
    dust(x, y, n, col) {
      for (let i = 0; i < (n || 4); i++) {
        const a = Math.random() * TAU, sp = 10 + Math.random() * 34;
        this.spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .5,
          z: 1, vz: 6 + Math.random() * 16, g: 90,
          r: 1.6 + Math.random() * 2.6, col: col || 'rgba(196,172,140,.5)',
          life: .28 + Math.random() * .3, kind: 'smoke', drag: .9,
        });
      }
    }

    /** 爆炸 */
    boom(x, y, R) {
      this.shake(5.5, .3);
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * TAU, sp = 60 + Math.random() * 200;
        this.spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .6,
          z: 3, vz: 40 + Math.random() * 130, g: 240,
          r: 3 + Math.random() * 6,
          col: ['#ffd36b', '#ff9d3a', '#e5502a', '#8d3a1c'][Math.floor(Math.random() * 4)],
          life: .3 + Math.random() * .4, kind: 'smoke', drag: .9,
        });
      }
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * TAU, sp = 20 + Math.random() * 70;
        this.spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .5,
          z: 4, vz: 20 + Math.random() * 50, g: 40,
          r: 5 + Math.random() * 9, col: 'rgba(58,48,42,.5)',
          life: .5 + Math.random() * .5, kind: 'smoke', drag: .88,
        });
      }
      this.spawn({ x, y, r: R || 42, col: '#fff6d0', life: .22, kind: 'ring' });
    }

    /** 冲击圈 */
    ring(x, y, r, col, life) {
      this.spawn({ x, y, r: r || 30, col: col || '#fff', life: life || .24, kind: 'ring' });
    }

    /** 光点上升（拾取 / 治疗） */
    sparkle(x, y, n, col) {
      for (let i = 0; i < (n || 8); i++) {
        this.spawn({
          x: x + (Math.random() - .5) * 18, y: y + (Math.random() - .5) * 12,
          vx: (Math.random() - .5) * 20, vy: -14 - Math.random() * 26,
          z: 0, vz: 0, g: 0,
          r: 1 + Math.random() * 1.8, col: col || PAL.goldHi,
          life: .4 + Math.random() * .5, kind: 'star',
        });
      }
    }

    float(x, y, text, col) {
      this.floats.push({ x, y, text, col: col || '#fff', life: .8, max: .8 });
    }

    /** 地面血迹（大块，房间内持久） */
    addDecal(x, y, r, col) {
      if (this.decals.length > 150) this.decals.shift();
      this.decals.push({ x, y, r, col, seed: Math.random() * 100 });
    }

    update(dt) {
      const P = this.parts;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.life -= dt;
        if (p.kind === 'ring') { if (p.life <= 0) P.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= Math.pow(p.drag, dt * 60); p.vy *= Math.pow(p.drag, dt * 60);
        if (p.g) {
          p.vz -= p.g * dt; p.z += p.vz * dt;
          if (p.z <= 0) {
            p.z = 0;
            if (p.decal && Math.abs(p.vz) > 34) this.addDecal(p.x, p.y, p.r * (1.1 + Math.random() * .9), p.decal);
            p.vz = -p.vz * .28;
            p.vx *= .5; p.vy *= .5;
            if (Math.abs(p.vz) < 18) { p.vz = 0; p.g = 0; p.life = Math.min(p.life, .1); }
          }
        }
        p.rot += p.spin * dt;
        if (p.life <= 0) P.splice(i, 1);
      }
      const F = this.floats;
      for (let i = F.length - 1; i >= 0; i--) {
        const f = F[i]; f.life -= dt; f.y -= 26 * dt;
        if (f.life <= 0) F.splice(i, 1);
      }
      if (this.shakeT > 0) this.shakeT -= dt;
      if (this.flashT > 0) this.flashT -= dt;
    }

    shakeOffset() {
      if (this.shakeT <= 0) return [0, 0];
      const k = this.shakeT / (this.shakeDur || .2);
      const m = this.shakeMag * k * k;
      return [(Math.random() - .5) * 2 * m, (Math.random() - .5) * 2 * m];
    }

    /** 地板血迹（在地板之后、实体之前画） */
    drawDecals(g) {
      g.save();
      for (const d of this.decals) {
        g.fillStyle = d.col;
        g.globalAlpha = .55;
        g.beginPath();
        g.ellipse(d.x, d.y, d.r, d.r * .62, d.seed, 0, TAU);
        g.fill();
        // 小卫星点，让血迹不那么圆
        g.globalAlpha = .4;
        const n = 2 + (d.seed | 0) % 3;
        for (let i = 0; i < n; i++) {
          const a = d.seed * (i + 1.7), rr = d.r * (.28 + (i * .17) % .4);
          g.beginPath();
          g.ellipse(d.x + Math.cos(a) * d.r * 1.05, d.y + Math.sin(a) * d.r * .7, rr, rr * .6, a, 0, TAU);
          g.fill();
        }
      }
      g.restore();
    }

    /** 空中粒子 */
    draw(g) {
      g.save();
      for (const p of this.parts) {
        const k = clamp(p.life / p.max, 0, 1);
        if (p.kind === 'ring') {
          const t = 1 - p.life / .24;
          g.globalAlpha = (1 - t) * .8;
          g.strokeStyle = p.col; g.lineWidth = 2 + 3 * (1 - t);
          g.beginPath(); g.arc(p.x, p.y, p.r * (.3 + t), 0, TAU); g.stroke();
          continue;
        }
        const dy = p.y - p.z;
        if (p.kind === 'smoke') {
          g.globalAlpha = k * .8;
          g.fillStyle = p.col;
          g.beginPath(); g.arc(p.x, dy, p.r * (1.35 - k * .35), 0, TAU); g.fill();
        } else if (p.kind === 'gib') {
          g.globalAlpha = 1;
          g.save(); g.translate(p.x, dy); g.rotate(p.rot);
          g.fillStyle = PAL.ink;
          g.fillRect(-p.r - 1, -p.r * .7 - 1, p.r * 2 + 2, p.r * 1.4 + 2);
          g.fillStyle = p.col;
          g.fillRect(-p.r, -p.r * .7, p.r * 2, p.r * 1.4);
          g.restore();
        } else if (p.kind === 'star') {
          g.globalAlpha = k;
          g.fillStyle = p.col;
          g.fillRect(p.x - p.r, dy - .5, p.r * 2, 1);
          g.fillRect(p.x - .5, dy - p.r, 1, p.r * 2);
        } else {
          // blob / dot：带描边的小血滴
          g.globalAlpha = p.fade ? Math.min(1, k * 1.8) : 1;
          if (p.r > 1.6) {
            g.fillStyle = PAL.ink;
            g.beginPath(); g.arc(p.x, dy, p.r + .8, 0, TAU); g.fill();
          }
          g.fillStyle = p.col;
          g.beginPath(); g.arc(p.x, dy, p.r, 0, TAU); g.fill();
        }
        // 落地阴影
        if (p.z > 2 && p.kind !== 'smoke' && p.kind !== 'star') {
          g.globalAlpha = clamp(.22 - p.z * .003, 0, .22) * k;
          g.fillStyle = '#000';
          g.beginPath(); g.ellipse(p.x, p.y, p.r * .9, p.r * .42, 0, 0, TAU); g.fill();
        }
      }
      g.restore();
    }

    drawFloats(g) {
      g.save();
      g.font = 'bold 9px "Segoe UI", sans-serif';
      g.textAlign = 'center';
      for (const f of this.floats) {
        const k = clamp(f.life / f.max, 0, 1);
        g.globalAlpha = k;
        g.lineWidth = 3; g.strokeStyle = PAL.ink;
        g.strokeText(f.text, f.x, f.y);
        g.fillStyle = f.col; g.fillText(f.text, f.x, f.y);
      }
      g.restore();
    }

    /** 全屏白/红闪 */
    drawFlash(g, w, h) {
      if (this.flashT <= 0) return;
      g.save();
      g.globalAlpha = (this.flashT / this.flashMax) * (this.flashA || .5);
      g.fillStyle = this.flashCol;
      g.fillRect(0, 0, w, h);
      g.restore();
    }
  }

  // 全局单例（game.js / enemies.js 等都直接用 window.FX 的方法）
  window.FXClass = FX;
  window.FX = new FX();
})();
