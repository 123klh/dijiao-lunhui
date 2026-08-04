/* =====================================================================
   input.js — 键盘 + 虚拟摇杆/射击按钮。
   暴露两个方法给 player.js：
     move()      → {x, y}  归一化移动向量
     shootDir()  → 'up'|'down'|'left'|'right'|null
   ===================================================================== */
(function () {
  'use strict';

  const keys = {};
  const held = {};

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    held[e.code] = (held[e.code] || 0) + 1;
    // 防止方向键滚动页面
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', e => {
    keys[e.code] = false;
    held[e.code] = 0;
  });

  /* ---- 虚拟摇杆状态 ---- */
  const stick = { x: 0, y: 0 };        // 归一化
  const fireBtn = {};                   // dir -> bool

  /* ---- 摇杆触控 ---- */
  const stickEl = document.getElementById('stick');
  const stickKnob = stickEl && stickEl.querySelector('.stick-knob');
  const stickBase = stickEl && document.getElementById('stick');
  let stickActive = false, stickCX = 0, stickCY = 0;
  const STICK_R = 28;

  function stickMove(cx, cy, tx, ty) {
    let dx = tx - cx, dy = ty - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > STICK_R) { dx = dx / d * STICK_R; dy = dy / d * STICK_R; }
    if (stickKnob) { stickKnob.style.transform = `translate(${dx}px,${dy}px)`; }
    const len = Math.sqrt(dx * dx + dy * dy);
    stick.x = len > 3 ? dx / STICK_R : 0;
    stick.y = len > 3 ? dy / STICK_R : 0;
  }
  function stickRelease() {
    stickActive = false; stick.x = 0; stick.y = 0;
    if (stickKnob) stickKnob.style.transform = '';
  }

  const touchEl = document.getElementById('touch');
  if (touchEl) {
    touchEl.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    touchEl.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  }

  if (stickBase) {
    stickBase.addEventListener('touchstart', e => {
      const t = e.changedTouches[0];
      const r = stickBase.getBoundingClientRect();
      stickCX = r.left + r.width / 2; stickCY = r.top + r.height / 2;
      stickActive = true;
      stickMove(stickCX, stickCY, t.clientX, t.clientY);
    }, { passive: true });
    stickBase.addEventListener('touchmove', e => {
      if (!stickActive) return;
      const t = e.changedTouches[0];
      stickMove(stickCX, stickCY, t.clientX, t.clientY);
    }, { passive: true });
    stickBase.addEventListener('touchend', stickRelease, { passive: true });
    stickBase.addEventListener('touchcancel', stickRelease, { passive: true });
  }

  /* ---- 射击按钮 ---- */
  document.querySelectorAll('.fb').forEach(btn => {
    const dir = btn.dataset.dir;
    if (!dir) return;
    const set = (v) => { fireBtn[dir] = v; };
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); set(true); }, { passive: false });
    btn.addEventListener('touchend', () => set(false), { passive: true });
    btn.addEventListener('touchcancel', () => set(false), { passive: true });
  });

  /* ---- 地图/属性面板按钮 ---- */
  const tbMap = document.getElementById('tbMap');
  const tbStats = document.getElementById('tbStats');

  /* ---- 公共接口 ---- */
  const Input = {
    /* 原始 keydown 查询 */
    down(code) { return !!keys[code]; },
    pressed(code) { const v = held[code] === 1; return v; },

    move() {
      let x = 0, y = 0;
      if (keys['KeyW'] || keys['KeyA'] || keys['KeyS'] || keys['KeyD'] ||
        stick.x || stick.y) {
        if (keys['KeyA']) x -= 1;
        if (keys['KeyD']) x += 1;
        if (keys['KeyW']) y -= 1;
        if (keys['KeyS']) y += 1;
        // 加上虚拟摇杆
        x += stick.x; y += stick.y;
        // 归一化
        const len = Math.sqrt(x * x + y * y);
        if (len > 1) { x /= len; y /= len; }
      }
      return { x, y };
    },

    shootDir() {
      if (keys['ArrowUp'] || fireBtn['up']) return 'up';
      if (keys['ArrowDown'] || fireBtn['down']) return 'down';
      if (keys['ArrowLeft'] || fireBtn['left']) return 'left';
      if (keys['ArrowRight'] || fireBtn['right']) return 'right';
      return null;
    },

    isMapBtn() {
      const v = this._mapBtn; this._mapBtn = false; return v;
    },
    isStatsBtn() {
      const v = this._statsBtn; this._statsBtn = false; return v;
    },

    /** game.js 每帧查一次，消耗型 */
    consumeKey(code) {
      if (!keys[code]) return false;
      keys[code] = false; held[code] = 0; return true;
    },
  };

  if (tbMap) {
    tbMap.addEventListener('touchstart', (e) => { e.preventDefault(); Input._mapBtn = true; }, { passive: false });
    tbMap.addEventListener('mousedown', () => { Input._mapBtn = true; });
  }
  if (tbStats) {
    tbStats.addEventListener('touchstart', (e) => { e.preventDefault(); Input._statsBtn = true; }, { passive: false });
    tbStats.addEventListener('mousedown', () => { Input._statsBtn = true; });
  }

  window.Input = Input;
})();
