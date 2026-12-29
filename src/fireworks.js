// 烟花礼花系统：纯解析物理 Shader（重力、空气阻尼、风偏、色温冷却、末段噼啪星闪）+ 曳光尾迹 + 爆心闪光 + 冲击波环 + 水面倒影
import * as THREE from 'three';
import { STAGE_X, mulberry32 } from './pointclouds.js';
import { FIREWORK_PLAN } from './config.js';


const FW_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vFlare;

  void main() {
    if (vAlpha <= 0.002) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d2 = dot(p, p);
    if (d2 > 1.0) discard;
    // 均匀亮核 + 极轻边缘羽化，杜绝烟花星点白芯糊成棉雾
    float body = pow(1.0 - d2, 1.4);
    gl_FragColor = vec4(vColor * body * vAlpha, 1.0);
  }
`;

// 烟花解析物理顶点着色器
function makeFWVert() {
  return `
  attribute vec3 aVel;
  attribute vec3 aColorA;
  attribute vec3 aColorB;
  attribute vec4 aParams;
  attribute float aGravity;
  attribute float aSize;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMirror;
  uniform float uWaterY;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float tau = uTime - aParams.x;
    float life = aParams.y;
    float drag = aParams.z;
    float seed = aParams.w;
    if (tau < 0.0 || tau > life || aSize < 0.01) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vColor = vec3(0.0);
      return;
    }
    // 幂律绽放 + 软饱和平滑封顶；心形星链（drag=0.58）初段弹开更快，避免前 0.2s 挤成奶油灯管
    float isHeart = 1.0 - step(0.001, abs(drag - 0.58));
    float expo = mix(0.72, 0.50, isHeart);
    float ttS = max(tau, 0.0) * pow(1.0 + pow(max(tau, 0.0) / 1.05, 4.0), -0.25);
    float dampFactor = 1.45 * pow(ttS, expo);
    vec3 p = position + aVel * dampFactor;
    p.y -= 0.5 * aGravity * tau * tau;
    p.x += 0.10 * tau * tau;

    vec4 mvPos = viewMatrix * vec4(p, 1.0);
    float dist = max(1.0, -mvPos.z);
    float lifeT = tau / life;
    float fade = 1.0 - smoothstep(0.45, 0.96, lifeT);
    float twMix = smoothstep(0.45, 0.90, lifeT);
    float tw = mix(1.0, 0.55 + 0.45 * pow(0.5 + 0.5 * sin(uTime * (20.0 + seed * 18.0) + seed * 120.0), 3.0), twMix);

    float size = aSize * (0.92 + 0.12 * tw) * (1.0 - 0.25 * lifeT);
    size *= mix(1.0, 0.66, isHeart * (1.0 - smoothstep(0.06, 0.40, tau)));
    gl_PointSize = clamp(size * uPixelRatio * (28.0 / dist), 0.0, 20.0);
    gl_Position = projectionMatrix * mvPos;

    vColor = mix(aColorA, aColorB, clamp(lifeT * 1.25, 0.0, 1.0));
    vAlpha = fade * (0.25 + 0.75 * tw) * smoothstep(0.0, 0.12, tau) * (1.0 - smoothstep(18.6, 19.35, uTime));

    if (uMirror > 0.5) {
      float depthBelow = p.y - uWaterY;
      vec3 mp = vec3(p.x + sin(p.y * 2.2 + uTime * 2.4 + p.x * 0.6) * 0.22, uWaterY - depthBelow, p.z);
      vec4 mmv = viewMatrix * vec4(mp, 1.0);
      gl_Position = projectionMatrix * mmv;
      vAlpha *= 0.34 * exp(-max(0.0, depthBelow) * 0.075);
      vColor = mix(vColor, vec3(1.0, 0.55, 0.3), 0.2);
    }
  }`;
}

// ===== 火树银花：弧线流光尾迹（LineSegments 多段物理轨迹弦，实时解析求位置，头亮尾淡渐隐） =====
const FW_LINE_VERT = `
  attribute vec3 aVel;
  attribute vec3 aColorA;
  attribute vec3 aColorB;
  attribute vec4 aParams; // bt, life, drag, seed
  attribute vec2 aLG;     // x: gravity, y: tailSpan
  attribute float aFrac;  // 0 = 尾端(最旧), 1 = 头端(最新)
  uniform float uTime;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float bt = aParams.x;
    float life = aParams.y;
    float drag = aParams.z;
    float tailSpan = aLG.y;
    float tauNow = uTime - bt;
    if (tauNow < 0.0 || tauNow > life) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vAlpha = 0.0; vColor = vec3(0.0);
      return;
    }
    float tauS = clamp(tauNow - (1.0 - aFrac) * tailSpan, 0.0, life);
    float ttS = max(tauS, 0.0) * pow(1.0 + pow(max(tauS, 0.0) / 1.05, 4.0), -0.25);
    float dampF = 1.45 * pow(ttS, 0.72);
    vec3 p = position + aVel * dampF;
    p.y -= 0.5 * aLG.x * tauS * tauS;
    p.x += 0.10 * tauS * tauS;

    vec4 mvPos = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float starFade = 1.0 - smoothstep(0.42, 1.0, tauNow / life);
    float alongFade = pow(aFrac, 2.6) * smoothstep(0.0, 0.05, tauS);
    // 变色星雨：沿飞行时间由冷色渐变为暖金
    float coolMix = clamp(tauS / max(life, 0.1) * 1.35, 0.0, 1.0);
    vec3 baseCol = mix(aColorA, aColorB, coolMix);
    vColor = mix(baseCol * 0.55, aColorA * 1.35, pow(aFrac, 3.0));
    vAlpha = starFade * smoothstep(0.0, 0.18, tauNow) * alongFade * 0.85 * (1.0 - smoothstep(18.6, 19.35, uTime));
  }
`;

const FW_LINE_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.002) discard;
    gl_FragColor = vec4(vColor * vAlpha, 1.0);
  }
`;

export function createFireworks(cfg, pixelRatio = 1) {
  const T = cfg.theme;
  const plan = FIREWORK_PLAN.map(([bt, dx, oy, oz, type, scale, pal]) => [bt, STAGE_X + dx, oy, oz, type, scale, pal]);

  // 东方焰火高饱和线性色盘（颗粒分明、色彩浓郁、叠两层不冲白）
  const palettes = {
    vermilionGold: { a: [[1.12, 0.22, 0.07], [1.02, 0.55, 0.15]], b: [[0.72, 0.05, 0.04], [0.90, 0.34, 0.08]] },
    goldWhite:     { a: [[1.10, 0.74, 0.28], [1.08, 0.60, 0.20]], b: [[0.85, 0.40, 0.10], [0.78, 0.28, 0.06]] },
    blueGold:      { a: [[0.10, 0.66, 0.64], [0.14, 0.76, 0.70]], b: [[0.96, 0.52, 0.14], [1.00, 0.64, 0.20]] },
    violetGold:    { a: [[1.05, 0.16, 0.32], [0.95, 0.12, 0.28]], b: [[1.00, 0.56, 0.18], [0.84, 0.34, 0.10]] },
    willow:        { a: [[1.05, 0.62, 0.20], [0.95, 0.52, 0.15]], b: [[0.66, 0.26, 0.05], [0.52, 0.20, 0.04]] },
    willowSoft:    { a: [[0.85, 0.50, 0.18]], b: [[0.58, 0.26, 0.06]] },
    grandChrys:    { a: [[1.12, 0.72, 0.26], [1.10, 0.22, 0.09], [0.14, 0.66, 0.62]], b: [[0.88, 0.40, 0.10], [0.74, 0.09, 0.05], [0.84, 0.48, 0.12]] },
    roseGold:      { a: [[1.10, 0.22, 0.30], [1.05, 0.52, 0.20]], b: [[0.78, 0.07, 0.12], [0.85, 0.32, 0.10]] },
  };

  const rng = mulberry32(2027);
  const N_PER_BURST = 15000;
  const total = plan.length * N_PER_BURST;
  const positions = new Float32Array(total * 3);
  const vels = new Float32Array(total * 3);
  const colA = new Float32Array(total * 3);
  const colB = new Float32Array(total * 3);
  const params = new Float32Array(total * 4);
  const grav = new Float32Array(total);
  const sizes = new Float32Array(total);

  const lerpArr = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // 心形曲线按弧长均匀参数化查找表（尖角与凹口亮度完全均匀，不堆亮团）
  const heartPt = (t) => {
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [hx, hy];
  };
  const LUT_N = 4096;
  const heartCum = new Float64Array(LUT_N + 1);
  for (let i = 0; i < LUT_N; i++) {
    const [x0, y0] = heartPt((i / LUT_N) * Math.PI * 2);
    const [x1, y1] = heartPt(((i + 1) / LUT_N) * Math.PI * 2);
    heartCum[i + 1] = heartCum[i] + Math.hypot(x1 - x0, y1 - y0);
  }
  const heartTotalLen = heartCum[LUT_N];
  const heartTAt = (u) => {
    const target = (((u % 1) + 1) % 1) * heartTotalLen;
    let lo = 0, hi = LUT_N;
    while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (heartCum[mid] < target) lo = mid; else hi = mid; }
    const span = heartCum[hi] - heartCum[lo] || 1;
    const f = (target - heartCum[lo]) / span;
    return ((lo + f) / LUT_N) * Math.PI * 2;
  };

  const SEG_PER_STAR = 14;
  const linePos = [], lineVel = [], lineCA = [], lineCB = [], lineParams = [], lineLG = [], lineFrac = [];
  const pushLineVert = (ox, oy, oz, vx, vy, vz, cA, cB, bt, life, drag, seed, g, tailSpan, frac) => {
    linePos.push(ox, oy, oz);
    lineVel.push(vx, vy, vz);
    lineCA.push(cA[0], cA[1], cA[2]);
    lineCB.push(cB[0], cB[1], cB[2]);
    lineParams.push(bt, life, drag, seed);
    lineLG.push(g, tailSpan);
    lineFrac.push(frac);
  };

  plan.forEach((b, bi) => {
    const [bt, ox, oy, oz, type, sc, palKey] = b;
    const pal = palettes[palKey];
    const outerHeartN = Math.floor(N_PER_BURST * 0.58);
    const innerHeartN = Math.floor(N_PER_BURST * 0.30);
    const outerHeartEnd = outerHeartN;
    const innerHeartEnd = outerHeartN + innerHeartN;
    for (let k = 0; k < N_PER_BURST; k++) {
      const idx = bi * N_PER_BURST + k;
      positions[idx * 3] = ox; positions[idx * 3 + 1] = oy; positions[idx * 3 + 2] = oz;
      const seed = rng();
      let vx = 0, vy = 0, vz = 0, g = 2.2, drag = 0.45, life = 2.6 + rng() * 0.6, size = 0;
      let cA, cB, tailSpan = 0.45;
      const isTailStar = (k % 34) === 0; // 每朵精选约 440 颗明亮主星拖修长流光（真实烟花摄影密度，杜绝中心堆白！）

      const u = rng() * 2 - 1, th = rng() * Math.PI * 2, sr = Math.sqrt(1 - u * u);
      const dx = sr * Math.cos(th), dy = u, dz = sr * Math.sin(th);

      if (type === 3) {
        if (k < innerHeartEnd) {
          const isOuter = k < outerHeartEnd;
          const count = isOuter ? outerHeartN : innerHeartN;
          const localK = isOuter ? k : (k - outerHeartEnd);
          const t = heartTAt(localK / count + (rng() - 0.5) * 0.0005);
          const [hx, hy] = heartPt(t);
          const speedScale = (isOuter ? 0.215 : 0.126) * sc;
          vx = hx * speedScale + (rng() - 0.5) * 0.18;
          vy = (hy + 1.5) * speedScale * 0.96 + (rng() - 0.5) * 0.18;
          vz = (rng() - 0.5) * 0.38;
          if (isOuter) { cA = [1.18, 0.62, 0.19]; cB = [1.00, 0.36, 0.12]; size = 1.88 + rng() * 0.62; }
          else { cA = [1.10, 0.12, 0.09]; cB = [0.95, 0.07, 0.06]; size = 1.82 + rng() * 0.58; }
          drag = 0.58; g = 1.2; life = 2.95 + rng() * 0.55;
        } else {
          size = 0; cA = [1, 0.6, 0.2]; cB = [0.8, 0.3, 0.1]; life = 1.0;
        }
      } else if (type === 0) {
        const speed = (2.1 + Math.pow(rng(), 0.85) * 2.6) * sc * (k > N_PER_BURST * 0.90 ? 1.18 : 1.0);
        vx = dx * speed; vy = dy * speed; vz = dz * speed;
        cA = lerpArr(pal.a[0], pal.a[1 % pal.a.length], rng());
        cB = lerpArr(pal.b[0], pal.b[1 % pal.b.length], rng());
        if (k % 4 === 0) cA = pal.a[0];
        drag = 0.42; g = 2.55; life = 2.4 + rng() * 0.6; tailSpan = 0.45;
        size = isTailStar ? (2.3 + rng() * 0.6) : (0.88 + rng() * 0.85);
      } else if (type === 1) {
        const speed = (2.2 + rng() * 2.0) * sc;
        vx = dx * speed; vy = dy * speed * 0.92; vz = dz * speed;
        cA = lerpArr(pal.a[0], pal.a[1 % pal.a.length], rng());
        cB = pal.b[0];
        drag = 0.32; g = 3.45; life = 3.0 + rng() * 0.7; tailSpan = 0.72;
        size = isTailStar ? (2.2 + rng() * 0.6) : (0.82 + rng() * 0.80);
      } else {
        const speed = (2.2 + Math.pow(rng(), 0.8) * 2.4) * sc;
        vx = dx * speed; vy = dy * speed; vz = dz * speed;
        cA = lerpArr(pal.a[0], pal.a[1 % pal.a.length], rng());
        cB = pal.b[k % 2 === 0 ? 0 : pal.b.length - 1];
        drag = 0.40; g = 2.25; life = 2.4 + rng() * 0.6; tailSpan = 0.48;
        size = isTailStar ? (2.4 + rng() * 0.6) : (0.88 + rng() * 0.85);
      }

      if (type !== 3 && isTailStar) {
        for (let s = 0; s < SEG_PER_STAR; s++) {
          pushLineVert(ox, oy, oz, vx, vy, vz, cA, cB, bt, life, drag, seed, g, tailSpan, s / SEG_PER_STAR);
          pushLineVert(ox, oy, oz, vx, vy, vz, cA, cB, bt, life, drag, seed, g, tailSpan, (s + 1) / SEG_PER_STAR);
        }
      }

      vels[idx * 3] = vx; vels[idx * 3 + 1] = vy; vels[idx * 3 + 2] = vz;
      colA[idx * 3] = cA[0]; colA[idx * 3 + 1] = cA[1]; colA[idx * 3 + 2] = cA[2];
      colB[idx * 3] = cB[0]; colB[idx * 3 + 1] = cB[1]; colB[idx * 3 + 2] = cB[2];
      params[idx * 4] = bt; params[idx * 4 + 1] = life; params[idx * 4 + 2] = drag; params[idx * 4 + 3] = seed;
      grav[idx] = g;
      sizes[idx] = size;
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aVel', new THREE.BufferAttribute(vels, 3));
  geo.setAttribute('aColorA', new THREE.BufferAttribute(colA, 3));
  geo.setAttribute('aColorB', new THREE.BufferAttribute(colB, 3));
  geo.setAttribute('aParams', new THREE.BufferAttribute(params, 4));
  geo.setAttribute('aGravity', new THREE.BufferAttribute(grav, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 300);

  const mkMat = (mirror) => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio }, uMirror: { value: mirror }, uWaterY: { value: -6.2 } },
    vertexShader: makeFWVert(), fragmentShader: FW_FRAG,
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
  });
  const mat = mkMat(0), mirrorMat = mkMat(1);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  const mirrorPoints = new THREE.Points(geo, mirrorMat);
  mirrorPoints.frustumCulled = false;

  // ===== 发射曳光彗星 + 尾迹（CPU 轻量更新少量点） =====
  const TRAIL_PER = 160;
  const trailTotal = plan.length * TRAIL_PER;
  const tPos = new Float32Array(trailTotal * 3);
  const tCol = new Float32Array(trailTotal * 3);
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage));
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3).setUsage(THREE.DynamicDrawUsage));
  tGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 300);
  const tMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vCol;
      void main() {
        vCol = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(3.6 * (20.0 / max(4.0, -mv.z)), 1.5, 4.5);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vCol;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d2 = dot(p, p);
        if (d2 > 1.0) discard;
        gl_FragColor = vec4(vCol * (1.0 - d2), 1.0);
      }`,
    vertexColors: true,
  });
  const trailPoints = new THREE.Points(tGeo, tMat);
  trailPoints.frustumCulled = false;

  // ===== 爆心闪光 Sprite 与冲击波环 =====
  const flashTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,248,225,1)');
    g.addColorStop(0.18, 'rgba(255,215,140,0.72)');
    g.addColorStop(0.5, 'rgba(255,120,60,0.20)');
    g.addColorStop(1, 'rgba(255,80,40,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();

  const flashes = plan.map(() => {
    const m = new THREE.SpriteMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const s = new THREE.Sprite(m);
    s.visible = false;
    return s;
  });

  const ringGeo = new THREE.RingGeometry(0.986, 1.0, 128);
  const rings = [0].map(idx => {    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.9, 0.35), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(ringGeo, m);
    mesh.visible = false;
    mesh.userData.planIdx = idx;
    return mesh;
  });

  const group = new THREE.Group();
  group.add(points, mirrorPoints, trailPoints);
  flashes.forEach(s => group.add(s));
  rings.forEach(r => group.add(r));

  // 弧线流光尾迹 LineSegments（菊花/垂柳/变色星雨的火树银花本体）
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(linePos), 3));
  lGeo.setAttribute('aVel', new THREE.BufferAttribute(new Float32Array(lineVel), 3));
  lGeo.setAttribute('aColorA', new THREE.BufferAttribute(new Float32Array(lineCA), 3));
  lGeo.setAttribute('aColorB', new THREE.BufferAttribute(new Float32Array(lineCB), 3));
  lGeo.setAttribute('aParams', new THREE.BufferAttribute(new Float32Array(lineParams), 4));
  lGeo.setAttribute('aLG', new THREE.BufferAttribute(new Float32Array(lineLG), 2));
  lGeo.setAttribute('aFrac', new THREE.BufferAttribute(new Float32Array(lineFrac), 1));
  lGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 400);
  const lMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: FW_LINE_VERT, fragmentShader: FW_LINE_FRAG,
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
  });
  const lineSeg = new THREE.LineSegments(lGeo, lMat);
  lineSeg.frustumCulled = false;
  group.add(lineSeg);

  const flightTime = 0.95;

  function update(t) {
    mat.uniforms.uTime.value = t;
    mirrorMat.uniforms.uTime.value = t;
    lMat.uniforms.uTime.value = t;

    // 更新发射尾迹：每颗粒子在其出生时刻的抛物线弹头位置生成，寿命仅 0.36s 形成修长彗尾；
    // 爆点时刻 bt 后迅速熄灭，绝不在爆心提前抱团成白球（根治 15.5s/17.0s 预亮白球与中心龙珠）
    tPos.fill(0); tCol.fill(0);
    const trailLife = 0.36;
    plan.forEach((b, bi) => {
      const [bt, ox, oy, oz] = b;
      const dxRel = ox - STAGE_X;
      const t0 = bt - flightTime;
      for (let k = 0; k < TRAIL_PER; k++) {
        const tEmit = t0 + (k / (TRAIL_PER - 1)) * (flightTime - 0.015);
        const age = t - tEmit;
        const idx = (bi * TRAIL_PER + k) * 3;
        const afterBurst = t >= bt ? Math.exp(-(t - bt) * 45.0) : 1.0;
        if (age < 0 || age > trailLife || t > bt + 0.12) { tPos[idx + 1] = -999; continue; }
        const u = (tEmit - t0) / flightTime;
        const eu = u * u * 0.35 + u * 0.65;
        const sx = ox * (0.35 + 0.65 * eu) + dxRel * 0.2 * (1 - eu);
        const sy = -6.3 + (oy + 6.3) * eu;
        const sz = oz + Math.sin(u * Math.PI) * 0.6;
        // 尾迹火星脱离后轻微散落（范围随年龄扩大，越老越淡）
        const spread = 0.02 + age * 0.20;
        const jx = Math.sin(k * 12.9898 + bi * 3.1) * spread;
        const jz = Math.cos(k * 7.233 + bi * 1.7) * spread;
        const jy = -age * age * 1.4 + Math.sin(k * 3.7) * spread * 0.4;
        tPos[idx] = sx + jx; tPos[idx + 1] = sy + jy; tPos[idx + 2] = sz + jz;
        const fade = Math.pow(1 - age / trailLife, 2.0) * afterBurst * 0.48;
        tCol[idx] = fade * 0.95; tCol[idx + 1] = fade * 0.46; tCol[idx + 2] = fade * 0.11;
      }
    });
    tGeo.attributes.position.needsUpdate = true;
    tGeo.attributes.color.needsUpdate = true;

    // 爆心闪光（心形烟花取消中心圆斑闪光，避免“龙珠”感；其余烟花极小极短促）
    plan.forEach((b, bi) => {
      const bt = b[0];
      const tau = t - bt;
      const s = flashes[bi];
      const isHeartType = b[4] === 3;
      if (!isHeartType && tau >= 0 && tau < 0.35) {
        s.visible = true;
        s.position.set(b[1], b[2], b[3]);
        const sc = b[5] * (0.30 + 0.7 * (1 - Math.exp(-tau * 28))) * Math.exp(-tau * 18.0);
        s.scale.set(sc, sc, 1);
        s.material.opacity = Math.exp(-tau * 26.0) * 0.09;
      } else s.visible = false;
    });

    // 冲击波圆环移除（避免环套心形/星云的呼啦圈感）
    rings.forEach(r => { r.visible = false; });
  }

  return { group, update };
}
