/* =====================================================================
   items.js — 被动道具库。每个道具三件事：
     1. apply(p)  真的改玩家属性 / 开火模式 / 外观（可叠加）
     2. icon(g)   代码绘制的图标（基座上 + 结算界面 + 拾取横幅）
     3. 文案      名字 + 效果说明，和原作口味一致
   属性字段与 HUD 面板一一对应：speed tears damage range shotSpeed luck
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL, A = window.Art;
  const E = A.ell, B = A.blob;

  /* ---------------- 图标零件 ---------------- */
  function heartShape(g, s, col, hi) {
    g.beginPath();
    g.moveTo(0, s * .95);
    g.bezierCurveTo(-s * 1.35, -s * .1, -s * .72, -s * 1.1, 0, -s * .42);
    g.bezierCurveTo(s * .72, -s * 1.1, s * 1.35, -s * .1, 0, s * .95);
    g.closePath();
    g.lineWidth = 1.5; g.strokeStyle = P.ink; g.stroke();
    g.fillStyle = col; g.fill();
    g.save(); g.globalAlpha = .55;
    E(g, -s * .42, -s * .34, s * .26, s * .2, hi || '#fff');
    g.restore();
  }
  function pill(g, col, col2) {
    g.save(); g.rotate(-.5);
    B(g, 0, 0, 4.2, 6.4, col, P.ink, 1.5);
    g.save();
    g.beginPath(); g.rect(-5, -7, 10, 7); g.clip();
    E(g, 0, 0, 4.2, 6.4, col2);
    g.restore();
    g.restore();
  }
  function eyeball(g, r, iris) {
    B(g, 0, 0, r, r, P.pale, P.ink, 1.6);
    E(g, 0, 0, r * .5, r * .5, iris || '#3a6ea8');
    E(g, 0, 0, r * .24, r * .24, P.ink);
    g.save(); g.globalAlpha = .8;
    E(g, -r * .3, -r * .34, r * .2, r * .16, '#fff'); g.restore();
  }
  function bloodDrop(g, s, col) {
    g.beginPath();
    g.moveTo(0, -s * 1.5);
    g.bezierCurveTo(s, -s * .3, s * .95, s, 0, s);
    g.bezierCurveTo(-s * .95, s, -s, -s * .3, 0, -s * 1.5);
    g.closePath();
    g.lineWidth = 1.5; g.strokeStyle = P.ink; g.stroke();
    g.fillStyle = col || P.blood; g.fill();
  }

  /* ---------------- 道具表 ---------------- */
  /* q = 品质，用于加权（越低越常见）；tag 用于避免同类重复过多 */
  const ITEMS = [
    { id: 'sad-onion', name: '悲伤洋葱', desc: '射速 +0.6', q: 1, tag: 'tears',
      apply(p) { p.st.tears += .6; },
      icon(g) {
        B(g, 0, 1, 6, 5.6, '#c9a24e', P.ink, 1.6);
        g.strokeStyle = '#8f6a1c'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(0, 4, 3, 0); g.stroke();
        g.strokeStyle = '#6f8f3a'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(0, -4); g.lineTo(-2, -7.5); g.stroke();
        g.beginPath(); g.moveTo(0, -4); g.lineTo(2.4, -7); g.stroke();
      } },

    { id: 'inner-eye', name: '内心之眼', desc: '三向散射，射速 -0.4', q: 3, tag: 'shots',
      apply(p) { p.st.tears -= .4; p.fl.split = Math.max(p.fl.split, 3); },
      icon(g) { eyeball(g, 6.4, '#4a7fbe'); } },

    { id: 'mutant-spider', name: '变异蜘蛛', desc: '四向散射，伤害 ×0.6', q: 4, tag: 'shots',
      apply(p) { p.st.damage *= .6; p.fl.split = 4; },
      icon(g) {
        g.strokeStyle = P.ink; g.lineWidth = 1.3;
        for (let i = 0; i < 4; i++) {
          const a = .5 + i * .5;
          g.beginPath(); g.moveTo(0, 0);
          g.lineTo(Math.cos(a) * 8, Math.sin(a) * 6); g.stroke();
          g.beginPath(); g.moveTo(0, 0);
          g.lineTo(-Math.cos(a) * 8, Math.sin(a) * 6); g.stroke();
        }
        B(g, 0, 0, 4.6, 4, '#2b2724', P.ink, 1.5);
        E(g, -1.5, -1, 1, 1, '#d8302c'); E(g, 1.5, -1, 1, 1, '#d8302c');
      } },

    { id: 'brimstone', name: '硫磺火', desc: '蓄力后发射血腥激光', q: 5, tag: 'weapon',
      apply(p) { p.fl.brimstone = true; p.st.damage += 1; p.skin = 'brim'; },
      icon(g) {
        B(g, 0, 0, 7, 6.2, P.bloodLo, P.ink, 1.8);
        E(g, 0, 0, 5, 2.2, P.bloodHi);
        E(g, 0, 0, 2, 1.6, '#ffd9d0');
        g.save(); g.globalAlpha = .5; E(g, 0, -3, 4, 1.4, '#fff'); g.restore();
      } },

    { id: 'technology', name: '科技', desc: '眼泪变成穿透激光', q: 4, tag: 'weapon',
      apply(p) { p.fl.laser = true; p.st.damage += .3; p.st.tears += .3; },
      icon(g) {
        B(g, 0, 0, 6.4, 6.4, '#8d9aa6', P.ink, 1.7);
        E(g, 0, 0, 3, 3, '#ff5a4a');
        E(g, 0, 0, 1.4, 1.4, '#ffe9c0');
        g.strokeStyle = '#5d6a76'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(-6.4, -3); g.lineTo(6.4, -3); g.stroke();
      } },

    { id: 'spoon-bender', name: '弯勺者', desc: '眼泪自动追踪敌人', q: 3, tag: 'weapon',
      apply(p) { p.fl.homing = Math.min(1.6, p.fl.homing + .9); },
      icon(g) {
        g.save(); g.rotate(-.6);
        g.strokeStyle = P.silver; g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-1, 6); g.quadraticCurveTo(4, 1, -1, -2); g.stroke();
        g.restore();
        B(g, -1, -5, 3.4, 3, P.silver, P.ink, 1.4);
      } },

    { id: 'cupids-arrow', name: '丘比特之箭', desc: '眼泪可穿透敌人', q: 3, tag: 'weapon',
      apply(p) { p.fl.pierce = true; },
      icon(g) {
        g.strokeStyle = '#b8763c'; g.lineWidth = 1.8; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-6, 6); g.lineTo(5, -5); g.stroke();
        g.fillStyle = P.heart;
        g.beginPath(); g.moveTo(7, -7); g.lineTo(2, -5); g.lineTo(5, -2); g.closePath(); g.fill();
        g.strokeStyle = P.pale; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(-6, 6); g.lineTo(-7, 2); g.stroke();
      } },

    { id: 'my-reflection', name: '我的倒影', desc: '眼泪会弹墙回旋', q: 3, tag: 'weapon',
      apply(p) { p.fl.bounce += 2; p.st.range += 2; },
      icon(g) {
        B(g, 0, 0, 6.6, 6, '#8fb8cc', P.ink, 1.7);
        g.save(); g.globalAlpha = .6;
        g.fillStyle = '#dff2fb';
        g.beginPath(); g.moveTo(-5, 3); g.lineTo(1, -5); g.lineTo(3, -3); g.lineTo(-3, 5); g.closePath(); g.fill();
        g.restore();
      } },

    { id: 'polyphemus', name: '波利菲莫斯', desc: '巨型眼泪，伤害 ×2.5，射速大降', q: 5, tag: 'weapon',
      apply(p) { p.st.damage = p.st.damage * 2.5 + 1; p.st.tears = Math.max(1.1, p.st.tears * .45); p.fl.bigTear = true; p.fl.pierce = true; },
      icon(g) { eyeball(g, 7.4, '#c2536a'); } },

    { id: 'ipecac', name: '吐根糖浆', desc: '发射抛物爆炸弹', q: 5, tag: 'weapon',
      apply(p) { p.st.damage += 8; p.st.tears = Math.max(.9, p.st.tears * .5); p.fl.explode = true; p.skin = 'sick'; },
      icon(g) {
        B(g, 0, 1, 5, 6, '#6f8f3a', P.ink, 1.7);
        E(g, 0, -1, 2.6, 2, '#a8c25a');
        E(g, 0, -6, 2, 1.6, '#4a5f28');
      } },

    { id: 'loki-horns', name: '洛基之角', desc: '十字四向齐射', q: 4, tag: 'shots',
      apply(p) { p.fl.cross = true; },
      icon(g) {
        B(g, 0, 1, 5.4, 5, P.bloodLo, P.ink, 1.6);
        g.strokeStyle = P.pale; g.lineWidth = 1.8; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-4, -3); g.lineTo(-7, -8); g.stroke();
        g.beginPath(); g.moveTo(4, -3); g.lineTo(7, -8); g.stroke();
        E(g, -1.8, 0, 1, 1, '#f4646a'); E(g, 1.8, 0, 1, 1, '#f4646a');
      } },

    { id: 'moms-eye', name: '妈妈的眼睛', desc: '背后同时开火，运气 +1', q: 2, tag: 'shots',
      apply(p) { p.fl.back = true; p.st.luck += 1; },
      icon(g) {
        E(g, 0, 0, 7.4, 4.4, P.pale);
        g.lineWidth = 1.6; g.strokeStyle = P.ink;
        g.beginPath(); g.ellipse(0, 0, 7.4, 4.4, 0, 0, U.TAU); g.stroke();
        E(g, 0, 0, 2.6, 2.6, '#5a3a7a'); E(g, 0, 0, 1.2, 1.2, P.ink);
      } },

    { id: 'cricket-head', name: '蟋蟀头', desc: '伤害 ×1.5', q: 4, tag: 'dmg',
      apply(p) { p.st.damage *= 1.5; },
      icon(g) {
        B(g, 0, 0, 6, 5.4, '#7a9a4a', P.ink, 1.7);
        E(g, -2, -1, 1.6, 1.8, P.ink); E(g, 2, -1, 1.6, 1.8, P.ink);
        A.teeth(g, 0, 2.4, 6, 3, P.pale);
      } },

    { id: 'blood-of-martyr', name: '殉道者之血', desc: '伤害 +1', q: 1, tag: 'dmg',
      apply(p) { p.st.damage += 1; },
      icon(g) { bloodDrop(g, 5.6, P.blood); E(g, -1.6, 1, 1.2, 1.6, '#e0605a'); } },

    { id: 'pentagram', name: '五芒星', desc: '伤害 +1.5', q: 2, tag: 'dmg',
      apply(p) { p.st.damage += 1.5; },
      icon(g) {
        B(g, 0, 0, 6.6, 6.6, '#3a2f2a', P.ink, 1.6);
        g.strokeStyle = P.bloodHi; g.lineWidth = 1.2;
        g.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i * 2 * 2 * Math.PI) / 5;
          const x = Math.cos(a) * 4.6, y = Math.sin(a) * 4.6;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.closePath(); g.stroke();
      } },

    { id: 'number-one', name: '第一名', desc: '射速 +1.4，射程 -3', q: 2, tag: 'tears',
      apply(p) { p.st.tears += 1.4; p.st.range = Math.max(2.5, p.st.range - 3); },
      icon(g) {
        B(g, 0, 1, 5.6, 5.2, '#e8e2d0', P.ink, 1.6);
        g.fillStyle = '#3a6ea8'; g.font = 'bold 8px monospace'; g.textAlign = 'center';
        g.fillText('1', 0, 4);
      } },

    { id: 'magic-mushroom', name: '魔法蘑菇', desc: '全属性提升，体型变大', q: 5, tag: 'stat',
      apply(p) { p.st.damage += 1; p.st.tears += .3; p.st.speed += .3; p.st.range += 1.5; p.addMaxHeart(1); p.heal(2); p.bodyScale += .28; },
      icon(g) {
        B(g, 0, 2, 4.4, 4.2, P.pale, P.ink, 1.6);
        g.beginPath(); g.ellipse(0, -1, 7.2, 5.4, 0, Math.PI, 0); g.closePath();
        g.lineWidth = 1.8; g.strokeStyle = P.ink; g.stroke();
        g.fillStyle = P.bloodHi; g.fill();
        E(g, -3, -3, 1.6, 1.2, '#fff'); E(g, 2.4, -2.4, 1.9, 1.4, '#fff');
      } },

    { id: 'speed-ball', name: '速度球', desc: '移速 +0.3，弹速 +0.3', q: 2, tag: 'stat',
      apply(p) { p.st.speed += .3; p.st.shotSpeed += .3; },
      icon(g) {
        B(g, 0, 0, 6, 6, '#c25a3a', P.ink, 1.7);
        g.strokeStyle = P.pale; g.lineWidth = 1.2;
        g.beginPath(); g.arc(0, 0, 3.6, -1, 1.6); g.stroke();
      } },

    { id: 'cat-o-nine-tails', name: '九尾鞭', desc: '伤害 +1，移速 +0.2', q: 3, tag: 'dmg',
      apply(p) { p.st.damage += 1; p.st.speed += .2; },
      icon(g) {
        g.strokeStyle = '#7a5030'; g.lineWidth = 2.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-1, -7); g.lineTo(-1, 0); g.stroke();
        g.strokeStyle = P.blood; g.lineWidth = 1.2;
        for (let i = -2; i <= 2; i++) {
          g.beginPath(); g.moveTo(-1, 0);
          g.quadraticCurveTo(i * 2, 4, i * 3.4, 7); g.stroke();
        }
      } },

    { id: 'lunch', name: '午餐', desc: '红心容器 +1', q: 1, tag: 'hp',
      apply(p) { p.addMaxHeart(1); p.heal(2); },
      icon(g) {
        B(g, 0, 1, 6.4, 4.4, '#c98a4a', P.ink, 1.6);
        E(g, 0, -1.4, 5, 2, '#e8c05a');
        E(g, -1, -.6, 1.6, 1, '#a8171a');
      } },

    { id: 'halo', name: '光环', desc: '全属性小幅提升，红心 +1', q: 4, tag: 'stat',
      apply(p) { p.st.damage += .3; p.st.tears += .25; p.st.range += 1; p.st.speed += .1; p.st.luck += 1; p.addMaxHeart(1); p.heal(2); p.fl.halo = true; },
      icon(g) {
        g.save(); g.globalAlpha = .9;
        g.beginPath(); g.ellipse(0, 0, 7, 3, 0, 0, U.TAU);
        g.lineWidth = 2.6; g.strokeStyle = P.goldHi; g.stroke();
        g.lineWidth = 1; g.strokeStyle = P.goldLo; g.stroke();
        g.restore();
      } },

    { id: 'wafer', name: '圣饼', desc: '所受伤害减半', q: 4, tag: 'def',
      apply(p) { p.fl.wafer = true; },
      icon(g) {
        B(g, 0, 0, 6.6, 6.6, '#e8dcc8', P.ink, 1.6);
        g.strokeStyle = '#b8a888'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(0, -4); g.lineTo(0, 4); g.moveTo(-4, 0); g.lineTo(4, 0); g.stroke();
      } },

    { id: 'transcendence', name: '超凡', desc: '获得飞行能力，无视障碍', q: 3, tag: 'move',
      apply(p) { p.fl.fly = true; },
      icon(g) {
        g.save(); g.globalAlpha = .75;
        E(g, -4, 0, 4, 5.4, '#dfe8f2'); E(g, 4, 0, 4, 5.4, '#dfe8f2');
        g.restore();
        g.lineWidth = 1.4; g.strokeStyle = P.ink;
        g.beginPath(); g.ellipse(-4, 0, 4, 5.4, 0, 0, U.TAU); g.stroke();
        g.beginPath(); g.ellipse(4, 0, 4, 5.4, 0, 0, U.TAU); g.stroke();
      } },

    { id: 'dead-cat', name: '死猫', desc: '红心上限归 1，但多 3 条命', q: 5, tag: 'hp',
      apply(p) { p.maxHearts = 1; p.hearts = Math.min(p.hearts, 2); p.lives += 3; p.skin = 'cat'; },
      icon(g) {
        B(g, 0, 1, 5.6, 5, '#4a423b', P.ink, 1.7);
        g.fillStyle = '#4a423b';
        g.beginPath(); g.moveTo(-5, -3); g.lineTo(-3.4, -7.4); g.lineTo(-1.4, -3.6); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(5, -3); g.lineTo(3.4, -7.4); g.lineTo(1.4, -3.6); g.closePath(); g.fill();
        E(g, -2, 0, 1.2, 1, '#c2f05a'); E(g, 2, 0, 1.2, 1, '#c2f05a');
      } },

    { id: 'sacred-heart', name: '圣心', desc: '伤害 ×2.3 并追踪，红心 +1', q: 6, tag: 'weapon',
      apply(p) { p.st.damage = p.st.damage * 2.3; p.st.tears -= .3; p.fl.homing = Math.max(p.fl.homing, 1.4); p.addMaxHeart(1); p.heal(99); },
      icon(g) {
        g.save(); g.globalAlpha = .35; E(g, 0, 0, 9, 9, '#ffe9a0'); g.restore();
        heartShape(g, 6, P.heart, '#fff');
        g.strokeStyle = P.goldHi; g.lineWidth = 1;
        g.beginPath(); g.arc(0, -1, 4, .3, 2.9); g.stroke();
      } },

    { id: 'compass', name: '罗盘', desc: '地图上显示 Boss 与商店', q: 1, tag: 'map',
      apply(p) { p.fl.compass = true; },
      icon(g) {
        B(g, 0, 0, 6.6, 6.6, '#c9b28a', P.ink, 1.7);
        E(g, 0, 0, 4.4, 4.4, '#e8dcc8');
        g.fillStyle = P.blood;
        g.beginPath(); g.moveTo(0, -4); g.lineTo(1.6, 0); g.lineTo(0, 4); g.lineTo(-1.6, 0); g.closePath(); g.fill();
      } },

    { id: 'bloody-lust', name: '血之欲', desc: '本层每次受伤，伤害 +0.8', q: 4, tag: 'dmg',
      apply(p) { p.fl.lust = true; },
      icon(g) {
        B(g, 0, 0, 6.2, 6, P.bloodLo, P.ink, 1.7);
        E(g, 0, 0, 3, 3, P.bloodHi);
        g.strokeStyle = P.blood; g.lineWidth = 1.2;
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * U.TAU;
          g.beginPath(); g.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
          g.lineTo(Math.cos(a) * 8.4, Math.sin(a) * 8.4); g.stroke();
        }
      } },

    { id: 'tough-love', name: '严厉的爱', desc: '有几率射出高伤牙齿', q: 2, tag: 'weapon',
      apply(p) { p.fl.tooth = true; p.st.luck += 1; },
      icon(g) {
        g.fillStyle = P.pale; g.strokeStyle = P.ink; g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(-5, -5); g.lineTo(5, -5); g.lineTo(3, 3); g.lineTo(0, -1); g.lineTo(-3, 5);
        g.closePath(); g.stroke(); g.fill();
      } },
  ];

  const byId = {};
  ITEMS.forEach(it => { byId[it.id] = it; });

  /** 一层内不重复的道具池 */
  class ItemPool {
    constructor(rng) {
      this.rng = rng;
      this.taken = new Set();
    }
    take(maxQ) {
      const pool = ITEMS.filter(it => !this.taken.has(it.id) && (!maxQ || it.q <= maxQ));
      if (!pool.length) { this.taken.clear(); return this.take(maxQ); }
      // 品质越高越稀有
      const it = this.rng.weighted(pool, o => 1 / (o.q * o.q));
      this.taken.add(it.id);
      return it;
    }
    reserve(id) { this.taken.add(id); }
  }

  window.Items = { ITEMS, byId, ItemPool, heartShape, pill, eyeball, bloodDrop };
})();
