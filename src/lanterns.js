// 灯笼系统：960 盏远景灯形微灯河（GPU 解析漂移、陆续点亮） + 26 盏中景 3D 立体小灯 + 近景透光剪纸主天灯
import * as THREE from 'three';
import { STAGE_X, mulberry32 } from './pointclouds.js';

function makeRadialGlowTexture(inner, mid, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.32, mid); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 远景小孔明灯剪影贴图（中心是上圆下收的橘灯形 + 底部金色烛火芯，外圈仅一层极收敛暖光，绝不糊成大圆球）
function makeMiniLanternTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  // 极淡外晕
  const g0 = x.createRadialGradient(64, 66, 4, 64, 66, 62);
  g0.addColorStop(0, 'rgba(255,140,50,0.28)');
  g0.addColorStop(0.5, 'rgba(255,90,25,0.08)');
  g0.addColorStop(1, 'rgba(255,80,20,0)');
  x.fillStyle = g0; x.fillRect(0, 0, 128, 128);
  // 灯身（上圆下收口）
  x.save();
  x.beginPath();
  x.moveTo(64, 24);
  x.bezierCurveTo(98, 24, 104, 52, 96, 86);
  x.quadraticCurveTo(64, 96, 32, 86);
  x.bezierCurveTo(24, 52, 30, 24, 64, 24);
  x.closePath();
  const gl = x.createLinearGradient(0, 24, 0, 92);
  gl.addColorStop(0, 'rgba(225,82,28,0.95)');
  gl.addColorStop(0.55, 'rgba(255,145,48,0.98)');
  gl.addColorStop(1, 'rgba(255,225,145,1.0)');
  x.fillStyle = gl; x.fill();
  x.restore();
  // 底口烛火亮芯
  const g1 = x.createRadialGradient(64, 88, 0, 64, 88, 16);
  g1.addColorStop(0, 'rgba(255,248,210,1)');
  g1.addColorStop(1, 'rgba(255,200,100,0)');
  x.fillStyle = g1; x.fillRect(40, 66, 48, 44);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createLanternSystem(cfg, lamps, envCanvas, midLamps = []) {
  const group = new THREE.Group();
  const WATER_Y = -6.2;

  // ===== 1. 远景 960 盏微灯河（自定义 Shader：严格限制像素尺寸在 2.2~12.5px，陆续点亮升空） =====
  const n = lamps.length;
  const rPos = new Float32Array(n * 3);
  const rInfo = new Float32Array(n * 4); // riseSpeed, swayAmp, launchTime, phase
  for (let i = 0; i < n; i++) {
    const L = lamps[i];
    rPos[i * 3] = L.bx; rPos[i * 3 + 1] = L.by - 8.0; rPos[i * 3 + 2] = L.bz; // 初始起点下移 8m（从低空升起）
    rInfo[i * 4] = L.riseSpeed * 2.4;
    rInfo[i * 4 + 1] = L.swayAmp;
    rInfo[i * 4 + 2] = 12.85 + L.delay * 1.25 + L.phase * 0.15;
    rInfo[i * 4 + 3] = L.phase;
  }
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  rGeo.setAttribute('aInfo', new THREE.BufferAttribute(rInfo, 4));
  rGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 10, -40), 200);

  const lanternTex = makeMiniLanternTexture();
  const farVert = `
    attribute vec4 aInfo;
    uniform float uTime;
    varying float vAlpha;
    varying float vHue;
    void main() {
      float launch = aInfo.z;
      float age = max(0.0, uTime - launch);
      float ph = aInfo.w;
      vec3 p = position;
      // 升空：前 1.8s 加速离水，随后匀速缓升 + 横向微风摇摆
      p.y += age * aInfo.x * (1.0 - exp(-age * 0.85)) * 1.15 + age * 0.24;
      p.x += sin(age * 0.45 + ph) * aInfo.y * 1.6 + age * 0.14;
      p.z += cos(age * 0.38 + ph) * aInfo.y;
      vec4 mv = viewMatrix * vec4(p, 1.0);
      float dist = max(1.0, -mv.z);
      float pxSize = clamp(255.0 / dist + 3.4, 4.4, 21.0);
      gl_PointSize = pxSize;
      gl_Position = projectionMatrix * mv;
      float fadeIn = smoothstep(0.0, 1.2, age);
      float flick = 0.86 + 0.14 * sin(uTime * 4.2 + ph * 5.0);
      vAlpha = (launch > uTime ? 0.0 : 1.0) * fadeIn * flick * 0.62 * (1.0 - smoothstep(19.3, 21.5, uTime));
      vHue = fract(ph * 3.7);
    }`;
  const farFrag = `
    varying float vAlpha;
    varying float vHue;
    void main() {
      if (vAlpha < 0.01) discard;
      vec2 uv = gl_PointCoord - 0.5;
      float r = length(uv) * 2.0;
      if (r > 1.0) discard;
      // 电影镜头柔焦散景（bokeh）：中心暖烛光 + 柔焦圆盘，边缘干净不成碎噪点
      float core = exp(-r * r * 4.2);
      float disc = smoothstep(1.0, 0.55, r) * 0.42;
      vec3 warm = mix(vec3(1.0, 0.52, 0.16), vec3(0.95, 0.22, 0.10), vHue);
      vec3 col = warm * (core + disc * 0.55) + vec3(1.0, 0.78, 0.42) * pow(core, 3.0) * 0.45;
      gl_FragColor = vec4(col * vAlpha * 0.85, 1.0);
    }`;
  const farMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMap: { value: lanternTex } },
    vertexShader: farVert, fragmentShader: farFrag,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const farPoints = new THREE.Points(rGeo, farMat);
  farPoints.frustumCulled = false;
  group.add(farPoints);

  // ===== 2. 手工纸灯笼质感系统：16 瓣瓜棱几何 + 内部烛火薄纸透射 Shader + 剪纸福字 + 紫檀牌丝线流苏 =====
  const LANTERN_VERT = `
    varying vec2 vUv;
    varying vec3 vLocal;
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    void main() {
      vUv = uv;
      vLocal = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const LANTERN_FRAG = `
    uniform sampler2D uMap;
    uniform float uTime;
    uniform float uGlow;   // 烛火点亮强度（淡入淡出用）
    uniform float uAlpha;  // 整体不透明度
    varying vec2 vUv;
    varying vec3 vLocal;
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    void main() {
      vec3 paper = texture2D(uMap, vUv).rgb; // 线性色（sRGB 贴图已被 Three 解码）

      // 1) 内部烛火点光透射：火苗在灯内下方，近处纸面暖亮、远端渐暗
      vec3 flameLocal = vec3(0.0, 0.34 + sin(uTime * 6.7) * 0.012, 0.0);
      float dF = length((vLocal - flameLocal) * vec3(1.0, 0.88, 1.0));
      float innerGlow = exp(-pow(dF / 0.92, 2.0));
      float flameFlicker = 0.94 + 0.04 * sin(uTime * 9.3) + 0.03 * sin(uTime * 17.1);

      // 2) 薄纸壳视线透射（纸灯笼核心光学特征：视线正对的大腹透亮，边缘掠射处纸厚呈深枣红）
      vec3 V = normalize(cameraPosition - vWorldPos);
      float ndv = abs(dot(normalize(vNormalW), V));
      float viewTrans = pow(ndv, 0.52);

      // 3) 16 根竹篾骨架在凹槽处的柔和暗影（与几何 16 瓜棱凹槽精确对齐）+ 细纬箍暗线
      float theta = atan(vLocal.x, vLocal.z);
      float ph = fract(theta * 2.5464791);
      float dRib = min(ph, 1.0 - ph);
      float ribShade = mix(0.60, 1.0, smoothstep(0.005, 0.026, dRib));
      ribShade *= 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.0045, dRib));
      float band = abs(fract(vLocal.y * 4.4) - 0.5);
      float bandShade = 1.0 - 0.045 * (1.0 - smoothstep(0.0, 0.035, band));

      // 4) 上下口沿竹圈收口压暗（无缝过渡木箍）
      float capShade = mix(0.45, 1.0, smoothstep(0.03, 0.11, vLocal.y)) * mix(0.48, 1.0, 1.0 - smoothstep(1.44, 1.52, vLocal.y));

      float lightLevel = (0.28 + 1.05 * innerGlow) * (0.34 + 0.86 * viewTrans) * flameFlicker;
      vec3 colPaper = paper * lightLevel * ribShade * bandShade * capShade * uGlow;
      // 泥金题字颜料遮盖烛光透射，改为金粉微反光质感（温润暗金，不发光、不糊成亮斑）
      float goldMask = smoothstep(0.11, 0.32, paper.g);
      vec3 goldLit = paper * (0.62 + 0.48 * viewTrans) * flameFlicker * ribShade * uGlow * 0.92;
      vec3 col = mix(colPaper, goldLit, goldMask * 0.88);
      // 烛心暖金内透柔和补色（只在大腹最透处微泛，绝不冲白）
      col += vec3(0.34, 0.13, 0.025) * pow(innerGlow, 2.4) * viewTrans * 0.35 * uGlow;

      gl_FragColor = vec4(col, uAlpha);
    }`;

  function makePaperShadeGeo() {
    const profile = [
      [0.40, 0.00], [0.47, 0.04], [0.58, 0.11], [0.70, 0.24],
      [0.79, 0.45], [0.83, 0.72], [0.81, 0.98], [0.71, 1.23],
      [0.55, 1.41], [0.42, 1.49], [0.385, 1.54],
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 128);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const theta = Math.atan2(x, z);
      // 16 瓣瓜棱：竹骨槽处微内收、瓣间灯肚饱满外鼓
      const flute = 1.0 - 0.042 * Math.pow(0.5 + 0.5 * Math.cos(theta * 16.0), 1.5);
      pos.setX(i, x * flute); pos.setZ(i, z * flute);
    }
    geo.computeVertexNormals();
    return geo;
  }
  const shadeGeo = makePaperShadeGeo();

  // 手工宣纸纤维绘制（细纤维丝与云絮，深朱纸上微微透光肌理）
  function paintPaperFibers(g, W, H, rng) {
    for (let i = 0; i < 16000; i++) {
      const px = rng() * W, py = rng() * H;
      const len = 5 + rng() * 22, a = rng() * Math.PI * 2;
      g.strokeStyle = rng() > 0.45 ? `rgba(255,190,120,${0.018 + rng() * 0.035})` : `rgba(92,16,8,${0.02 + rng() * 0.04})`;
      g.lineWidth = 0.8 + rng() * 0.9;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); g.stroke();
    }
  }

  // 主灯贴图：2048x1024 深朱手工宣纸 + 泥金缠枝卷草暗纹 + 竖排泥金「春信」题字 + 深绛小印（无大黄圆饼，书卷雅致）
  const shadeTex = (() => {
    const W = 2048, H = 1024;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const rng = mulberry32(202701);

    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, '#9f1f14'); lg.addColorStop(0.42, '#c9321b'); lg.addColorStop(0.78, '#bf2a17'); lg.addColorStop(1, '#9a1d12');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);

    // 泥金缠枝莲卷草暗纹（极细古金线、低透明，铺满灯身，透出文人宫灯底蕴）
    g.save();
    g.strokeStyle = 'rgba(214, 160, 72, 0.20)';
    g.lineWidth = 2.2;
    for (let col = 0; col < 16; col++) {
      for (let row = 0; row < 3; row++) {
        const ox = (col + 0.5) * (W / 16);
        const oy = 230 + row * 285;
        g.save();
        g.translate(ox, oy);
        g.scale(0.62, 1.0); // 补偿圆柱周长/高度展开比例，让卷草在三维灯身上呈正圆比例
        for (const dir of [1, -1]) {
          g.save(); g.scale(dir, 1);
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(38, -26, 78, -12, 74, 22);
          g.bezierCurveTo(70, 52, 30, 50, 32, 26);
          g.bezierCurveTo(33, 12, 50, 14, 48, 24);
          g.stroke();
          // 小叶卷须
          g.beginPath();
          g.moveTo(18, -10);
          g.quadraticCurveTo(28, -38, 54, -36);
          g.stroke();
          g.restore();
        }
        // 中心团花小蕊
        g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
    }
    g.restore();

    // 上下两道细泥金箍线（距上下口沿内收处）
    for (const yy of [92, 932]) {
      g.strokeStyle = 'rgba(228, 176, 86, 0.58)';
      g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke();
      g.strokeStyle = 'rgba(228, 176, 86, 0.28)';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, yy + (yy < 500 ? 12 : -12)); g.lineTo(W, yy + (yy < 500 ? 12 : -12)); g.stroke();
    }

    // 竖排泥金「春信」二字（位于画布 u=0.5 正中，圆柱展开时横向压窄补偿比例，保证三维里字形端方）
    g.save();
    g.translate(W / 2, 0);
    g.scale(0.60, 1.0);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const paintGoldChar = (ch, cy) => {
      g.font = `400 212px LXGWKai, KaiTi, serif`;
      // 泥金叠色：底层暖赭金、表层浅金高光错开 1px 制造金箔厚度
      g.fillStyle = 'rgba(122, 72, 18, 0.55)';
      g.fillText(ch, 2, cy + 3);
      const gg = g.createLinearGradient(-80, cy - 100, 80, cy + 100);
      gg.addColorStop(0, '#f3cf7c'); gg.addColorStop(0.5, '#e0b055'); gg.addColorStop(1, '#c89235');
      g.fillStyle = gg;
      g.fillText(ch, 0, cy);
    };
    paintGoldChar('春', 398);
    paintGoldChar('信', 628);
    // 深绛方印（阴刻细框 + 泥金小字「吉」）落在「信」字下方
    g.save();
    g.translate(0, 812);
    g.scale(0.92, 0.92);
    g.fillStyle = 'rgba(96, 14, 10, 0.92)';
    g.beginPath(); g.roundRect(-38, -38, 76, 76, 7); g.fill();
    g.strokeStyle = 'rgba(232, 184, 96, 0.85)'; g.lineWidth = 2.5;
    g.strokeRect(-30, -30, 60, 60);
    g.fillStyle = 'rgba(236, 190, 104, 0.92)';
    g.font = '400 44px LXGWKai, KaiTi, serif';
    g.fillText('吉', 0, 2);
    g.restore();
    g.restore();

    // 宣纸纤维覆盖整盏灯（字与暗纹都融在同一张纸里）
    paintPaperFibers(g, W, H, rng);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  })();

  const mainLamp = new THREE.Group();

  const shadeMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: shadeTex }, uTime: { value: 0 }, uGlow: { value: 1 }, uAlpha: { value: 1 } },
    vertexShader: LANTERN_VERT, fragmentShader: LANTERN_FRAG,
    transparent: true, depthWrite: true, side: THREE.FrontSide,
  });
  const shade = new THREE.Mesh(shadeGeo, shadeMat);
  mainLamp.add(shade);

  // 上下朱漆木箍 + 古铜金线包边 + 顶部提环红绳
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3d130b, roughness: 0.62, metalness: 0.12, emissive: 0x1c0603, emissiveIntensity: 0.35 });
  const goldRimMat = new THREE.MeshStandardMaterial({ color: 0xc9933b, roughness: 0.38, metalness: 0.72, emissive: 0x4d2808, emissiveIntensity: 0.35 });
  const redCordMat = new THREE.MeshStandardMaterial({ color: 0x9e1518, roughness: 0.78, emissive: 0x2c0506, emissiveIntensity: 0.3 });

  function addCapRing(y, r, h) {
    const grp = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64), woodMat);
    cyl.position.y = y; grp.add(cyl);
    for (const dy of [-h * 0.46, h * 0.46]) {
      const tor = new THREE.Mesh(new THREE.TorusGeometry(r + 0.003, 0.0065, 10, 64), goldRimMat);
      tor.rotation.x = Math.PI / 2; tor.position.y = y + dy; grp.add(tor);
    }
    return grp;
  }
  mainLamp.add(addCapRing(0.022, 0.425, 0.062));
  mainLamp.add(addCapRing(1.525, 0.398, 0.062));

  // 顶部古铜提环 + 短红提绳结
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.010, 12, 32), goldRimMat);
  bail.position.set(0, 1.60, 0); mainLamp.add(bail);
  const topKnot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 12), redCordMat);
  topKnot.scale.set(1, 1.35, 1); topKnot.position.set(0, 1.57, 0); mainLamp.add(topKnot);
  const topCord = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.28, 8), redCordMat);
  topCord.position.set(0, 1.80, 0); mainLamp.add(topCord);

  // 底部红绳结扣 + 紫檀木平安小腰牌 + 90 丝真丝流苏（随风微摆）
  const tagPivot = new THREE.Group();
  tagPivot.position.set(0, 0.0, 0);
  mainLamp.add(tagPivot);

  const hangCord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.30, 8), redCordMat);
  hangCord.position.y = -0.15; tagPivot.add(hangCord);
  // 中国结盘扣（双环相套）
  for (const rz of [0, Math.PI / 2]) {
    const knotRing = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.011, 10, 24), redCordMat);
    knotRing.rotation.y = rz; knotRing.position.y = -0.31; tagPivot.add(knotRing);
  }

  // 紫檀木牌贴图（深红棕木纹 + 烫金双框 + 楷体平安金字 + 顶部穿孔金环）
  const tagTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 416;
    const g = c.getContext('2d');
    g.fillStyle = '#35130d'; g.fillRect(0, 0, 256, 416);
    const rng = mulberry32(77);
    for (let i = 0; i < 420; i++) {
      const x = rng() * 256;
      g.strokeStyle = `rgba(${rng() > 0.5 ? '120,58,32' : '20,6,4'},${0.08 + rng() * 0.16})`;
      g.lineWidth = 1 + rng() * 2.2;
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (rng() - 0.5) * 16, 140, x + (rng() - 0.5) * 16, 280, x, 416); g.stroke();
    }
    // 圆角烫金边框
    g.strokeStyle = '#cfa04a'; g.lineWidth = 5;
    g.beginPath(); g.roundRect(14, 14, 228, 388, 26); g.stroke();
    g.strokeStyle = 'rgba(207,160,74,0.5)'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(24, 24, 208, 368, 20); g.stroke();
    // 平安二字
    g.fillStyle = '#e8bd63'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '400 112px LXGWKai, serif';
    g.fillText('平', 128, 142); g.fillText('安', 128, 278);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  })();
  const tagSideMat = new THREE.MeshStandardMaterial({ color: 0x2a0d08, roughness: 0.55, metalness: 0.08 });
  const tagFaceMat = new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.48, metalness: 0.16, emissive: 0x3b1408, emissiveIntensity: 0.35 });
  const tagGeo = new THREE.BoxGeometry(0.24, 0.39, 0.026);
  const tagMesh = new THREE.Mesh(tagGeo, [tagSideMat, tagSideMat, tagSideMat, tagSideMat, tagFaceMat, tagFaceMat]);
  tagMesh.position.y = -0.53; tagPivot.add(tagMesh);
  const tagTopRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0045, 8, 20), goldRimMat);
  tagTopRing.position.set(0, -0.335, 0.012); tagPivot.add(tagTopRing);
  // 木牌下方小珠结
  const botBead = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), goldRimMat);
  botBead.position.y = -0.75; tagPivot.add(botBead);

  // 丝线流苏（LineSegments 自定义着色：根部收拢、尾端微散、逐丝高光差异、风中轻摆）
  const TASSEL_N = 96, TASSEL_SEG = 12;
  const tPos = [], tInfo = []; // info: (strandSeed, tFrac, angle)
  for (let s = 0; s < TASSEL_N; s++) {
    const seed = (s * 0.6180339887) % 1;
    const ang = (s / TASSEL_N) * Math.PI * 2;
    for (let j = 0; j < TASSEL_SEG; j++) {
      const t0 = j / TASSEL_SEG, t1 = (j + 1) / TASSEL_SEG;
      tPos.push(0, 0, 0, 0, 0, 0);
      tInfo.push(seed, t0, ang, seed, t1, ang);
    }
  }
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  tGeo.setAttribute('aInfo', new THREE.Float32BufferAttribute(tInfo, 3));
  tGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -1, 0), 2);
  const tasselMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute vec3 aInfo;
      uniform float uTime;
      varying float vShade;
      void main() {
        float seed = aInfo.x, tf = aInfo.y, ang = aInfo.z;
        float len = 0.56 + (seed - 0.5) * 0.07;
        float spread = 0.012 + pow(tf, 1.15) * (0.040 + seed * 0.028);
        float sway = sin(uTime * 2.1 + seed * 3.0 + tf * 2.0) * 0.022 * tf * tf
                   + sin(uTime * 0.9 - 0.6) * 0.055 * tf * tf;
        float swayZ = cos(uTime * 1.7 + seed * 4.0 + tf * 1.5) * 0.018 * tf * tf;
        vec3 p = vec3(cos(ang) * spread + sway, -0.77 - tf * len, sin(ang) * spread + swayZ);
        vShade = (0.62 + 0.38 * fract(seed * 13.7)) * (1.0 - 0.28 * tf);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying float vShade;
      void main() { gl_FragColor = vec4(vec3(0.58, 0.055, 0.045) * vShade * 1.4, 1.0); }`,
  });
  const tasselLines = new THREE.LineSegments(tGeo, tasselMat);
  tagPivot.add(tasselLines);

  group.add(mainLamp);

  // 灯笼外围温润体积光晕（多层暖色径向渐变，不冲白）
  const haloSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: (() => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(128, 128, 4, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,196,105,0.55)');
      g.addColorStop(0.28, 'rgba(255,128,48,0.24)');
      g.addColorStop(0.58, 'rgba(215,60,22,0.075)');
      g.addColorStop(1, 'rgba(180,30,15,0)');
      x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })(),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.42,
  }));
  group.add(haloSprite);

  // ===== 3. 中景素面 3D 小灯（同款瓜棱透纸材质，无圆饼贴花，左下中景漂浮） =====
  // 中景小灯贴图：正朱红宣纸纤维 + 竖向竹篾骨架暗纹 + 上下烫金口箍 + 一枚暖金圆章（近看也是精致宫灯而非橙球）
  const midShadeTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#b82a14'); g.addColorStop(0.22, '#d83c1c'); g.addColorStop(0.55, '#e54520'); g.addColorStop(0.86, '#cf3518'); g.addColorStop(1, '#9e1f10');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    paintPaperFibers(x, 512, 512, mulberry32(99));
    // 竹篾骨架竖棱（32 根，明暗成对）
    for (let k = 0; k < 32; k++) {
      const px = (k / 32) * 512;
      x.fillStyle = 'rgba(70, 8, 4, 0.34)'; x.fillRect(px, 20, 2.4, 472);
      x.fillStyle = 'rgba(255, 120, 48, 0.16)'; x.fillRect(px + 2.4, 20, 2.0, 472);
    }
    // 烫金圆章（四枚，正面及侧面轮转可见）
    for (let m = 0; m < 4; m++) {
      const cx = (m + 0.5) * 128, cy = 258;
      x.save();
      x.strokeStyle = 'rgba(232, 178, 72, 0.85)'; x.lineWidth = 2.5;
      x.beginPath(); x.arc(cx, cy, 34, 0, Math.PI * 2); x.stroke();
      x.fillStyle = 'rgba(245, 192, 86, 0.88)';
      x.font = 'bold 42px "KaiTi", "STKaiti", serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('春', cx, cy + 2);
      x.restore();
    }
    // 上下暗金口箍
    x.fillStyle = '#6e4416'; x.fillRect(0, 0, 512, 18);
    x.fillStyle = '#d8a648'; x.fillRect(0, 14, 512, 4);
    x.fillStyle = '#6e4416'; x.fillRect(0, 494, 512, 18);
    x.fillStyle = '#d8a648'; x.fillRect(0, 494, 512, 4);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  // 共享流苏与小顶盖几何材质（让每盏小灯有完整灯笼形态）
  const capMat = new THREE.MeshBasicMaterial({ color: 0x3d220c });
  const midTasselMat = new THREE.MeshBasicMaterial({ color: 0xc42818 });
  const tasselGeo = new THREE.ConeGeometry(0.075, 0.52, 8);
  tasselGeo.translate(0, -0.26, 0);
  const midLampCount = Math.min(28, midLamps.length);
  const midItems = midLamps.slice(0, midLampCount).map((L, idx) => {
    const Lm = Object.assign({}, L);
    // 左右两侧与远景高低错落分布（围绕主灯形成层次，不挤在底边、不挡中央火种与尾帧信笺）
    const side = idx % 2 === 0 ? -1 : 1;
    Lm.bx = STAGE_X + side * (4.8 + (idx % 8) * 1.55) + Math.sin(idx * 2.3) * 1.1;
    Lm.by = -4.2 + (idx % 5) * 1.55;
    Lm.bz = -7.0 - (idx % 9) * 2.4;
    Lm.riseSpeed = 0.72 + (idx % 5) * 0.14;
    Lm.scale = L.scale * 0.74;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: midShadeTex }, uTime: { value: 0 }, uGlow: { value: 1 }, uAlpha: { value: 1 } },
      vertexShader: LANTERN_VERT, fragmentShader: LANTERN_FRAG,
      transparent: true, depthWrite: false, side: THREE.FrontSide,
    });
    const grp = new THREE.Group();
    const m = new THREE.Mesh(shadeGeo, mat);
    grp.add(m);
    const tas = new THREE.Mesh(tasselGeo, midTasselMat);
    tas.position.set(0, -0.60, 0);
    grp.add(tas);
    grp.visible = false;
    group.add(grp);
    return { mesh: grp, mat, L: Lm, launch: 12.95 + L.delay * 0.95 };
  });

  // 主灯轨迹（叙事闭环：名字旋聚成心愿火种 → 火种落入灯心点亮「春信」主灯 → 主灯领舞千灯烟花 → 飞回左前照亮信笺）
  const mainKeys = [
    { t: 13.50, pos: new THREE.Vector3(STAGE_X + 0.20, 0.52, -1.8), s: 0.24 },
    { t: 14.10, pos: new THREE.Vector3(STAGE_X + 0.20, 1.05, -1.8), s: 0.44 },
    { t: 15.60, pos: new THREE.Vector3(STAGE_X + 4.4, 1.85, -3.5),  s: 0.56 },
    { t: 17.80, pos: new THREE.Vector3(STAGE_X + 4.8, 2.35, -3.8),  s: 0.58 },
    { t: 19.10, pos: new THREE.Vector3(STAGE_X - 1.2, 0.30, 0.5),   s: 0.85 },
    { t: 20.35, pos: new THREE.Vector3(STAGE_X - 2.85, -0.48, 2.4), s: 1.20 },
    { t: 26.0,  pos: new THREE.Vector3(STAGE_X - 2.82, -0.42, 2.4), s: 1.20 },
  ];
  function evalMainPos(t) {
    if (t <= mainKeys[0].t) return { p: mainKeys[0].pos.clone(), s: mainKeys[0].s };
    for (let i = 0; i < mainKeys.length - 1; i++) {
      const a = mainKeys[i], b = mainKeys[i + 1];
      if (t >= a.t && t <= b.t) {
        const u = (t - a.t) / (b.t - a.t);
        const e = u * u * (3 - 2 * u);
        return { p: a.pos.clone().lerp(b.pos, e), s: a.s + (b.s - a.s) * e };
      }
    }
    const last = mainKeys[mainKeys.length - 1];
    return { p: last.pos.clone(), s: last.s };
  }

  function update(t, portraitK = 0) {
    farMat.uniforms.uTime.value = t;
    farPoints.visible = t > 12.8;

    // 中景 26 盏透纸小灯：陆续点亮、从低处升满夜空，尾帧前优雅散去不抢信笺
    for (const it of midItems) {
      const { mesh, mat, L, launch } = it;
      const age = t - launch;
      if (age < 0) { mesh.visible = false; continue; }
      mesh.visible = true;
      const rise = age * L.riseSpeed * 3.4 * (1 - Math.exp(-age * 0.7)) + age * L.riseSpeed * 1.9;
      const y = L.by - 2.6 + rise;
      const x = L.bx + Math.sin(age * L.swayFreq + L.phase) * L.swayAmp * 1.8 + age * 0.12;
      const z = L.bz + Math.cos(age * L.swayFreq * 0.8 + L.phase) * L.swayAmp;
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(L.scale * (0.9 + 0.1 * Math.min(1, age)) * 1.35);
      mesh.rotation.y = L.phase + t * 0.12;
      mesh.rotation.z = Math.sin(t * 0.9 + L.phase) * 0.06;
      const glowIn = Math.min(1, age / 1.2) * (1 - smoothstepJS(18.5, 20.4, t));
      mesh.visible = glowIn > 0.01;
      if (!mesh.visible) continue;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uAlpha.value = 0.98 * glowIn;
      mat.uniforms.uGlow.value = (0.35 + 1.05 * glowIn) * (0.95 + 0.05 * Math.sin(t * 6 + L.phase * 3));
    }

    // 主灯：从火种位置浮现，被心愿火种点亮烛火
    const appear = t >= 13.50;
    mainLamp.visible = haloSprite.visible = appear;
    if (appear) {
      const { p, s } = evalMainPos(t);
      // 竖屏尾帧（portraitK>0）：主灯飞临宣纸上方偏左，暖光自上而下照亮整封来信（横屏 portraitK=0 不变）
      const fk = smoothstepJS(19.4, 21.15, t) * Math.min(1, Math.max(0, portraitK || 0));
      if (fk > 0) {
        const targetP = new THREE.Vector3(STAGE_X - 1.35, 3.88, 0.5); // 左上斜挑一盏灯，留出右上梅枝与下方信纸的三角构图
        p.lerp(targetP, fk);
      }
      const bob = Math.sin(t * 1.05) * 0.055;
      const sca = s * 1.45 * (1 - 0.16 * fk);
      mainLamp.position.set(p.x, p.y + bob, p.z);
      mainLamp.scale.setScalar(sca);
      mainLamp.rotation.y = Math.PI + 0.22 + Math.sin(t * 0.35) * 0.04;
      mainLamp.rotation.z = Math.sin(t * 0.8) * 0.028;
      tagPivot.rotation.z = Math.sin(t * 1.5 - 0.6) * 0.11 + Math.sin(t * 0.7) * 0.035;
      tagPivot.rotation.x = Math.cos(t * 1.2) * 0.06;
      const fadeA = Math.min(1, (t - 13.50) / 0.55);
      const ignite = Math.min(1, Math.max(0, (t - 13.85) / 0.45));
      shadeMat.uniforms.uTime.value = t;
      shadeMat.uniforms.uAlpha.value = fadeA;
      shadeMat.uniforms.uGlow.value = (0.22 + 0.88 * ignite) * (0.97 + 0.03 * Math.sin(t * 7.5));
      shade.visible = fadeA > 0.02;
      tasselMat.uniforms.uTime.value = t;

      haloSprite.position.set(p.x, p.y + 0.82 * sca + bob, p.z - 0.6);
      const hs = 3.1 * s;
      haloSprite.scale.set(hs, hs, 1);
      haloSprite.material.opacity = 0.16 * fadeA;
    }
  }

  return { group, update, mainLamp };
}

function smoothstepJS(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
