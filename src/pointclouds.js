// 形态点云图集生成（100% 原创数学建模）
// 核心设计：所有形态使用「确定性均匀铺点 + 低饱和高色纯度线性色」，杜绝随机重叠过曝白团与霓虹灯管感
import * as THREE from 'three';
// 纯粒子形态建模：不再依赖 3D 丝绸网格 peony_silk

export const SIM_W = 512;
export const SIM_H = 384;
export const SIM_N = SIM_W * SIM_H; // 196,608
export const STAGE_X = 1.45;       // 主视觉中心 X（给左栏代码让位）
export const LAMP_COUNT = 256;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function mix3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
// 由「期望屏幕像素直径(px)」与「视距(m)」换算 colB.a 倍率（fov=36°，与 particles_render.js 的 baseSize 公式严格对应）
const szFor = (px, dist) => (px * Math.max(2, dist)) / 15.30;

function sampleEnvColors(envCanvas) {
  const w = envCanvas.width, h = envCanvas.height;
  const ctx = envCanvas.getContext('2d');
  const data = ctx.getImageData(0, 0, w, h).data;
  return function sample(u, v) {
    const x = Math.min(w - 1, Math.max(0, Math.floor(u * w)));
    const y = Math.min(h - 1, Math.max(0, Math.floor((1 - v) * h)));
    const i = (y * w + x) * 4;
    return [Math.pow(data[i] / 255, 2.2), Math.pow(data[i + 1] / 255, 2.2), Math.pow(data[i + 2] / 255, 2.2)];
  };
}

export function sampleTextPoints(text, opts = {}) {
  const W = opts.w || 1600, H = opts.h || 700;
  const fontFamily = opts.font || 'SerifBlack';
  const weight = opts.weight || '900';
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const n = Array.from(text).length;
  let fontSize = opts.fontSize || (n <= 1 ? 540 : n === 2 ? 450 : n === 3 ? 350 : n === 4 ? 270 : 210);
  ctx.font = `${weight} ${fontSize}px ${fontFamily}, serif`;
  const tracking = opts.tracking != null ? opts.tracking : fontSize * 0.06;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${tracking}px`;
  const measured = ctx.measureText(text).width;
  const maxW = W * 0.92;
  if (measured > maxW) {
    fontSize *= maxW / measured;
    ctx.font = `${weight} ${fontSize}px ${fontFamily}, serif`;
  }
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2 + fontSize * 0.04);

  const img = ctx.getImageData(0, 0, W, H).data;
  const pts = [];
  const step = opts.step || 2;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      const a = img[(y * W + x) * 4];
      if (a > 128) {
        const rA = x + 2 < W ? img[(y * W + x + 2) * 4] : 0;
        const lA = x - 2 >= 0 ? img[(y * W + x - 2) * 4] : 0;
        const dA = y + 2 < H ? img[((y + 2) * W + x) * 4] : 0;
        const uA = y - 2 >= 0 ? img[((y - 2) * W + x) * 4] : 0;
        const isEdge = (rA < 100 || dA < 100 || lA < 100 || uA < 100) ? 1 : 0;
        pts.push([(x - W / 2) / H, (H / 2 - y) / H, isEdge]);
      }
    }
  }
  if (!pts.length) pts.push([0, 0, 0]);
  return { pts, aspect: W / H, fontSize };
}

export function buildTargetAtlases(cfg, envCanvas) {
  const theme = cfg.theme;
  const isRouge = cfg.themeKey === 'rouge';
  const isSilver = cfg.themeKey === 'silverblue';
  const posArr = new Float32Array(1024 * 1152 * 4);
  const colArr = new Float32Array(1024 * 1152 * 4);

  const rngSeed = mulberry32(20270101);
  const rand = new Float32Array(SIM_N * 6);
  for (let i = 0; i < SIM_N * 6; i++) rand[i] = rngSeed();

  function put(slot, i, px, py, pz, meta, cr, cg, cb, size) {
    const col = slot % 2;
    const row = Math.floor(slot / 2);
    const gx = col * SIM_W + (i % SIM_W);
    const gy = row * SIM_H + Math.floor(i / SIM_W);
    const idx = (gy * 1024 + gx) * 4;
    posArr[idx] = px; posArr[idx + 1] = py; posArr[idx + 2] = pz; posArr[idx + 3] = meta;
    colArr[idx] = cr; colArr[idx + 1] = cg; colArr[idx + 2] = cb; colArr[idx + 3] = size;
  }

  // ---------- 名字采样（逐像素 step:1） ----------
  const nChar = Array.from(cfg.to).length;
  const nameData = sampleTextPoints(cfg.to, { fontSize: nChar <= 2 ? 455 : nChar === 3 ? 350 : 275, step: 1 });
  const namePts = nameData.pts;
  let nMinX = Infinity, nMaxX = -Infinity, nMinY = Infinity, nMaxY = -Infinity;
  for (const p of namePts) { nMinX = Math.min(nMinX, p[0]); nMaxX = Math.max(nMaxX, p[0]); nMinY = Math.min(nMinY, p[1]); nMaxY = Math.max(nMaxY, p[1]); }
  const nameScale = Math.min(5.45 / Math.max(0.01, nMaxX - nMinX), 2.85 / Math.max(0.01, nMaxY - nMinY));
  const nameCx = (nMinX + nMaxX) * 0.5, nameCy = (nMinY + nMaxY) * 0.5;
  const NAME_CY = 1.08; // 主名略上移，下方留给细金诗句、右下留朱印

  // ---------- 2027 采样（逐像素 step:1） ----------
  const yearData = sampleTextPoints('2027', { font: 'SerifBlack', fontSize: 430, tracking: 26, step: 1 });
  const yearPts = yearData.pts;
  let yMinX = Infinity, yMaxX = -Infinity, yMinY = Infinity, yMaxY = -Infinity;
  for (const p of yearPts) { yMinX = Math.min(yMinX, p[0]); yMaxX = Math.max(yMaxX, p[0]); yMinY = Math.min(yMinY, p[1]); yMaxY = Math.max(yMaxY, p[1]); }
  const yearScale = Math.min(10.6 / Math.max(0.01, yMaxX - yMinX), 3.2 / Math.max(0.01, yMaxY - yMinY));
  const yearCx = (yMinX + yMaxX) * 0.5, yearCy = (yMinY + yMaxY) * 0.5;

  // ---------- 灯群参数（供 lanterns.js 使用：远景 960 盏微灯河 + 中景 26 盏立体灯） ----------
  const lampBase = new Float32Array(256 * 2 * 4);
  const lamps = [];
  const midLamps = [];
  const lRng = mulberry32(88001);
  // 远景灯：1350 盏孔明灯沿左右两条优美的「灯河长河」环抱升空（拱卫中央舞台，天顶留深不撒噪点）
  for (let i = 0; i < 1350; i++) {
    const s = Math.pow(i / 1349, 0.9);
    const branch = i % 2 === 0 ? -1 : 1;
    // 左河自左下蜿蜒升向左上远天，右河自右下蜿蜒升向右上远天，环抱中央留白
    const baseX = STAGE_X + branch * (25.5 - s * 6.0 + Math.sin(s * 5.2 + branch * 1.3) * 3.6);
    const baseY = -8.0 + s * 21.0 + Math.cos(s * 4.4 + branch) * 2.0;
    const x = baseX + gaussian(lRng) * 3.1;
    const y = baseY + gaussian(lRng) * 2.3;
    const z = -20 - lRng() * 62;
    lamps.push({ bx: x, by: y, bz: z, scale: 0.8 + lRng() * 0.7, riseSpeed: 0.72 + lRng() * 0.50, swayAmp: 0.35, swayFreq: 0.3 + lRng() * 0.3, delay: lRng() * 4.0, phase: lRng() * Math.PI * 2 });
  }
  for (let i = 0; i < lamps.length && i < 256; i++) {
    const L = lamps[i];
    const o0 = i * 4, o1 = (256 + i) * 4;
    lampBase[o0] = L.bx; lampBase[o0 + 1] = L.by; lampBase[o0 + 2] = L.bz; lampBase[o0 + 3] = L.phase;
    lampBase[o1] = L.riseSpeed; lampBase[o1 + 1] = L.swayAmp; lampBase[o1 + 2] = L.swayFreq; lampBase[o1 + 3] = L.delay;
  }
  // 中景立体灯（共享 3D 灯罩网格与材质，每盏都是真实灯笼轮廓，尺寸严格透视合理）
  for (let i = 0; i < 26; i++) {
    const s = i / 25;
    const side = i % 2 === 0 ? -1 : 1;
    // 分布在主灯两侧与后方中景，避开正中央名字/2027 与右侧信笺核心
    const bx = STAGE_X + side * (4.2 + lRng() * 9.0) + Math.sin(i * 2.7) * 1.8;
    const by = -5.2 + lRng() * 7.5;
    const bz = -6.0 - lRng() * 15.0;
    midLamps.push({
      bx, by, bz,
      scale: 0.42 + lRng() * 0.30, // 中景灯世界高度约 0.7~1.2m（主灯高 3.4m，层次悬殊拉开）
      riseSpeed: 0.26 + lRng() * 0.16,
      swayAmp: 0.22 + lRng() * 0.16,
      swayFreq: 0.4 + lRng() * 0.25,
      delay: s * 3.2 + lRng() * 1.4,
      phase: lRng() * Math.PI * 2,
    });
  }

  // 主题色微调（三套主题各自协调，默认朱焰流金）
  const goldDeep = isRouge ? [0.52, 0.14, 0.20] : isSilver ? [0.14, 0.30, 0.56] : [0.56, 0.24, 0.045];
  const goldMid  = isRouge ? [0.78, 0.28, 0.36] : isSilver ? [0.26, 0.50, 0.85] : [0.80, 0.42, 0.095];
  const goldBright = isRouge ? [1.10, 0.56, 0.62] : isSilver ? [0.52, 0.86, 1.25] : [1.08, 0.64, 0.20];
  const redDeep = isRouge ? [0.42, 0.03, 0.14] : isSilver ? [0.08, 0.16, 0.45] : [0.48, 0.03, 0.03];
  const redMid  = isRouge ? [0.76, 0.09, 0.30] : isSilver ? [0.14, 0.36, 0.88] : [0.70, 0.06, 0.04];

  // 由「期望屏幕像素直径(px)」与「视距(m)」换算 colB.a 倍率（fov=36°）
  // 名字与 2027 分开配色（2027 视距远、屏幕像素密，预除重叠倍数更高以保持浓郁金而非白炽）
  const nameDeep = isRouge ? [0.28, 0.05, 0.09] : isSilver ? [0.06, 0.17, 0.38] : [0.32, 0.130, 0.022];
  const nameMid  = isRouge ? [0.44, 0.09, 0.16] : isSilver ? [0.10, 0.26, 0.56] : [0.48, 0.220, 0.045];
  const nameEdge = isRouge ? [0.68, 0.22, 0.26] : isSilver ? [0.22, 0.44, 0.78] : [0.72, 0.360, 0.080];
  const yearDeep = isRouge ? [0.22, 0.04, 0.06] : isSilver ? [0.03, 0.07, 0.16] : [0.24, 0.11, 0.020];
  const yearMid  = isRouge ? [0.42, 0.09, 0.13] : isSilver ? [0.05, 0.12, 0.28] : [0.44, 0.21, 0.042];
  const yearEdge = isRouge ? [0.58, 0.15, 0.20] : isSilver ? [0.10, 0.22, 0.45] : [0.68, 0.34, 0.075];

  // =====================================================================
  // 预计算 Slot 2：恢复 v4_1 原版纯粒子重瓣金边牡丹（5 轮 46 片倒卵形宽瓣 + 黄金角螺旋 + 面积 CDF 低差异网格铺点 + 逐瓣 uEmb 绽放序）
  // 严格恢复 v4_1 用户认可的 46 瓣原版形态：外层 open=0.38 向外舒展平展、内层 open=1.26 抱合花心（open 为花轴夹角，越小越开）
  const LP_SPEC = [
    { n: 6,  root: 1.12, len: 3.08, w: 1.32, open: 0.38, cup: 0.30, curl: 0.42 },
    { n: 8,  root: 0.86, len: 2.86, w: 1.22, open: 0.58, cup: 0.40, curl: 0.33 },
    { n: 10, root: 0.62, len: 2.50, w: 1.10, open: 0.80, cup: 0.52, curl: 0.22 },
    { n: 12, root: 0.38, len: 2.04, w: 0.90, open: 1.04, cup: 0.64, curl: 0.12 },
    { n: 10, root: 0.16, len: 1.48, w: 0.62, open: 1.26, cup: 0.74, curl: 0.05 },
  ];
  const wProfOf = (u) => Math.pow(Math.max(0, Math.sin(Math.PI * 0.76 * u)), 0.48) * (1 - 0.52 * Math.pow(u, 16)) + 0.03;
  const petals = [];
  const pRng = mulberry32(314159);
  let pGlobal = 0;
  LP_SPEC.forEach((L, li) => {
    for (let k = 0; k < L.n; k++) {
      const theta = pGlobal * 2.39996323 + li * 0.45 + (pRng() - 0.5) * 0.09;
      const S = 64, cdf = new Float32Array(S + 1);
      for (let s = 1; s <= S; s++) {
        const um = (s - 0.5) / S;
        cdf[s] = cdf[s - 1] + wProfOf(um);
      }
      for (let s = 0; s <= S; s++) cdf[s] /= cdf[S];
      const thetaMid = theta; const centerWx = (L.root + L.len * 0.62 * Math.cos(L.open)) * Math.cos(thetaMid); const goldPet = Math.max(0, Math.min(1, (centerWx + 0.55 + (pRng() - 0.5) * 0.9) / 1.25)); petals.push({ L, li, lf: li / 4, theta, cdf, S, phase: pRng() * Math.PI * 2, wJit: 0.94 + pRng() * 0.12, tiltJit: (pRng() - 0.5) * 0.08, goldPet });
      pGlobal++;
    }
  });
  function invertCdf(cdf, S, x) {
    let lo = 0, hi = S;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cdf[m] < x) lo = m; else hi = m; }
    const f = (x - cdf[lo]) / Math.max(1e-6, cdf[hi] - cdf[lo]);
    return (lo + f) / S;
  }
  const flowerTilt = 0.64, cFT = Math.cos(flowerTilt), sFT = Math.sin(flowerTilt);
  function flowerToWorld(lx, ly, lz, theta) {
    const ct = Math.cos(theta), st = Math.sin(theta);
    const wx = lx * ct + lz * st;
    const wz = -lx * st + lz * ct;
    // 恢复 v4_1 原版配重与坐标（重心 -0.15），外层花瓣自然外翻层叠盛放
    const ry0 = ly - 0.15, rz0 = wz;
    return [STAGE_X + 0.2 + wx, 0.02 + (ry0 * cFT - rz0 * sFT), ry0 * sFT + rz0 * cFT];
  }

  // 盘金绣顺序：外层(li=0)到内层(li=4)，每层内按极角顺时针走针（uEmb 直接用于 uWeaveP 逐瓣绽放与金光点亮）
  const petOrderArr = new Array(petals.length);
  {
    const layers = new Map();
    petals.forEach((P, pi) => { if (!layers.has(P.li)) layers.set(P.li, []); layers.get(P.li).push({ pi, th: P.theta }); });
    let base = 0;
    [...layers.keys()].sort((a, b) => a - b).forEach(li => {
      const arr = layers.get(li).sort((a, b) => a.th - b.th);
      arr.forEach((it, rank) => { petOrderArr[it.pi] = base + rank; });
      base += arr.length;
    });
  }

  const slot2Data = new Float32Array(SIM_N * 8);
  const slot2Outer = new Float32Array(SIM_N).fill(0.5);
  {
    const N_STAMEN = 4400;
    const N_PET = SIM_N - N_STAMEN;
    const areas = petals.map(P => P.L.len * P.L.w * (1.0 + P.lf * 0.12));
    const totalArea = areas.reduce((a, b) => a + b, 0);
    const counts = areas.map(a => Math.max(400, Math.round(a / totalArea * N_PET)));
    counts[0] += N_PET - counts.reduce((a, b) => a + b, 0);

    let cursor = 0;
    const sRng = mulberry32(7777);
    const stamenRows = Math.ceil(N_STAMEN / 140);
    for (let i = 0; i < N_STAMEN; i++) {
      const sIdx = i % 140;
      const along = (Math.floor(i / 140) + 0.5) / stamenRows;
      const sa = sIdx * 2.39996323;
      const srBase = 0.05 + (sIdx % 7) * 0.014;
      const srTop = 0.46 + (sIdx % 13) * 0.034;
      const hTop = 1.42 + (sIdx % 9) * 0.036;
      const lx = srBase + (srTop - srBase) * along;
      const ly = 0.18 + hTop * along;
      const lz = (sRng() - 0.5) * 0.026;
      const wp = flowerToWorld(lx, ly, lz, sa);
      const isTip = along > 0.86;
      const c = isTip ? [0.92, 0.56, 0.14] : mix3([0.14, 0.05, 0.012], [0.52, 0.28, 0.06], along);
      const uEmb = 0.972 + 0.024 * along;
      const o = cursor * 8;
      slot2Outer[cursor] = 0.1;
      slot2Data[o] = wp[0]; slot2Data[o + 1] = wp[1]; slot2Data[o + 2] = wp[2]; slot2Data[o + 3] = uEmb;
      slot2Data[o + 4] = c[0]; slot2Data[o + 5] = c[1]; slot2Data[o + 6] = c[2]; slot2Data[o + 7] = szFor(isTip ? 1.9 : 1.6, 14.6);
      cursor++;
    }

    const rngF = mulberry32(424242);
    petals.forEach((P, pi) => {
      const cnt = counts[pi];
      const nu = Math.ceil(Math.sqrt(cnt * 1.35));
      const nv = Math.ceil(cnt / nu);
      for (let m = 0; m < cnt; m++) {
        const iu = m % nu, iv = Math.floor(m / nu);
        const su = clamp01((iu + 0.5 + (rngF() - 0.5) * 0.65) / nu);
        const u = Math.min(0.995, Math.max(0.008, invertCdf(P.cdf, P.S, su)));
        const v = Math.max(-0.985, Math.min(0.985, ((iv + 0.5 + (rngF() - 0.5) * 0.65) / nv) * 2 - 1));

        const { L } = P;
        const wHalf = L.w * P.wJit * wProfOf(u);
        const r = L.root + u * L.len * Math.cos(L.open);
        const y = u * L.len * Math.sin(L.open) + u * u * L.len * 0.05 + P.tiltJit * r;
        const lat = v * wHalf;
        const cupY = L.cup * v * v * wHalf * 0.85;
        const ruffleY = 0.042 * L.len * Math.sin(v * 8.5 + P.phase) * Math.pow(u, 2.4);
        const tipCurl = -Math.pow(u, 3.2) * L.len * L.curl * 0.42;
        const wp = flowerToWorld(r + tipCurl, y + cupY + ruffleY, lat, P.theta);

        let c, sizePx = 2.1;
        const edgeFactor = Math.max(0, Math.min(1, Math.max((u - 0.85) / 0.15, (Math.abs(v) - 0.84) / 0.16)));
        if (isSilver) {
          c = u < 0.3 ? mix3([0.04, 0.08, 0.26], [0.10, 0.30, 0.72], u / 0.3) : mix3([0.10, 0.30, 0.72], [0.24, 0.50, 0.85], (u - 0.3) / 0.7);
          c = mix3(c, [0.58, 0.80, 1.15], edgeFactor * 0.85);
        } else {
          // v4_1 验证纯正朱红基底，右侧按世界 X 轻柔染暖橘金（呼应左红右金，同时严格压低 G 防 Additive 泛粉）
          const isG = P.goldPet > 0.5;
          // 红瓣：正朱红丝绒（G 极低不泛粉）；金瓣：醇厚琥珀赤金（G 克制叠层不烧白）
          const baseDeep = isG ? [0.20, 0.068, 0.010] : [0.13, 0.003, 0.008];
          const midRed = isG ? [0.56 + P.lf * 0.06, 0.168 + P.lf * 0.020, 0.030] : [0.52 + P.lf * 0.08, 0.019 + P.lf * 0.006, 0.024];
          const tipRed = isG ? [0.74 + P.lf * 0.05, 0.265, 0.050] : [0.72 + P.lf * 0.06, 0.044, 0.032];
          c = u < 0.32 ? mix3(baseDeep, midRed, u / 0.32) : mix3(midRed, tipRed, (u - 0.32) / 0.68);
          const edgeC = isG ? [1.18, 0.74, 0.22] : [1.10, 0.60, 0.16];
          c = mix3(c, edgeC, edgeFactor * 0.88);
        }
        if (edgeFactor < 0.3 && rngF() > 0.99) { c = isSilver ? [0.7, 0.95, 1.3] : [1.15, 0.68, 0.20]; sizePx = 2.0; }
        const o = cursor * 8;
        slot2Outer[cursor] = 1 - P.lf;
        const qLocal = Math.min(0.999, Math.max(0, 0.22 + 0.78 * clamp01((u - 0.06) / 0.92) + v * 0.025));
        const uEmb = 0.045 + 0.925 * ((petOrderArr[pi] + qLocal) / (petals.length + 1.2));
        slot2Data[o] = wp[0]; slot2Data[o + 1] = wp[1]; slot2Data[o + 2] = wp[2]; slot2Data[o + 3] = uEmb;
        slot2Data[o + 4] = c[0]; slot2Data[o + 5] = c[1]; slot2Data[o + 6] = c[2]; slot2Data[o + 7] = szFor(sizePx, 14.6);
        cursor++;
      }
    });
  }

  // 主循环：写入 6 个 Slot 目标图集
  // =====================================================================
  // ---- 花落成字 Morton Z 序最优传输配对（1D monotone optimal transport）：
  // 花瓣粒子与名字笔画像素在同一世界参考系下按 Morton 空间填充码排序后顺序一一配对。
  // 保证：① 每个非空字像素分到的粒子数严格相等（绝无堆叠白球、绝无稀疏筛子）；② 空间保序对应（左花化左字，局部连续不横穿）！
  function morton2(px, py) {
    let ix = Math.max(0, Math.min(1023, Math.floor(px * 1024)));
    let iy = Math.max(0, Math.min(1023, Math.floor(py * 1024)));
    let z = 0;
    for (let bit = 0; bit < 10; bit++) {
      z |= ((ix >> bit) & 1) << (2 * bit);
      z |= ((iy >> bit) & 1) << (2 * bit + 1);
    }
    return z;
  }
  // 统一题名目标池：主名 + 上方题签 + 下方诗句 + 右下朱印（全部按 Morton 空间码与花瓣粒子一一配对，花落成字浑然一体）
  const N_NAME_LETTER = Math.floor(SIM_N * 0.92);
  const Q_MAIN = Math.floor(SIM_N * 0.745);
  const Q_TAG  = Math.floor(SIM_N * 0.050);
  const Q_POEM = Math.floor(SIM_N * 0.075);
  const Q_SEAL = N_NAME_LETTER - Q_MAIN - Q_TAG - Q_POEM;

  function mapCanvasPts(pts, cx, cy, targetW, targetH) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const sc = Math.min(targetW / Math.max(0.01, x1 - x0), targetH / Math.max(0.01, y1 - y0));
    const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5;
    return pts.map(p => [cx + (p[0] - mx) * sc, cy + (p[1] - my) * sc, p[2]]);
  }
  // 分层均匀抽取 N 个不重复点（不足时循环复用并加微 jitter 防叠亮）
  function pickEvenly(pts, N, rngF, jAmt = 0.004) {
    const out = [];
    const M = pts.length;
    const offset = rngF() * M;
    for (let k = 0; k < N; k++) {
      const idx = Math.floor((k + rngF()) / N * M) % M;
      const p = pts[Math.min(M - 1, Math.max(0, idx))];
      out.push([p[0] + (rngF() - 0.5) * jAmt, p[1] + (rngF() - 0.5) * jAmt, p[2] || 0]);
    }
    return out;
  }

  // 主名像素世界坐标（与 sampleTextPoints 的 x/W-H/2, (H/2-y)/H 坐标系严格一致）
  const mainRaw = [];
  for (const p of namePts) mainRaw.push([p[0], p[1], p[2]]);
  const mainWorld = mainRaw.map(p => [STAGE_X + 0.2 + (p[0] - nameCx) * nameScale, NAME_CY + (p[1] - nameCy) * nameScale, p[2]]);

  // 上方题签「新岁启封」
  const tagPts = sampleTextPoints('新岁启封', { font: '"LXGWKai", "KaiTi"', weight: '700', fontSize: 138, tracking: 22, w: 960, h: 240, step: 1 }).pts;
  const tagWorld = mapCanvasPts(tagPts, STAGE_X + 0.2, 3.02, 2.55, 0.50);

  // 下方诗句「岁岁常欢愉 年年皆胜意」（空格留白作断句，比逗号更清朗）
  const poemPts = sampleTextPoints('岁岁常欢愉  年年皆胜意', { font: '"LXGWKai", "KaiTi"', weight: '600', fontSize: 104, tracking: 14, w: 1900, h: 210, step: 1 }).pts;
  const poemWorld = mapCanvasPts(poemPts, STAGE_X + 0.2, -0.88, 5.65, 0.37);

  // 右下朱红姓名闲章「春信」（双线圆角朱框 + 竖排阳文春信）
  const sealPts = (() => {
    const c = document.createElement('canvas'); c.width = 180; c.height = 260;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, 180, 260);
    g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(14, 14, 152, 232);
    g.lineWidth = 3; g.strokeRect(27, 27, 126, 206);
    g.fillStyle = '#fff'; g.font = '700 92px "LXGWKai", "KaiTi", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('春', 90, 88); g.fillText('信', 90, 182);
    const data = g.getImageData(0, 0, 180, 260).data;
    const raw = [];
    for (let y = 0; y < 260; y += 1) {
      for (let x = 0; x < 180; x += 1) {
        if (data[(y * 180 + x) * 4] > 120) raw.push([(x - 90) / 260, (130 - y) / 260, 0]);
      }
    }
    const sc = 0.88 / 1.0;
    return raw.map(p => [STAGE_X + 3.62 + p[0] * sc * 1.05, -1.00 + p[1] * sc, 0]);
  })();

  const rngT = mulberry32(88421);
  const allTargets = [];
  function pushTargets(list, quota, colFn, szPx, dMin, dSpan) {
    const picked = pickEvenly(list, quota, rngT, 0.0035);
    for (let k = 0; k < picked.length; k++) {
      const p = picked[k];
      const c = colFn(p[2], rngT());
      allTargets.push({ wx: p[0], wy: p[1], cr: c[0], cg: c[1], cb: c[2], sz: szFor(szPx, 14.4), delayP: dMin + rngT() * dSpan, j: k });
    }
  }
  pushTargets(mainWorld, Q_MAIN, (edge, rr) => {
    const c = edge === 1 ? nameEdge : mix3(nameDeep, nameMid, clamp01(rr * 0.75 + 0.2));
    return rr > 0.9985 ? (isSilver ? [0.8, 1.1, 1.5] : [1.18, 0.78, 0.26]) : c;
  }, 1.38, 0.0, 0.22);
  pushTargets(tagWorld, Q_TAG, (edge, rr) => {
    const b = 1.08;
    const c = mix3(nameMid, nameEdge, 0.55);
    return [c[0] * b, c[1] * b, c[2] * b];
  }, 1.00, 0.20, 0.10);
  pushTargets(poemWorld, Q_POEM, (edge, rr) => {
    const b = 0.86;
    const c = mix3(nameDeep, nameMid, 0.78 + rr * 0.18);
    return [c[0] * b, c[1] * b, c[2] * b];
  }, 0.95, 0.24, 0.12);
  pushTargets(sealPts, Q_SEAL, (edge, rr) => [0.84 + rr * 0.16, 0.032 + rr * 0.012, 0.026], 1.06, 0.30, 0.14);

  const M_REF = 8.2, CX_W = STAGE_X + 0.2, CY_W = 1.0;
  for (const t of allTargets) {
    const mx = (t.wx - CX_W) / M_REF + 0.5, my = (t.wy - CY_W) / M_REF + 0.5;
    t.code = morton2(mx, my);
  }
  allTargets.sort((a, b) => (a.code - b.code) || (a.j - b.j));
  const M_LET = allTargets.length;
  const partOrder = new Array(N_NAME_LETTER);
  for (let i = 0; i < N_NAME_LETTER; i++) {
    const sx = slot2Data[i * 8], sy = slot2Data[i * 8 + 1];
    const mx = (sx - CX_W) / M_REF + 0.5, my = (sy - CY_W) / M_REF + 0.5;
    partOrder[i] = { i, code: morton2(mx, my) };
  }
  partOrder.sort((a, b) => (a.code - b.code) || (a.i - b.i));
  const rankOfPart = new Int32Array(SIM_N);
  for (let r = 0; r < N_NAME_LETTER; r++) rankOfPart[partOrder[r].i] = r;

  const slot1Rng = mulberry32(20271231);
  const N_NAME_RING = Math.floor(SIM_N * 0.035);
  for (let i = 0; i < SIM_N; i++) {
    const r0 = rand[i * 6], r1 = rand[i * 6 + 1], r2 = rand[i * 6 + 2], r3 = rand[i * 6 + 3], r4 = rand[i * 6 + 4], r5 = rand[i * 6 + 5];

    // ---- Slot 0：信封炸开的金朱火星壳（预除爆炸重叠，初段呈颗粒分明的火雨而非白饼） ----
    {
      const th = r2 * Math.PI * 2, ph = Math.acos(2 * r3 - 1);
      const rad = 0.85 + r4 * 1.65; // 紧凑火球壳（半径 0.85~2.5m），不再炸成满屏沙暴
      const px = STAGE_X + Math.sin(ph) * Math.cos(th) * rad * 1.38;
      const py = 0.2 + Math.cos(ph) * rad * 0.95;
      const pz = Math.sin(ph) * Math.sin(th) * rad * 0.78;
      let c;
      if (isSilver) c = r5 < 0.6 ? [0.12, 0.28, 0.60] : [0.24, 0.48, 0.85];
      else if (r5 < 0.58) c = mix3([0.26, 0.025, 0.018], [0.40, 0.065, 0.025], r0); // 朱砂火星
      else if (r5 < 0.975) c = mix3([0.28, 0.12, 0.028], [0.42, 0.20, 0.05], r0); // 暗琥珀金粉（预除叠层）
      else c = [1.25, 0.78, 0.24]; // 2.5% 精亮火星点睛
      put(0, i, px, py, pz, 0, c[0], c[1], c[2], szFor(1.75 + r3 * 0.9, 14.5));
    }

    // ---- Slot 1：哈勃式浑圆银心旋涡星系（36% 纯正高斯银心 + 44% 2主2次自然旋臂 + 20% 盘间星尘） ----
    {
      // 独立纯正 Box-Muller N(0,1) 随机序列（严格以 0 为中心连续对称，无中心空洞）
      const srng = slot1Rng;
      const gn = () => {
        const u = Math.max(1e-7, srng()), v = srng();
        return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
      };
      const kind = srng();
      let lx, ly, lz, cr;
      let isCore = false, isDiffuse = false, isMajor = true;
      if (kind < 0.36) {
        // 浑圆香槟银心核球：密度在中心最高、径向平滑衰减，在斜盘面上呈温润椭圆银心
        isCore = true;
        lx = gn() * 0.92; ly = gn() * 0.90; lz = gn() * 0.32;
        cr = Math.hypot(lx, ly) / 5.6;
      } else if (kind < 0.80) {
        // 主旋臂从银心内部 rad=0.75 自然长出、次臂不对称错开（破除镜像对称感，更像真实深空星系）
        const pick = srng();
        const armIdx = pick < 0.32 ? 0 : pick < 0.64 ? 1 : pick < 0.82 ? 2 : 3;
        isMajor = armIdx < 2;
        const armBase = isMajor ? (armIdx === 0 ? 0.0 : Math.PI) : (armIdx === 2 ? Math.PI * 0.41 : Math.PI * 1.19);
        const u = Math.pow(srng(), isMajor ? 1.35 : 1.45); // 内少外多，匹配圆环周长
        const rad = 0.75 + u * (isMajor ? 4.70 : 4.10);
        const angle = armBase + 0.42 + (rad - 0.75) * 0.72;
        const width = (0.22 + rad * 0.055) * (isMajor ? 1.0 : 0.88);
        const nx = -Math.sin(angle + Math.PI * 0.12), ny = Math.cos(angle + Math.PI * 0.12);
        const spread = gn() * width, radialJit = gn() * width * 0.65;
        lx = Math.cos(angle) * rad + nx * spread + Math.cos(angle) * radialJit;
        ly = Math.sin(angle) * rad + ny * spread + Math.sin(angle) * radialJit;
        lz = gn() * 0.05;
        cr = Math.hypot(lx, ly) / 5.6;
      } else {
        // 盘间弥散星尘（含中心盘底，连接核球与外盘的平滑光底）
        isDiffuse = true;
        const rad = 0.25 + Math.pow(srng(), 0.85) * 5.2, aa = srng() * Math.PI * 2;
        lx = Math.cos(aa) * rad; ly = Math.sin(aa) * rad; lz = gn() * 0.04;
        cr = rad / 5.6;
      }
      const tilt = 0.48;
      const gx = lx, gy = ly * Math.cos(tilt) + lz * Math.sin(tilt), gz = -ly * Math.sin(tilt) + lz * Math.cos(tilt);
      let c;
      if (isSilver) {
        c = isCore ? mix3([0.30, 0.48, 0.92], [0.56, 0.80, 1.25], Math.max(0, 1 - cr * 5)) : mix3([0.18, 0.42, 0.95], [0.06, 0.14, 0.42], clamp01(cr / 0.9));
      } else if (isRouge) {
        c = isCore ? [0.82, 0.46, 0.38] : mix3([0.80, 0.30, 0.18], [0.50, 0.08, 0.20], clamp01(cr / 0.8));
      } else {
        // 统一表面亮度剖面：按半径 R 从中心香槟暖金向外单调平滑过渡到绯红（内亮外暗，无亮环无暗核）
        const R = Math.hypot(lx, ly);
        if (R < 0.85) c = mix3([0.52, 0.33, 0.12], [0.58, 0.29, 0.085], clamp01(R / 0.85));
        else if (R < 2.3) c = mix3([0.58, 0.29, 0.085], [0.56, 0.13, 0.09], clamp01((R - 0.85) / 1.45));
        else if (R < 4.2) c = mix3([0.56, 0.13, 0.09], [0.48, 0.07, 0.12], clamp01((R - 2.3) / 1.9));
        else c = mix3([0.48, 0.07, 0.12], [0.38, 0.05, 0.12], clamp01((R - 4.2) / 1.6));
      }
      if (isDiffuse) c = [c[0] * 0.48, c[1] * 0.48, c[2] * 0.52];
      if (!isMajor && !isCore) c = [c[0] * 0.86, c[1] * 0.86, c[2] * 0.86]; // 次臂轻降亮自然陪衬
      // 冷暖对比：极少量青蓝年轻恒星点缀外旋臂，1.2% 暖金亮星点睛
      const spR = srng();
      if (spR > 0.988 && !isCore && !isDiffuse) c = [0.18, 0.50, 1.18];
      else if (spR < 0.012 && !isDiffuse) c = [1.05, 0.70, 0.28];
      const szPx = isCore ? 1.05 : (isDiffuse ? 0.90 : (1.10 + Math.pow(r4, 6) * 0.85));
      put(1, i, STAGE_X + 0.9 + gx, gy + 0.35, gz, 10, c[0], c[1], c[2], szFor(szPx, 18.5));
    }

    // ---- Slot 2：重瓣镶金牡丹（直接读预计算均匀曲面数据） ----
    {
      const o = i * 8;
      put(2, i, slot2Data[o], slot2Data[o + 1], slot2Data[o + 2], slot2Data[o + 3], slot2Data[o + 4], slot2Data[o + 5], slot2Data[o + 6], slot2Data[o + 7]);
    }

    // ---- Slot 3：金砂题名小笺（主名「小梁」+ 题签「新岁启封」+ 诗句「岁岁常欢愉 年年皆胜意」+ 朱印「春信」，丰富如一幅金粉书法小品） ----
    {
      const hPart = (1 - slot2Outer[i]) * 0.8 + r5 * 0.2;
      if (i < N_NAME_LETTER) {
        const rank = rankOfPart[i];
        const lp = allTargets[Math.min(M_LET - 1, Math.floor((rank + 0.5) * M_LET / N_NAME_LETTER))];
        // 保留少量花瓣先后秩序微调延迟（上限严格 < 0.52 以契合 sim.js 0.48s 飞行窗口）
        const delayP = Math.min(0.50, lp.delayP + hPart * 0.045);
        const px = lp.wx + (r2 - 0.5) * 0.0038;
        const py = lp.wy + (r3 - 0.5) * 0.0038;
        const pz = (r0 - 0.5) * 0.05;
        put(3, i, px, py, pz, delayP, lp.cr, lp.cg, lp.cb, lp.sz);
      } else if (i < N_NAME_LETTER + N_NAME_RING) {
        // 3.5% 题名周围贴身金雾微尘（拨沙时随之轻扬，静止时如薄雾浮金）
        const p = mainWorld[Math.floor(r0 * (mainWorld.length - 1))];
        const dx = gaussFrom(r1) * 0.32, dy = gaussFrom(r2) * 0.28, dz = gaussFrom(r3) * 0.18;
        const c = isSilver ? [0.16, 0.28, 0.50] : [0.18, 0.11, 0.032];
        put(3, i, p[0] + dx, p[1] + dy, -0.25 + dz, 0.08 + r5 * 0.22, c[0], c[1], c[2], szFor(1.05, 14.8));
      } else {
        // 其余少量金笺四周灵气微星（局限于题名框内，绝不漫天飞散）
        const px = STAGE_X + 0.2 + (r0 - 0.5) * 9.2;
        const py = 0.95 + (r1 - 0.5) * 5.0;
        const pz = -0.8 - r2 * 1.2;
        const c = isSilver ? [0.10, 0.18, 0.36] : [0.13, 0.08, 0.025];
        put(3, i, px, py, pz, 0.12 + r4 * 0.25, c[0], c[1], c[2], szFor(0.95, 14.6));
      }
    }

    // ---- Slot 4：名字化作「心愿灯焰」——金砂收拢成一盏玲珑的泪滴状金红灯焰（恰好悬于春信灯心之上，随后温柔吸入点亮） ----
    {
      const hNorm = r2; // 0~1 从灯焰底到尖
      const taper = Math.sin(Math.acos(1.0 - 2.0 * hNorm)); // 上尖下圆泪滴半径包络
      const rr = Math.pow(r0, 0.55) * taper * 0.78;
      const ang = r1 * Math.PI * 2 + hNorm * 5.2;
      const px = STAGE_X + 0.2 + Math.cos(ang) * rr;
      const py = 1.55 + (hNorm - 0.5) * 2.15 + (r5 - 0.5) * 0.18;
      const pz = -1.8 + Math.sin(ang) * rr * 0.85 + (r3 - 0.5) * 0.28;
      const c = r4 > 0.78 ? [0.85, 0.44, 0.11] : (r4 > 0.32 ? [0.50, 0.19, 0.035] : [0.42, 0.06, 0.025]);
      put(4, i, px, py, pz, 0.20, c[0], c[1], c[2], szFor(1.70, 15.8));
    }

    // ---- Slot 5：尾帧「灯下展信」氛围粒子（克制、空灵、绝不做白云海/金雪噪点；大散景交给独立柔光 Sprite） ----
    {
      const N_DUST5 = Math.floor(SIM_N * 0.045); // 仅 4.5% 作近景空气浮尘（稀疏温暖，不糊画面）
      const N_STAR5 = Math.floor(SIM_N * 0.955); // 其余 95.5% 化作极远深空极淡微星，自然融进夜空
      if (i < N_DUST5) {
        // 环绕灯与宣纸四周的温暖空气浮尘（稀疏分布，避开纸面正前方文字区）
        const side = r4 > 0.5 ? 1 : -1;
        const px = STAGE_X + (side > 0 ? (r0 * 8.0 - 0.5) : (-r0 * 8.0 - 3.5));
        const py = -4.2 + r1 * 9.6;
        const pz = -6.0 + r2 * 8.0;
        const dist = 15.5 - pz;
        const br = 0.35 + r4 * 0.45;
        const c = isSilver ? [0.10 * br, 0.20 * br, 0.36 * br] : [0.52 * br, 0.30 * br, 0.08 * br];
        put(5, i, px, py, pz, 14, c[0], c[1], c[2], szFor(1.1 + r3 * 0.8, dist));
      } else {
        // 极远景深空细星（低亮度小点，即使飞行途中也绝不聚成大光斑）
        const px = -80 + r0 * 160;
        const py = -22 + r1 * 72;
        const pz = -68 - r2 * 52;
        const dist = 30 - pz;
        const dim = 0.25 + r4 * 0.45;
        const c = isSilver
          ? [0.06 * dim, 0.11 * dim, 0.24 * dim]
          : (r3 > 0.4 ? [0.11 * dim, 0.065 * dim, 0.022 * dim] : [0.085 * dim, 0.04 * dim, 0.03 * dim]);
        put(5, i, px, py, pz, 0, c[0], c[1], c[2], szFor(1.2 + r3 * 0.6, 22));
      }
    }
  }

  function gaussFrom(r) {
    return Math.sqrt(-2 * Math.log(Math.max(1e-5, r))) * 0.7071 * (r > 0.5 ? 1 : -1);
  }

  const posTex = new THREE.DataTexture(posArr, 1024, 1152, THREE.RGBAFormat, THREE.FloatType);
  posTex.minFilter = THREE.NearestFilter;
  posTex.magFilter = THREE.NearestFilter;
  posTex.needsUpdate = true;

  const colTex = new THREE.DataTexture(colArr, 1024, 1152, THREE.RGBAFormat, THREE.FloatType);
  colTex.minFilter = THREE.NearestFilter;
  colTex.magFilter = THREE.NearestFilter;
  colTex.needsUpdate = true;

  const lampTex = new THREE.DataTexture(lampBase, 256, 2, THREE.RGBAFormat, THREE.FloatType);
  lampTex.minFilter = THREE.NearestFilter;
  lampTex.magFilter = THREE.NearestFilter;
  lampTex.needsUpdate = true;

  return { posTex, colTex, lampTex, lamps, midLamps, penPath: new Float32Array([STAGE_X + 0.2, 0.4, 0]) };
}

export function buildInitialSimData(randSeed = 12345) {
  const rng = mulberry32(randSeed);
  const pos0 = new Float32Array(SIM_N * 4);
  const vel0 = new Float32Array(SIM_N * 4);
  const randAttr = new Float32Array(SIM_N * 4);

  for (let i = 0; i < SIM_N; i++) {
    const r0 = rng(), r1 = rng(), r2 = rng(), r3 = rng();
    // pos0 收敛在火漆印中心半径 0.42m 小圆盘：火星真正从火漆点炸开，而非一出场就在 5m 矩形沙幕上
    const u = r0, v = r1;
    const ang = u * Math.PI * 2, rr0 = Math.sqrt(v) * 0.42;
    const ex = STAGE_X + Math.cos(ang) * rr0;
    const ey = 0.48 + Math.sin(ang) * rr0;
    const ez = 0.32 + (r2 - 0.5) * 0.10;
    pos0[i * 4] = ex; pos0[i * 4 + 1] = ey; pos0[i * 4 + 2] = ez; pos0[i * 4 + 3] = 1;

    const dx = ex - STAGE_X, dy = ey - 0.48;
    const len = Math.sqrt(dx * dx + dy * dy) + 0.08;
    const speed = 2.0 + Math.pow(rng(), 1.6) * 7.5;
    vel0[i * 4] = (dx / len) * speed + (rng() - 0.5) * 3.5;
    vel0[i * 4 + 1] = (dy / len) * speed * 0.9 + 1.0 + rng() * 2.5;
    vel0[i * 4 + 2] = (r3 - 0.5) * 7.0;
    vel0[i * 4 + 3] = 0;

    const ix = i % SIM_W, iy = Math.floor(i / SIM_W);
    randAttr[i * 4] = (ix + 0.5) / SIM_W;
    randAttr[i * 4 + 1] = (iy + 0.5) / SIM_H;
    randAttr[i * 4 + 2] = rng();
    randAttr[i * 4 + 3] = rng();
  }
  return { pos0, vel0, randAttr };
}
