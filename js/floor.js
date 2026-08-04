/* =====================================================================
   floor.js — 一层地牢的生成。规则参考原作：
     · 房间落在网格上，每个房间占一格，相邻格之间才可能有门
     · 从起始房做随机游走式扩张，保证全连通（不会有孤岛）
     · Boss 房挂在"离起点最远的死胡同"上，逼玩家先探索
     · 宝箱房 / 商店 挂在别的死胡同，只有一个门
     · 房间数 5~8（含起始房、Boss 房、宝箱房）
   生成完毕后做一次校验：连通性 + 必需房间是否存在，不合格就重掷。
   ===================================================================== */
(function () {
  'use strict';

  const DIR_LIST = U.DIR_LIST, DIRS = U.DIRS, OPP = U.OPPOSITE;

  class Floor {
    constructor(index, seed) {
      this.index = index;                       // 0-based 层号
      this.def = window.FLOORS[Math.min(index, window.FLOORS.length - 1)];
      this.theme = window.THEMES[this.def.theme];
      this.tier = this.def.tier;
      this.name = this.def.name;
      this.seed = seed;
      this.rooms = new Map();                   // "x,y" -> Room
      this.pool = new window.Items.ItemPool(new U.RNG(seed ^ 0x9e37));
      this.build();
    }

    key(x, y) { return x + ',' + y; }
    at(x, y) { return this.rooms.get(this.key(x, y)) || null; }

    build() {
      let attempt = 0;
      while (attempt++ < 40) {
        if (this.tryBuild(this.seed + attempt * 7919)) return;
      }
      // 兜底：极端情况下用最小可用布局（理论上到不了这里）
      this.tryBuild(1, true);
    }

    /** 返回 true 表示生成成功且通过校验 */
    tryBuild(seed, force) {
      const R = new U.RNG(seed);
      this.rooms.clear();
      const target = this.def.rooms;            // 6~8（含特殊房）
      // 普通房数量：总数减去 boss + treasure（+ 可能的 shop）
      const wantShop = this.index > 0 && R.chance(.7);
      const special = 2 + (wantShop ? 1 : 0);
      const normals = Math.max(2, target - special);

      /* ---------- 1. 主体：随机游走生成 normals+1 个格子 ---------- */
      const cells = new Map();                  // key -> {x,y}
      const put = (x, y) => { cells.set(this.key(x, y), { x, y }); };
      put(0, 0);
      let frontier = [{ x: 0, y: 0 }];
      let guard = 0;
      while (cells.size < normals + 1 && guard++ < 400) {
        // 从已有房间里挑一个（偏好新加入的，让形状更蜿蜒）
        const base = frontier[R.int(frontier.length)] ||
          [...cells.values()][R.int(cells.size)];
        const dir = R.pick(DIR_LIST);
        const nx = base.x + DIRS[dir].x, ny = base.y + DIRS[dir].y;
        if (Math.abs(nx) > 4 || Math.abs(ny) > 3) continue;
        if (cells.has(this.key(nx, ny))) continue;
        // 避免开出"四面都有邻居"的房间，布局会变成一团方块
        let nb = 0;
        DIR_LIST.forEach(d => {
          if (cells.has(this.key(nx + DIRS[d].x, ny + DIRS[d].y))) nb++;
        });
        if (nb > 1 && R.chance(.72)) continue;
        put(nx, ny);
        frontier.push({ x: nx, y: ny });
        if (frontier.length > 4) frontier.shift();
      }
      if (cells.size < normals + 1 && !force) return false;

      /* ---------- 2. 计算到起点的步数，用于挑 Boss 房位置 ---------- */
      const dep = new Map();
      dep.set('0,0', 0);
      let q = [{ x: 0, y: 0 }];
      while (q.length) {
        const c = q.shift();
        const d = dep.get(this.key(c.x, c.y));
        DIR_LIST.forEach(dir => {
          const nx = c.x + DIRS[dir].x, ny = c.y + DIRS[dir].y, k = this.key(nx, ny);
          if (!cells.has(k) || dep.has(k)) return;
          dep.set(k, d + 1);
          q.push({ x: nx, y: ny });
        });
      }
      if (dep.size !== cells.size && !force) return false;   // 不连通，重掷

      /* ---------- 3. 特殊房：挂在主体外围的空格上 ---------- */
      /** 找所有"贴着主体、且只贴一个主体房"的空格，按到起点的距离排序 */
      const budCandidates = () => {
        const out = [];
        const seen = new Set();
        cells.forEach(c => {
          DIR_LIST.forEach(dir => {
            const nx = c.x + DIRS[dir].x, ny = c.y + DIRS[dir].y, k = this.key(nx, ny);
            if (cells.has(k) || seen.has(k)) return;
            if (Math.abs(nx) > 5 || Math.abs(ny) > 4) return;
            let touch = 0, host = null;
            DIR_LIST.forEach(d2 => {
              const hk = this.key(nx + DIRS[d2].x, ny + DIRS[d2].y);
              if (cells.has(hk)) { touch++; host = cells.get(hk); }
            });
            if (touch !== 1) return;            // 只能有一个门
            seen.add(k);
            out.push({ x: nx, y: ny, host, d: dep.get(this.key(host.x, host.y)) || 0 });
          });
        });
        return out;
      };

      let buds = budCandidates();
      if (buds.length < special && !force) return false;

      // Boss 房：离起点最远
      buds.sort((a, b) => b.d - a.d);
      const bossBud = buds.shift();
      if (!bossBud && !force) return false;
      put(bossBud.x, bossBud.y);

      // 宝箱房 / 商店：从剩下的里随机挑，尽量不要紧贴 Boss
      buds = budCandidates().filter(b =>
        !(b.x === bossBud.x && b.y === bossBud.y) &&
        U.dist(b.x, b.y, bossBud.x, bossBud.y) > 1.1);
      R.shuffle(buds);
      const treasureBud = buds.shift();
      if (!treasureBud && !force) return false;
      put(treasureBud.x, treasureBud.y);

      let shopBud = null;
      if (wantShop) {
        const rest = budCandidates().filter(b =>
          !(b.x === bossBud.x && b.y === bossBud.y) &&
          !(b.x === treasureBud.x && b.y === treasureBud.y));
        R.shuffle(rest);
        shopBud = rest.shift() || null;
        if (shopBud) put(shopBud.x, shopBud.y);
      }

      /* ---------- 4. 实例化房间 ---------- */
      const isSame = (a, x, y) => a && a.x === x && a.y === y;
      const bossType = window.Bosses.FLOOR_BOSS[
        Math.min(this.index, window.Bosses.FLOOR_BOSS.length - 1)];

      cells.forEach(c => {
        let type = 'normal';
        if (c.x === 0 && c.y === 0) type = 'start';
        else if (isSame(bossBud, c.x, c.y)) type = 'boss';
        else if (isSame(treasureBud, c.x, c.y)) type = 'treasure';
        else if (isSame(shopBud, c.x, c.y)) type = 'shop';
        const room = new window.Room({
          gx: c.x, gy: c.y, type, theme: this.theme, tier: this.tier,
          rng: R.fork(), bossType: type === 'boss' ? bossType : null,
        });
        this.rooms.set(this.key(c.x, c.y), room);
      });

      // 校验：必须同时存在 start / boss / treasure
      const types = new Set([...this.rooms.values()].map(r => r.type));
      if (!force && !(types.has('start') && types.has('boss') && types.has('treasure'))) return false;
      if (!force && this.rooms.size < 5) return false;

      /* ---------- 5. 连门 ---------- */
      this.rooms.forEach(room => {
        DIR_LIST.forEach(dir => {
          const nx = room.gx + DIRS[dir].x, ny = room.gy + DIRS[dir].y;
          const nb = this.at(nx, ny);
          if (!nb) return;
          // 特殊房只保留通往 host 的那一扇（budCandidates 已保证只有一个邻居）
          let kind = 'normal';
          if (nb.type === 'boss' || room.type === 'boss') kind = 'boss';
          else if (nb.type === 'treasure' || room.type === 'treasure') kind = 'treasure';
          else if (nb.type === 'shop' || room.type === 'shop') kind = 'shop';
          room.addDoor(dir, { x: nx, y: ny }, kind);
        });
        room.layoutRocks();
      });

      /* ---------- 6. 特殊房内容 ---------- */
      this.rooms.forEach(room => {
        if (room.type === 'treasure') {
          const item = this.pool.take();
          room.objects.push(new window.Pickups.Pedestal(item, window.RG.CX, window.RG.CY));
          room.cleared = true;
          room.populated = true;
        } else if (room.type === 'shop') {
          const items = [this.pool.take(3), this.pool.take(2)];
          const xs = [window.RG.CX - 70, window.RG.CX + 70];
          items.forEach((it, i) => {
            room.objects.push(new window.Pickups.Pedestal(
              it, xs[i], window.RG.CY - 10, 8 + it.q * 3));
          });
          // 顺带卖点消耗品
          [['heart', -20], ['bomb', 20]].forEach(([k, dx], i) => {
            const p = new window.Pickups.Pickup(k, window.RG.CX + dx, window.RG.CY + 60);
            p.vx = 0; p.vy = 0;
            room.objects.push(p);
          });
          room.cleared = true;
          room.populated = true;
        } else if (room.type === 'start') {
          room.cleared = true;
          room.populated = true;
        }
      });

      this.start = this.at(0, 0);
      // 相邻房间在地图上先"知道"存在
      this.revealAround(this.start);
      return true;
    }

    revealAround(room) {
      if (!room) return;
      room.seen = true;
      DIR_LIST.forEach(dir => {
        const nb = this.at(room.gx + DIRS[dir].x, room.gy + DIRS[dir].y);
        if (nb) nb.seen = true;
      });
    }

    list() { return [...this.rooms.values()]; }
    count() { return this.rooms.size; }
    bossRoom() { return this.list().find(r => r.type === 'boss') || null; }

    /** 地图用：网格范围 */
    bounds() {
      let x0 = 99, x1 = -99, y0 = 99, y1 = -99;
      this.rooms.forEach(r => {
        x0 = Math.min(x0, r.gx); x1 = Math.max(x1, r.gx);
        y0 = Math.min(y0, r.gy); y1 = Math.max(y1, r.gy);
      });
      return { x0, x1, y0, y1 };
    }
  }

  window.Floor = Floor;
})();
