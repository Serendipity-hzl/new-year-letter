// V3 全局配置、主题色板与导演时间轴常量（纯原创）

export const DURATION = 26.0;
export const FPS = 30;

// 时间轴关键节点（秒）——所有视觉、代码打字、音效共用同一基准
export const TL = {
  cometStart: 0.08,
  sealHit: 1.15,          // 第3行 open() 敲完的分号落下瞬间，彗星撞碎火漆
  envGone: 1.95,          // 信封完全化作粒子
  // 「春信」新时序：拆信熔金 → 金线绣牡丹 → 花落成字 → 拨沙互动 → 名字化灯 → 灯下展信
  line2Type: [1.50, 2.10], // await spring.weave("牡丹")：金丝线稿展开期间敲代码，分号落下瞬间落笔染红
  weaveStart: 2.14,       // weave() 敲完分号瞬间针尖落第一瓣开始绣红丝绒
  weaveEnd: 5.78,         // 金线绣完最后一笔花蕊
  bloomStart: 1.70,       // 火星茧球展开为完整金丝牡丹线稿
  bloomFull: 5.88,        // 牡丹全部绽放盛放
  line4Type: [5.96, 6.72],// name.ignite("小梁")
  nameStart: 6.76,        // ignite() 敲完瞬间花瓣落作金砂聚名
  nameLock: 7.74,         // 编钟定音，名字凝成瞬间
  nameFull: 7.90,         // 名字完全成形
  nameHoldEnd: 13.20,     // 名字互动欣赏期（无人操作绝不散；剧情等人）
  line5Type: [12.28, 13.20], // wish.launch(2027)：咒语敲完名字才化灯升空
  nameLaunch: 13.20,      // launch() 敲完瞬间名字腾空而起
  firstBurst: 14.10,      // 高空轰然炸成主心形烟花与千灯
  lanternStart: 13.35,    // 千灯初升
  num2027In: [19.6, 21.0],
  line6Type: [18.25, 19.18], // write("见字如面，新岁平安")
  numFade: [19.0, 20.2],
  finaleStart: 19.20,     // write() 敲完：灯尘凝聚宣纸，主灯移步照亮信笺
  lampArrive: 20.10,      // 主灯飘至左前位、烛火渐亮
  paperReveal: [20.00, 21.10], // 金砂凝聚宣纸成页
  letterTitle: [20.95, 21.78], // 花体 Happy New Year 书写
  letterTo: [21.82, 22.14],    // 致 xx：
  letterBody: [22.20, 24.84],  // 四行诗连写
  letterSign: [24.86, 25.20],  // 落款书写
  sealAt: 25.36,          // 朱砂印章落纸时刻
};

// 左栏代码脚本（JS 语法严谨：// 注释；敲完分号即魔法扳机）
export function buildScript(cfg) {
  return [
    { typeAt: [0.05, 0.42], toks: [['c', '// 写一封会开花的信']] },
    { typeAt: [0.44, 0.88], toks: [['k', 'const '], ['v', 'letter'], ['p', ' = '], ['f', 'newLetter'], ['p', '('], ['s', `"${cfg.to}"`], ['p', ');']] },
    { typeAt: [0.92, 1.15], toks: [['v', 'letter'], ['p', '.'], ['f', 'open'], ['p', '();']] },
    { blank: true },
    { typeAt: TL.line2Type, toks: [['k', 'await '], ['v', 'spring'], ['p', '.'], ['f', 'weave'], ['p', '('], ['s', '"牡丹"'], ['p', ');']] },
    { typeAt: TL.line4Type, toks: [['k', 'await '], ['v', 'name'], ['p', '.'], ['f', 'ignite'], ['p', '('], ['s', `"${cfg.to}"`], ['p', ');']] },
    { typeAt: TL.line5Type, toks: [['k', 'await '], ['v', 'wish'], ['p', '.'], ['f', 'launch'], ['p', '('], ['n', '2027'], ['p', ');']] },
    { typeAt: TL.line6Type, toks: [['f', 'write'], ['p', '('], ['s', `"${cfg.blessing}"`], ['p', ');']] },
  ];
}

// 烟花排程：[burstTime, dx(相对 STAGE_X), oy, oz, type, scale, palette]
// 「满城焰火」交响编排：火种入灯三花齐放 → 左右高低错落连发重叠盛放 → 17.75s 跨年四花同屏大齐放 → 18.6~19.35 温柔收尽让给灯下展信
export const FIREWORK_PLAN = [
  [14.05, 0.4, 5.8, -3.5, 3, 1.22, 'vermilionGold'],   // 心愿火种入灯一瞬：主心形烟花领衔
  [14.08, -5.4, 6.6, -9.5, 0, 1.08, 'goldWhite'],      // 左右金菊同时齐放
  [14.12, 6.8, 7.0, -10.5, 0, 1.10, 'vermilionGold'],
  [14.85, -2.8, 8.5, -11.5, 0, 1.15, 'grandChrys'],
  [15.20, 5.6, 5.2, -8.5, 2, 1.05, 'blueGold'],
  [15.28, -7.4, 9.0, -13.5, 1, 1.10, 'willow'],
  [15.90, 1.8, 9.6, -12.5, 0, 1.22, 'goldWhite'],      // 高空金色大花冠
  [16.35, -5.6, 5.4, -9.5, 0, 1.05, 'vermilionGold'],
  [16.40, 8.2, 4.8, -9.0, 0, 1.02, 'goldWhite'],
  [16.95, -1.2, 9.8, -13.0, 1, 1.18, 'willow'],
  [17.10, 6.6, 8.4, -11.5, 2, 1.08, 'blueGold'],
  [17.42, -7.6, 8.0, -11.0, 0, 1.05, 'violetGold'],
  // 终章零点齐放：左、中左、中右、右四重花火同时轰然盛开
  [17.72, -5.8, 6.8, -10.0, 0, 1.20, 'grandChrys'],
  [17.76, -1.4, 9.0, -12.5, 1, 1.25, 'willow'],
  [17.80, 2.8, 7.6, -10.5, 0, 1.22, 'vermilionGold'],
  [17.84, 7.4, 8.6, -13.0, 2, 1.16, 'blueGold'],
];

export const THEMES = {
  vermilion: {
    name: '朱焰流金',
    bgTop: [0.0042, 0.0115, 0.027],
    bgMid: [0.0135, 0.032, 0.064],
    bgHorizon: [0.088, 0.041, 0.050],
    gold: [1.05, 0.56, 0.16],
    paleGold: [1.25, 0.84, 0.36],
    vermilion: [0.85, 0.055, 0.035],
    crimson: [0.62, 0.03, 0.09],
    ember: [1.05, 0.30, 0.07],
    accentCool: [0.22, 0.62, 1.6],
    accentViolet: [0.72, 0.26, 1.25],
  },
  rouge: {
    name: '胭脂粉雪',
    bgTop: [0.004, 0.0025, 0.012],
    bgMid: [0.012, 0.004, 0.020],
    bgHorizon: [0.038, 0.007, 0.024],
    gold: [1.15, 0.68, 0.58],
    paleGold: [1.3, 0.95, 0.85],
    vermilion: [1.05, 0.16, 0.42],
    crimson: [0.75, 0.06, 0.28],
    ember: [1.1, 0.32, 0.52],
    accentCool: [0.52, 0.36, 1.4],
    accentViolet: [1.0, 0.22, 0.78],
  },
  silverblue: {
    name: '银蓝星夜',
    bgTop: [0.0015, 0.004, 0.012],
    bgMid: [0.003, 0.010, 0.028],
    bgHorizon: [0.008, 0.026, 0.055],
    gold: [0.62, 0.92, 1.25],
    paleGold: [0.95, 1.1, 1.3],
    vermilion: [0.12, 0.48, 1.15],
    crimson: [0.08, 0.22, 0.85],
    ember: [0.35, 0.78, 1.3],
    accentCool: [0.75, 0.5, 1.3],
    accentViolet: [0.3, 0.9, 1.1],
  },
};

function cleanStr(s, maxChars) {
  let t = String(s == null ? '' : s)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/</g, '〈').replace(/>/g, '〉')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  return Array.from(t).slice(0, maxChars).join('');
}

export function parseConfig() {
  const q = new URLSearchParams(location.search);
  // 预设优先级：URL 显式参数 > 定制器烧录的 window.__NYL_PRESET__ > 默认演示配置
  const preset = (typeof window !== 'undefined' && window.__NYL_PRESET__ && typeof window.__NYL_PRESET__ === 'object')
    ? window.__NYL_PRESET__ : {};
  const pStr = (k1, k2) => {
    const a = q.get(k1);
    if (a !== null && a !== '') return a;
    const pv = preset[k1] !== undefined ? preset[k1] : (k2 ? preset[k2] : undefined);
    return pv !== undefined && pv !== null ? String(pv) : '';
  };

  const to = cleanStr(pStr('to'), 4) || '亲爱的你';
  const from = cleanStr(pStr('from'), 4) || '鲸落余想';
  const themeKey = THEMES[q.get('theme')] ? q.get('theme') : 'vermilion';
  const auto = q.get('auto') !== '0';
  const clean = q.get('clean') === '1';
  const hideCode = q.get('code') === '0';

  // 信笺正文：宣纸墨迹书写区固定 3~4 行最舒展（每行建议 8~12 字，上限 14 字）
  const defaultLines = [
    '把去年的遗憾留在昨夜，',
    '把新岁的心愿写进灯火。',
    '愿你眼里有光，心里有火，',
    '所行皆坦途，所遇皆温柔。',
  ];
  const normLines = (rawArr) => rawArr
    .map(s => cleanStr(s, 14))
    .filter(Boolean)
    .slice(0, 4);

  let lines = defaultLines;
  if (q.get('lines')) {
    const arr = normLines(q.get('lines').split('|'));
    if (arr.length) lines = arr;
  } else if (Array.isArray(preset.lines) && preset.lines.length) {
    const arr = normLines(preset.lines.map(String));
    if (arr.length) lines = arr;
  } else if (typeof preset.lines === 'string' && preset.lines.trim()) {
    const arr = normLines(preset.lines.split('|'));
    if (arr.length) lines = arr;
  } else if (q.get('blessing')) {
    const b = cleanStr(q.get('blessing'), 14);
    lines = normLines(['写给你的话：', b, '愿你新岁常安，万事可期。']);
    if (lines.length < 3) lines = defaultLines;
  }

  const blessing = cleanStr(pStr('blessing'), 12) || '见字如面，新岁平安';
  const sealText = cleanStr(pStr('seal', 'sealText'), 2) || '新岁';
  return { to, from, themeKey, theme: THEMES[themeKey], lines, blessing, sealText, auto, clean, hideCode };
}
