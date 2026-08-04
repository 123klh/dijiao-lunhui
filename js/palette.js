/* =====================================================================
   palette.js — 以撒风暗黑卡通配色 + 每层主题
   参考原作：温暖的脏褐色石墙、被血染的地板、苍白粉的肉块、近黑的粗描边
   ===================================================================== */
(function () {
  'use strict';

  const PAL = {
    /* 通用描边（偏暖的近黑，绝不用纯黑，原作也是这样） */
    ink:      '#150f0d',
    ink2:     '#241a15',
    inkSoft:  'rgba(15,10,9,.55)',

    /* 以撒本人：苍白偏粉的婴儿皮肤 */
    skin:     '#f6d3ac',
    skinMid:  '#e0b184',
    skinDark: '#bd8659',
    skinDeep: '#8f5f3c',

    /* 血 */
    blood:    '#a8171a',
    bloodHi:  '#d8302c',
    bloodLo:  '#5e0d10',
    bloodDeep:'#3a0708',

    /* 眼泪 */
    tear:     '#dff2fb',
    tearMid:  '#9fd4ee',
    tearDark: '#5aa4cc',

    /* 肉/怪物 */
    flesh:    '#f0c2a4',
    fleshMid: '#d59a7c',
    fleshDark:'#a86a52',
    gut:      '#c2536a',
    gutDark:  '#8a2f45',
    pale:     '#efe0cd',
    paleDark: '#c4ae95',

    /* 虫/苍蝇 */
    fly:      '#2b2724',
    flyHi:    '#4a423b',
    wing:     'rgba(214,226,236,.5)',

    /* 金/道具 */
    gold:     '#e8c05a',
    goldHi:   '#f7e6a6',
    goldLo:   '#8f6a1c',
    silver:   '#cfd6dd',

    /* 心 */
    heart:    '#d8272c',
    heartHi:  '#f4646a',
    heartLo:  '#7e1013',
    soul:     '#7fb8ee',
    soulHi:   '#cfeaff',
    soulLo:   '#2f5f96',

    /* UI */
    uiInk:    '#0b0806',
    uiWarm:   '#e8dcc8',
  };

  /* ---------------------------------------------------------------
     每层主题：地板 / 墙 / 装饰 / 环境色
     --------------------------------------------------------------- */
  const THEMES = {
    basement: {
      key: 'basement', name: '地 窖',
      floor: '#8a7050', floorAlt: '#7d6446', grout: '#5b4530',
      floorHi: '#9c8260', stain: 'rgba(72,40,26,.30)',
      wall: '#4b3826', wallHi: '#634a32', wallLo: '#2f2116', wallEdge: '#1d140d',
      brick: '#57402c', brickLo: '#3a2a1c',
      rock: '#6f6152', rockHi: '#8a7a68', rockLo: '#463c31',
      vignette: 'rgba(12,6,3,.80)',
      ambient: '#241609',
    },
    cellar: {
      key: 'cellar', name: '地 窖',
      floor: '#7b6446', floorAlt: '#6e5a3f', grout: '#4e3b28',
      floorHi: '#8c7454', stain: 'rgba(60,30,18,.36)',
      wall: '#40301f', wallHi: '#57412b', wallLo: '#271b11', wallEdge: '#170f09',
      brick: '#4a3625', brickLo: '#312316',
      rock: '#665a4c', rockHi: '#7f7160', rockLo: '#3f362c',
      vignette: 'rgba(8,4,2,.84)',
      ambient: '#1d1206',
    },
    caves: {
      key: 'caves', name: '洞 穴',
      floor: '#6d6a53', floorAlt: '#615f4b', grout: '#413f31',
      floorHi: '#7e7b61', stain: 'rgba(40,48,26,.34)',
      wall: '#3b4032', wallHi: '#4f5544', wallLo: '#232719', wallEdge: '#141710',
      brick: '#454b3a', brickLo: '#2c3025',
      rock: '#5f6551', rockHi: '#767c64', rockLo: '#383c2f',
      vignette: 'rgba(6,9,4,.84)',
      ambient: '#141a0c',
    },
    depths: {
      key: 'depths', name: '深 渊',
      floor: '#4d4f58', floorAlt: '#44464e', grout: '#2c2d34',
      floorHi: '#5b5d67', stain: 'rgba(24,20,40,.40)',
      wall: '#2b2c34', wallHi: '#3b3d47', wallLo: '#1a1a20', wallEdge: '#0d0d11',
      brick: '#32333c', brickLo: '#212127',
      rock: '#4a4c55', rockHi: '#5e6069', rockLo: '#2e2f36',
      vignette: 'rgba(3,3,8,.88)',
      ambient: '#0d0d16',
    },
    womb: {
      key: 'womb', name: '子 宫',
      floor: '#8c3341', floorAlt: '#7c2b39', grout: '#5a1c27',
      floorHi: '#a1414f', stain: 'rgba(60,8,16,.42)',
      wall: '#5f1d28', wallHi: '#7c2a37', wallLo: '#3d101a', wallEdge: '#25080f',
      brick: '#6b2230', brickLo: '#48141f',
      rock: '#8a4048', rockHi: '#a3555c', rockLo: '#5c262c',
      vignette: 'rgba(28,2,8,.84)',
      ambient: '#2a060e',
    },
  };

  /* 每层配置：主题 / 房间数 / 敌人池 / boss */
  const FLOORS = [
    { theme: 'basement', name: '地窖 I',  rooms: 6, tier: 0 },
    { theme: 'cellar',   name: '地窖 II', rooms: 7, tier: 1 },
    { theme: 'caves',    name: '洞穴',    rooms: 8, tier: 2 },
    { theme: 'depths',   name: '深渊',    rooms: 8, tier: 3 },
    { theme: 'womb',     name: '子宫',    rooms: 8, tier: 4 },
  ];

  window.PAL = PAL;
  window.THEMES = THEMES;
  window.FLOORS = FLOORS;
})();
