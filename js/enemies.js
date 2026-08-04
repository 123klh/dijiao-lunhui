/* =====================================================================
   enemies.js — 普通敌人。数据驱动：每种敌人 = 一份属性 + ai() + art()
   行为模式刻意做出差异（原作的房间趣味就来自组合不同行为）：
     gaper   直线贴脸追击          （近战·追踪）
     fly     高速无规则乱窜        （近战·飞行·不可预测）
     spider  蹲—跳—落地           （近战·脉冲式突进）
     mulligan 缓慢追击，死后炸出苍蝇（近战·死亡召唤）
     pooter  悬停保持距离并吐泪    （远程·风筝）
     horf    原地不动，蓄力后速射  （远程·炮台）
     host    龟缩免伤，开壳四向齐射（远程·有敌无我的节奏窗口）
     charger 对齐后蓄力冲锋撞墙    （冲刺·地形交互）
     boomfly 斜向弹墙，死亡爆炸    （游走·死亡陷阱）
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL, A = window.Art;
  const E = A.ell, B = A.blob;

  /* ------------------------------------------------------------------ */
  /* 通用绘制零件                                                        */
  /* ------------------------------------------------------------------ */
  function hollowEye(g, x, y, r) {          // 空洞黑眼（以撒怪物的招牌）
    E(g, x, y, r, r * 1.15, P.ink);
    g.save(); g.globalAlpha = .55;
    E(g, x + r * .28, y - r * .38, r * .26, r * .26, '#8a7a6a');
    g.restore();
  }
  function gapingMouth(g, x, y, w, h, open) {
    const hh = h * (.35 + open * .65);
    E(g, x, y, w, hh, P.ink);
    g.save(); g.globalAlpha = .5;
    E(g, x, y + hh * .3, w * .7, hh * .4, P.gutDark);
    g.restore();
    A.teeth(g, x, y - hh + .4, w * 1.5, 4, P.pale);
  }
  function wings(g, x, y, ph, sc) {
    sc = sc || 1;
    const f = Math.abs(Math.sin(ph * 26));
    g.save(); g.globalAlpha = .38 + f * .3;
    g.fillStyle = P.wing;
    [-1, 1].forEach(s => {
      g.save();
      g.translate(x + s * 3.2 * sc, y - 1.4 * sc);
      g.rotate(s * (.5 + f * .7));
      g.beginPath(); g.ellipse(s * 3.4 * sc, 0, 4.4 * sc, 1.7 * sc, 0, 0, U.TAU); g.fill();
      g.restore();
    });
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 敌人定义表                                                          */
  /* ------------------------------------------------------------------ */
  const DEF = {
    /* ---------- 1. 咬人怪：最基础的直线追击 ---------- */
    gaper: {
      name: '咬人怪', hp: 10, r: 8, dmg: 1, speed: 44, mass: 1, w: 10,
      ai(e, dt, g) {
        const a = U.angleTo(e.x, e.y, g.player.x, g.player.y);
        // 加一点摇摆，避免多只敌人完全重叠成一条线
        const wob = Math.sin(e.t * 3 + e.seed) * .35;
        e.accel(Math.cos(a + wob), Math.sin(a + wob), dt, 7);
        e.face = g.player.x < e.x ? -1 : 1;
      },
      art(g, e) {
        const bob = Math.sin(e.t * 7) * 1.2;
        A.shadow(g, 0, 8, 7.5, 3);
        // 身体：瘦小的一条
        B(g, 0, 3 + bob * .3, 4.6, 4.4, P.fleshMid, P.ink, 1.7);
        // 手臂前伸（要来抓你）
        const sw = Math.sin(e.t * 7) * 1.6;
        B(g, -5.6, 2 + sw, 1.9, 2, P.fleshDark, P.ink, 1.3);
        B(g, 5.6, 2 - sw, 1.9, 2, P.fleshDark, P.ink, 1.3);
        // 头：被剥了脸皮的苍白大头
        const hy = -5 + bob;
        B(g, 0, hy, 7.6, 7.2, P.flesh, P.ink, 2);
        A.topLight(g, 0, hy, 7.6, 7.2, '#fff', .14);
        hollowEye(g, -2.8, hy - .8, 2);
        hollowEye(g, 2.8, hy - .8, 2);
        // 血泪
        g.save(); g.globalAlpha = .6;
        E(g, -2.8, hy + 2.4, .9, 2.6, P.blood);
        E(g, 2.8, hy + 2.2, .9, 2.2, P.blood);
        g.restore();
        gapingMouth(g, 0, hy + 4.6, 2.6, 2.2, .5 + Math.sin(e.t * 7) * .5);
      },
    },

    /* ---------- 2. 苍蝇：高速乱窜，无法预判 ---------- */
    fly: {
      name: '苍蝇', hp: 5, r: 5, dmg: 1, speed: 96, mass: .5, flying: true, w: 12,
      ai(e, dt, g) {
        e.tm -= dt;
        if (e.tm <= 0) {
          // 每隔一小段时间重新挑一个"玩家附近的点"，制造抽搐式移动
          e.tm = .22 + Math.random() * .3;
          const a = U.angleTo(e.x, e.y, g.player.x, g.player.y)
            + (Math.random() - .5) * 2.4;
          e.mem.ax = Math.cos(a); e.mem.ay = Math.sin(a);
        }
        e.accel(e.mem.ax || 0, e.mem.ay || 0, dt, 5);
      },
      art(g, e) {
        A.shadow(g, 0, 9, 4, 1.8, .24);
        const bob = Math.sin(e.t * 12) * 1.4;
        wings(g, 0, bob, e.t);
        B(g, 0, bob, 4.4, 4, P.fly, P.ink, 1.6);
        A.topLight(g, 0, bob, 4.4, 4, '#6a5f55', .3);
        E(g, -1.5, bob - .8, 1.3, 1.4, P.bloodHi);
        E(g, 1.5, bob - .8, 1.3, 1.4, P.bloodHi);
        E(g, -1.5, bob - 1.1, .5, .5, '#fff');
        E(g, 1.5, bob - 1.1, .5, .5, '#fff');
      },
    },

    /* ---------- 3. 蜘蛛：蹲伏—弹射—落地 ---------- */
    spider: {
      name: '蜘蛛', hp: 7, r: 5.5, dmg: 1, speed: 0, mass: .7, w: 10,
      ai(e, dt, g) {
        e.tm -= dt;
        if (e.st === 0) {                       // 蹲伏蓄力
          e.decel(dt, 8);
          if (e.tm <= 0) {
            const a = U.angleTo(e.x, e.y, g.player.x, g.player.y) + (Math.random() - .5) * .4;
            e.vx = Math.cos(a) * 172; e.vy = Math.sin(a) * 172;
            e.st = 1; e.tm = .26;
            e.face = Math.cos(a) < 0 ? -1 : 1;
          }
        } else {                                // 空中
          if (e.tm <= 0) {
            e.st = 0; e.tm = .34 + Math.random() * .3;
            g.fx.dust(e.x, e.y + 4, 4, e.theme ? e.theme.rock : '#8a7a6a');
          }
        }
      },
      art(g, e) {
        const air = e.st === 1;
        const sq = air ? 1.1 : .86;                // 蓄力压扁 / 起跳拉长
        const lift = air ? -4.5 : 0;
        A.shadow(g, 0, 6, 6 * (air ? .7 : 1), 2.4, air ? .2 : .3);
        g.save(); g.translate(0, lift);
        // 八条腿
        g.strokeStyle = P.ink; g.lineWidth = 1.3; g.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const yy = -1.4 + i * 1.5;
          const k = air ? 3.4 : 1.2 + Math.sin(e.t * 9 + i) * .8;
          [-1, 1].forEach(s => {
            g.beginPath(); g.moveTo(s * 2, yy);
            g.quadraticCurveTo(s * (6 + k), yy - 2, s * (7 + k), yy + 2.6);
            g.stroke();
          });
        }
        B(g, 0, 0, 4.4 * (2 - sq) * .6 + 2, 4 * sq, '#3a322c', P.ink, 1.6);
        A.topLight(g, 0, 0, 4.6, 4 * sq, '#6a5f55', .28);
        E(g, -1.3, -1, .9, .9, P.bloodHi); E(g, 1.3, -1, .9, .9, P.bloodHi);
        g.restore();
      },
    },

    /* ---------- 4. 大肚怪：慢速追击，死后炸出三只苍蝇 ---------- */
    mulligan: {
      name: '大肚怪', hp: 14, r: 8.5, dmg: 1, speed: 34, mass: 1.4, w: 8,
      onDie(e, g) {
        for (let i = 0; i < 3; i++) {
          const a = i / 3 * U.TAU;
          g.room.spawn('fly', e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8);
        }
        g.fx.splash(e.x, e.y, P.gut, 10);
        Sfx.noise(.16, .1, 900, 1.4);
      },
      ai(e, dt, g) {
        const a = U.angleTo(e.x, e.y, g.player.x, g.player.y);
        e.accel(Math.cos(a), Math.sin(a), dt, 4);
        e.face = g.player.x < e.x ? -1 : 1;
      },
      art(g, e) {
        const bob = Math.sin(e.t * 4.6) * 1.1;
        A.shadow(g, 0, 8.5, 8.5, 3.4);
        // 鼓胀的肚子（里面装着苍蝇）
        B(g, 0, 2.4 + bob * .3, 7.6, 6.6, P.fleshMid, P.ink, 1.9);
        g.save(); g.globalAlpha = .32;
        E(g, -2, 3.4, 2, 1.6, P.fly); E(g, 2.4, 1.8, 1.7, 1.4, P.fly);
        g.restore();
        A.botShade(g, 0, 2.4, 7.6, 6.6, .2);
        const hy = -5.2 + bob;
        B(g, 0, hy, 6.2, 5.8, P.flesh, P.ink, 1.9);
        hollowEye(g, -2.2, hy - .4, 1.7); hollowEye(g, 2.2, hy - .4, 1.7);
        g.strokeStyle = P.gutDark; g.lineWidth = 1.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-2, hy + 3); g.quadraticCurveTo(0, hy + 4.4, 2, hy + 3); g.stroke();
        // 缝合线
        g.strokeStyle = P.ink; g.lineWidth = .9;
        for (let i = -2; i <= 2; i++) {
          g.beginPath(); g.moveTo(i * 2.4, .4); g.lineTo(i * 2.4, 2.2); g.stroke();
        }
      },
    },

    /* ---------- 5. 屁弹怪：悬停风筝 + 吐泪 ---------- */
    pooter: {
      name: '屁弹怪', hp: 9, r: 6.5, dmg: 1, speed: 40, mass: .8, flying: true, w: 10,
      ai(e, dt, g) {
        const d = U.dist(e.x, e.y, g.player.x, g.player.y);
        const a = U.angleTo(e.x, e.y, g.player.x, g.player.y);
        // 保持 80~110 的距离带，同时侧向平移
        let ax = 0, ay = 0;
        if (d > 108) { ax = Math.cos(a); ay = Math.sin(a); }
        else if (d < 74) { ax = -Math.cos(a); ay = -Math.sin(a); }
        const strafe = Math.sin(e.t * 1.1 + e.seed) * .8;
        ax += -Math.sin(a) * strafe; ay += Math.cos(a) * strafe;
        e.accel(ax, ay, dt, 4);
        e.face = g.player.x < e.x ? -1 : 1;

        e.tm -= dt;
        if (e.tm <= 0 && d < 210) {
          e.tm = 1.5 + Math.random() * .5;
          e.charge = .34;                        // 开火前鼓一下
        }
        if (e.charge > 0) {
          e.charge -= dt;
          if (e.charge <= 0) {
            g.addTear({
              x: e.x, y: e.y + 2, r: 3.4, dmg: 1, hostile: true, life: 2.2,
              vx: Math.cos(a) * 118, vy: Math.sin(a) * 118, kind: 'blood', col: P.blood,
            });
            Sfx.tone(240, .1, 'sawtooth', .05, 120);
            g.fx.splash(e.x + Math.cos(a) * 6, e.y + Math.sin(a) * 6, P.blood, 3);
          }
        }
      },
      art(g, e) {
        const bob = Math.sin(e.t * 9) * 1.6;
        const pf = e.charge > 0 ? 1 + (1 - e.charge / .34) * .22 : 1;
        A.shadow(g, 0, 9, 5.5, 2.4, .24);
        wings(g, 0, bob - 1, e.t, 1.15);
        g.save(); g.scale(pf, pf);
        B(g, 0, bob, 6.2, 5.8, P.flesh, P.ink, 1.9);
        A.topLight(g, 0, bob, 6.2, 5.8, '#fff', .14);
        hollowEye(g, -2.2, bob - .6, 1.8); hollowEye(g, 2.2, bob - .6, 1.8);
        g.save(); g.globalAlpha = .55;
        E(g, -2.2, bob + 2.2, .8, 2, P.blood); E(g, 2.2, bob + 2, .8, 1.8, P.blood);
        g.restore();
        E(g, 0, bob + 3.6, 1.6, 1.2, P.ink);
        g.restore();
      },
    },

    /* ---------- 6. 吐口水的头：固定炮台，有明显预警 ---------- */
    horf: {
      name: '吐口水的头', hp: 12, r: 8, dmg: 1, speed: 0, mass: 99, still: true, w: 8,
      ai(e, dt, g) {
        const d = U.dist(e.x, e.y, g.player.x, g.player.y);
        e.tm -= dt;
        if (e.st === 0) {
          if (e.tm <= 0 && d < 240) { e.st = 1; e.tm = .55; Sfx.tone(150, .3, 'sine', .04, 260); }
        } else if (e.st === 1) {                 // 吸气蓄力
          if (e.tm <= 0) {
            const a = U.angleTo(e.x, e.y, g.player.x, g.player.y);
            for (let i = -1; i <= 1; i++) {
              g.addTear({
                x: e.x, y: e.y, r: 3.2, dmg: 1, hostile: true, life: 2,
                vx: Math.cos(a + i * .18) * 138, vy: Math.sin(a + i * .18) * 138,
                col: P.blood, kind: 'blood',
              });
            }
            Sfx.noise(.1, .09, 1600, 1.2, 400);
            g.fx.splash(e.x, e.y, P.blood, 5);
            e.st = 0; e.tm = 1.7;
          }
        }
      },
      art(g, e) {
        const ch = e.st === 1 ? 1 - e.tm / .55 : 0;
        const s = 1 + ch * .18;
        A.shadow(g, 0, 8, 8, 3.2);
        g.save(); g.scale(s, 1 / (1 + ch * .06));
        // 石头基座上的一颗头
        B(g, 0, 3.6, 7.4, 3.6, e.theme ? e.theme.rockLo : '#584a3e', P.ink, 1.7);
        B(g, 0, -2, 8, 7.6, P.pale, P.ink, 2);
        A.topLight(g, 0, -2, 8, 7.6, '#fff', .18);
        hollowEye(g, -3, -3.4, 2.1); hollowEye(g, 3, -3.4, 2.1);
        // 嘴：蓄力时张成一个大黑洞
        const mo = .2 + ch * .8;
        E(g, 0, 1.6, 2.4 + mo * 2.6, 1.6 + mo * 2.4, P.ink);
        if (ch > .4) { g.save(); g.globalAlpha = (ch - .4) * 1.6; E(g, 0, 1.6, 1.6, 1.6, P.bloodHi); g.restore(); }
        A.teeth(g, 0, -.4, 7, 5, P.paleDark);
        g.restore();
      },
    },

    /* ---------- 7. 龟缩怪：壳内免伤，开壳时四向齐射 ---------- */
    host: {
      name: '龟缩怪', hp: 14, r: 8.5, dmg: 1, speed: 0, mass: 99, still: true, w: 7,
      ai(e, dt, g) {
        e.tm -= dt;
        if (e.st === 0) {                        // 闭壳：无敌
          e.invuln = true;
          if (e.tm <= 0) { e.st = 1; e.tm = .9; Sfx.noise(.12, .06, 700, 1.6); }
        } else {                                 // 开壳：可被打，并齐射
          e.invuln = false;
          if (!e.mem.fired && e.tm < .55) {
            e.mem.fired = true;
            const base = U.angleTo(e.x, e.y, g.player.x, g.player.y);
            for (let i = 0; i < 4; i++) {
              const a = base + i * Math.PI / 2;
              g.addTear({
                x: e.x, y: e.y - 2, r: 3, dmg: 1, hostile: true, life: 2.4,
                vx: Math.cos(a) * 122, vy: Math.sin(a) * 122, col: P.blood, kind: 'blood',
              });
            }
            Sfx.tone(190, .14, 'square', .05, 90);
            g.fx.ring(e.x, e.y - 2, 10, P.bloodHi, .18);
          }
          if (e.tm <= 0) { e.st = 0; e.tm = 1.5; e.mem.fired = false; }
        }
      },
      art(g, e) {
        const open = e.st === 1 ? U.clamp(1 - Math.abs(e.tm - .45) / .45, 0, 1) : 0;
        A.shadow(g, 0, 8, 8.5, 3.4);
        // 露出来的头
        g.save();
        g.translate(0, 2 - open * 6);
        B(g, 0, 0, 5.4, 5, P.flesh, P.ink, 1.8);
        hollowEye(g, -1.9, -.6, 1.5); hollowEye(g, 1.9, -.6, 1.5);
        if (open > .3) { E(g, 0, 2.4, 1.6, 1.4, P.ink); }
        g.restore();
        // 壳（画在头前面，形成"缩进去"的观感）
        const rock = e.theme ? e.theme.rock : '#7a6a58';
        const rockLo = e.theme ? e.theme.rockLo : '#4a3e34';
        g.beginPath();
        g.moveTo(-8.5, 5);
        g.quadraticCurveTo(-8.5, -2 + open * 3, 0, -2 + open * 3.4);
        g.quadraticCurveTo(8.5, -2 + open * 3, 8.5, 5);
        g.closePath();
        g.lineWidth = 2; g.strokeStyle = P.ink; g.stroke();
        g.fillStyle = rock; g.fill();
        g.save(); g.globalAlpha = .5;
        E(g, -3, 2.4, 2, 1.4, rockLo); E(g, 3.4, 3.4, 1.6, 1.2, rockLo);
        g.restore();
        if (open < .2) {
          g.save(); g.globalAlpha = .35;
          E(g, 0, 1, 6, 3, '#fff'); g.restore();     // 闭壳时的免伤反光
        }
      },
    },

    /* ---------- 8. 冲锋牛：对齐 → 预警 → 高速冲撞 ---------- */
    charger: {
      name: '冲锋牛', hp: 18, r: 9.5, dmg: 1, speed: 26, mass: 2.4, w: 7,
      ai(e, dt, g) {
        e.tm -= dt;
        const px = g.player.x, py = g.player.y;
        if (e.st === 0) {                        // 游走 + 找对齐机会
          e.decel(dt, 3);
          const dx = px - e.x, dy = py - e.y;
          if (Math.abs(dy) < 20 && Math.abs(dx) > 24) {
            e.mem.dx = U.sign(dx); e.mem.dy = 0; e.st = 1; e.tm = .42;
          } else if (Math.abs(dx) < 20 && Math.abs(dy) > 24) {
            e.mem.dx = 0; e.mem.dy = U.sign(dy); e.st = 1; e.tm = .42;
          } else if (e.tm <= 0) {
            e.tm = .5;
            const a = U.angleTo(e.x, e.y, px, py);
            e.accel(Math.cos(a), Math.sin(a), dt, 2);
          }
          if (e.mem.dx || e.mem.dy) e.face = e.mem.dx < 0 ? -1 : 1;
        } else if (e.st === 1) {                 // 刨地预警
          e.decel(dt, 10);
          if (e.tm <= 0) {
            e.st = 2; e.tm = 1.8;
            e.vx = e.mem.dx * 236; e.vy = e.mem.dy * 236;
            Sfx.noise(.18, .1, 500, 1.2, 200);
            g.fx.dust(e.x, e.y + 6, 6, '#9a8a74');
          } else if (Math.random() < .3) {
            g.fx.dust(e.x - e.mem.dx * 8, e.y + 6, 1, '#9a8a74');
          }
        } else {                                 // 冲刺中（撞墙由 onWall 处理）
          if (e.tm <= 0) { e.st = 0; e.tm = .4; }
        }
      },
      onWall(e, g) {
        if (e.st !== 2) return;
        e.st = 0; e.tm = .75; e.vx = 0; e.vy = 0;
        g.fx.shake(3.2, .18);
        g.fx.dust(e.x, e.y, 8, '#9a8a74');
        Sfx.stomp();
      },
      art(g, e) {
        const run = e.st === 2;
        const tell = e.st === 1;
        A.shadow(g, 0, 9, 10, 4);
        g.save();
        if (tell) g.translate((Math.random() - .5) * 1.6, 0);
        if (run) g.scale(1.1, .92);
        // 厚实的躯体
        B(g, 0, 1, 9.2, 7, P.gutDark, P.ink, 2);
        A.topLight(g, 0, 1, 9.2, 7, '#c2536a', .3);
        A.botShade(g, 0, 1, 9.2, 7, .24);
        // 四条粗腿
        const sw = run ? Math.sin(e.t * 26) * 2.2 : Math.sin(e.t * 5) * .8;
        [-5.6, 5.6].forEach((lx, i) => {
          B(g, lx, 6.6 + (i ? sw : -sw) * .4, 2.4, 2.6, P.gut, P.ink, 1.3);
        });
        // 头压得很低，一双小红眼
        B(g, e.face * 5.4, -3.4, 5.6, 4.6, P.gut, P.ink, 1.9);
        E(g, e.face * 6.4, -4.2, 1.3, 1.2, P.bloodHi);
        E(g, e.face * 3.6, -4.4, 1.1, 1, P.bloodHi);
        // 鼻孔喷气
        E(g, e.face * 8.6, -2, 1, .8, P.ink);
        if (tell) {
          g.save(); g.globalAlpha = .5;
          E(g, e.face * 11, -1.6, 2.6, 1.6, '#e8dcc8'); g.restore();
        }
        g.restore();
      },
    },

    /* ---------- 9. 爆炸苍蝇：斜向弹墙，死亡爆炸 ---------- */
    boomfly: {
      name: '爆炸苍蝇', hp: 8, r: 6.5, dmg: 1, speed: 0, mass: .9, flying: true, w: 6,
      init(e) {
        const a = (Math.floor(Math.random() * 4) * 2 + 1) * Math.PI / 4;
        e.vx = Math.cos(a) * 92; e.vy = Math.sin(a) * 92;
      },
      onWall(e, g, axis) {
        if (axis === 'x') e.vx *= -1; else if (axis === 'y') e.vy *= -1;
        else { e.vx *= -1; e.vy *= -1; }
        Sfx.noise(.05, .05, 1400, 2);
      },
      onDie(e, g) {
        g.fx.boom(e.x, e.y, 34);
        g.fx.shake(5, .26);
        Sfx.explode();
        // 范围伤害：玩家与其它敌人都吃
        if (U.dist(e.x, e.y, g.player.x, g.player.y) < 34) {
          g.player.hurt(1, U.angleTo(e.x, e.y, g.player.x, g.player.y), g);
        }
        g.room.enemies.forEach(o => {
          if (o !== e && !o.dead && U.dist(e.x, e.y, o.x, o.y) < 38) o.hurt(12, U.angleTo(e.x, e.y, o.x, o.y), g);
        });
      },
      ai(e, dt, g) { /* 匀速直线，交给弹墙 */ },
      art(g, e) {
        A.shadow(g, 0, 9, 5.5, 2.4, .24);
        const bob = Math.sin(e.t * 11) * 1.2;
        wings(g, 0, bob - 1, e.t, 1.1);
        // 苍白鼓胀的身体，一圈红色警示纹
        B(g, 0, bob, 6.2, 5.8, P.pale, P.ink, 1.9);
        g.save(); g.globalAlpha = .8;
        g.strokeStyle = P.blood; g.lineWidth = 1.4;
        g.beginPath(); g.arc(0, bob, 4, .5, 2.7); g.stroke();
        g.restore();
        hollowEye(g, -2, bob - 1, 1.8); hollowEye(g, 2, bob - 1, 1.8);
        E(g, 0, bob + 3, 1.4, 1.1, P.ink);
        // 引线
        g.strokeStyle = P.ink; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(0, bob - 5.6); g.quadraticCurveTo(1.6, bob - 8, 0, bob - 9); g.stroke();
        const sp = (Math.sin(e.t * 18) + 1) * .5;
        g.save(); g.globalAlpha = .5 + sp * .5;
        E(g, 0, bob - 9.4, 1.2 + sp * .6, 1.2 + sp * .6, '#ffcf6a'); g.restore();
      },
    },
  };

  /* 每层可用的敌人（越深越凶） */
  const TIER_POOL = [
    ['gaper', 'fly', 'pooter', 'spider'],
    ['gaper', 'fly', 'pooter', 'spider', 'horf', 'mulligan'],
    ['gaper', 'fly', 'spider', 'horf', 'mulligan', 'charger', 'host'],
    ['gaper', 'pooter', 'spider', 'horf', 'charger', 'host', 'boomfly'],
    ['gaper', 'pooter', 'horf', 'charger', 'host', 'boomfly', 'mulligan'],
  ];

  /* ------------------------------------------------------------------ */
  class Enemy {
    constructor(type, x, y, tier, theme) {
      const d = DEF[type] || DEF.gaper;
      this.type = type; this.d = d;
      this.name = d.name;
      this.x = x; this.y = y;
      this.r = d.r;
      this.maxHp = Math.round(d.hp * (1 + (tier || 0) * .34));
      this.hp = this.maxHp;
      this.dmg = d.dmg == null ? 1 : d.dmg;
      this.speed = d.speed || 0;
      this.mass = d.mass || 1;
      this.flying = !!d.flying;
      this.still = !!d.still;
      this.theme = theme || null;
      this.vx = 0; this.vy = 0;      // 自身移动
      this.kx = 0; this.ky = 0;      // 被击退
      this.flash = 0; this.dead = false; this.remove = false;
      this.invuln = false;
      this.t = Math.random() * 8;
      this.seed = Math.random() * 6.28;
      this.st = 0; this.tm = Math.random() * .5;
      this.charge = 0;
      this.mem = {};
      this.face = 1;
      this.spawnT = .32;             // 出场：从地上钻出来的短暂无敌
      this.hitCool = 0;
      if (d.init) d.init(this);
    }

    accel(ax, ay, dt, rate) {
      const [nx, ny] = U.norm(ax, ay);
      const tx = nx * this.speed, ty = ny * this.speed;
      const k = (rate || 5) * dt;
      this.vx += (tx - this.vx) * Math.min(1, k);
      this.vy += (ty - this.vy) * Math.min(1, k);
    }
    decel(dt, rate) {
      const k = Math.min(1, (rate || 5) * dt);
      this.vx -= this.vx * k; this.vy -= this.vy * k;
    }

    hurt(amount, ang, g) {
      if (this.dead || this.invuln || this.spawnT > 0) {
        if (this.invuln) {
          g.fx.spawn({ x: this.x, y: this.y - 2, vx: 0, vy: -20, r: 2, life: .2, col: '#fff', fade: true });
          Sfx.noise(.05, .05, 2400, 3);
        }
        return false;
      }
      this.hp -= amount;
      this.flash = .16;
      const kn = 62 / this.mass;
      if (ang != null && !this.still) {
        this.kx += Math.cos(ang) * kn;
        this.ky += Math.sin(ang) * kn;
      }
      g.fx.blood(this.x, this.y, 3);
      if (this.hp <= 0) { this.die(g); return true; }
      Sfx.hitEnemy();
      return false;
    }

    die(g) {
      if (this.dead) return;
      this.dead = true; this.remove = true;
      g.fx.blood(this.x, this.y, 12, { spread: 90 });
      g.fx.gibs(this.x, this.y, 5, P.gut);
      g.fx.addDecal(this.x, this.y, 7 + this.r * .7, P.bloodLo);
      g.fx.float(this.x, this.y - 8, '', P.blood);
      Sfx.enemyDie();
      if (this.d.onDie) this.d.onDie(this, g);
      g.onEnemyKilled(this);
    }

    update(dt, g) {
      this.t += dt;
      if (this.flash > 0) this.flash -= dt;
      if (this.hitCool > 0) this.hitCool -= dt;
      if (this.spawnT > 0) { this.spawnT -= dt; if (this.spawnT > 0) return; }

      this.d.ai(this, dt, g);

      // 击退衰减
      this.kx -= this.kx * Math.min(1, 9 * dt);
      this.ky -= this.ky * Math.min(1, 9 * dt);

      const px = this.x, py = this.y;
      this.x += (this.vx + this.kx) * dt;
      this.y += (this.vy + this.ky) * dt;

      // 撞墙 / 撞石头
      const axis = g.room.confine(this);
      if (axis && this.d.onWall) this.d.onWall(this, g, axis);
      else if (axis && this.st === 2 && this.type === 'charger') { /* 已在 onWall 处理 */ }

      // 敌人之间轻微互斥，避免叠成一坨
      if (!this.still) {
        const list = g.room.enemies;
        for (let i = 0; i < list.length; i++) {
          const o = list[i];
          if (o === this || o.dead || o.spawnT > 0) continue;
          const rr = this.r + o.r;
          const dx = o.x - this.x, dy = o.y - this.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > 0.01 && d2 < rr * rr) {
            const d = Math.sqrt(d2), push = (rr - d) * .5;
            const m = o.still ? 1 : this.mass / (this.mass + o.mass);
            this.x -= dx / d * push * (o.still ? 1 : (1 - m) + .2);
            if (!o.still) { o.x += dx / d * push * m; o.y += dy / d * push * m; }
            this.y -= dy / d * push * (o.still ? 1 : (1 - m) + .2);
          }
        }
      }
      if (px === this.x && py === this.y) { /* noop：保持引用避免优化警告 */ }

      // 接触伤害
      if (this.hitCool <= 0 && U.hitCC(this.x, this.y, this.r * .86, g.player.x, g.player.y, g.player.r)) {
        if (g.player.hurt(this.dmg, U.angleTo(this.x, this.y, g.player.x, g.player.y), g)) {
          this.hitCool = .4;
          // 撞到人也把自己弹开一点，手感更实
          const a = U.angleTo(g.player.x, g.player.y, this.x, this.y);
          this.kx += Math.cos(a) * 40 / this.mass;
          this.ky += Math.sin(a) * 40 / this.mass;
        }
      }
    }

    draw(g) {
      if (this.spawnT > 0) {
        // 出场：地上一圈裂纹 + 逐渐升起
        const k = 1 - this.spawnT / .32;
        g.save();
        g.globalAlpha = .8;
        A.ell(g, this.x, this.y + 6, this.r * (1.4 - k * .4), this.r * .5, '#1a1210');
        g.restore();
        g.save();
        g.beginPath();
        g.rect(this.x - 20, this.y - 40, 40, 40 + 6 * k);
        g.clip();
        A.sprite(g, this.x, this.y + (1 - k) * 14, 0, (c) => this.d.art(c, this));
        g.restore();
        return;
      }
      A.sprite(g, this.x, this.y, this.flash > 0 ? this.flash / .16 * .9 : 0, (c) => this.d.art(c, this));
      // 血条：只有被打过且不是小怪才显示，避免画面变仪表盘
      if (this.hp < this.maxHp && this.maxHp >= 12) {
        const w = this.r * 2.2, h = 1.6, x = this.x - w / 2, y = this.y - this.r - 12;
        g.fillStyle = 'rgba(10,7,6,.7)'; g.fillRect(x - .5, y - .5, w + 1, h + 1);
        g.fillStyle = P.blood; g.fillRect(x, y, w * U.clamp(this.hp / this.maxHp, 0, 1), h);
      }
    }
  }

  window.Enemies = { DEF, TIER_POOL, Enemy };
})();
