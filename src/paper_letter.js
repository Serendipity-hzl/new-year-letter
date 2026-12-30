// 尾帧「灯下展信 · 墨迹显字」三维器物模块
// 构成：微弯随风起伏的 3D 宣纸 + 主灯点光透射光照 + 沿真实字形笔画书写的墨迹与笔尖星火 + 四步落印仪式 + 体积光桥与散景灯河
import * as THREE from 'three';
import { STAGE_X, mulberry32 } from './pointclouds.js';
import { TL } from './config.js';

const PW = 6.30; // 宣纸宽（世界米）
const PH = 4.65; // 宣纸高（世界米）
const TW = 1024, TH = 752; // 宣纸纹理像素尺寸（与 PW/PH 比例一致）

// 纸面弯曲函数（CPU 与 GLSL 严格一致，保证笔尖星火始终贴合起伏的纸面）
function bendZJS(x, y, t) {
  const w1 = Math.sin(x * 1.15 + t * 1.35) * 0.045;
  const w2 = Math.sin(y * 1.7 - t * 1.05) * 0.032;
  const arch = Math.sin((x / (PW * 0.5)) * 1.2) * 0.14;
  const corner = Math.pow(Math.abs(x) / (PW * 0.5), 3) * Math.pow(Math.abs(y) / (PH * 0.5), 2) * 0.22;
  return w1 + w2 + arch + corner;
}

function paperAlbedoCanvas() {
  const c = document.createElement('canvas');
  c.width = TW; c.height = TH;
  const g = c.getContext('2d');
  const rng = mulberry32(20270101);

  // 温润陈年仿古宣纸底（暖米黄而非冷白 A4，配烛光左暖右暗）
  const bg = g.createRadialGradient(TW * 0.32, TH * 0.40, 40, TW * 0.5, TH * 0.5, TW * 0.68);
  bg.addColorStop(0, '#ecd9b0');
  bg.addColorStop(0.62, '#e3cc9e');
  bg.addColorStop(1, '#cdb17d');
  g.fillStyle = bg;
  g.fillRect(0, 0, TW, TH);

  // 手工纸云絮与纤维肌理
  for (let i = 0; i < 90; i++) {
    const cx = rng() * TW, cy = rng() * TH, r = 30 + rng() * 95;
    const cg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    cg.addColorStop(0, `rgba(186,152,102,${0.012 + rng() * 0.016})`);
    cg.addColorStop(1, 'rgba(186,152,102,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 4200; i++) {
    const px = rng() * TW, py = rng() * TH, a = rng() * Math.PI * 2, len = 4 + rng() * 16;
    g.strokeStyle = rng() > 0.5 ? `rgba(255,250,236,${0.08 + rng() * 0.1})` : `rgba(150,118,72,${0.035 + rng() * 0.05})`;
    g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); g.stroke();
  }

  // 泥金双线内框（含蓄细金）
  g.strokeStyle = 'rgba(164, 116, 46, 0.58)';
  g.lineWidth = 2.2;
  g.strokeRect(40, 38, TW - 80, TH - 76);
  g.strokeStyle = 'rgba(164, 116, 46, 0.36)';
  g.lineWidth = 1.1;
  g.strokeRect(49, 47, TW - 98, TH - 94);

  // 四角细金回纹角花
  const cornerOrn = (cx, cy, sx, sy) => {
    g.save(); g.translate(cx, cy); g.scale(sx, sy);
    g.strokeStyle = 'rgba(164, 116, 46, 0.62)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, 28); g.lineTo(0, 0); g.lineTo(28, 0);
    g.moveTo(8, 28); g.lineTo(8, 8); g.lineTo(28, 8);
    g.moveTo(16, 28); g.lineTo(16, 16); g.lineTo(28, 16);
    g.stroke();
    g.restore();
  };
  cornerOrn(40, 38, 1, 1);
  cornerOrn(TW - 40, 38, -1, 1);
  cornerOrn(40, TH - 38, 1, -1);
  cornerOrn(TW - 40, TH - 38, -1, -1);

  return c;
}

function makeStampCanvas(text, fontPx, fontFam, fillStyle, maxW) {
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `${fontPx}px ${fontFam}`;
  if ('letterSpacing' in measure) measure.letterSpacing = `${Math.round(fontPx * 0.08)}px`;
  let scale = 1;
  let w = measure.measureText(text).width;
  if (maxW && w > maxW) { scale = maxW / w; fontPx = Math.floor(fontPx * scale); }
  const m2 = document.createElement('canvas').getContext('2d');
  m2.font = `${fontPx}px ${fontFam}`;
  if ('letterSpacing' in m2) m2.letterSpacing = `${Math.round(fontPx * 0.08)}px`;
  w = m2.measureText(text).width;

  const cw = Math.ceil(w + fontPx * 1.4);
  const ch = Math.ceil(fontPx * 1.55);
  const cc = document.createElement('canvas');
  cc.width = cw; cc.height = ch;
  const g = cc.getContext('2d');
  g.font = `${fontPx}px ${fontFam}`;
  if ('letterSpacing' in g) g.letterSpacing = `${Math.round(fontPx * 0.08)}px`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = fillStyle;
  g.fillText(text, cw * 0.5, ch * 0.52);
  return { cc, fontPx, w };
}

const rClipSafe = (fp) => Math.max(6, fp * 0.30);

function buildCharJob(text, fontPx, fontFam, fillStyle, cx, cy, align, t0, t1, maxW) {
  const { cc, fontPx: fp } = makeStampCanvas(text, fontPx, fontFam, fillStyle, maxW);
  let ox;
  if (align === 'center') ox = Math.round(cx - cc.width * 0.5);
  else if (align === 'right') ox = Math.round(cx - cc.width + fp * 0.52);
  else ox = Math.round(cx - fp * 0.52);
  const oy = Math.round(cy - cc.height * 0.5);

  // 从字形 alpha 像素提取笔画采样点，并用贪心最近邻连成连贯笔势路径
  const g = cc.getContext('2d');
  const data = g.getImageData(0, 0, cc.width, cc.height).data;
  const step = Math.max(4, Math.round(fp / 8.5));
  const rawPts = [];
  for (let y = 2; y < cc.height - 2; y += step) {
    for (let x = 2; x < cc.width - 2; x += step) {
      const a = data[(y * cc.width + x) * 4 + 3];
      if (a > 95) rawPts.push({ x, y });
    }
  }
  // 墨迹覆盖空洞补采：把未被网格扫到的细小标点/独立点（冒号、点号等）自动补进采样点
  {
    const cell = Math.max(4, rClipSafe(fp) * 0.85);
    const buckets = new Map();
    const keyOf = (gx, gy) => gx + ',' + gy;
    const addCover = (pt) => {
      const gx = Math.floor(pt.x / cell), gy = Math.floor(pt.y / cell);
      const k = keyOf(gx, gy);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(pt);
    };
    rawPts.forEach(addCover);
    const coverR2 = (rClipSafe(fp) * 0.78) ** 2;
    const hasNear = (x, y) => {
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const arr = buckets.get(keyOf(gx + dx, gy + dy));
        if (arr) for (const p of arr) { const ddx = p.x - x, ddy = p.y - y; if (ddx * ddx + ddy * ddy < coverR2) return true; }
      }
      return false;
    };
    const extras = [];
    for (let y = 2; y < cc.height - 2; y += 2) {
      for (let x = 2; x < cc.width - 2; x += 2) {
        if (data[(y * cc.width + x) * 4 + 3] > 85 && !hasNear(x, y)) {
          const pt = { x, y };
          extras.push(pt); addCover(pt);
        }
      }
    }
    for (const p of extras) rawPts.push(p);
  }
  const ordered = [];
  if (rawPts.length) {
    const used = new Uint8Array(rawPts.length);
    // 起点取最左上区域一点，模拟落笔起势
    let cur = 0, bestScore = Infinity;
    for (let i = 0; i < rawPts.length; i++) {
      const s = rawPts[i].x * 0.8 + rawPts[i].y * 1.2;
      if (s < bestScore) { bestScore = s; cur = i; }
    }
    for (let k = 0; k < rawPts.length; k++) {
      used[cur] = 1;
      ordered.push(rawPts[cur]);
      const cxp = rawPts[cur].x, cyp = rawPts[cur].y;
      let bi = -1, bd = Infinity;
      for (let j = 0; j < rawPts.length; j++) {
        if (used[j]) continue;
        const dx = rawPts[j].x - cxp, dy = rawPts[j].y - cyp;
        const d = dx * dx + dy * dy * 1.35; // 优先横向连贯书写，减少跨行乱跳
        if (d < bd) { bd = d; bi = j; }
      }
      if (bi < 0) break;
      cur = bi;
    }
  }

  // 构建增量裁剪圆盘 Path2D（坐标直接加上画布偏移 ox/oy，与 drawImage 目标位置严格同一坐标系！）
  const rClip = Math.max(6, fp * 0.30);
  const fullPaths = [];
  const CHUNK = 6;
  for (let i = 0; i < ordered.length; i += CHUNK) {
    const p2 = new Path2D();
    for (let j = i; j < Math.min(ordered.length, i + CHUNK); j++) {
      const px = ordered[j].x + ox, py = ordered[j].y + oy;
      p2.moveTo(px + rClip, py);
      p2.arc(px, py, rClip, 0, Math.PI * 2);
    }
    fullPaths.push(p2);
  }

  return { cc, ox, oy, pts: ordered, fp, t0, t1, fullPaths, CHUNK, drawnChunk: 0 };
}

function makeSealCanvas(sealText = '新岁') {
  const S = 160;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const rng = mulberry32(11223);
  // 朱砂印泥底（白文印：红底白字），做旧斑驳肌理
  g.fillStyle = '#c82719';
  g.beginPath();
  const R = 64, cx = S / 2, cy = S / 2;
  g.roundRect(cx - R, cy - R, R * 2, R * 2, 10);
  g.fill();
  // 去掉一些边缘噪点让印泥有手工石章残缺感
  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2, rr = R - rng() * 8;
    g.save(); g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0.8 + rng() * 2.4, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // 内部细白框
  g.strokeStyle = 'rgba(245, 232, 210, 0.88)';
  g.lineWidth = 3.2;
  g.strokeRect(cx - R + 11, cy - R + 11, (R - 11) * 2, (R - 11) * 2);
  // 竖排白文印文（支持 1~2 字自定义印章）
  const sChars = Array.from(String(sealText || '新岁')).slice(0, 2);
  g.fillStyle = '#f7ead2';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (sChars.length <= 1) {
    g.font = `400 72px LXGWKai, KaiTi, serif`;
    g.fillText(sChars[0] || '春', cx, cy + 3);
  } else {
    g.font = `400 56px LXGWKai, KaiTi, serif`;
    g.fillText(sChars[0], cx, cy - 30);
    g.fillText(sChars[1], cx, cy + 31);
  }
  // 印泥内部颗粒斑驳
  for (let i = 0; i < 650; i++) {
    g.fillStyle = `rgba(200,39,25,${rng() * 0.35})`;
    g.fillRect(cx - R + rng() * R * 2, cy - R + rng() * R * 2, 1.5, 1.5);
  }
  return c;
}

function makeGlowSpriteTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createPaperLetter(cfg) {
  const group = new THREE.Group();
  group.visible = false;

  // ---------- 1. 动态墨迹层与字符书写任务 ----------
  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = TW; inkCanvas.height = TH;
  const inkCtx = inkCanvas.getContext('2d');
  const inkTex = new THREE.CanvasTexture(inkCanvas);
  inkTex.colorSpace = THREE.SRGBColorSpace;
  inkTex.anisotropy = 8;
  inkTex.minFilter = THREE.LinearFilter;

  const paperTex = new THREE.CanvasTexture(paperAlbedoCanvas());
  paperTex.colorSpace = THREE.SRGBColorSpace;
  paperTex.anisotropy = 8;

  const jobs = [];
  const inkColor = '#2a1a11'; // 温润松烟墨（深褐黑）
  const goldInk = (() => {
    // 花体标题泥金渐变（在 makeStampCanvas 外用固定线性渐变）
    return null;
  })();
  // 花体 Happy New Year：整词连续书写，金箔渐变明亮饱满
  const [tT0, tT1] = TL.letterTitle;
  jobs.push(buildCharJob('Happy New Year', 108, 'GreatVibes, cursive', '#d4a038', TW * 0.5 + 10, 128, 'center', tT0, tT1, 760));
  {
    const j0 = jobs[0];
    const g0 = j0.cc.getContext('2d');
    g0.globalCompositeOperation = 'source-in';
    const lg = g0.createLinearGradient(0, 0, 0, j0.cc.height);
    lg.addColorStop(0, '#f3d07a'); lg.addColorStop(0.45, '#c88e28'); lg.addColorStop(1, '#996416');
    g0.fillStyle = lg; g0.fillRect(0, 0, j0.cc.width, j0.cc.height);
    g0.globalCompositeOperation = 'source-over';
  }

  jobs.push(buildCharJob(`致 ${cfg.to}：`, 44, 'LXGWKai, KaiTi, serif', inkColor, 168, 252, 'left', TL.letterTo[0], TL.letterTo[1], 760));

  const nLines = Math.max(1, Math.min(4, cfg.lines.length));
  const bodySpan = TL.letterBody[1] - TL.letterBody[0];
  const perLineSlot = bodySpan / nLines;
  // 按 1~4 行自适应行距与起点：正文宽度收至 500px 内，给右下角落款与印章留出独立空间，绝不挤碰
  const bodyY0 = nLines === 4 ? 324 : (nLines === 3 ? 342 : (nLines === 2 ? 372 : 394));
  const bodyStepY = nLines === 4 ? 70 : 82;
  cfg.lines.slice(0, 4).forEach((lineText, r) => {
    const y = bodyY0 + r * bodyStepY;
    const t0 = TL.letterBody[0] + r * perLineSlot;
    const t1 = t0 + perLineSlot * 0.94;
    jobs.push(buildCharJob(lineText, 43, 'LXGWKai, KaiTi, serif', inkColor, 168, y, 'left', t0, t1, 500));
  });

  // 落款以朱印中心 x=792 居中，无论 2 字或 4 字落款都整齐落在朱印正上方（长落款自动按 maxW 缩放不挤正文）
  jobs.push(buildCharJob(`${cfg.from} 敬上`, 35, 'LXGWKai, KaiTi, serif', inkColor, 792, 596, 'center', TL.letterSign[0], TL.letterSign[1], 232));

  let lastDrawnT = -1;
  let inkDirtyOutside = true; // 离开尾帧期间标记画布已失效，下次进入必须清空并重画
  function drawInkAt(t) {
    // 任意回跳 / 重播 / 离开尾帧后再次进入：只要任一 job 的已画进度超前于当前时刻，就彻底清空画布与各 job 游标
    let needReset = inkDirtyOutside || lastDrawnT < 0 || t < lastDrawnT - 1e-4;
    if (!needReset) {
      for (const j of jobs) {
        if (t < j.t0 && j.drawnChunk > 0) { needReset = true; break; }
      }
    }
    if (needReset) {
      inkCtx.clearRect(0, 0, TW, TH);
      for (const j of jobs) j.drawnChunk = 0;
      inkDirtyOutside = false;
      inkTex.needsUpdate = true;
    }
    let dirty = false;
    for (const j of jobs) {
      if (t < j.t0) continue; // 跳过尚未起笔的任务，继续检查后续任务（兼容行时间重叠与任意重播回跳）
      const p = Math.min(1, (t - j.t0) / Math.max(0.001, j.t1 - j.t0));
      const chunkDone = Math.floor(p * j.fullPaths.length + 1e-6);
      if (chunkDone > j.drawnChunk) {
        for (let c = j.drawnChunk; c < chunkDone; c++) {
          inkCtx.save();
          inkCtx.clip(j.fullPaths[c]);
          inkCtx.drawImage(j.cc, j.ox, j.oy);
          inkCtx.restore();
        }
        j.drawnChunk = chunkDone;
        dirty = true;
      }
      // 当 p===1 时确保最后不足一个 chunk 的尾巴也画完
      if (p >= 0.999 && j.drawnChunk === j.fullPaths.length) {
        // fullPaths 已按 CHUNK 切分，全部画完即完整
      }
    }
    if (dirty || t < lastDrawnT) inkTex.needsUpdate = true;
    lastDrawnT = t;
  }

  // 笔尖在 inkCanvas 坐标系中的连续插值位置（纯函数，支持任意时刻回溯）
  function penCanvasPosAt(t) {
    for (const j of jobs) {
      if (t >= j.t0 && t <= j.t1 && j.pts.length > 1) {
        const p = Math.min(0.9999, Math.max(0, (t - j.t0) / (j.t1 - j.t0)));
        const fIdx = p * (j.pts.length - 1);
        const i0 = Math.floor(fIdx), i1 = Math.min(j.pts.length - 1, i0 + 1);
        const f = fIdx - i0;
        const x = j.pts[i0].x + (j.pts[i1].x - j.pts[i0].x) * f + j.ox;
        const y = j.pts[i0].y + (j.pts[i1].y - j.pts[i0].y) * f + j.oy;
        return { x, y };
      }
    }
    return null;
  }

  // ---------- 2. 三维宣纸 Mesh ----------
  const paperGeo = new THREE.PlaneGeometry(PW, PH, 80, 60);
  const PAPER_VERT = `
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    void main() {
      vUv = uv;
      vec3 p = position;
      float w1 = sin(p.x * 1.15 + uTime * 1.35) * 0.045;
      float w2 = sin(p.y * 1.7 - uTime * 1.05) * 0.032;
      float arch = sin((p.x / ${(PW * 0.5).toFixed(3)}) * 1.2) * 0.14;
      float corner = pow(abs(p.x) / ${(PW * 0.5).toFixed(3)}, 3.0) * pow(abs(p.y) / ${(PH * 0.5).toFixed(3)}, 2.0) * 0.22;
      p.z += w1 + w2 + arch + corner;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const PAPER_FRAG = `
    uniform sampler2D uPaperTex;
    uniform sampler2D uInkTex;
    uniform float uTime;
    uniform vec3 uLampPos;
    uniform float uLampPower;
    uniform float uPaperFill;
    uniform float uReveal;
    varying vec2 vUv;
    varying vec3 vWorldPos;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      if (uReveal <= 0.001) discard;
      vec3 paper = texture2D(uPaperTex, vUv).rgb;
      vec4 ink = texture2D(uInkTex, vUv);
      vec3 albedo = mix(paper, ink.rgb, ink.a);

      // 由弯曲纸面导数实时计算真实法线（褶皱光影随风吹实时流动）
      vec3 N = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
      vec3 V = normalize(cameraPosition - vWorldPos);
      if (dot(N, V) < 0.0) N = -N;

      // 主灯笼暖色点光：近灯左侧受烛火暖金照耀、向右自然衰减入暖茶色夜影（绝不均匀惨白）
      vec3 Lvec = uLampPos - vWorldPos;
      float d = length(Lvec);
      vec3 L = Lvec / max(d, 0.001);
      float ndl = max(dot(N, L), 0.0);
      float cloud = 0.5 + 0.5 * sin(vUv.x * 37.0 + sin(vUv.y * 29.0) * 2.0) * cos(vUv.y * 31.0);
      float trans = pow(max(dot(-N, L), 0.0), 1.2) * (0.25 + 0.25 * cloud);
      float att = 1.0 / (1.0 + 0.115 * d * d);
      // 主灯笼暖色点光：近灯左侧受烛火暖金照耀、向右自然衰减入暖茶色夜影（绝不均匀惨白）
      // 竖屏下 uPaperFill>0 时平滑切换为柔和暖白灯色温，避免高亮度橙黄叠加把宣纸变成牛皮纸色（uPaperFill=0 与原式完全一致）
      vec3 lampTint = mix(vec3(1.24, 0.76, 0.34), vec3(1.10, 0.96, 0.80), uPaperFill);
      vec3 warmLight = lampTint * uLampPower * att * (0.24 + 1.10 * ndl + trans * 0.55) * 2.25;

      // 夜色冷环境光（未被灯照亮的右边缘带一丝幽蓝夜调，冷暖对比）
      vec3 ambient = vec3(0.072, 0.078, 0.118);
      vec3 col = albedo * (ambient + warmLight);
      col += albedo * uPaperFill * vec3(0.10, 0.095, 0.085); // 严格按 albedo 比例补底光，墨迹永远浓黑不浮白

      // 纸面细微厚度与古旧边缘晕影（让宣纸有实物纸的厚度与呼吸感，不像平面 UI）
      float edgeD = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      col *= 0.84 + 0.16 * smoothstep(0.0, 0.022, edgeD);

      // 灯下展信：整张宣纸在烛火暖光中由虚到实浮现，一道柔金暖光自左向右轻扫纸面（温润无痕、绝无孔洞或噪点）
      float paperA = smoothstep(0.0, 0.80, uReveal);
      float sweepPos = uReveal * 1.65 - 0.32;
      float sweepBand = exp(-pow((vUv.x - sweepPos) * 5.0, 2.0)) * (1.0 - smoothstep(0.78, 1.0, uReveal)) * smoothstep(0.0, 0.10, uReveal);
      col += vec3(0.58, 0.33, 0.09) * sweepBand * 0.28;
      col = mix(col * vec3(1.10, 0.90, 0.64) + vec3(0.035, 0.018, 0.004), col, smoothstep(0.08, 0.95, uReveal));

      float vig = smoothstep(0.0, 0.008, vUv.x) * smoothstep(1.0, 0.992, vUv.x) * smoothstep(0.0, 0.010, vUv.y) * smoothstep(1.0, 0.990, vUv.y);
      gl_FragColor = vec4(col, vig * paperA);
    }
  `;
  const paperMat = new THREE.ShaderMaterial({
    uniforms: {
      uPaperTex: { value: paperTex },
      uInkTex: { value: inkTex },
      uTime: { value: 0 },
      uLampPos: { value: new THREE.Vector3(STAGE_X - 3.05, 0.15, 2.6) },
      uLampPower: { value: 1.0 },
      uPaperFill: { value: 0 },
      uReveal: { value: 0 },
    },
    vertexShader: PAPER_VERT, fragmentShader: PAPER_FRAG,
    transparent: true, depthWrite: true, side: THREE.DoubleSide,
  });
  const paperMesh = new THREE.Mesh(paperGeo, paperMat);
  paperMesh.renderOrder = 20; // 先绘制宣纸本体，确保纸面印章/举印在其后叠加不被半透明宣纸盖住
  // 尾帧宣纸位置：画面右中，左边缘朝向主灯
  const PAPER_CENTER = new THREE.Vector3(STAGE_X + 2.32, 0.18, 0.9);
  const PORTRAIT_PAPER_CENTER = new THREE.Vector3(STAGE_X, -0.55, 1.8);
  paperMesh.position.copy(PAPER_CENTER);
  paperMesh.rotation.set(-0.055, 0.27, -0.018);
  group.add(paperMesh);

  // 辅助：由纸面像素坐标映射到世界坐标（贴合弯曲与模型变换）
  const tmpV = new THREE.Vector3();
  function canvasToWorld(cx, cy, t, lift = 0.05) {
    const lx = (cx / TW - 0.5) * PW;
    const ly = (0.5 - cy / TH) * PH;
    const lz = bendZJS(lx, ly, t) + lift;
    tmpV.set(lx, ly, lz);
    return paperMesh.localToWorld(tmpV.clone());
  }

  // ---------- 3. 笔尖星芒与闭式金色火星（零状态积累，任意跳帧完全一致） ----------
  const tipTex = makeGlowSpriteTexture([
    [0, 'rgba(255,250,226,1)'], [0.16, 'rgba(255,220,130,0.95)'], [0.42, 'rgba(255,160,50,0.36)'], [1, 'rgba(255,120,20,0)'],
  ]);
  const tipSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tipTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  tipSprite.scale.set(0.62, 0.62, 1);
  group.add(tipSprite);

  const N_SPARK = 460;
  const spPos = new Float32Array(N_SPARK * 3);
  const spAlpha = new Float32Array(N_SPARK);
  const spSize = new Float32Array(N_SPARK);
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute('aAlpha', new THREE.BufferAttribute(spAlpha, 1));
  spGeo.setAttribute('aSize', new THREE.BufferAttribute(spSize, 1));
  spGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(STAGE_X, 0, 0), 50);
  const spMat = new THREE.ShaderMaterial({
    uniforms: { uProjScale: { value: 900 } },
    vertexShader: `
      attribute float aAlpha;
      attribute float aSize;
      uniform float uProjScale;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uProjScale / max(0.5, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float d2 = dot(p, p);
        if (d2 > 1.0) discard;
        float glow = exp(-d2 * 3.8);
        gl_FragColor = vec4(vec3(1.55, 0.98, 0.34) * glow * vAlpha, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const sparkPoints = new THREE.Points(spGeo, spMat);
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);

  function updateSparks(t, projScale) {
    spMat.uniforms.uProjScale.value = projScale;
    const dtBack = 1 / 100; // 回溯 100Hz，覆盖 0.78 秒火星寿命
    let n = 0;
    for (let k = 0; k < N_SPARK * 2 && n < N_SPARK; k++) {
      const age = (k + 0.35 * Math.sin(k * 7.13)) * dtBack;
      if (age < 0 || age > 0.78) continue;
      const tk = t - age;
      const pen = penCanvasPosAt(tk);
      if (!pen) continue;
      // 确定性随机量
      const h1 = Math.sin(k * 12.9898 + 1.7) * 43758.5453; const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin(k * 78.233 + 4.2) * 12345.6789; const r2 = h2 - Math.floor(h2);
      const h3 = Math.sin(k * 39.425 + 9.1) * 24634.6345; const r3 = h3 - Math.floor(h3);
      const p0 = canvasToWorld(pen.x, pen.y, tk, 0.055);
      const vx = (r1 - 0.5) * 1.35, vy = (r2 - 0.15) * 1.55, vz = (r3 - 0.3) * 0.9;
      const drag = (1 - Math.exp(-age * 4.2)) / 4.2; // 空气阻力使火星轻盈漂浮减速
      spPos[n * 3] = p0.x + vx * drag;
      spPos[n * 3 + 1] = p0.y + vy * drag - age * age * 0.65;
      spPos[n * 3 + 2] = p0.z + vz * drag;
      spAlpha[n] = Math.pow(1 - age / 0.78, 1.6) * 0.95;
      spSize[n] = 0.016 + r2 * 0.024;
      n++;
    }
    // 额外叠加：落印时刻的金色星雾（sealAt 起 1.3 秒闭式扩散）
    const sAge = t - TL.sealAt;
    if (sAge >= 0 && sAge < 1.35 && n < N_SPARK) {
      for (let m = 0; m < 110 && n < N_SPARK; m++) {
        const u1 = Math.sin(m * 91.7) * 10000; const r1 = u1 - Math.floor(u1);
        const u2 = Math.sin(m * 37.3) * 10000; const r2 = u2 - Math.floor(u2);
        const a = r1 * Math.PI * 2, spd = 0.6 + r2 * 2.2;
        const sealLx = ((852) / TW - 0.5) * PW;
        const sealLy = (0.5 - (664) / TH) * PH;
        const baseW = paperMesh.localToWorld(new THREE.Vector3(sealLx, sealLy, bendZJS(sealLx, sealLy, t) + 0.06));
        spPos[n * 3] = baseW.x + Math.cos(a) * spd * sAge;
        spPos[n * 3 + 1] = baseW.y + Math.sin(a) * spd * sAge * 0.75 + sAge * 0.4;
        spPos[n * 3 + 2] = baseW.z + 0.12 + (r2 - 0.5) * 0.5 * sAge;
        spAlpha[n] = Math.pow(1 - sAge / 1.35, 2.0) * 0.85;
        spSize[n] = 0.02 + r1 * 0.026;
        n++;
      }
    }
    for (let i = n; i < N_SPARK; i++) { spAlpha[i] = 0; spSize[i] = 0; spPos[i * 3 + 1] = -999; }
    spGeo.attributes.position.needsUpdate = true;
    spGeo.attributes.aAlpha.needsUpdate = true;
    spGeo.attributes.aSize.needsUpdate = true;
  }

  // ---------- 4. 四步落印仪式：举印 → 落印 → 纸上留朱 → 提印消散 ----------
  const sealTex = new THREE.CanvasTexture(makeSealCanvas(cfg.sealText || '新岁'));
  sealTex.colorSpace = THREE.SRGBColorSpace;
  const sealOnPaper = new THREE.Mesh(
    new THREE.PlaneGeometry(0.60, 0.60),
    new THREE.MeshBasicMaterial({ map: sealTex, transparent: true, depthTest: false, depthWrite: false, opacity: 1 })
  );
  sealOnPaper.renderOrder = 21;
  group.add(sealOnPaper);

  const sealInHand = new THREE.Mesh(
    new THREE.PlaneGeometry(0.60, 0.60),
    new THREE.MeshBasicMaterial({ map: sealTex, transparent: true, depthTest: false, depthWrite: false, opacity: 0 })
  );
  sealInHand.renderOrder = 22;
  group.add(sealInHand);

  function placeOnPaper(mesh, cx, cy, t, lift) {
    const lx = (cx / TW - 0.5) * PW;
    const ly = (0.5 - cy / TH) * PH;
    const lz = bendZJS(lx, ly, t) + lift;
    mesh.position.set(lx, ly, lz);
    // 直接作为 paperMesh 局部子物体最稳：但放入 group 时用矩阵变换保持与纸同姿态
    mesh.quaternion.copy(paperMesh.quaternion);
    paperMesh.updateMatrixWorld();
    mesh.position.copy(paperMesh.localToWorld(new THREE.Vector3(lx, ly, lz)));
  }

  // ---------- 5. 体积光桥（主灯烛火 → 宣纸面的暖金光锥 + 丁达尔浮尘） ----------
  const beamGeo = new THREE.CylinderGeometry(0.26, 2.75, 1.0, 64, 1, true);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uAlpha;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(normalize(vNormalW), V));
        float soft = pow(ndv, 1.85); // 光柱中央厚、边缘薄
        float lenFade = smoothstep(0.0, 0.32, vUv.y) * (0.35 + 0.65 * vUv.y);
        float ray = 0.72 + 0.28 * sin(vUv.x * 50.265 + uTime * 0.25) * sin(vUv.x * 18.85 - uTime * 0.17);
        vec3 c = vec3(1.0, 0.66, 0.26);
        gl_FragColor = vec4(c * soft * lenFade * ray * uAlpha, 1.0);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  group.add(beamMesh);

  // 光桥里的浮游金尘（闭式正弦漂浮，纸显形后亮起）
  const N_MOTE = 150;
  const moteBase = new Float32Array(N_MOTE * 4);
  for (let i = 0; i < N_MOTE; i++) {
    moteBase[i * 4] = (Math.sin(i * 12.3) * 0.5 + 0.5);
    moteBase[i * 4 + 1] = (Math.sin(i * 45.6 + 1) * 0.5 + 0.5);
    moteBase[i * 4 + 2] = (Math.sin(i * 78.1 + 2) * 0.5 + 0.5);
    moteBase[i * 4 + 3] = (Math.sin(i * 93.7 + 3) * 0.5 + 0.5);
  }
  const motePos = new Float32Array(N_MOTE * 3);
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffd27a, size: 0.042, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, map: tipTex,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  group.add(motePoints);

  // ---------- 6. 远景「万家灯火」灯河（真实灯形小灯笼 + 大光圈前景散景光斑） ----------
  const farLanternGroup = new THREE.Group();
  const miniLampTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    // 外圈极柔暖晕
    const halo = g.createRadialGradient(64, 66, 4, 64, 66, 62);
    halo.addColorStop(0, 'rgba(255,175,80,0.55)');
    halo.addColorStop(0.42, 'rgba(255,110,32,0.18)');
    halo.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = halo; g.fillRect(0, 0, 128, 128);
    // 灯体（上圆下收的宫灯剪影 + 亮金烛心）
    g.fillStyle = '#ff9d3c';
    g.beginPath();
    g.moveTo(64, 44);
    g.bezierCurveTo(86, 44, 92, 60, 86, 80);
    g.quadraticCurveTo(76, 86, 64, 86);
    g.quadraticCurveTo(52, 86, 42, 80);
    g.bezierCurveTo(36, 60, 42, 44, 64, 44);
    g.fill();
    const core = g.createRadialGradient(64, 66, 2, 64, 66, 20);
    core.addColorStop(0, '#fff4cf'); core.addColorStop(1, 'rgba(255,210,120,0)');
    g.fillStyle = core; g.beginPath(); g.arc(64, 66, 20, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const riverItems = [];
  for (let i = 0; i < 36; i++) {
    const u1 = Math.sin(i * 17.31 + 0.4) * 10000; const r1 = u1 - Math.floor(u1);
    const u2 = Math.sin(i * 43.17 + 1.2) * 10000; const r2 = u2 - Math.floor(u2);
    const u3 = Math.sin(i * 29.71 + 2.5) * 10000; const r3 = u3 - Math.floor(u3);
    // 远岸水天相接处的虚焦灯火：随机错落散布在远方地平线，不拉斜线、不形成圆饼阵列
    const z = -46 - r3 * 38;
    const x = STAGE_X - 36 + r1 * 72;
    const y = -7.6 + r2 * 2.6;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: null, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const sc = 0.65 + r2 * 0.95;
    sp.scale.set(sc, sc, 1);
    sp.position.set(x, y, z);
    farLanternGroup.add(sp);
    riverItems.push({ sp, x, y, z, ph: r1 * 6.28, sc });
  }
  group.add(farLanternGroup);

  // 镜头大光圈前景散景光斑（极淡、远离文字核心，制造大光圈镜头景深）
  const bokehTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 126);
    gr.addColorStop(0, 'rgba(255,202,128,0.85)');
    gr.addColorStop(0.25, 'rgba(255,176,92,0.36)');
    gr.addColorStop(0.55, 'rgba(255,150,70,0.07)');
    gr.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  riverItems.forEach(it => { it.sp.material.map = bokehTex; it.sp.material.needsUpdate = true; });

  const fgBokeh = [];
  for (let i = 0; i < 9; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: bokehTex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0,
    }));
    group.add(sp);
    fgBokeh.push(sp);
  }

  // ---------- 每帧更新 ----------
  const tmpLampTarget = new THREE.Vector3();
  function update(t, lampFlamePos, lampGlow = 1.0, projScale = 900, portraitK = 0) {
    group.visible = t >= TL.finaleStart - 0.05;
    if (!group.visible) {
      lastDrawnT = -1;
      inkDirtyOutside = true; // 标记画布需要重置（不每帧重复上传纹理，下次可见时一次性清画布+清零游标+重画）
      return;
    }

    // 竖屏专属摆位（portraitK = 0 时严格保持横屏定稿位置与呼吸摆动）：信纸移至舞台正中并正面迎人
    const pk = Math.min(1, Math.max(0, portraitK || 0));
    paperMesh.position.lerpVectors(PAPER_CENTER, PORTRAIT_PAPER_CENTER, pk);
    paperMesh.rotation.z = (-0.018 + Math.sin(t * 0.72) * 0.012) * (1 - pk) + (-0.006 + Math.sin(t * 0.72) * 0.008) * pk;
    paperMesh.rotation.y = (0.27 + Math.sin(t * 0.48) * 0.012) * (1 - pk) + (0.035 + Math.sin(t * 0.48) * 0.01) * pk;
    paperMesh.rotation.x = -0.055 * (1 - pk) + (-0.035) * pk;
    paperMesh.updateMatrixWorld(true);

    paperMat.uniforms.uTime.value = t;
    // 竖屏（pk>0）纸面受光点插值到信纸左上方近处暖光位，还原「灯下宣纸」左上暖亮、右下柔茶的层次（横屏 pk=0 严格用真实火苗位置）
    if (lampFlamePos) {
      paperMat.uniforms.uLampPos.value.copy(lampFlamePos);
      if (pk > 0) {
        const warmPos = paperMesh.position.clone().add(new THREE.Vector3(-1.6, 2.1, 4.6));
        paperMat.uniforms.uLampPos.value.lerp(warmPos, pk);
      }
    }
    paperMat.uniforms.uPaperFill.value = pk;
    // 烛火呼吸微闪（确定性正弦）
    const flicker = 1.0 + 0.035 * Math.sin(t * 7.3) + 0.022 * Math.sin(t * 13.1);
    const ramp = Math.min(1, Math.max(0, (t - TL.paperReveal[0]) / 1.1));
    paperMat.uniforms.uLampPower.value = lampGlow * flicker * (0.25 + 0.75 * ramp);

    const revealP = Math.min(1, Math.max(0, (t - TL.paperReveal[0]) / (TL.paperReveal[1] - TL.paperReveal[0])));
    paperMat.uniforms.uReveal.value = revealP;

    // 墨迹与笔尖
    drawInkAt(t);
    const pen = penCanvasPosAt(t);
    if (pen && revealP > 0.8) {
      tipSprite.visible = true;
      tipSprite.position.copy(canvasToWorld(pen.x, pen.y, t, 0.09));
      const s = 0.54 + 0.08 * Math.sin(t * 38.0);
      tipSprite.scale.set(s, s, 1);
      tipSprite.material.opacity = 0.95;
    } else {
      tipSprite.visible = false;
    }
    updateSparks(t, projScale);

    // 印章（纸面留印 + 手中印章四步仪式）
    const sealX = 792, sealY = 658;
    sealOnPaper.visible = t >= TL.sealAt;
    if (sealOnPaper.visible) {
      placeOnPaper(sealOnPaper, sealX, sealY, t, 0.014);
    }
    const hStart = TL.sealAt - 0.42, hEnd = TL.sealAt + 0.34;
    if (t >= hStart && t <= hEnd) {
      sealInHand.visible = true;
      const localPos = new THREE.Vector3();
      if (t <= TL.sealAt) {
        // 从上方举印落下
        const u = (t - hStart) / (TL.sealAt - hStart);
        const e = u * u;
        localPos.set((sealX / TW - 0.5) * PW, (0.5 - sealY / TH) * PH, bendZJS((sealX / TW - 0.5) * PW, (0.5 - sealY / TH) * PH, t) + (1 - e) * 1.45 + 0.03);
        sealInHand.material.opacity = Math.min(1, u * 2.5);
        const sc = 1.22 - 0.22 * e;
        sealInHand.scale.setScalar(sc);
      } else {
        // 提印回弹抬起，纸上留朱
        const u = (t - TL.sealAt) / (hEnd - TL.sealAt);
        const e = 1 - Math.pow(1 - u, 2);
        localPos.set((sealX / TW - 0.5) * PW, (0.5 - sealY / TH) * PH, bendZJS((sealX / TW - 0.5) * PW, (0.5 - sealY / TH) * PH, t) + 0.03 + e * 1.15);
        sealInHand.material.opacity = 1 - u;
        sealInHand.scale.setScalar(1.0 + u * 0.14);
      }
      sealInHand.quaternion.copy(paperMesh.quaternion);
      sealInHand.position.copy(paperMesh.localToWorld(localPos));
    } else {
      sealInHand.visible = false;
    }

    // 体积光桥（灯口 → 宣纸左上受光区）
    tmpLampTarget.copy(paperMesh.position).add(new THREE.Vector3(-0.7 * (1 - 0.85 * pk), 0.35, 0.1));
    const lp = lampFlamePos || new THREE.Vector3(STAGE_X - 3.05, 0.15, 2.6);
    const dir = tmpLampTarget.clone().sub(lp);
    const distL = dir.length();
    dir.normalize();
    beamMesh.position.copy(lp).addScaledVector(dir, distL * 0.5);
    beamMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    beamMesh.scale.set(1.0, distL, 1.0);
    const beamA = Math.min(1, Math.max(0, (t - TL.paperReveal[0] + 0.25) / 1.25));
    beamMat.uniforms.uTime.value = t;
    beamMat.uniforms.uAlpha.value = beamA * 0.072 * flicker * lampGlow;

    // 光桥浮尘
    moteMat.opacity = beamA * 0.55;
    for (let i = 0; i < N_MOTE; i++) {
      const s = moteBase[i * 4]; // 沿光轴比例 0(灯)→1(纸)
      const r = (0.15 + s * 1.9) * Math.sqrt(moteBase[i * 4 + 1]);
      const a = moteBase[i * 4 + 2] * Math.PI * 2 + t * 0.18;
      const px = lp.x + dir.x * distL * s + Math.cos(a) * r * 0.6 + Math.sin(t * 0.6 + i) * 0.06;
      const py = lp.y + dir.y * distL * s + Math.sin(a) * r * 0.45 + Math.cos(t * 0.5 + i * 1.3) * 0.08;
      const pz = lp.z + dir.z * distL * s + Math.sin(a) * r * 0.5;
      motePos[i * 3] = px; motePos[i * 3 + 1] = py; motePos[i * 3 + 2] = pz;
    }
    moteGeo.attributes.position.needsUpdate = true;

    // 远景水岸灯火余晖（极柔极淡，只作镜头景深陪衬，绝不抢宣纸与灯火主体）
    const riverFade = Math.min(1, Math.max(0, (t - TL.finaleStart) / 1.6));
    for (const it of riverItems) {
      it.sp.position.x = it.x + Math.sin(t * 0.28 + it.ph) * 0.45;
      it.sp.position.y = it.y + Math.sin(t * 0.36 + it.ph * 1.7) * 0.25;
      it.sp.material.opacity = 0; // 由 riverNight 的真实江面与河灯承接，隐藏旧远岸散点避免重复
    }

    // 前景虚化 bokeh（画框左右边缘轻缓飘过的极淡暖光斑，仅作镜头景深点缀，绝不遮字不叠白）
    for (let i = 0; i < fgBokeh.length; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const bx = STAGE_X + side * (4.3 + (i % 3) * 1.05) + Math.sin(t * 0.22 + i * 2.1) * 0.45;
      const by = -2.4 + (i % 4) * 1.45 + Math.cos(t * 0.27 + i) * 0.35;
      fgBokeh[i].position.set(bx, by, 9.6 - (i % 3) * 0.6);
      const sc = 0.95 + (i % 3) * 0.45;
      fgBokeh[i].scale.set(sc, sc, 1);
      fgBokeh[i].material.opacity = riverFade * 0.075;
    }
  }

  return { group, update };
}
