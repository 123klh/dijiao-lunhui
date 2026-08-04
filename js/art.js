/* =====================================================================
   art.js — 全部图形都在这里用代码画。没有任何外部图片。
   风格目标（以撒暖褐+粗描边+苍白肉感）：
     1. 一律先描边（近黑暖色），再填色，再点高光 —— 原作的贴纸感来源
     2. 身体用椭圆堆叠，不用矩形，保持"软"的手绘感
     3. 阴影是地面上一枚扁椭圆，让角色"浮"在地上
     4. 眼睛是最重要的表情元素：黑洞眼 + 一点白高光
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL;

  /* ============================ 基础笔刷 ============================ */

  /** 描边椭圆：先画粗描边再填充，得到贴纸式轮廓 */
  function blob(g, x, y, rx, ry, fill, ink, lw) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, U.TAU);
    if (ink !== null) {
      g.lineWidth = lw || 2;
      g.strokeStyle = ink || P.ink;
      g.stroke();
    }
    if (fill) { g.fillStyle = fill; g.fill(); }
  }

  /** 纯填充椭圆 */
  function ell(g, x, y, rx, ry, fill, rot) {
    g.beginPath();
    g.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot || 0, 0, U.TAU);
    g.fillStyle = fill; g.fill();
  }

  /** 地面阴影 */
  function shadow(g, x, y, rx, ry, a) {
    g.save();
    g.globalAlpha = a == null ? .34 : a;
    ell(g, x, y, rx, ry == null ? rx * .42 : ry, '#000');
    g.restore();
  }

  /** 顶部高光弧（模拟原作的上方打光） */
  function topLight(g, x, y, rx, ry, col, a) {
    g.save();
    g.globalAlpha = a == null ? .3 : a;
    g.beginPath();
    g.ellipse(x, y - ry * .3, rx * .66, ry * .48, 0, 0, U.TAU);
    g.fillStyle = col || '#fff'; g.fill();
    g.restore();
  }

  /** 底部暗部 */
  function botShade(g, x, y, rx, ry, a) {
    g.save();
    g.globalAlpha = a == null ? .22 : a;
    g.beginPath();
    g.ellipse(x, y + ry * .42, rx * .8, ry * .42, 0, 0, U.TAU);
    g.fillStyle = '#000'; g.fill();
    g.restore();
  }

  /** 以撒式眼睛：黑色竖椭圆 + 右上小白点 */
  function isaacEye(g, x, y, r, look, closed) {
    if (closed) {
      g.strokeStyle = P.ink; g.lineWidth = Math.max(1, r * .6);
      g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
      return;
    }
    ell(g, x, y, r, r * 1.18, P.ink);
    g.save(); g.globalAlpha = .9;
    ell(g, x + r * .3 + (look ? look * r * .2 : 0), y - r * .42, r * .3, r * .3, '#fff');
    g.restore();
  }

  /** 单颗牙 / 一排牙 */
  function teeth(g, x, y, w, n, col) {
    const tw = w / n;
    g.fillStyle = col || P.pale;
    for (let i = 0; i < n; i++) {
      const tx = x - w / 2 + i * tw;
      g.beginPath();
      g.moveTo(tx, y); g.lineTo(tx + tw, y);
      g.lineTo(tx + tw * .5, y + tw * 1.15);
      g.closePath(); g.fill();
    }
  }

  /* ======================= 玩家：以撒 ======================= */
  /**
   * 以撒的身体结构（自下而上）：影子 → 腿 → 躯干 → 手臂 → 头 → 眼 → 泪痕
   * dir: 面朝方向；walkT: 走路相位；hurtFlash: 受击白；skin: 道具改色
   */
  function drawIsaac(g, x, y, o) {
    o = o || {};
    const dir = o.dir || 'down';
    const t = o.walkT || 0;
    const flash = o.flash || 0;
    const dead = o.dead;
    const sc = o.scale || 1;
    const skin = o.skin || P.skin;
    const skinMid = o.skinMid || P.skinMid;
    const skinDark = o.skinDark || P.skinDark;

    g.save();
    g.translate(x, y);
    if (sc !== 1) g.scale(sc, sc);

    if (dead) {
      // 死亡：躺平的以撒
      shadow(g, 0, 2, 11, 5, .3);
      g.rotate(Math.PI * .5);
      blob(g, 0, 0, 8, 7, skin, P.ink, 2);
      isaacEye(g, -3, -2, 1.6, 0, true);
      isaacEye(g, 3, -2, 1.6, 0, true);
      g.restore(); return;
    }

    const bob = Math.sin(t * 2) * .7;          // 走路上下弹
    const legSwing = Math.sin(t * 2) * 2.4;    // 腿摆
    shadow(g, 0, 9, 8.5, 3.4, .36);

    /* ---- 腿（原作腿只是两个小肉条，随步伐上下 ---- */
    const lg = (lx, off) => {
      blob(g, lx, 6.4 + off * .5, 2.5, 3.4, skinMid, P.ink, 1.6);
      ell(g, lx, 8.6 + off * .4, 2.6, 1.5, P.ink2);  // 小脚
    };
    if (dir === 'left')      { lg(-1.2, legSwing); lg(1.4, -legSwing); }
    else if (dir === 'right'){ lg(1.2, legSwing);  lg(-1.4, -legSwing); }
    else                     { lg(-3, legSwing);   lg(3, -legSwing); }

    /* ---- 躯干：小小的一团，被大头压着 ---- */
    const ty = 2.2 + bob * .4;
    blob(g, 0, ty, 5.4, 4.6, skin, P.ink, 1.8);
    botShade(g, 0, ty, 5.4, 4.6, .18);
    // 肚脐
    ell(g, 0, ty + 1.6, .7, .5, skinDark);

    /* ---- 手臂：两侧小圆，射击时前伸 ---- */
    const armY = ty - .4;
    const aSw = Math.sin(t * 2) * 1.2;
    if (dir === 'left') {
      blob(g, -5.4, armY + aSw, 2, 2.2, skinMid, P.ink, 1.4);
    } else if (dir === 'right') {
      blob(g, 5.4, armY + aSw, 2, 2.2, skinMid, P.ink, 1.4);
    } else {
      blob(g, -5.6, armY + aSw, 2, 2.2, skinMid, P.ink, 1.4);
      blob(g, 5.6, armY - aSw, 2, 2.2, skinMid, P.ink, 1.4);
    }

    /* ---- 头：以撒的头是身体的两倍大，这是他的辨识度所在 ---- */
    const hy = -6.6 + bob;
    blob(g, 0, hy, 8.2, 7.8, skin, P.ink, 2);
    topLight(g, 0, hy, 8.2, 7.8, '#fff', .16);
    // 下巴/脸颊阴影
    g.save(); g.globalAlpha = .14;
    ell(g, 0, hy + 4.4, 6, 2.6, '#000'); g.restore();

    /* ---- 眼睛 + 表情，按朝向布局 ---- */
    if (dir === 'up') {
      // 背面：只见后脑，画三撮头发
      g.strokeStyle = P.ink; g.lineWidth = 1.5; g.lineCap = 'round';
      [-3.4, 0, 3.4].forEach((hx, i) => {
        g.beginPath();
        g.moveTo(hx, hy - 4.6);
        g.quadraticCurveTo(hx + (i - 1) * 1.4, hy - 8.6, hx + (i - 1) * 2.4, hy - 6.4);
        g.stroke();
      });
      g.save(); g.globalAlpha = .1; ell(g, 0, hy, 6.4, 6, '#000'); g.restore();
    } else if (dir === 'left' || dir === 'right') {
      const s = dir === 'left' ? -1 : 1;
      isaacEye(g, s * 2.4, hy - .2, 1.7, s);
      isaacEye(g, s * 5.6, hy - .2, 1.4, s);
      // 泪痕
      g.save(); g.globalAlpha = .5;
      ell(g, s * 2.4, hy + 2.6, .8, 2, P.tearMid);
      g.restore();
      // 一撮头发
      g.strokeStyle = P.ink; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(-s * .6, hy - 7.4);
      g.quadraticCurveTo(-s * 2.6, hy - 10.4, -s * 3.6, hy - 7.6); g.stroke();
    } else {
      isaacEye(g, -3.1, hy + .1, 1.9, 0);
      isaacEye(g, 3.1, hy + .1, 1.9, 0);
      // 两道泪痕（以撒永远在哭）
      g.save(); g.globalAlpha = .45;
      ell(g, -3.1, hy + 3.4, .9, 2.4, P.tearMid);
      ell(g, 3.1, hy + 3.4, .9, 2.4, P.tearMid);
      g.restore();
      // 嘴：一条小小的下弯
      g.strokeStyle = P.skinDeep; g.lineWidth = 1; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-1.6, hy + 5); g.quadraticCurveTo(0, hy + 6, 1.6, hy + 5); g.stroke();
      // 三撮头发
      g.strokeStyle = P.ink; g.lineWidth = 1.5;
      [-2.6, .4, 3].forEach((hx, i) => {
        g.beginPath(); g.moveTo(hx, hy - 7.2);
        g.quadraticCurveTo(hx + (i - 1) * 1.2, hy - 10.8, hx + (i - 1) * 2.2, hy - 8.2);
        g.stroke();
      });
    }

    /* ---- 受击闪白 ---- */
    if (flash > 0) {
      g.save();
      g.globalAlpha = Math.min(.85, flash);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = '#fff';
      g.fillRect(-14, -18, 28, 32);
      g.restore();
    }
    g.restore();
  }

  /* ============================ 受击闪白 ============================
     直接在主画布上用 source-atop 会把地板一起刷白，所以先画到离屏画布，
     在离屏里做 source-atop 只影响精灵自身的像素，再贴回来。 */
  const _sc = U.makeCanvas(96, 96);
  const _sg = _sc.getContext('2d');
  function flashDraw(g, x, y, amt, fn) {
    _sg.clearRect(0, 0, 96, 96);
    _sg.save(); _sg.translate(48, 48); fn(_sg); _sg.restore();
    _sg.save();
    _sg.globalCompositeOperation = 'source-atop';
    _sg.globalAlpha = U.clamp(amt, 0, 1);
    _sg.fillStyle = '#fff';
    _sg.fillRect(0, 0, 96, 96);
    _sg.restore();
    g.drawImage(_sc, Math.round(x) - 48, Math.round(y) - 48);
  }

  /** 通用：画一个精灵，flash>0 时闪白。fn 以 (0,0) 为中心作画 */
  function sprite(g, x, y, flash, fn) {
    if (flash > 0) { flashDraw(g, x, y, flash, fn); return; }
    g.save(); g.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2); fn(g); g.restore();
  }

  window.Art = { blob, ell, shadow, topLight, botShade, isaacEye, teeth, drawIsaac, flashDraw, sprite };
})();
