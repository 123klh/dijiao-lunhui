/* =====================================================================
   util.js — 数学 / 随机 / 碰撞 小工具
   ===================================================================== */
(function () {
  'use strict';

  const TAU = Math.PI * 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);

  function approach(cur, target, delta) {
    return cur < target ? Math.min(cur + delta, target) : Math.max(cur - delta, target);
  }
  function dist2(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; }
  function dist(ax, ay, bx, by) { return Math.sqrt(dist2(ax, ay, bx, by)); }
  function len(x, y) { return Math.sqrt(x * x + y * y); }
  function norm(x, y) { const l = len(x, y) || 1; return [x / l, y / l]; }
  function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

  /** 圆-圆相交 */
  function hitCC(ax, ay, ar, bx, by, br) {
    const r = ar + br; return dist2(ax, ay, bx, by) < r * r;
  }
  /** 圆-矩形相交（矩形为 x,y,w,h 左上角） */
  function hitCR(cx, cy, cr, rx, ry, rw, rh) {
    const nx = clamp(cx, rx, rx + rw), ny = clamp(cy, ry, ry + rh);
    return dist2(cx, cy, nx, ny) < cr * cr;
  }
  /** 把圆推出矩形，返回 [dx,dy] 修正量 */
  function pushOutRect(cx, cy, cr, rx, ry, rw, rh) {
    const nx = clamp(cx, rx, rx + rw), ny = clamp(cy, ry, ry + rh);
    let dx = cx - nx, dy = cy - ny;
    let d = len(dx, dy);
    if (d >= cr) return null;
    if (d < 0.0001) {
      // 圆心在矩形内部：沿最短轴弹出
      const left = cx - rx, right = rx + rw - cx, top = cy - ry, bot = ry + rh - cy;
      const m = Math.min(left, right, top, bot);
      if (m === left) return [-(left + cr), 0];
      if (m === right) return [right + cr, 0];
      if (m === top) return [0, -(top + cr)];
      return [0, bot + cr];
    }
    const push = cr - d;
    return [(dx / d) * push, (dy / d) * push];
  }

  /* ------------------------------ 随机 ------------------------------ */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class RNG {
    constructor(seed) { this.seed = (seed >>> 0) || (Math.random() * 0xffffffff) >>> 0; this._f = mulberry32(this.seed); }
    f() { return this._f(); }
    range(a, b) { return a + this._f() * (b - a); }
    int(n) { return Math.floor(this._f() * n); }
    between(a, b) { return a + Math.floor(this._f() * (b - a + 1)); }
    chance(p) { return this._f() < p; }
    pick(arr) { return arr[Math.floor(this._f() * arr.length)]; }
    /** 带权重挑选：items=[{w:数}] 或 传 weights 数组 */
    weighted(items, getW) {
      let total = 0;
      for (const it of items) total += getW ? getW(it) : (it.w || 1);
      let r = this._f() * total;
      for (const it of items) { r -= getW ? getW(it) : (it.w || 1); if (r <= 0) return it; }
      return items[items.length - 1];
    }
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(this._f() * (i + 1));
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }
    fork() { return new RNG((this._f() * 0xffffffff) >>> 0); }
  }

  /* --------------------------- 数值格式 --------------------------- */
  const fmt2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
  const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
  function mmss(sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  /* --------------------------- 离屏画布 --------------------------- */
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return c;
  }

  /** 四方向常量 */
  const DIRS = {
    up:    { x: 0, y: -1, i: 0 },
    right: { x: 1, y: 0,  i: 1 },
    down:  { x: 0, y: 1,  i: 2 },
    left:  { x: -1, y: 0, i: 3 },
  };
  const DIR_LIST = ['up', 'right', 'down', 'left'];
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

  window.U = {
    TAU, clamp, lerp, sign, approach, dist, dist2, len, norm, angleTo,
    hitCC, hitCR, pushOutRect, mulberry32, RNG,
    fmt1, fmt2, mmss, makeCanvas,
    DIRS, DIR_LIST, OPPOSITE,
  };
})();
