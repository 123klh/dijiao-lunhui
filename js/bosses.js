/* =====================================================================
   bosses.js — Boss。复用 Enemy 的受击/击退/绘制管线，加上：
     · 多阶段（血量过半切换更凶的模式）
     · 攻击前有明确的"预告动作"，让玩家有反应窗口（原作的公平感来源）
     · 顶部 Boss 血条 + 入场演出
   4 个 Boss：
     monstro   巨口怪   跳跃砸地 + 扇形吐血 + 连跳
     duke      苍蝇公爵 环绕苍蝇盾 + 冲撞 + 召唤
     gurdyjr   小格蒂   高速弹墙 + 落点吐血环
     momsheart 妈妈的心 最终 Boss：宫缩弹幕 + 召唤 + 阶段狂暴
   ===================================================================== */
(function () {
  'use strict';
  const P = window.PAL, A = window.Art;
  const E = A.ell, B = A.blob;

  function hollowEye(g, x, y, r) {
    E(g, x, y, r, r * 1.15, P.ink);
    g.save(); g.globalAlpha = .5;
    E(g, x + r * .3, y - r * .4, r * .26, r * .26, '#8a7a6a');
    g.restore();
  }

  /* 扇形吐弹的公共实现 */
  function spread(g, e, cx, cy, base, n, arc, sp, dmg, r) {
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * (arc / Math.max(1, n - 1));
      g.addTear({
        x: cx, y: cy, r: r || 3.6, dmg: dmg || 1, hostile: true, life: 2.6,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: P.blood, kind: 'blood',
      });
    }
  }
  function ringShot(g, cx, cy, n, sp, off, dmg) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * U.TAU + (off || 0);
      g.addTear({
        x: cx, y: cy, r: 3.4, dmg: dmg || 1, hostile: true, life: 3,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: P.blood, kind: 'blood',
      });
    }
  }

  const BOSS = {
    /* ================= 巨口怪 ================= */
    monstro: {
      name: '巨口怪', title: 'MONSTRO', hp: 160, r: 20, dmg: 1, mass: 6, w: 1,
      /* 状态: 0 待机 / 1 蓄跳 / 2 空中 / 3 落地 / 4 吐血蓄力 */
      ai(e, dt, g) {
        e.tm -= dt;
        const p = g.player;
        switch (e.st) {
          case 0:
            e.decel(dt, 8);
            if (e.tm <= 0) {
              // 阶段2 更频繁地跳，且会连跳
              const jumpChance = e.phase === 2 ? .62 : .45;
              if (Math.random() < jumpChance) { e.st = 1; e.tm = .42; }
              else { e.st = 4; e.tm = .5; }
            }
            break;
          case 1:                                  // 压扁蓄力
            e.decel(dt, 10);
            if (e.tm <= 0) {
              e.st = 2; e.tm = .62;
              e.mem.tx = p.x; e.mem.ty = p.y;      // 锁定落点（有预警圈）
              e.vx = 0; e.vy = 0;
              Sfx.tone(120, .3, 'sine', .07, 400);
            }
            break;
          case 2: {                                // 空中：向落点平移
            const k = 1 - e.tm / .62;
            const sx = e.mem.sx == null ? e.x : e.mem.sx;
            const sy = e.mem.sy == null ? e.y : e.mem.sy;
            if (e.mem.sx == null) { e.mem.sx = e.x; e.mem.sy = e.y; }
            e.x = U.lerp(sx, e.mem.tx, k);
            e.y = U.lerp(sy, e.mem.ty, k);
            e.air = Math.sin(k * Math.PI) * 30;
            if (e.tm <= 0) {
              e.air = 0; e.mem.sx = null; e.mem.sy = null;
              e.st = 3; e.tm = .3;
              g.fx.shake(6.5, .3);
              g.fx.dust(e.x, e.y + 8, 14, '#9a8a74');
              g.fx.ring(e.x, e.y, 26, P.paleDark, .26);
              Sfx.stomp();
              // 落地砸伤 + 溅射一圈血弹
              if (U.dist(e.x, e.y, p.x, p.y) < 34) {
                p.hurt(1, U.angleTo(e.x, e.y, p.x, p.y), g);
              }
              ringShot(g, e.x, e.y, e.phase === 2 ? 10 : 6, 108, Math.random() * 6.28);
            }
            break;
          }
          case 3:
            if (e.tm <= 0) {
              // 阶段2：三分之一概率立刻连跳
              if (e.phase === 2 && Math.random() < .45) { e.st = 1; e.tm = .3; }
              else { e.st = 0; e.tm = .5 + Math.random() * .4; }
            }
            break;
          case 4: {                                // 吐血：先鼓起来
            e.decel(dt, 10);
            if (e.tm <= 0) {
              const a = U.angleTo(e.x, e.y, p.x, p.y);
              spread(g, e, e.x, e.y + 4, a, e.phase === 2 ? 9 : 6, 1.5, 132);
              Sfx.noise(.18, .12, 900, 1.2, 300);
              g.fx.splash(e.x, e.y + 6, P.blood, 8);
              e.st = 0; e.tm = .55;
            }
            break;
          }
        }
        e.face = p.x < e.x ? -1 : 1;
      },
      onPhase(e, g) {
        g.fx.flash(P.bloodHi, .3, .4);
        g.fx.shake(7, .4);
        Sfx.bossRoar();
      },
      art(g, e) {
        const air = e.air || 0;
        const sq = e.st === 1 ? 1 - (1 - e.tm / .42) * .3
          : e.st === 3 ? 1 - e.tm / .3 * .18
            : 1 + Math.sin(e.t * 4) * .03;
        const wd = 1 / sq;
        A.shadow(g, 0, 17, 20 * (air ? .72 : 1), 7, air ? .22 : .34);
        g.save();
        g.translate(0, -air);
        g.scale(wd, sq);
        // 巨大的一团肉
        B(g, 0, 0, 20, 17, P.flesh, P.ink, 2.6);
        A.topLight(g, 0, 0, 20, 17, '#fff', .16);
        A.botShade(g, 0, 0, 20, 17, .22);
        // 身上的血斑
        g.save(); g.globalAlpha = .3;
        E(g, -9, 5, 5, 3, P.blood); E(g, 8, 7, 4, 2.4, P.blood);
        E(g, 2, -9, 3.4, 2, P.blood);
        g.restore();
        // 两只小眼睛（对比巨口，显得更蠢更凶）
        hollowEye(g, -7, -6.5, 3);
        hollowEye(g, 7, -6.5, 3);
        // 巨口：状态 4 张到最大
        const open = e.st === 4 ? .3 + (1 - e.tm / .5) * .7
          : e.st === 2 ? .8 : .22 + Math.sin(e.t * 3) * .08;
        const mw = 12, mh = 3 + open * 8;
        E(g, 0, 5 + open * 2, mw, mh, P.ink);
        g.save(); g.globalAlpha = .55;
        E(g, 0, 5 + open * 2 + mh * .35, mw * .7, mh * .4, P.gutDark);
        g.restore();
        A.teeth(g, 0, 5 + open * 2 - mh + .6, mw * 1.7, 6, P.pale);
        if (open > .6) {
          g.save(); g.globalAlpha = (open - .6) * 2;
          E(g, 0, 6 + open * 2, 4, 3, P.bloodHi); g.restore();
        }
        g.restore();
        // 空中时地面落点预警
        if (e.st === 2 && e.mem.tx != null) {
          g.save();
          g.globalAlpha = .5;
          g.strokeStyle = P.bloodHi; g.lineWidth = 1.6;
          g.beginPath();
          g.ellipse(e.mem.tx - e.x, e.mem.ty - e.y + 8, 24, 9, 0, 0, U.TAU);
          g.stroke();
          g.restore();
        }
      },
    },

    /* ================= 苍蝇公爵 ================= */
    duke: {
      name: '苍蝇公爵', title: 'DUKE OF FLIES', hp: 150, r: 17, dmg: 1, mass: 4, flying: true, w: 1,
      init(e) { e.mem.orbit = []; e.mem.oa = 0; },
      ai(e, dt, g) {
        const p = g.player;
        e.tm -= dt;
        e.mem.oa += dt * 2.4;
        // 环绕苍蝇盾：会替他挡下眼泪（由 room 的碰撞检测处理 orbit）
        if (e.mem.orbit.length < (e.phase === 2 ? 6 : 4) && e.tm2 == null) e.tm2 = 0;
        e.tm2 -= dt;
        if (e.tm2 <= 0) {
          e.tm2 = 1.6;
          if (e.mem.orbit.length < (e.phase === 2 ? 6 : 4)) {
            e.mem.orbit.push({ hp: 3, a: Math.random() * U.TAU });
            Sfx.tone(420, .06, 'square', .04);
          }
        }

        switch (e.st) {
          case 0: {                                 // 缓慢逼近
            const a = U.angleTo(e.x, e.y, p.x, p.y);
            const d = U.dist(e.x, e.y, p.x, p.y);
            const k = d > 90 ? 1 : -.5;
            e.speed = 40;
            e.accel(Math.cos(a) * k, Math.sin(a) * k, dt, 3);
            if (e.tm <= 0) {
              e.st = Math.random() < (e.phase === 2 ? .5 : .34) ? 1 : 3;
              e.tm = .5;
            }
            break;
          }
          case 1:                                   // 冲撞预警
            e.decel(dt, 8);
            if (e.tm <= 0) {
              const a = U.angleTo(e.x, e.y, p.x, p.y);
              e.vx = Math.cos(a) * 210; e.vy = Math.sin(a) * 210;
              e.st = 2; e.tm = .8;
              Sfx.noise(.2, .1, 700, 1.4, 300);
            }
            break;
          case 2:
            if (e.tm <= 0) { e.st = 0; e.tm = .7; }
            break;
          case 3:                                   // 吐出苍蝇 / 弹幕
            e.decel(dt, 8);
            if (e.tm <= 0) {
              if (e.phase === 2) {
                ringShot(g, e.x, e.y, 8, 112, e.mem.oa);
                Sfx.tone(200, .16, 'square', .06, 80);
              }
              const n = e.phase === 2 ? 3 : 2;
              for (let i = 0; i < n; i++) {
                const a = Math.random() * U.TAU;
                g.room.spawn('fly', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14);
              }
              g.fx.splash(e.x, e.y + 6, P.gut, 6);
              e.st = 0; e.tm = .8;
            }
            break;
        }
        e.face = p.x < e.x ? -1 : 1;

        // 更新环绕苍蝇
        e.mem.orbit.forEach((o, i) => {
          o.a += dt * 3.2;
          o.x = e.x + Math.cos(o.a + i * (U.TAU / Math.max(1, e.mem.orbit.length))) * 30;
          o.y = e.y + Math.sin(o.a + i * (U.TAU / Math.max(1, e.mem.orbit.length))) * 24;
        });
      },
      /** 眼泪先打盾：返回 true 表示已被拦下 */
      shield(e, t, g) {
        const list = e.mem.orbit;
        for (let i = 0; i < list.length; i++) {
          const o = list[i];
          if (o.x == null) continue;
          if (U.hitCC(t.x, t.y, t.r, o.x, o.y, 6)) {
            o.hp -= 1;
            g.fx.splash(o.x, o.y, P.fly, 4);
            Sfx.hitEnemy();
            if (o.hp <= 0) { list.splice(i, 1); g.fx.blood(o.x, o.y, 4); }
            return true;
          }
        }
        return false;
      },
      onPhase(e, g) {
        g.fx.flash('#c2e05a', .3, .35);
        Sfx.bossRoar();
        for (let i = 0; i < 4; i++) g.room.spawn('fly', e.x + (Math.random() - .5) * 30, e.y + (Math.random() - .5) * 30);
      },
      art(g, e) {
        const bob = Math.sin(e.t * 5) * 2;
        A.shadow(g, 0, 16, 15, 6, .26);
        // 身体：一团巨大的腐肉，附着苍蝇
        g.save(); g.translate(0, bob);
        const dash = e.st === 2;
        if (dash) g.scale(1.12, .9);
        B(g, 0, 0, 17, 15, P.fleshDark, P.ink, 2.4);
        A.topLight(g, 0, 0, 17, 15, P.flesh, .3);
        A.botShade(g, 0, 0, 17, 15, .26);
        g.save(); g.globalAlpha = .34;
        E(g, -6, 6, 5, 3, P.gutDark); E(g, 7, 3, 4, 2.6, P.gutDark);
        g.restore();
        // 一张巨大的竖裂嘴
        hollowEye(g, -6, -4, 3.2); hollowEye(g, 6, -4, 3.2);
        const open = e.st === 3 ? .3 + (1 - e.tm / .5) * .7 : .3;
        E(g, 0, 6, 8, 2 + open * 5, P.ink);
        A.teeth(g, 0, 6 - (2 + open * 5) + .5, 12, 5, P.paleDark);
        // 身上爬的小苍蝇
        for (let i = 0; i < 5; i++) {
          const a = e.t * 1.4 + i * 1.3;
          E(g, Math.cos(a) * 11, Math.sin(a * 1.3) * 9, 1.6, 1.4, P.fly);
        }
        g.restore();
        // 环绕苍蝇盾（画在世界坐标，需要抵消 sprite 的 translate）
        e.mem.orbit.forEach(o => {
          if (o.x == null) return;
          const ox = o.x - e.x, oy = o.y - e.y;
          const f = Math.abs(Math.sin(e.t * 24 + o.a));
          g.save(); g.globalAlpha = .4 + f * .3;
          E(g, ox - 3, oy - 1, 4, 1.6, P.wing); E(g, ox + 3, oy - 1, 4, 1.6, P.wing);
          g.restore();
          B(g, ox, oy, 4.4, 4, P.fly, P.ink, 1.5);
          E(g, ox - 1.4, oy - .8, 1.1, 1.2, P.bloodHi);
          E(g, ox + 1.4, oy - .8, 1.1, 1.2, P.bloodHi);
        });
      },
    },

    /* ================= 小格蒂 ================= */
    gurdyjr: {
      name: '小格蒂', title: 'GURDY JR.', hp: 130, r: 16, dmg: 1, mass: 3.4, w: 1,
      init(e) {
        const a = Math.random() * U.TAU;
        e.vx = Math.cos(a) * 128; e.vy = Math.sin(a) * 128;
      },
      ai(e, dt, g) {
        // 匀速弹墙，速度随阶段提升；偶尔朝玩家修正一点方向
        const want = e.phase === 2 ? 178 : 130;
        const sp = U.len(e.vx, e.vy) || 1;
        const k = want / sp;
        e.vx *= U.lerp(1, k, Math.min(1, dt * 4));
        e.vy *= U.lerp(1, k, Math.min(1, dt * 4));
        e.tm -= dt;
        if (e.tm <= 0) {
          e.tm = 2.4;
          const a = U.angleTo(e.x, e.y, g.player.x, g.player.y);
          const ca = Math.atan2(e.vy, e.vx);
          let d = a - ca;
          while (d > Math.PI) d -= U.TAU; while (d < -Math.PI) d += U.TAU;
          const na = ca + U.clamp(d, -.5, .5);
          e.vx = Math.cos(na) * want; e.vy = Math.sin(na) * want;
        }
      },
      onWall(e, g, axis) {
        if (axis === 'x') e.vx *= -1; else if (axis === 'y') e.vy *= -1;
        else { e.vx *= -1; e.vy *= -1; }
        g.fx.shake(3.4, .16);
        g.fx.dust(e.x, e.y + 8, 5, '#9a8a74');
        Sfx.stomp();
        ringShot(g, e.x, e.y, e.phase === 2 ? 8 : 5, 104, Math.random() * 6.28);
        e.bounceT = .18;
      },
      onPhase(e, g) { g.fx.flash(P.bloodHi, .3, .35); Sfx.bossRoar(); },
      art(g, e) {
        const bt = e.bounceT > 0 ? e.bounceT / .18 : 0;
        const sq = 1 - bt * .2;
        A.shadow(g, 0, 15, 16, 6.4);
        g.save(); g.scale(1 / sq, sq);
        // 一颗被钉在地上的巨大肉球
        B(g, 0, 0, 16, 14, P.gut, P.ink, 2.4);
        A.topLight(g, 0, 0, 16, 14, P.flesh, .26);
        A.botShade(g, 0, 0, 16, 14, .26);
        // 皮肤上的孔洞
        g.save(); g.globalAlpha = .5;
        for (let i = 0; i < 7; i++) {
          const a = i * 1.1, rr = 6 + (i % 3) * 3;
          E(g, Math.cos(a) * rr, Math.sin(a) * rr * .8, 1.6, 1.4, P.gutDark);
        }
        g.restore();
        hollowEye(g, -5.4, -3.4, 3);
        hollowEye(g, 5.4, -3.4, 3);
        E(g, 0, 5.6, 6.4, 3.4, P.ink);
        A.teeth(g, 0, 2.4, 9, 4, P.pale);
        // 一圈钉子
        g.fillStyle = P.silver;
        for (let i = 0; i < 6; i++) {
          const a = Math.PI + i / 5 * Math.PI;
          const x = Math.cos(a) * 15, y = Math.sin(a) * 13;
          g.save(); g.translate(x, y); g.rotate(a);
          g.beginPath(); g.moveTo(0, -1.4); g.lineTo(4, 0); g.lineTo(0, 1.4); g.closePath();
          g.strokeStyle = P.ink; g.lineWidth = 1; g.stroke(); g.fill();
          g.restore();
        }
        g.restore();
      },
    },

    /* ================= 妈妈的心（最终 Boss） ================= */
    momsheart: {
      name: '妈妈的心', title: "MOM'S HEART", hp: 260, r: 22, dmg: 1, mass: 99, still: true, w: 1, final: true,
      ai(e, dt, g) {
        e.tm -= dt;
        e.beat = (e.beat || 0) + dt;
        const p = g.player;
        // 心跳：每次收缩发一圈弹幕
        switch (e.st) {
          case 0:                                   // 收缩蓄力
            if (e.tm <= 0) {
              e.st = 1; e.tm = .5;
              Sfx.tone(70, .4, 'sine', .1, 46);
            }
            break;
          case 1: {                                 // 宫缩 → 弹幕
            if (e.tm <= 0) {
              const n = e.phase === 2 ? 14 : 9;
              ringShot(g, e.x, e.y + 4, n, 118, e.beat * .7);
              g.fx.ring(e.x, e.y + 4, 30, P.bloodHi, .3);
              g.fx.shake(4.4, .22);
              Sfx.tone(120, .2, 'sawtooth', .09, 50);
              e.st = 2; e.tm = e.phase === 2 ? .7 : 1.1;
            }
            break;
          }
          case 2:                                   // 间歇：偶尔精准点射 / 召唤
            if (e.tm <= 0) {
              const roll = Math.random();
              if (roll < .34) {
                // 追瞄三连
                const a = U.angleTo(e.x, e.y, p.x, p.y);
                spread(g, e, e.x, e.y + 4, a, e.phase === 2 ? 5 : 3, .8, 146, 1, 4);
                Sfx.noise(.14, .1, 1100, 1.4, 400);
                e.tm = .6;
              } else if (roll < .6) {
                const pool = e.phase === 2 ? ['gaper', 'boomfly', 'pooter'] : ['gaper', 'fly'];
                for (let i = 0; i < (e.phase === 2 ? 3 : 2); i++) {
                  const a = Math.random() * U.TAU;
                  g.room.spawn(pool[Math.floor(Math.random() * pool.length)],
                    e.x + Math.cos(a) * 44, e.y + 30 + Math.sin(a) * 20);
                }
                Sfx.tone(160, .2, 'square', .06, 70);
                e.tm = .9;
              } else {
                e.st = 0; e.tm = .5;
              }
            }
            break;
        }
      },
      onPhase(e, g) {
        g.fx.flash(P.bloodHi, .5, .5);
        g.fx.shake(9, .6);
        Sfx.bossRoar();
        ringShot(g, e.x, e.y, 18, 96, 0);
      },
      art(g, e) {
        // 心跳：双峰节律
        const bt = (e.beat || 0) * 1.6 % 1;
        const beat = Math.exp(-bt * 6) * .12 + Math.exp(-Math.abs(bt - .28) * 14) * .07;
        const contract = e.st === 1 ? (1 - e.tm / .5) * .2 : 0;
        const s = 1 + beat + contract;
        A.shadow(g, 0, 20, 22, 8, .32);
        g.save(); g.scale(s, s);
        // 悬吊的血肉动脉
        g.strokeStyle = P.gutDark; g.lineWidth = 5;
        g.beginPath(); g.moveTo(-5, -18); g.quadraticCurveTo(-9, -34, -3, -44); g.stroke();
        g.beginPath(); g.moveTo(6, -17); g.quadraticCurveTo(11, -32, 5, -44); g.stroke();
        g.strokeStyle = P.gut; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(-5, -18); g.quadraticCurveTo(-9, -34, -3, -44); g.stroke();
        // 心脏本体
        const r = 22;
        g.beginPath();
        g.moveTo(0, r * .95);
        g.bezierCurveTo(-r * 1.35, -r * .1, -r * .74, -r * 1.08, 0, -r * .4);
        g.bezierCurveTo(r * .74, -r * 1.08, r * 1.35, -r * .1, 0, r * .95);
        g.closePath();
        g.lineWidth = 2.6; g.strokeStyle = P.ink; g.stroke();
        g.fillStyle = P.heart; g.fill();
        // 血管纹路
        g.save(); g.globalAlpha = .45;
        g.strokeStyle = P.bloodDeep; g.lineWidth = 1.6; g.lineCap = 'round';
        [[-8, -6, -13, 6], [4, -8, 10, 4], [-2, 0, 1, 12]].forEach(v => {
          g.beginPath(); g.moveTo(v[0], v[1]);
          g.quadraticCurveTo((v[0] + v[2]) / 2 + 3, (v[1] + v[3]) / 2, v[2], v[3]);
          g.stroke();
        });
        g.restore();
        A.topLight(g, 0, -2, 22, 20, '#ff9a9a', .22);
        A.botShade(g, 0, 0, 20, 18, .24);
        // 中央的一张脸（原作的不安感）
        hollowEye(g, -6, -2, 3.4); hollowEye(g, 6, -2, 3.4);
        const mo = e.st === 1 ? (1 - e.tm / .5) : .2;
        E(g, 0, 8, 5 + mo * 3, 2 + mo * 4, P.ink);
        A.teeth(g, 0, 6 - mo * 2, 9, 5, P.pale);
        g.restore();
      },
    },
  };

  const FLOOR_BOSS = ['monstro', 'gurdyjr', 'duke', 'monstro', 'momsheart'];

  class Boss extends window.Enemies.Enemy {
    constructor(type, x, y, tier, theme) {
      // 借用 Enemy 的构造，再覆盖成 Boss 数据
      super('gaper', x, y, 0, theme);
      const d = BOSS[type] || BOSS.monstro;
      this.type = type; this.d = d; this.isBoss = true;
      this.name = d.name; this.title = d.title;
      this.r = d.r; this.mass = d.mass || 4;
      this.flying = !!d.flying; this.still = !!d.still;
      this.dmg = d.dmg == null ? 1 : d.dmg;
      this.speed = 0;
      this.maxHp = Math.round(d.hp * (1 + (tier || 0) * .18));
      this.hp = this.maxHp;
      this.phase = 1;
      this.st = 0; this.tm = 1.1;
      this.air = 0; this.bounceT = 0;
      this.spawnT = 0;
      this.introT = 1.5;                 // 入场演出
      this.mem = {};
      this.tm2 = null;
      if (d.init) d.init(this);
    }

    hurt(amount, ang, g) {
      if (this.introT > 0) return false;
      const before = this.hp;
      const died = window.Enemies.Enemy.prototype.hurt.call(this, amount, ang, g);
      if (!died && before > 0 && this.hp <= this.maxHp * .5 && this.phase === 1) {
        this.phase = 2;
        if (this.d.onPhase) this.d.onPhase(this, g);
      }
      return died;
    }

    die(g) {
      if (this.dead) return;
      this.dead = true; this.remove = true;
      for (let i = 0; i < 5; i++) {
        setTimeout(() => {
          if (!g.running) return;
          g.fx.blood(this.x + (Math.random() - .5) * 30, this.y + (Math.random() - .5) * 24, 10, { spread: 110 });
        }, i * 90);
      }
      g.fx.gibs(this.x, this.y, 14, P.gut);
      g.fx.addDecal(this.x, this.y, 30, P.bloodLo);
      g.fx.shake(9, .7);
      g.fx.flash('#fff', .3, .5);
      Sfx.bossDie();
      g.onEnemyKilled(this);
    }

    update(dt, g) {
      this.t += dt;
      if (this.flash > 0) this.flash -= dt;
      if (this.hitCool > 0) this.hitCool -= dt;
      if (this.introT > 0) {
        this.introT -= dt;
        if (this.introT <= 0) { Sfx.bossRoar(); g.fx.shake(6, .4); }
        return;
      }
      window.Enemies.Enemy.prototype.update.call(this, dt, g);
    }

    draw(g) {
      if (this.introT > 0) {
        const k = 1 - this.introT / 1.5;
        g.save();
        g.globalAlpha = Math.min(1, k * 2);
        A.sprite(g, this.x, this.y - (1 - k) * 6, 0, (c) => {
          c.save(); c.scale(.6 + k * .4, .6 + k * .4); this.d.art(c, this); c.restore();
        });
        g.restore();
        return;
      }
      A.sprite(g, this.x, this.y, this.flash > 0 ? this.flash / .16 * .85 : 0, (c) => this.d.art(c, this));
      if (this.bounceT > 0) this.bounceT -= 1 / 60;
    }
  }

  window.Bosses = { BOSS, FLOOR_BOSS, Boss };
})();
