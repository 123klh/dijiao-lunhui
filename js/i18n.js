(function () {
  'use strict';

  const TEXT = {
    zh: {
      'meta.title': 'ISAAC LIKE · 地窖轮回',
      'language.aria': '切换到英文',
      'logo.line1': '地 窖',
      'logo.line2': '轮 回',
      'logo.sub': '— an original roguelike —',
      'stats.title': '属 性',
      'stat.speed': '速度',
      'stat.tears': '射速',
      'stat.damage': '攻击',
      'stat.range': '射程',
      'stat.shotSpeed': '弹速',
      'stat.luck': '幸运',
      'title.start': '开 始 下 降',
      'title.help': '操 作 说 明',
      'title.hint': '纯代码绘制 · Canvas 2D · 无外部素材',
      'help.title': '操 作 说 明',
      'help.move': '移动',
      'help.shoot': '向四个方向射出眼泪',
      'help.use': '使用 / 与基座交互',
      'help.stats': '查看属性面板',
      'help.map': '开关地图',
      'help.pause': '暂停',
      'help.restart': '死亡后重开',
      'help.mobile': '移动端：左侧虚拟摇杆移动，右侧四向射击按钮开火。',
      'help.clear': '清空一个房间里的所有敌人，门才会打开。找到 Boss 房打通它，活门会出现，通往更深的一层。',
      'help.back': '返 回',
      'dead.title': '你 死 了',
      'result.depth': '抵达深度',
      'result.kills': '击杀数',
      'result.items': '拾取道具',
      'result.time': '存活时间',
      'result.rooms': '探索房间',
      'result.dmg': '受到伤害',
      'dead.restart': '再 来 一 次 (R)',
      'screen.title': '回 到 标 题',
      'win.title': '通 关',
      'win.subtitle': '你爬出了地窖，抱着满怀的战利品。',
      'win.restart': '再 来 一 次',
      'pause.title': '暂 停',
      'pause.resume': '继 续',
      'pause.quit': '放 弃 本 局',
      'touch.map': '地图',
      'touch.stats': '属性',
      'hud.rooms': '房间',
      'hud.floor': '层',
      'hud.bossDown': 'B O S S   已 倒 下',
      'hud.descend': '踏入活板门，继续下降',
      'hud.roomLocked': '房 间 未 清 空',
      'no.items': '尚无道具',
      'no.items.collected': '这一趟什么也没捡到',
      'killed.by': '被「{name}」终结',
    },
    en: {
      'meta.title': 'DUNGEON LOOP · Isaac-like Roguelike',
      'language.aria': '切换到中文',
      'logo.line1': 'D U N G E O N',
      'logo.line2': 'L O O P',
      'logo.sub': '— an original roguelike —',
      'stats.title': 'S T A T S',
      'stat.speed': 'SPEED',
      'stat.tears': 'FIRE RATE',
      'stat.damage': 'DAMAGE',
      'stat.range': 'RANGE',
      'stat.shotSpeed': 'SHOT SPEED',
      'stat.luck': 'LUCK',
      'title.start': 'B E G I N   D E S C E N T',
      'title.help': 'C O N T R O L S',
      'title.hint': 'CODE-DRAWN · CANVAS 2D · NO EXTERNAL ASSETS',
      'help.title': 'C O N T R O L S',
      'help.move': 'Move',
      'help.shoot': 'Fire tears in four directions',
      'help.use': 'Use / interact with pedestals',
      'help.stats': 'Open stats panel',
      'help.map': 'Toggle map',
      'help.pause': 'Pause',
      'help.restart': 'Restart after death',
      'help.mobile': 'Mobile: move with the left stick and fire with the four right-side buttons.',
      'help.clear': 'Clear every enemy in a room to open its doors. Beat the Boss room to reveal a trapdoor to the next floor.',
      'help.back': 'B A C K',
      'dead.title': 'Y O U   D I E D',
      'result.depth': 'DEPTH REACHED',
      'result.kills': 'KILLS',
      'result.items': 'ITEMS FOUND',
      'result.time': 'SURVIVAL TIME',
      'result.rooms': 'ROOMS EXPLORED',
      'result.dmg': 'DAMAGE TAKEN',
      'dead.restart': 'T R Y   A G A I N (R)',
      'screen.title': 'B A C K   T O   T I T L E',
      'win.title': 'V I C T O R Y',
      'win.subtitle': 'You escaped the dungeon with an armful of loot.',
      'win.restart': 'T R Y   A G A I N',
      'pause.title': 'P A U S E D',
      'pause.resume': 'R E S U M E',
      'pause.quit': 'A B A N D O N   R U N',
      'touch.map': 'MAP',
      'touch.stats': 'STATS',
      'hud.rooms': 'ROOMS',
      'hud.floor': 'FLOOR',
      'hud.bossDown': 'B O S S   D E F E A T E D',
      'hud.descend': 'ENTER THE TRAPDOOR TO DESCEND',
      'hud.roomLocked': 'R O O M   N O T   C L E A R E D',
      'no.items': 'NO ITEMS',
      'no.items.collected': 'NOTHING FOUND THIS RUN',
      'killed.by': 'ENDED BY "{name}"',
    },
  };

  const VALUE_EN = {
    '悲伤洋葱': 'Sad Onion', '内心之眼': 'Inner Eye', '变异蜘蛛': 'Mutant Spider',
    '硫磺火': 'Brimstone', '科技': 'Technology', '弯勺者': 'Spoon Bender',
    '丘比特之箭': "Cupid's Arrow", '我的倒影': 'My Reflection', '波利菲莫斯': 'Polyphemus',
    '吐根糖浆': 'Ipecac', '洛基之角': "Loki's Horns", '妈妈的眼睛': "Mom's Eye",
    '蟋蟀头': "Cricket's Head", '殉道者之血': "Blood of the Martyr", '五芒星': 'Pentagram',
    '第一名': 'The Number One', '魔法蘑菇': 'Magic Mushroom', '速度球': 'Speed Ball',
    '九尾鞭': 'Cat-O-Nine-Tails', '午餐': 'Lunch', '光环': 'The Halo', '圣饼': 'The Wafer',
    '超凡': 'Transcendence', '死猫': 'Dead Cat', '圣心': 'Sacred Heart', '罗盘': 'Compass',
    '血之欲': 'Bloody Lust', '严厉的爱': 'Tough Love',
    '射速 +0.6': 'Fire rate +0.6', '三向散射，射速 -0.4': 'Triple shot, fire rate -0.4',
    '四向散射，伤害 ×0.6': 'Quad shot, damage ×0.6', '蓄力后发射血腥激光': 'Charge and fire a bloody laser',
    '眼泪变成穿透激光': 'Tears become piercing lasers', '眼泪自动追踪敌人': 'Tears home in on enemies',
    '眼泪可穿透敌人': 'Tears pierce enemies', '眼泪会弹墙回旋': 'Tears bounce off walls',
    '巨型眼泪，伤害 ×2.5，射速大降': 'Giant tears, damage ×2.5, much slower fire rate',
    '发射抛物爆炸弹': 'Fire arcing explosive shots', '十字四向齐射': 'Cross-shaped four-way shot',
    '背后同时开火，运气 +1': 'Fire backward too, luck +1', '伤害 ×1.5': 'Damage ×1.5',
    '伤害 +1': 'Damage +1', '伤害 +1.5': 'Damage +1.5', '射速 +1.4，射程 -3': 'Fire rate +1.4, range -3',
    '全属性提升，体型变大': 'All stats up, larger body', '移速 +0.3，弹速 +0.3': 'Move speed +0.3, shot speed +0.3',
    '伤害 +1，移速 +0.2': 'Damage +1, move speed +0.2', '红心容器 +1': 'Red heart container +1',
    '全属性小幅提升，红心 +1': 'All stats slightly up, red heart +1', '所受伤害减半': 'Take half damage',
    '获得飞行能力，无视障碍': 'Gain flight, ignore obstacles', '红心上限归 1，但多 3 条命': 'Heart cap becomes 1, gain 3 lives',
    '伤害 ×2.3 并追踪，红心 +1': 'Damage ×2.3 and homing, red heart +1', '地图上显示 Boss 与商店': 'Reveal Boss and shop on map',
    '本层每次受伤，伤害 +0.8': 'Each hit this floor grants damage +0.8', '有几率射出高伤牙齿': 'Chance to fire high-damage teeth',
    '咬人怪': 'Gaper', '苍蝇': 'Fly', '蜘蛛': 'Spider', '大肚怪': 'Mulligan', '屁弹怪': 'Pooter',
    '吐口水的头': 'Horf', '龟缩怪': 'Host', '冲锋牛': 'Charger', '爆炸苍蝇': 'Boom Fly',
    '巨口怪': 'Monstro', '苍蝇公爵': 'Duke of Flies', '小格蒂': 'Gurdy Jr.', '妈妈的心': "Mom's Heart",
    '地 窖': 'BASEMENT', '地窖 I': 'BASEMENT I', '地窖 II': 'BASEMENT II', '洞穴': 'CAVES', '深渊': 'DEPTHS', '子宫': 'WOMB',
    '魂': 'SOUL', '钥匙': 'KEY', '炸弹': 'BOMB', '钱不够': 'NOT ENOUGH COINS', '需要钥匙': 'NEED A KEY', '伤害+': 'DAMAGE+',
  };

  let lang = 'zh';
  try {
    if (localStorage.getItem('dijiao-language') === 'en') lang = 'en';
  } catch (_) { /* storage may be disabled for file:// pages */ }

  function text(key) {
    return TEXT[lang][key] || TEXT.zh[key] || key;
  }

  function value(source) {
    return lang === 'en' ? (VALUE_EN[source] || source) : source;
  }

  function format(key, vars) {
    return text(key).replace(/\{(\w+)\}/g, (_, name) => vars[name] == null ? '' : vars[name]);
  }

  function apply() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title = text('meta.title');
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = text(el.dataset.i18n); });
    const toggle = document.getElementById('languageToggle');
    if (toggle) {
      toggle.textContent = lang === 'zh' ? 'EN' : '中';
      toggle.setAttribute('aria-label', text('language.aria'));
      toggle.title = text('language.aria');
    }
    window.dispatchEvent(new Event('languagechange'));
  }

  function setLanguage(next) {
    lang = next === 'en' ? 'en' : 'zh';
    try { localStorage.setItem('dijiao-language', lang); } catch (_) { /* best effort */ }
    apply();
  }

  window.I18n = {
    text, value, format, apply, setLanguage,
    toggle() { setLanguage(lang === 'zh' ? 'en' : 'zh'); },
    get language() { return lang; },
  };

  const bind = () => {
    const toggle = document.getElementById('languageToggle');
    if (toggle) toggle.addEventListener('click', () => window.I18n.toggle());
    apply();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
