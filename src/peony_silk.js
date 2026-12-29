// =====================================================================
// peony_silk.js —— 高定「盘金绣」丝绸重瓣牡丹（3D 曲面绸缎 + 连续金丝线稿 + 喷泉金蕊）
// 几何、粒子 Slot 2 与针尖路径共享同一套数学函数，保证针尖走到哪里，红绒就织到哪里。
// =====================================================================
import * as THREE from 'three';

export const STAGE_X_SILK = 1.45;
const FLOWER_C = new THREE.Vector3(STAGE_X_SILK + 0.30, 0.12, 0.0);
const FLOWER_SCALE = 0.90;
export const N_COLS = 24; // 刺绣排针列数（24 细列蛇形往返刺绣，红绒随针尖细腻生长）；线稿视觉金线独立用 7 根主脉
const FILL_COLS = 24;
const VIS_COLS = 7.0;
const PET_PROGRESS = 0.972; // 花瓣占 weaveP 的 [0, 0.972]，[0.972, 1] 为花蕊收尾

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 7)) >>> 0) / 4294967296;
  };
}

// 花冠局部三维点 -> 世界坐标（正偏俯视微仰角盛放 TILT=1.15rad，圆润雍容花球，不翻背不歪倒）
const TILT = 1.15, cT = Math.cos(TILT), sT = Math.sin(TILT);
const ROLL = -0.12, cR = Math.cos(ROLL), sR = Math.sin(ROLL);
const YAW = -0.10, cY = Math.cos(YAW), sY = Math.sin(YAW);

export function local3ToWorld(x, y, z, out) {
  // 1) 绕 X 倾侧：花冠轴 +Y 转为朝镜头偏上仰起
  const x1 = x, y1 = y * cT - z * sT, z1 = y * sT + z * cT;
  // 2) 绕 Z 微滚：花冠顶部略向右倾，破对称
  const x2 = x1 * cR - y1 * sR, y2 = x1 * sR + y1 * cR, z2 = z1;
  // 3) 绕 Y 微偏
  const x3 = x2 * cY + z2 * sY, z3 = -x2 * sY + z2 * cY;
  out = out || [0, 0, 0];
  out[0] = FLOWER_C.x + x3 * FLOWER_SCALE;
  out[1] = FLOWER_C.y + y2 * FLOWER_SCALE;
  out[2] = FLOWER_C.z + z3 * FLOWER_SCALE;
  return out;
}

// 花瓣参数规格：5 层 62 片重瓣牡丹（肥厚宽圆、外圈翻卷舒展、内圈层叠抱合）
const LP_SPEC = [
  { n: 6,  root: 1.00, len: 2.96, w: 2.42, open: 0.30, cup: 0.28, tipR: 0.30, tipDrop: 0.56, ruf: 0.080, tw: 0.18 },
  { n: 8,  root: 0.80, len: 2.70, w: 2.22, open: 0.48, cup: 0.36, tipR: 0.16, tipDrop: 0.36, ruf: 0.084, tw: 0.22 },
  { n: 10, root: 0.58, len: 2.36, w: 1.92, open: 0.68, cup: 0.44, tipR: 0.04, tipDrop: 0.14, ruf: 0.084, tw: 0.26 },
  { n: 13, root: 0.36, len: 1.96, w: 1.56, open: 0.88, cup: 0.52, tipR: -0.08, tipDrop: -0.04, ruf: 0.076, tw: 0.30 },
  { n: 13, root: 0.18, len: 1.45, w: 1.22, open: 1.02, cup: 0.58, tipR: -0.12, tipDrop: -0.10, ruf: 0.062, tw: 0.32 },
];

// 圆润倒卵扇形瓣廓（配椭圆横向收圆，顶端为饱满圆弧，绝非矩形或尖角）
function wProf(u) {
  const base = 0.16 + 1.22 * u - 0.42 * u * u;
  const tipRound = 1 - 0.12 * Math.pow(Math.max(0, (u - 0.84) / 0.16), 2);
  return base * tipRound;
}

export function petalLocalPointArr(P, u, v, out) {
  const L = P.L;
  const lenEff = L.len * P.lenJit;
  const wHalf = 0.5 * L.w * P.wJit * wProf(u);
  const openEff = P.openEff;
  // 椭圆横向收圆：瓣缘两侧 v→±1 时径向伸出长度内收 34%，使 u=1 顶端呈饱满椭圆弧
  const v2 = v * v;
  const latShrink = 1 - 0.34 * v2 * Math.pow(u, 0.75);
  let r = L.root + u * lenEff * Math.cos(openEff) * latShrink + L.tipR * Math.pow(u, 3.0) * (1 - 0.34 * v2);
  let y = u * lenEff * Math.sin(openEff) + L.cup * P.cupJit * v2 * wHalf * 0.92 - L.tipDrop * Math.pow(u, 3.2);
  // 低频木耳边大圆弧 + 瓣尖独立内扣/外翻（curl>0 内扣抱心，curl<0 外翻露背，打破同心圆盘感）
  const wave = Math.sin(v * P.rufFreq + P.phase);
  const ruffle = L.ruf * lenEff * wave * Math.pow(u, 2.1) * (0.22 + 0.78 * Math.abs(v));
  const notch = 0.010 * lenEff * Math.sin(v * Math.PI * 1.3 + P.phase) * Math.pow(u, 6.0);
  r += notch;
  y += ruffle + P.curl * Math.pow(u, 2.6) * lenEff * 0.52;
  // 3D 扇面放射细褶皱：瓣面内部饱满折痕，外圈瓣缘收口恢复圆润（线稿外轮廓绝无锯齿毛边）
  const tF = Math.min(1, Math.max(0, (u - 0.14) / 0.42));
  const sF = tF * tF * (3 - 2 * tF);
  const foldEnv = sF * (1 - 0.90 * Math.pow(Math.max(0, (u - 0.66) / 0.34), 2));
  const foldAmp = 0.044 * lenEff * foldEnv * (0.50 + 0.50 * Math.abs(v));
  const fold = foldAmp * (0.64 * Math.sin(v * 22.0 + P.foldPh) + 0.36 * Math.sin(v * 34.0 - P.phase * 2.1 + u * 2.0));
  y += fold;
  r += fold * 0.20;
  const lat = v * wHalf;
  const twistY = P.twist * v * wHalf * (0.35 + 0.65 * u);
  y += twistY;
  const thetaEff = P.theta + P.bend * Math.pow(u, 1.25);
  const lx = r * Math.cos(thetaEff) + lat * Math.sin(thetaEff);
  const lz = -r * Math.sin(thetaEff) + lat * Math.cos(thetaEff);
  return local3ToWorld(lx, y, lz, out);
}

// 由 (花瓣, u, v) 得到略朝镜头浮起的针尖落点（绣在绒面上方一点点）
export function stitchWorldOf(P, u, v) {
  const p = petalLocalPointArr(P, u, v, [0, 0, 0]);
  p[1] += 0.028; p[2] += 0.085;
  return p;
}

let _geoCache = null;
export function getPeonySpec() {
  if (_geoCache) return _geoCache;
  const rng = mulberry(20270101);
  const petals = [];
  let g = 0;
  LP_SPEC.forEach((L, li) => {
    for (let k = 0; k < L.n; k++) {
      // 每层均匀环绕 360°，层间用黄金角错缝砌合（上瓣缝落在下瓣面上，360° 饱满圆润无空缺无堆积）
      const theta = (k / L.n) * Math.PI * 2 + li * 2.39996 + (rng() - 0.5) * 0.34;
      petals.push({
        L, li, pi: g, theta,
        wJit: 0.90 + rng() * 0.20,
        lenJit: 0.88 + rng() * 0.24,
        cupJit: 0.85 + rng() * 0.30,
        openEff: L.open * (0.84 + rng() * 0.32),
        phase: rng() * Math.PI * 2,
        foldPh: rng() * Math.PI * 2,
        rufFreq: Math.PI * (0.95 + rng() * 0.35),
        twist: (rng() - 0.5) * 2 * (L.tw * 1.45),
        curl: li === 0 ? (-0.26 + rng() * 0.28) : (li === 1 ? (-0.12 + rng() * 0.30) : (0.02 + rng() * 0.26)),
        bend: (rng() - 0.5) * 0.22,
        aoMul: [1.08, 1.00, 0.90, 0.80, 0.71][li] * (0.95 + rng() * 0.10),
        tintJit: (rng() - 0.5) * 0.14,
      });
      g++;
    }
  });
  const N_PET = petals.length;
  // 沿「左下→右上柔和斜弧波前」运针（不再是笔直竖切线，像绣娘顺花势推针）
  const order = petals.map((P, idx) => {
    const mid = petalLocalPointArr(P, 0.55, 0, [0, 0, 0]);
    return { idx, key: mid[0] * 8.0 + mid[1] * 2.6 + Math.sin(mid[1] * 1.25) * 0.9 - P.li * 0.35 };
  });
  order.sort((a, b) => a.key - b.key);
  const petalsByOrder = order.map(o => petals[o.idx]);
  const petOrderArr = new Array(N_PET);
  petals.forEach((P) => { petOrderArr[P.pi] = 0; });
  petalsByOrder.forEach((P, rank) => { petOrderArr[P.pi] = rank; });

  petalsByOrder.forEach((P, rank) => {
    P.rank = rank;
    P.petU0 = PET_PROGRESS * (rank / N_PET);
    P.petU1 = PET_PROGRESS * ((rank + 1) / N_PET);
    P.petSpan = P.petU1 - P.petU0;
  });

  // 针尖路径：在单瓣内严格按「第 ci 列、高度 u」推进（ci = floor(q*N_COLS)，uu = q*N_COLS - ci），
  // 与片元 fragEmb = petU0 + petSpan * (ci + u)/N_COLS 严格互为反函数！
  const N_PATH = 9000;
  const penPath = new Float32Array(N_PATH * 3);
  for (let i = 0; i < N_PATH; i++) {
    const p = i / (N_PATH - 1);
    let out;
    if (p <= PET_PROGRESS) {
      const qAll = (p / PET_PROGRESS) * N_PET;
      const rank = Math.min(N_PET - 1, Math.floor(qAll));
      const q = Math.min(0.99995, qAll - rank);
      const P = petalsByOrder[rank];
      const fC = q * FILL_COLS;
      const ci = Math.min(FILL_COLS - 1, Math.floor(fC));
      const fIn = fC - ci;
      // 蛇形往返：偶数列 u 从 0→1，奇数列 u 从 1→0（绣娘真实排针法，列间零跨瓣跳线）
      const uu = Math.min(0.995, Math.max(0.005, (ci % 2 === 0) ? fIn : (1 - fIn)));
      const vCol = -0.88 + 1.76 * ((ci + 0.5) / FILL_COLS);
      out = stitchWorldOf(P, uu, vCol);
    } else {
      // 花蕊吐蕊螺旋点金收锋
      const s = (p - PET_PROGRESS) / (1 - PET_PROGRESS);
      const a = s * Math.PI * 4.0;
      const rad = 0.62 * (1 - s * 0.92);
      const lx = Math.cos(a) * rad, lz = Math.sin(a) * rad;
      out = local3ToWorld(lx, 0.85 + s * 0.55, lz, [0, 0, 0]);
      out[2] += 0.15;
    }
    penPath[i * 3] = out[0]; penPath[i * 3 + 1] = out[1]; penPath[i * 3 + 2] = out[2];
  }
  // 轻平滑仅作用于连接段（少量 2 次，保持列内直线 crisp）
  for (let pass = 0; pass < 2; pass++) {
    const cp = penPath.slice();
    for (let i = 1, n = N_PATH - 1; i < n; i++) {
      penPath[i * 3] = (cp[(i - 1) * 3] + cp[i * 3] * 2 + cp[(i + 1) * 3]) * 0.25;
      penPath[i * 3 + 1] = (cp[(i - 1) * 3 + 1] + cp[i * 3 + 1] * 2 + cp[(i + 1) * 3 + 1]) * 0.25;
      penPath[i * 3 + 2] = (cp[(i - 1) * 3 + 2] + cp[i * 3 + 2] * 2 + cp[(i + 1) * 3 + 2]) * 0.25;
    }
  }

  _geoCache = { petals, petalsByOrder, petOrderArr, N_PET, penPath, N_PATH, PET_PROGRESS };
  return _geoCache;
}

// =====================================================================
// 丝绸盘金绣片元与顶点 Shader（线性色空间输出，交由 OutputPass 做 ACES）
// =====================================================================
const PETAL_VERT = `
  attribute vec2 aUV;
  attribute float aAO;
  varying vec2 vUV;
  varying vec3 vNormalW;
  varying vec3 vWorldP;
  varying float vAO;
  void main() {
    vUV = aUV;
    vAO = aAO;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldP = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PETAL_FRAG = `
  precision highp float;
  uniform float uWeaveP;
  uniform float uPetU0;
  uniform float uPetSpan;
  uniform float uLineReveal;
  uniform float uDissolve;
  uniform float uOuterOrder;
  uniform float uTime;
  uniform float uAO;
  uniform float uTintJit;
  uniform float uFixedRed;
uniform float uLayerMode; // 0 = 不透明红丝绒层；1 = 连续 Alpha 描金绡纱层（零噪点）
uniform float uRootSkip; // 飘落花瓣用：=1 时整片始终红绒
  uniform float uStamenGlow;
  varying vec2 vUV;
  varying vec3 vNormalW;
  varying vec3 vWorldP;
  varying float vAO;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    float u = vUV.x;
    float v = vUV.y;
    float aaV = max(fwidth(v), 0.0015);

    // 刺绣排针进度（24 细列蛇形，与 penPath 严格互逆）
    float fColF = (v + 0.88) / 1.76 * ${FILL_COLS.toFixed(1)};
    float ciF = clamp(floor(fColF), 0.0, ${(FILL_COLS - 1).toFixed(1)});
    float uClamped = clamp(u, 0.0, 1.0);
    float uEmbP = mod(ciF, 2.0) < 0.5 ? uClamped : (1.0 - uClamped);
    float fragEmb = uPetU0 + uPetSpan * ((ciF + uEmbP) / ${FILL_COLS.toFixed(1)});
    float isRed = uFixedRed > 0.5 ? 1.0 : smoothstep(fragEmb - 0.00032, fragEmb + 0.00012, uWeaveP);

    // 线稿视觉金线（独立 7 根主脉，与刺绣列数解耦，线稿疏朗而刺绣细腻）
    float colF = (v + 0.88) / 1.76 * ${VIS_COLS.toFixed(1)};
    float ci = clamp(floor(colF), 0.0, ${(VIS_COLS - 1).toFixed(1)});
    float dCol = abs(colF - (ci + 0.5)) / ${VIS_COLS.toFixed(1)} * 1.76;
    float pitchPx = (1.76 / ${VIS_COLS.toFixed(1)}) / aaV;
    float rootThin = mix(0.45, 1.0, smoothstep(0.05, 0.30, u));
    float wThread = min(0.034, aaV * 0.60 * rootThin);
    wThread = max(wThread, 0.0006);
    float wire = 1.0 - smoothstep(wThread * 0.45, wThread * 1.20, dCol);
    wire *= clamp(pitchPx / 1.2, 0.0, 1.0);
    // 经线不到根（内层花瓣根部跳过更多，彻底消除花心密线团，只画外层舒展金弧）
    wire *= smoothstep(uRootSkip, uRootSkip + 0.16, u);

    // 花瓣外轮廓波浪金边（固定屏幕 ~1.2px 精致细边，过渡收窄避免抖动成虚线）
    float edgeU = (1.0 - u) * 1.65;
    float edgeV = (1.0 - abs(v)) * 1.0;
    float edgeD = min(edgeU, edgeV);
    float aaE = max(fwidth(edgeD), 0.0012);
    float rimW = min(0.028, aaE * 0.72);
    float rimGoldMask = 1.0 - smoothstep(rimW * 0.75, rimW * 1.15, edgeD);

    // 光感与法线（双面光照，翻卷背面同样立体）
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldP);
    float facing = gl_FrontFacing ? 1.0 : 0.84;
    if (dot(N, V) < 0.0) N = -N;
    vec3 L1 = normalize(vec3(-0.48, 0.78, 1.05)); // 左上暖主光
    vec3 L2 = normalize(vec3(0.75, 0.25, 0.55));  // 右侧暖补光
    float diff1 = clamp((dot(N, L1) + 0.38) / 1.38, 0.0, 1.0);
    float diff2 = clamp((dot(N, L2) + 0.25) / 1.25, 0.0, 1.0);
    float ndv = abs(dot(N, V));
    float velvet = pow(1.0 - ndv, 3.0); // 丝绒边缘绒光

    // 纯正朱砂红（低 G 防 ACES 橘偏，深酒红底→正朱砂身→金橘绒边）
    vec3 deepWine = vec3(0.20, 0.006, 0.018);
    vec3 vermilion = vec3(0.70, 0.013, 0.028);
    vec3 tipRed = vec3(0.86, 0.024, 0.032);
    vec3 base = mix(deepWine, vermilion, smoothstep(0.06, 0.62, u));
    base = mix(base, tipRed, smoothstep(0.62, 0.98, u));
    base *= (1.0 + uTintJit);

    // 绸缎折光条带与瓣根深酒红 AO（3D 真实放射折痕为主，假条纹仅微润色）
    float foldStripe = 0.94 + 0.06 * sin(v * 18.0 + u * 3.0 + uPetU0 * 90.0);
    float ao = mix(0.48, 1.0, smoothstep(0.02, 0.44, u)) * uAO * vAO;
    vec3 redCol = base * (0.22 + 1.08 * diff1 * diff1 + 0.20 * diff2) * foldStripe * ao;
    // 丝绒暖金酒红绒光（瓣缘与起伏棱线泛起柔润丝绒光泽，绝不泛橘粉）
    redCol += vec3(0.72, 0.21, 0.045) * velvet * 0.22 * (0.35 + 0.65 * u) * mix(0.65, 1.0, uAO);
    // 红肉上隐约可见的刺绣经线肌理（细暗金线沉入绒面）
    redCol += vec3(0.55, 0.26, 0.05) * wire * 0.09 * ao;
    // 背光面红绒略深更醇厚
    redCol *= facing;

    // 金线颜色（温润古金香槟色，线稿期调低亮度以透黑底镂空）
    float threadShine = 0.86 + 0.14 * sin(u * 36.0 + ci * 1.7);
    vec3 goldLine = vec3(0.92, 0.56, 0.19) * threadShine * (0.80 + 0.20 * u);

    // 未绣态：一瓣「三主脉亮金 + 四辅丝淡金」+ 波浪金边（主次分明、韵律像手工刺绣）
    float mainVein = (abs(ci - 1.0) < 0.5 || abs(ci - 3.0) < 0.5 || abs(ci - 5.0) < 0.5) ? 1.0 : 0.34;
    float lineMask = max(wire * mainVein * 0.92, rimGoldMask);
    float lineVis = lineMask * uLineReveal;

    // 绣后保留精致香槟金滚边（镶金感）
    float rimCore = 1.0 - smoothstep(aaE * 0.45, aaE * 1.08, edgeD);
    float rimHalo = 1.0 - smoothstep(0.008, 0.022, edgeD);
    vec3 redWithRim = redCol + vec3(1.24, 0.80, 0.28) * rimCore * 0.88 + vec3(0.65, 0.36, 0.08) * rimHalo * 0.10;
    // 花蕊绽放后（uStamenGlow），花心内瓣根部染上暖金花蕊光
    redWithRim += vec3(0.42, 0.20, 0.03) * (1.0 - smoothstep(0.05, 0.42, u)) * uStamenGlow * uStamenGlow;

    // 新绣前沿「针脚拉金」高光：针尖刚过的细窄地带闪一道明亮金丝
    float dAfter = uWeaveP - fragEmb;
    float frontGlow = (uFixedRed > 0.5) ? 0.0 : (smoothstep(0.00075, 0.00005, dAfter) * isRed);
    vec3 col = mix(goldLine, redWithRim, isRed) + vec3(1.45, 0.82, 0.20) * frontGlow * 0.55;

    // 花瓣消散系数（外瓣 uOuterOrder=1 先落、内瓣后落；与粒子起飞延迟 hPart*0.56 同一空间节奏，砂随瓣现）
    float hRnd = hash21(vec2(v * 31.0, u * 97.0) + floor(uPetU0 * 100.0) * 1.37);
    float h = (1.0 - uOuterOrder) * 0.86 + hRnd * 0.14;
    float dissolveEdge = uDissolve * 1.2;
    float keepR = (uDissolve > 0.001) ? (1.0 - smoothstep(h - 0.07, h + 0.07, dissolveEdge)) : 1.0;
    float keepV = (uDissolve > 0.001) ? (1.0 - smoothstep(h - 0.09, h + 0.09, dissolveEdge)) : 1.0;

    if (uLayerMode < 0.5) {
      // === Layer 0：不透明红丝绒实体层（遮挡后方一切，只有已绣红肉存活处才写像素与深度）===
      if (isRed * keepR < 0.5) discard;
      vec3 redOut = redWithRim + vec3(1.45, 0.82, 0.20) * frontGlow * 0.55;
      if (uDissolve > 0.001) {
        float edgeBurn = smoothstep(h - 0.025, h + 0.025, dissolveEdge) * (1.0 - smoothstep(h + 0.025, h + 0.10, dissolveEdge));
        redOut += vec3(2.0, 1.2, 0.32) * edgeBurn * 1.15;
      }
      gl_FragColor = vec4(redOut, 1.0);
      return;
    }

    // === Layer 1：连续 Alpha 描金绡纱层（丝滑金线 + 均匀半透明夜色绡纱，100% 无颗粒噪点）===
    float unRed = 1.0 - isRed; // 已绣红肉处绡纱退场，只留红绒层自己的香槟金滚边
    float veilBaseA = 0.50 * uLineReveal * unRed;
    // 本瓣金线（主脉亮金、辅丝柔金、外轮廓一笔到底连续金线）
    float rimSolidA = (1.0 - smoothstep(aaE * 0.55, aaE * 1.30, edgeD)) * uLineReveal * unRed;
    float wireA = clamp(max(wire * mainVein * 0.94, rimSolidA) * uLineReveal * unRed, 0.0, 1.0);
    float aLine = max(wireA, veilBaseA * (1.0 - wireA));
    float alphaOut = aLine * keepV;
    if (alphaOut < 0.004) discard;
    // 绡纱底色匹配夜空渐变（线性空间低亮度），连续平滑叠层让下层金线自然变淡成柔焦远景线
    float skyH = clamp((vWorldP.y + 2.6) / 5.2, 0.0, 1.0);
    vec3 veilCol = skyH < 0.45
      ? mix(vec3(0.030, 0.010, 0.015), vec3(0.009, 0.018, 0.038), skyH / 0.45)
      : mix(vec3(0.009, 0.018, 0.038), vec3(0.004, 0.009, 0.025), (skyH - 0.45) / 0.55);
    float goldMix = clamp(wireA / max(aLine, 0.0001), 0.0, 1.0);
    vec3 cOut = mix(veilCol, goldLine * 1.12, goldMix);
    gl_FragColor = vec4(cOut, alphaOut);
  }
`;

// 花丝与花药 Shader：从花心喷泉般生长抽出的金桂花蕊
const STAMEN_VERT = `
  attribute vec3 aRoot;
  attribute float aAlong;
  attribute float aAcross;
  attribute float aBirth;
  uniform float uGrow;
  varying float vAlong;
  varying float vAcross;
  varying float vGrow;
  void main() {
    float g = clamp((uGrow - aBirth * 0.58) / 0.42, 0.0, 1.0);
    vGrow = g;
    vAlong = aAlong;
    vAcross = aAcross;
    vec3 p = mix(aRoot, position, smoothstep(0.0, 1.0, min(1.0, g / max(aAlong, 0.06))));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const STAMEN_FRAG = `
  precision highp float;
  uniform float uFade;
  varying float vAlong;
  varying float vAcross;
  varying float vGrow;
  void main() {
    if (vAlong > vGrow || vGrow <= 0.001) discard;
    float profile = 1.0 - abs(vAcross);
    float core = smoothstep(0.0, 0.75, profile);
    vec3 rootGold = vec3(0.62, 0.30, 0.045);
    vec3 tipGold = vec3(1.48, 0.86, 0.19);
    vec3 col = mix(rootGold, tipGold, pow(vAlong, 0.85)) * (0.65 + 0.65 * core);
    float tipHead = smoothstep(vGrow - 0.14, vGrow, vAlong);
    col += vec3(1.4, 0.9, 0.25) * tipHead * 0.65;
    gl_FragColor = vec4(col * uFade, 1.0);
  }
`;

// 花药金珠点（柔和球面明暗 + 高光点）
const ANTHER_VERT = `
  attribute float aSize;
  attribute float aBirth;
  uniform float uGrow;
  uniform float uProjScale;
  varying float vS;
  void main() {
    float g = clamp((uGrow - aBirth * 0.58 - 0.28) / 0.20, 0.0, 1.0);
    vS = g;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float pop = g < 0.05 ? 0.0 : (1.0 + 0.22 * sin(g * 3.14159)) * smoothstep(0.0, 0.65, g);
    gl_PointSize = aSize * uProjScale / max(1.0, -mv.z) * pop;
    gl_Position = projectionMatrix * mv;
  }
`;

const ANTHER_FRAG = `
  precision highp float;
  uniform float uFade;
  varying float vS;
  void main() {
    if (vS < 0.01) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    vec3 n = normalize(vec3(p.x, -p.y, sqrt(max(0.0, 1.0 - r2))));
    float light = clamp(dot(n, normalize(vec3(-0.45, 0.65, 0.85))), 0.0, 1.0);
    vec3 col = mix(vec3(0.72, 0.32, 0.04), vec3(1.62, 0.92, 0.18), light);
    gl_FragColor = vec4(col * uFade, 1.0);
  }
`;

function buildPetalGeometry(P, uSeg = 56, vSeg = 76, scaleMul = 1.0) {
  const positions = new Float32Array((uSeg + 1) * (vSeg + 1) * 3);
  const normals = new Float32Array((uSeg + 1) * (vSeg + 1) * 3);
  const uvs = new Float32Array((uSeg + 1) * (vSeg + 1) * 2);
  const aos = new Float32Array((uSeg + 1) * (vSeg + 1));
  const indices = [];
  const p00 = [0, 0, 0], pu = [0, 0, 0], pv = [0, 0, 0];
  for (let iu = 0; iu <= uSeg; iu++) {
    const u = iu / uSeg;
    for (let iv = 0; iv <= vSeg; iv++) {
      const v = -1 + 2 * (iv / vSeg);
      const k = iu * (vSeg + 1) + iv;
      petalLocalPointArr(P, u, v, p00);
      petalLocalPointArr(P, Math.min(1, u + 0.006), v, pu);
      petalLocalPointArr(P, u, Math.min(1, v + 0.008), pv);
      // 若 u 或 v 已到边界则向前差分
      let dux = pu[0] - p00[0], duy = pu[1] - p00[1], duz = pu[2] - p00[2];
      if (u > 0.994) {
        petalLocalPointArr(P, u - 0.006, v, pu);
        dux = p00[0] - pu[0]; duy = p00[1] - pu[1]; duz = p00[2] - pu[2];
      }
      let dvx = pv[0] - p00[0], dvy = pv[1] - p00[1], dvz = pv[2] - p00[2];
      if (v > 0.99) {
        petalLocalPointArr(P, u, v - 0.008, pv);
        dvx = p00[0] - pv[0]; dvy = p00[1] - pv[1]; dvz = p00[2] - pv[2];
      }
      // 法线 = du × dv 或 dv × du：取向花冠外侧（径向向外 + 沿花冠轴）
      let nx = duy * dvz - duz * dvy;
      let ny = duz * dvx - dux * dvz;
      let nz = dux * dvy - duy * dvx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      // 参考外法线方向：从花轴指向该点外侧偏上
      const rx = p00[0] - FLOWER_C.x, ry = p00[1] - FLOWER_C.y + 0.35, rz = p00[2] - FLOWER_C.z;
      if (nx * rx + ny * ry + nz * rz < 0) { nx = -nx; ny = -ny; nz = -nz; }

      positions[k * 3] = FLOWER_C.x + (p00[0] - FLOWER_C.x) * scaleMul;
      positions[k * 3 + 1] = FLOWER_C.y + (p00[1] - FLOWER_C.y) * scaleMul;
      positions[k * 3 + 2] = FLOWER_C.z + (p00[2] - FLOWER_C.z) * scaleMul;
      normals[k * 3] = nx; normals[k * 3 + 1] = ny; normals[k * 3 + 2] = nz;
      uvs[k * 2] = u; uvs[k * 2 + 1] = v;
      // 层间叠加 AO：靠内层花瓣略暗、层内后片略暗，形成深邃立体层次
      aos[k] = (0.84 + 0.16 * Math.min(1, Math.hypot(rx, rz) / 2.2)) * (0.92 + 0.08 * (P.li / 4));
    }
  }
  for (let iu = 0; iu < uSeg; iu++) {
    for (let iv = 0; iv < vSeg; iv++) {
      const a = iu * (vSeg + 1) + iv, b = a + 1, c = a + (vSeg + 1), d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aUV', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aAO', new THREE.BufferAttribute(aos, 1));
  geo.setIndex(indices);
  return geo;
}

export function createPeonySilk() {
  const spec = getPeonySpec();
  const group = new THREE.Group();

  // 1) 50 片丝绸刺绣花瓣：每瓣双层共享 geometry 与 uniform 引用
  //    红绒层（opaque 写深度）+ 描金绡纱层（连续 alpha 混合，depthWrite:false，零随机噪点）
  const petalMeshes = [];
  const veilMeshes = [];
  for (const P of spec.petals) {
    const geo = buildPetalGeometry(P);
    const shared = {
      uWeaveP: { value: 0 },
      uPetU0: { value: P.petU0 },
      uPetSpan: { value: P.petSpan },
      uLineReveal: { value: 0 },
      uDissolve: { value: 0 },
      uTime: { value: 0 },
      uAO: { value: P.aoMul },
      uTintJit: { value: P.tintJit },
      uFixedRed: { value: 0 },
      uStamenGlow: { value: 0 },
      uRootSkip: { value: [0.20, 0.24, 0.28, 0.40, 0.47][P.li] },
      uOuterOrder: { value: 1.0 - P.li / 4.0 },
    };
    const matRed = new THREE.ShaderMaterial({
      vertexShader: PETAL_VERT,
      fragmentShader: PETAL_FRAG,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
      depthTest: true,
      extensions: { derivatives: true },
      uniforms: Object.assign({}, shared, { uLayerMode: { value: 0 } }),
    });
    const matVeil = new THREE.ShaderMaterial({
      vertexShader: PETAL_VERT,
      fragmentShader: PETAL_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
      extensions: { derivatives: true },
      uniforms: Object.assign({}, shared, { uLayerMode: { value: 1 } }),
    });
    const mesh = new THREE.Mesh(geo, matRed);
    mesh.frustumCulled = false;
    group.add(mesh);
    petalMeshes.push(mesh);

    const veilMesh = new THREE.Mesh(geo, matVeil);
    veilMesh.frustumCulled = false;
    veilMesh.renderOrder = 1; // 在远山薄雾(0)之上、主粒子花雨(4)之下
    group.add(veilMesh);
    veilMeshes.push(veilMesh);
  }

  // 2) 150 根喷泉金桂花丝（合并 Ribbon 条带 + aRoot 生长插值）
  const rng = mulberry(88881);
  const N_ST = 156;
  const SEG = 22;
  const vCount = N_ST * (SEG + 1) * 2;
  const sPos = new Float32Array(vCount * 3);
  const sRoot = new Float32Array(vCount * 3);
  const sAlong = new Float32Array(vCount);
  const sAcross = new Float32Array(vCount);
  const sBirth = new Float32Array(vCount);
  const sIdx = [];
  const antPos = new Float32Array(N_ST * 3);
  const antSize = new Float32Array(N_ST);
  const antBirth = new Float32Array(N_ST);

  const tmpA = [0, 0, 0], tmpB = [0, 0, 0];
  let vo = 0;
  for (let i = 0; i < N_ST; i++) {
    const sa = i * 2.39996323 + rng() * 0.35;
    const rhoEnd = 0.04 + 0.44 * Math.sqrt((i + 0.5) / N_ST);
    const hEnd = 1.02 + 1.05 * (1 - rhoEnd / 0.52) + rng() * 0.16;
    const birth = rng();
    const cs = Math.cos(sa), sn = Math.sin(sa);
    // 贝塞尔花丝曲线（局部坐标）：丛生在一个小圆盘上散开长出、中上部向外舒展成伞形喷泉
    const r0 = 0.03 + rhoEnd * 0.42;
    const p0x = cs * r0, p0y = 0.10, p0z = sn * r0;
    const p1x = cs * (rhoEnd * 0.26), p1y = hEnd * 0.64, p1z = sn * (rhoEnd * 0.26);
    const p2x = cs * rhoEnd, p2y = hEnd, p2z = sn * rhoEnd;
    const evalCurve = (t, out) => {
      const iu = 1 - t;
      const x = iu * iu * p0x + 2 * iu * t * p1x + t * t * p2x;
      const y = iu * iu * p0y + 2 * iu * t * p1y + t * t * p2y;
      const z = iu * iu * p0z + 2 * iu * t * p1z + t * t * p2z;
      return local3ToWorld(x, y, z, out);
    };
    const baseR = local3ToWorld(p0x, p0y, p0z, [0, 0, 0]);
    const startVo = vo;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG;
      const tNext = Math.min(1, t + 1 / SEG);
      evalCurve(t, tmpA);
      evalCurve(tNext, tmpB);
      let tx = tmpB[0] - tmpA[0], ty = tmpB[1] - tmpA[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl; ty /= tl;
      // 屏幕 XY 平面法向展开丝带，保证正对镜头圆润发亮
      const nx = -ty, ny = tx;
      const hw = (0.0135 - 0.0048 * t) * 0.5;
      for (let side = 0; side < 2; side++) {
        const sg = side === 0 ? -1 : 1;
        sPos[vo * 3] = tmpA[0] + nx * hw * sg;
        sPos[vo * 3 + 1] = tmpA[1] + ny * hw * sg;
        sPos[vo * 3 + 2] = tmpA[2];
        sRoot[vo * 3] = baseR[0]; sRoot[vo * 3 + 1] = baseR[1]; sRoot[vo * 3 + 2] = baseR[2];
        sAlong[vo] = t;
        sAcross[vo] = sg;
        sBirth[vo] = birth;
        vo++;
      }
      if (s < SEG) {
        const a = startVo + s * 2;
        sIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    evalCurve(1.0, tmpA);
    antPos[i * 3] = tmpA[0]; antPos[i * 3 + 1] = tmpA[1]; antPos[i * 3 + 2] = tmpA[2];
    antSize[i] = 0.044 + rng() * 0.026;
    antBirth[i] = birth;
  }

  const stGeo = new THREE.BufferGeometry();
  stGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  stGeo.setAttribute('aRoot', new THREE.BufferAttribute(sRoot, 3));
  stGeo.setAttribute('aAlong', new THREE.BufferAttribute(sAlong, 1));
  stGeo.setAttribute('aAcross', new THREE.BufferAttribute(sAcross, 1));
  stGeo.setAttribute('aBirth', new THREE.BufferAttribute(sBirth, 1));
  stGeo.setIndex(sIdx);
  const stMat = new THREE.ShaderMaterial({
    vertexShader: STAMEN_VERT,
    fragmentShader: STAMEN_FRAG,
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    uniforms: { uGrow: { value: 0 }, uFade: { value: 1 } },
  });
  const stMesh = new THREE.Mesh(stGeo, stMat);
  stMesh.frustumCulled = false;
  group.add(stMesh);

  const antGeo = new THREE.BufferGeometry();
  antGeo.setAttribute('position', new THREE.BufferAttribute(antPos, 3));
  antGeo.setAttribute('aSize', new THREE.BufferAttribute(antSize, 1));
  antGeo.setAttribute('aBirth', new THREE.BufferAttribute(antBirth, 1));
  const antMat = new THREE.ShaderMaterial({
    vertexShader: ANTHER_VERT,
    fragmentShader: ANTHER_FRAG,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    uniforms: { uGrow: { value: 0 }, uProjScale: { value: 1660 }, uFade: { value: 1 } },
  });
  const antPoints = new THREE.Points(antGeo, antMat);
  antPoints.frustumCulled = false;
  group.add(antPoints);

  // 2.5) 花心金棕绒花托底座（封住花瓣根部几何漏斗黑孔，给花蕊一个温暖绒座）
  const stamenBed = (() => {
    const g = new THREE.CircleGeometry(0.28, 48);
    const m = new THREE.ShaderMaterial({
      transparent: false, depthWrite: true, side: THREE.DoubleSide,
      uniforms: { uAlpha: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uAlpha; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){
          vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
          float dotN = h(floor(p * 64.0));
          vec3 outer = vec3(0.22, 0.026, 0.032);
          vec3 inner = vec3(0.52, 0.26, 0.05) * (0.78 + 0.45 * dotN);
          vec3 col = mix(inner, outer, smoothstep(0.12, 0.98, r));
          float a = atan(p.y, p.x);
          col *= 0.88 + 0.22 * sin(a * 108.0 + r * 10.0);
          float alpha = (1.0 - smoothstep(0.86, 1.0, r)) * uAlpha;
          float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (alpha < ign) discard;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(g, m);
    const center = local3ToWorld(0, 0.20, 0, new THREE.Vector3());
    const top = local3ToWorld(0, 1.0, 0, new THREE.Vector3());
    mesh.position.copy(center);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), top.sub(center).normalize());
    mesh.visible = false;
    group.add(mesh);

    // 花蕊底部暖金绒光晕（Additive 加光填亮花丝根部所有暗缝，彻底消灭花心黑洞）
    const glowGeo = new THREE.PlaneGeometry(1.20, 1.20);
    const glowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      uniforms: { uA: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uA; varying vec2 vUv;
        void main(){ vec2 p = (vUv - 0.5) * 2.0; float r2 = dot(p, p);
        float g = exp(-r2 * 4.5); vec3 c = mix(vec3(1.05, 0.56, 0.12), vec3(0.85, 0.22, 0.05), r2) * g;
        gl_FragColor = vec4(c * uA, 1.0); }`,
    });
    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    const gc = local3ToWorld(0, 0.46, 0, new THREE.Vector3());
    glowMesh.position.copy(gc);
    glowMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), top.sub(center).normalize());
    glowMesh.renderOrder = 40;
    glowMesh.visible = false;
    group.add(glowMesh);
    mesh.userData.glow = glowMesh;
    return mesh;
  })();

  // 3) 5 片随风飘落的金边红花瓣（3.5~6.7s 增添东方诗意与灵动）
  const driftPetals = [];
  const driftSeeds = [
    { pIdx: 31, t0: 4.55, life: 2.3, dx: -1.15, dy: -1.35, dz: 0.9, spin: 1.6, phase: 3.1, scale: 0.085 },
    { pIdx: 2, t0: 5.20, life: 1.8, dx: 1.05, dy: -1.25, dz: 0.8, spin: 1.3, phase: 0.4, scale: 0.078 },
  ];
  for (const ds of driftSeeds) {
    const srcP = spec.petals[ds.pIdx];
    const geo = buildPetalGeometry(srcP, 22, 28, ds.scale);
    // 将几何中心移到局部原点以便自转
    geo.computeBoundingBox();
    const c = new THREE.Vector3();
    geo.boundingBox.getCenter(c);
    geo.translate(-c.x, -c.y, -c.z);
    const mat = new THREE.ShaderMaterial({
      vertexShader: PETAL_VERT,
      fragmentShader: PETAL_FRAG,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
      depthTest: true,
      extensions: { derivatives: true },
      uniforms: {
        uWeaveP: { value: 1 }, uPetU0: { value: 0 }, uPetSpan: { value: 1 },
        uLineReveal: { value: 1 }, uDissolve: { value: 0 }, uTime: { value: 0 },
        uAO: { value: 1.05 }, uTintJit: { value: 0.04 }, uFixedRed: { value: 1 },
        uLayerMode: { value: 0 }, uRootSkip: { value: 0.2 }, uOuterOrder: { value: 1.0 },
        uStamenGlow: { value: 0 },
      },
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.visible = false;
    group.add(m);
    driftPetals.push({ mesh: m, mat, ds, startPos: [c.x, c.y, c.z] });
  }

  function smooth(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function update(t, weaveP, physClock) {
    const groupVis = t >= 1.55 && t <= 7.85;
    group.visible = groupVis;
    if (!groupVis) return;

    // 线稿在 1.80~2.12s 从茧球化作金丝迅速铺展显形
    const lineProg = smooth(1.78, 2.12, t);
    const dissolve = smooth(6.76, 7.28, t);
    stamenBed.visible = false;
    stamenBed.material.uniforms.uAlpha.value = smooth(1.85, 2.3, t);
    for (let i = 0; i < petalMeshes.length; i++) {
      const P = spec.petals[i];
      const u = petalMeshes[i].material.uniforms;
      u.uWeaveP.value = weaveP;
      // 线稿显现按花瓣顺序依次织出，0.34s 内唰唰铺满
      const ordFrac = P.rank / spec.N_PET;
      u.uLineReveal.value = smooth(ordFrac * 0.72, ordFrac * 0.72 + 0.28, lineProg);
      u.uDissolve.value = dissolve;
      u.uTime.value = physClock;
    }

    // 花蕊吐蕊：5.28s 开始抽丝，5.90s 绽放完毕，6.72~7.32s 随花瓣同步化金尘剥落
    const stGrow = smooth(5.28, 5.90, t);
    const stFade = 1 - smooth(6.78, 7.20, t);
    for (let i = 0; i < petalMeshes.length; i++) {
      petalMeshes[i].material.uniforms.uStamenGlow.value = stGrow * stFade;
    }
    const bedGlow = stamenBed.userData.glow;
    bedGlow.visible = t > 1.85 && stFade > 0.01;
    bedGlow.visible = false;
    bedGlow.material.uniforms.uA.value = 0.0;
    stMat.uniforms.uGrow.value = stGrow;
    stMat.uniforms.uFade.value = stFade;
    stMesh.visible = stGrow > 0.001 && stFade > 0.01;
    antMat.uniforms.uGrow.value = stGrow;
    antMat.uniforms.uFade.value = stFade;
    antPoints.visible = stMesh.visible;

    // 飘落花瓣轨迹（纯时间函数，离线逐帧完全确定）
    for (const dp of driftPetals) {
      const { mesh, mat, ds } = dp;
      const lt = t - ds.t0;
      if (lt < 0 || lt > ds.life) { mesh.visible = false; continue; }
      mesh.visible = true;
      const k = lt / ds.life;
      // 从花瓣外缘某点起步向外随风飘飞（带上下正弦 flutter）
      const sp = petalLocalPointArr(spec.petals[ds.pIdx], 0.85, 0.2, [0, 0, 0]);
      const flutX = Math.sin(lt * 2.7 + ds.phase) * 0.24;
      const flutY = Math.cos(lt * 3.3 + ds.phase) * 0.20;
      mesh.position.set(
        sp[0] + ds.dx * k + flutX,
        sp[1] + ds.dy * k + flutY + 0.45 * Math.sin(k * Math.PI),
        sp[2] + ds.dz * k
      );
      mesh.rotation.set(
        ds.phase + lt * ds.spin * 0.7,
        lt * ds.spin * 0.55 + ds.phase,
        ds.phase * 0.5 + Math.sin(lt * 2.1) * 0.5
      );
      mat.uniforms.uDissolve.value = smooth(0.72, 1.0, k);
      mat.uniforms.uTime.value = physClock;
    }
  }

  function setProjScale(px) { antMat.uniforms.uProjScale.value = px; }

  return { group, update, setProjScale, spec };
}
