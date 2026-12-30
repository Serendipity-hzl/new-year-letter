// 朱金洒金宣纸信封 + 火漆碎裂 + 纸面金色燃烧溶解 + 螺旋彗星与历史队列彗尾（全部原创）
import * as THREE from 'three';
import { STAGE_X, mulberry32 } from './pointclouds.js';
import { TL } from './config.js';

export const ENV_W = 5.2;
export const ENV_H = 3.38;
export const ENV_CENTER = new THREE.Vector3(STAGE_X, 0.2, 0);
export const WAX_LOCAL = new THREE.Vector2(0.0, 0.42); // 火漆在信封局部坐标的位置（封盖交汇尖）

// 绘制高精细洒金宣纸信封贴图（所有纹样金线入贴图，绝不悬空）
export function createEnvelopeCanvas(cfg) {
  const W = 2048, H = 1330;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const rng = mulberry32(777);

  // 宫墙朱红宣纸渐变底
  const g = x.createRadialGradient(W * 0.48, H * 0.42, 80, W * 0.5, H * 0.5, W * 0.72);
  g.addColorStop(0, '#c3242d');
  g.addColorStop(0.55, '#a91b25');
  g.addColorStop(1, '#7e111b');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);

  // 宣纸纤维肌理（细腻丝纹与斑驳云纹）
  for (let i = 0; i < 26000; i++) {
    const px = rng() * W, py = rng() * H;
    const len = 6 + rng() * 26;
    const a = rng() * Math.PI * 2;
    x.strokeStyle = rng() > 0.5 ? `rgba(255,180,160,${0.025 + rng() * 0.04})` : `rgba(60,4,10,${0.03 + rng() * 0.05})`;
    x.lineWidth = 0.8 + rng() * 1.2;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
    x.stroke();
  }
  // 大块淡淡云气暗纹
  for (let i = 0; i < 40; i++) {
    const cx = rng() * W, cy = rng() * H, r = 90 + rng() * 240;
    const cg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    cg.addColorStop(0, `rgba(255,120,100,${0.03 + rng() * 0.03})`);
    cg.addColorStop(1, 'rgba(255,120,100,0)');
    x.fillStyle = cg;
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  }

  // 泥金洒金碎点
  for (let i = 0; i < 4200; i++) {
    const px = rng() * W, py = rng() * H, r = 0.8 + Math.pow(rng(), 3) * 4.2;
    x.fillStyle = `rgba(${225 + Math.floor(rng() * 30)}, ${170 + Math.floor(rng() * 45)}, ${80 + Math.floor(rng() * 40)}, ${0.25 + rng() * 0.65})`;
    x.beginPath();
    x.ellipse(px, py, r, r * (0.5 + rng() * 0.8), rng() * 3, 0, Math.PI * 2);
    x.fill();
  }

  // 泥金双线框（内嵌于贴图，随纸面一起溶解燃烧）
  const goldGrad = x.createLinearGradient(0, 0, W, H);
  goldGrad.addColorStop(0, '#f5d58e');
  goldGrad.addColorStop(0.5, '#d4a248');
  goldGrad.addColorStop(1, '#f0c978');
  x.strokeStyle = goldGrad;
  x.lineWidth = 4.5;
  x.strokeRect(46, 46, W - 92, H - 92);
  x.lineWidth = 1.8;
  x.strokeRect(62, 62, W - 124, H - 124);

  // 四角如意云纹角花（传统回折如意曲线）
  function drawCorner(cx, cy, sx, sy) {
    x.save();
    x.translate(cx, cy); x.scale(sx, sy);
    x.strokeStyle = goldGrad;
    x.lineWidth = 4.5;
    x.beginPath();
    x.moveTo(0, 120); x.lineTo(0, 36);
    x.quadraticCurveTo(0, 0, 36, 0); x.lineTo(120, 0);
    x.moveTo(18, 88); x.quadraticCurveTo(18, 46, 48, 46); x.quadraticCurveTo(86, 46, 88, 18);
    x.moveTo(52, 112); x.bezierCurveTo(52, 70, 70, 52, 112, 52);
    x.stroke();
    // 小如意心点
    x.fillStyle = goldGrad;
    x.beginPath(); x.arc(38, 38, 7, 0, Math.PI * 2); x.fill();
    x.restore();
  }
  drawCorner(82, 82, 1, 1);
  drawCorner(W - 82, 82, -1, 1);
  drawCorner(82, H - 82, 1, -1);
  drawCorner(W - 82, H - 82, -1, -1);

  // 信封封口折痕压暗与金线斜棱（上方倒 V 翻盖结构）
  const apexY = H * 0.376; // 对应局部 y = +0.42 火漆位置（canvas y 向下）
  x.save();
  // 侧翼折痕阴影
  const sg1 = x.createLinearGradient(0, 0, 0, apexY);
  sg1.addColorStop(0, 'rgba(255,190,130,0.10)');
  sg1.addColorStop(1, 'rgba(40,0,5,0.25)');
  x.fillStyle = sg1;
  x.beginPath(); x.moveTo(0, 0); x.lineTo(W / 2, apexY); x.lineTo(0, H * 0.72); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(W, 0); x.lineTo(W / 2, apexY); x.lineTo(W, H * 0.72); x.closePath(); x.fill();

  x.strokeStyle = 'rgba(244,204,120,0.78)';
  x.lineWidth = 3.2;
  x.beginPath(); x.moveTo(46, 46); x.lineTo(W / 2, apexY); x.lineTo(W - 46, 46); x.stroke();
  x.strokeStyle = 'rgba(244,204,120,0.32)';
  x.lineWidth = 2.0;
  x.beginPath(); x.moveTo(46, H * 0.72); x.lineTo(W / 2, H * 0.30); x.lineTo(W - 46, H * 0.72); x.stroke();
  x.restore();

  // 左侧竖排金字「新岁来信」与副题（放在左半侧，避开火漆）
  x.save();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = goldGrad;
  x.shadowColor = 'rgba(255,190,90,0.28)'; x.shadowBlur = 12;
  const chars = Array.from('新岁来信');
  const startX = W * 0.19;
  let cy = H * 0.30;
  x.font = `900 132px SerifBlack, serif`;
  for (const ch of chars) {
    x.fillText(ch, startX, cy);
    cy += 162;
  }
  x.shadowBlur = 0;
  x.font = `400 40px LXGWKai, KaiTi, serif`;
  x.fillStyle = 'rgba(248,216,150,0.85)';
  const sub = Array.from('见字如面');
  let sy2 = H * 0.33;
  for (const ch of sub) { x.fillText(ch, startX + 108, sy2); sy2 += 56; }
  x.restore();

  // 右下烫金方印框 + 英文小字
  x.save();
  x.strokeStyle = goldGrad; x.lineWidth = 3;
  x.strokeRect(W * 0.80, H * 0.75, 74, 74);
  x.fillStyle = goldGrad;
  x.font = `900 50px SerifBlack, serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(cfg.sealText.slice(0, 1) || '安', W * 0.80 + 37, H * 0.75 + 39);

  x.textAlign = 'right';
  x.font = `600 25px "Times New Roman", Georgia, serif`;
  x.fillStyle = 'rgba(246,210,138,0.85)';
  x.fillText('N E W   Y E A R   L E T T E R', W - 98, H - 118);
  x.font = `400 20px "Times New Roman", Georgia, serif`;
  x.fillText('2 0 2 7   ·   H A N D M A D E   W I T H   C O D E', W - 98, H - 84);
  x.restore();

  // 右侧竖向宣纸名签「致 XXX 亲启」（手作笺条质感，暖米黄底不刺眼）
  x.save();
  const tagX = W * 0.728, tagY = H * 0.31, tagW = 148, tagH = 452;
  x.shadowColor = 'rgba(30,0,0,0.5)'; x.shadowBlur = 16; x.shadowOffsetY = 5;
  const tg = x.createLinearGradient(tagX, tagY, tagX + tagW, tagY + tagH);
  tg.addColorStop(0, '#e4cfa8'); tg.addColorStop(1, '#d5bc8f');
  x.fillStyle = tg;
  x.fillRect(tagX, tagY, tagW, tagH);
  x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
  x.strokeStyle = 'rgba(150,24,24,0.65)'; x.lineWidth = 3;
  x.strokeRect(tagX + 10, tagY + 10, tagW - 20, tagH - 20);

  x.fillStyle = '#8c1118';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const nameChars = Array.from(cfg.to).slice(0, 4);
  const nc = nameChars.length;
  // 按字数自适应纵向节奏：4 字名（如「亲爱的你」）字号 46、紧凑排在中段，与上下「致」「亲启」均留足 18px 呼吸缝不重叠
  const topZhi = nc >= 4 ? 46 : 56;
  x.font = `900 ${nc >= 4 ? 36 : 40}px SerifBlack, serif`;
  x.fillText('致', tagX + tagW / 2, tagY + topZhi);
  x.font = `900 ${nc >= 4 ? 46 : (nc === 3 ? 52 : 72)}px SerifBlack, serif`;
  const stepNy = nc >= 4 ? 60 : (nc === 3 ? 72 : 86);
  let ny = tagY + (nc >= 4 ? 104 : (nc === 3 ? 114 : 142));
  for (const ch of nameChars) { x.fillText(ch, tagX + tagW / 2, ny); ny += stepNy; }
  x.font = `900 ${nc >= 4 ? 36 : 38}px SerifBlack, serif`;
  x.fillText('亲', tagX + tagW / 2, tagY + tagH - (nc >= 4 ? 102 : 116));
  x.fillText('启', tagX + tagW / 2, tagY + tagH - (nc >= 4 ? 54 : 66));
  x.restore();

  return c;
}

// 火漆浮雕 bump 贴图
function makeWaxTextures(cfg) {
  const S = 512;
  const bc = document.createElement('canvas'); bc.width = bc.height = S;
  const bx = bc.getContext('2d');
  bx.fillStyle = '#808080'; bx.fillRect(0, 0, S, S);
  // 外圈浮雕同心圆环
  bx.strokeStyle = '#d8d8d8'; bx.lineWidth = 14;
  bx.beginPath(); bx.arc(S / 2, S / 2, S * 0.40, 0, Math.PI * 2); bx.stroke();
  bx.strokeStyle = '#585858'; bx.lineWidth = 6;
  bx.beginPath(); bx.arc(S / 2, S / 2, S * 0.355, 0, Math.PI * 2); bx.stroke();
  // 中央印章字（阳刻凸起）
  bx.fillStyle = '#f0f0f0';
  bx.font = `900 190px SerifBlack, serif`;
  bx.textAlign = 'center'; bx.textBaseline = 'middle';
  const t = cfg.sealText || '新岁';
  if (t.length <= 1) bx.fillText(t, S / 2, S / 2 + 10);
  else {
    bx.font = `900 148px SerifBlack, serif`;
    bx.fillText(t[0], S / 2, S * 0.33);
    bx.fillText(t[1] || t[0], S / 2, S * 0.68);
  }

  // 彩色 map：深朱红蜡质 + 凸起笔画顶部金色干扫
  const cc = document.createElement('canvas'); cc.width = cc.height = S;
  const cx = cc.getContext('2d');
  const g = cx.createRadialGradient(S * 0.38, S * 0.35, 20, S / 2, S / 2, S * 0.52);
  g.addColorStop(0, '#c81a26'); g.addColorStop(0.65, '#9c0f1b'); g.addColorStop(1, '#6f0812');
  cx.fillStyle = g; cx.fillRect(0, 0, S, S);
  // 把 bump 中较亮的部分叠一层金粉擦色
  const bd = bx.getImageData(0, 0, S, S).data;
  const img = cx.getImageData(0, 0, S, S);
  const d = img.data;
  const rng = mulberry32(99);
  for (let i = 0; i < d.length; i += 4) {
    const v = bd[i];
    if (v > 175) {
      const k = (v - 175) / 80 * (0.45 + rng() * 0.55);
      d[i] = d[i] * (1 - k) + 235 * k;
      d[i + 1] = d[i + 1] * (1 - k) + 188 * k;
      d[i + 2] = d[i + 2] * (1 - k) + 96 * k;
    }
  }
  cx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bc);
  return { map, bump };
}

// 纸面燃烧溶解注入（MeshStandardMaterial onBeforeCompile）
function injectBurnShader(mat, burnUniforms) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBurn = burnUniforms.uBurn;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocalPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLocalPos;
        uniform float uBurn;
        float burnHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float burnNoise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(burnHash(i), burnHash(i+vec2(1.0,0.0)), u.x), mix(burnHash(i+vec2(0.0,1.0)), burnHash(i+vec2(1.0,1.0)), u.x), u.y);
        }
      `)
      .replace('#include <dithering_fragment>', `
        float bn = burnNoise(vLocalPos.xy * 5.5) * 0.12 + burnNoise(vLocalPos.xy * 17.0) * 0.05;
        float dist = length(vLocalPos.xy - vec2(0.0, 0.42)) / 3.3 + bn;
        float front = uBurn * 1.32;
        if (dist < front - 0.055) discard;
        float glowBand = 1.0 - smoothstep(0.0, 0.055, abs(dist - (front - 0.028)));
        gl_FragColor.rgb += vec3(0.42, 0.10, 0.012) * glowBand * step(0.001, uBurn);
        #include <dithering_fragment>
      `);
  };
}

export function createEnvelopeScene(cfg, envCanvas) {
  const group = new THREE.Group();
  group.position.copy(ENV_CENTER);

  const map = new THREE.CanvasTexture(envCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpTex = map; // 直接借金线与纸张明暗做轻微凹凸

  const burnU = { uBurn: { value: 0 } };

  // 信封圆角矩形主体
  const r = 0.08;
  const shape = new THREE.Shape();
  const w = ENV_W / 2, h = ENV_H / 2;
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r); shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h); shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h);

  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 });
  // 修正 ExtrudeGeometry 的 UV 为 0..1 平面映射
  const posA = bodyGeo.attributes.position, uvA = bodyGeo.attributes.uv;
  for (let i = 0; i < posA.count; i++) {
    uvA.setXY(i, (posA.getX(i) + w) / ENV_W, (posA.getY(i) + h) / ENV_H);
  }
  const bodyMat = new THREE.MeshStandardMaterial({
    map, bumpMap: bumpTex, bumpScale: 0.008,
    roughness: 0.85, metalness: 0.04,
  });
  injectBurnShader(bodyMat, burnU);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.z = -0.025;
  group.add(body);

  // 立体火漆蜡块（36 块极坐标切片，未碎时严丝合缝拼成一枚火漆）
  const waxGroup = new THREE.Group();
  waxGroup.position.set(WAX_LOCAL.x, WAX_LOCAL.y, 0.045);
  group.add(waxGroup);

  const waxTex = makeWaxTextures(cfg);
  const waxMat = new THREE.MeshPhysicalMaterial({
    map: waxTex.map, bumpMap: waxTex.bump, bumpScale: 0.018,
    roughness: 0.34, metalness: 0.12, clearcoat: 0.55, clearcoatRoughness: 0.28,
  });
  const sideWaxMat = new THREE.MeshStandardMaterial({ color: 0x8a0c16, roughness: 0.42, metalness: 0.08 });

  const chunks = [];
  const waxRng = mulberry32(4242);
  const R = 0.56;
  const radialBounds = [0, 0.26, 0.62, 1.0]; // 三圈
  const counts = [7, 13, 18]; // 每圈块数（共 38 块）
  radialBounds.forEach((_, ri) => {
    const n = counts[ri];
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + ri * 0.13;
      const a1 = ((k + 1) / n) * Math.PI * 2 + ri * 0.13;
      const rIn = radialBounds[ri] * R, rOut = radialBounds[ri + 1] * R;
      // 建楔形扇环 Shape（外边缘加手工蜡饼波浪扰动）
      const s = new THREE.Shape();
      const steps = 5;
      for (let j = 0; j <= steps; j++) {
        const a = a0 + (a1 - a0) * (j / steps);
        const wave = 1 + (ri === 2 ? 0.055 * Math.sin(a * 7) + 0.035 * Math.sin(a * 13 + 1.2) + 0.02 * Math.cos(a * 23) : 0);
        const rr = rOut * wave;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (ri === 0 && j === 0) s.moveTo(0, 0);
        if (j === 0) s.lineTo(px, py); else s.lineTo(px, py);
      }
      if (rIn > 0.01) {
        for (let j = steps; j >= 0; j--) {
          const a = a0 + (a1 - a0) * (j / steps);
          s.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        }
      } else s.lineTo(0, 0);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.075, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.012, bevelSegments: 2 });
      // 平面 UV 映射到整枚火漆贴图（用平移前坐标），随后将几何平移到质心局部原点以支持自转翻滚
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) / (R * 2.2)) + 0.5, (p.getY(i) / (R * 2.2)) + 0.5);
      const cx = Math.cos((a0 + a1) / 2) * (rIn + rOut) * 0.5;
      const cy = Math.sin((a0 + a1) / 2) * (rIn + rOut) * 0.5;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - cx, p.getY(i) - cy, p.getZ(i));
      p.needsUpdate = true;
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, [waxMat, sideWaxMat]);
      mesh.position.set(cx, cy, -0.035);
      waxGroup.add(mesh);
      chunks.push({
        mesh,
        basePos: mesh.position.clone(),
        vel: new THREE.Vector3(cx * (6.5 + waxRng() * 5) + (waxRng() - 0.5) * 2, cy * 7 + 3.5 + waxRng() * 4, 2.5 + waxRng() * 5),
        spin: new THREE.Vector3((waxRng() - 0.5) * 14, (waxRng() - 0.5) * 14, (waxRng() - 0.5) * 10),
      });
    }
  });

  // 信封正面柔光与火漆点光
  const hitLight = new THREE.PointLight(0xffb45e, 0, 18, 1.6);
  hitLight.position.set(WAX_LOCAL.x, WAX_LOCAL.y, 0.9);
  group.add(hitLight);

  // ===== 螺旋彗星与历史队列尾迹 =====
  // 彗星轨迹：从左下方画面内掠过，拖曳修长金红尾迹上扬撞入火漆中心（全程避开左侧「新岁来信」竖字）
  const P0 = new THREE.Vector3(STAGE_X - 4.8, -4.4, 3.2);
  const P1 = new THREE.Vector3(STAGE_X - 4.5, -1.3, 2.4);
  const P2 = new THREE.Vector3(STAGE_X - 2.5, 2.1, 1.0);
  const P3 = new THREE.Vector3(STAGE_X + WAX_LOCAL.x, ENV_CENTER.y + WAX_LOCAL.y, 0.16);

  function cometPos(u) {
    const iu = 1 - u;
    const bx = iu * iu * iu * P0.x + 3 * iu * iu * u * P1.x + 3 * iu * u * u * P2.x + u * u * u * P3.x;
    const by = iu * iu * iu * P0.y + 3 * iu * iu * u * P1.y + 3 * iu * u * u * P2.y + u * u * u * P3.y;
    const bz = iu * iu * iu * P0.z + 3 * iu * iu * u * P1.z + 3 * iu * u * u * P2.z + u * u * u * P3.z;
    // 极轻微的螺旋缠绕（幅度小、圈数少，保证丝滑流畅不生硬折角）
    const amp = 0.28 * Math.pow(1 - u, 1.5);
    const ang = u * Math.PI * 2 * 1.35;
    return new THREE.Vector3(bx + Math.cos(ang) * amp, by + Math.sin(ang) * amp, bz);
  }

  // 彗星头柔光贴图
  const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128;
  {
    const g = glowCanvas.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,252,235,1)');
    gr.addColorStop(0.14, 'rgba(255,220,145,0.85)');
    gr.addColorStop(0.38, 'rgba(255,130,60,0.28)');
    gr.addColorStop(1, 'rgba(255,90,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  const headSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.15, 0.78, 0.32) }));
  headSprite.scale.set(0.62, 0.62, 1);
  const cometLight = new THREE.PointLight(0xffc06a, 3.2, 12, 1.6);

  // 尾迹星点（2600 颗细密金砂沿真实历史曲线分布）
  const TAIL_N = 3600;
  const tailPos = new Float32Array(TAIL_N * 3);
  const tailCol = new Float32Array(TAIL_N * 3);
  const tailR = new Float32Array(TAIL_N * 4);
  const tRng = mulberry32(9001);
  for (let i = 0; i < TAIL_N; i++) {
    tailR[i * 4] = tRng(); tailR[i * 4 + 1] = tRng() * Math.PI * 2;
    tailR[i * 4 + 2] = 0.3 + tRng() * 1.2; tailR[i * 4 + 3] = tRng();
  }
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3).setUsage(THREE.DynamicDrawUsage));
  tailGeo.setAttribute('color', new THREE.BufferAttribute(tailCol, 3).setUsage(THREE.DynamicDrawUsage));
  tailGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 100);
  const tailMat = new THREE.PointsMaterial({ size: 0.030, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const tailPoints = new THREE.Points(tailGeo, tailMat);
  tailPoints.frustumCulled = false;

  // 彗星流光丝尾丝带（细长锐利金火线，沿真实历史轨迹生长）
  const CR_SEGS = 110;
  const crPos = new Float32Array((CR_SEGS + 1) * 2 * 3);
  const crUv = new Float32Array((CR_SEGS + 1) * 2 * 2);
  const crIdx = [];
  for (let i = 0; i <= CR_SEGS; i++) {
    const u = i / CR_SEGS;
    crUv[(i * 2) * 2] = u; crUv[(i * 2) * 2 + 1] = 0;
    crUv[(i * 2 + 1) * 2] = u; crUv[(i * 2 + 1) * 2 + 1] = 1;
    if (i < CR_SEGS) { const a = i * 2; crIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const crGeo = new THREE.BufferGeometry();
  crGeo.setAttribute('position', new THREE.BufferAttribute(crPos, 3).setUsage(THREE.DynamicDrawUsage));
  crGeo.setAttribute('uv', new THREE.BufferAttribute(crUv, 2));
  crGeo.setIndex(crIdx);
  crGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 100);
  const crMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uOpacity;
      void main(){
        float x = vUv.x; float y = (vUv.y - 0.5) * 2.0;
        float core = exp(-y*y*14.0);
        float glow = exp(-abs(y)*4.0)*0.22;
        vec3 col = mix(vec3(0.65,0.14,0.03), vec3(1.25,0.78,0.26), pow(x, 1.4));
        float fade = pow(x, 1.4) * smoothstep(0.0, 0.10, x);
        gl_FragColor = vec4(col * (core + glow) * fade * uOpacity, 1.0);
      }`,
  });
  const crMesh = new THREE.Mesh(crGeo, crMat);
  crMesh.frustumCulled = false;
  const fxGroup = new THREE.Group();
  fxGroup.add(headSprite, cometLight, tailPoints, crMesh);

  function update(t) {
    const tHit = TL.sealHit;
    // 信封本体在 1.95s 后完全消失
    group.visible = t < TL.envGone + 0.05;

    if (t < tHit) {
      burnU.uBurn.value = 0;
      // 信封静立微呼吸（只动模型本体，镜头绝不乱动，绝不扭曲边界）
      group.rotation.y = Math.sin(t * 0.9) * 0.025;
      group.rotation.x = Math.sin(t * 0.7) * 0.015;
      group.position.y = ENV_CENTER.y + Math.sin(t * 1.4) * 0.025;
      // 火漆完整拼合
      chunks.forEach(c => { c.mesh.position.copy(c.basePos); c.mesh.rotation.set(0, 0, 0); c.mesh.scale.setScalar(1); });
      hitLight.intensity = 0;
    } else {
      const tb = t - tHit;
      burnU.uBurn.value = Math.min(1, tb / 0.28);
      // 燃烧时信封受冲击轻微震动（衰减很快，幅度克制）
      const shake = Math.exp(-tb * 9) * 0.035;
      group.rotation.z = Math.sin(tb * 60) * shake;
      group.rotation.y = 0; group.rotation.x = 0;
      group.position.y = ENV_CENTER.y;

      // 火漆碎块飞溅
      chunks.forEach(c => {
        const m = c.mesh;
        m.position.x += 0; // 位置用解析初值重算
        // 保存每块基准位置（第一次计算时记录）
        if (c.basePos === undefined) c.basePos = m.position.clone();
        const g = 13.5;
        m.position.set(
          c.basePos.x + c.vel.x * tb,
          c.basePos.y + c.vel.y * tb - 0.5 * g * tb * tb,
          c.basePos.z + c.vel.z * tb
        );
        m.rotation.set(c.spin.x * tb, c.spin.y * tb, c.spin.z * tb);
        const sc = Math.max(0.001, 1 - Math.max(0, Math.min(1, (tb - 0.18) / 0.30)));
        m.scale.setScalar(sc);
      });
      hitLight.intensity = 2.4 * Math.exp(-tb * 4.5);
    }

    // 彗星与尾迹（0 ~ 1.15s 飞行，撞击后彗星头化为一颗冲入星云核心的流光继续飞 0.8s）
    if (t < tHit + 1.1) {
      fxGroup.visible = true;
      const u = Math.min(1, t / tHit);
      const easedU = u < 1 ? u * (0.62 + 0.38 * u) : 1; // 初速利落入画，末端加速冲向火漆！
      // 注意 cometPos 定义在 u=1 时为 P3 火漆位置，easedU 单调到 1 正好撞点
      const pos = cometPos(easedU);
      headSprite.position.copy(pos);
      const headSc = t < tHit ? (0.30 + u * 0.13) : (0.55 * Math.exp(-(t - tHit) * 8));
      headSprite.scale.setScalar(Math.max(0.01, headSc));
      headSprite.material.opacity = t < tHit ? 1 : Math.exp(-(t - tHit) * 5);
      cometLight.position.copy(pos);
      cometLight.intensity = t < tHit ? (0.9 + u * 2.0) : 3.0 * Math.exp(-(t - tHit) * 5);

      // 尾迹星点（沿历史轨迹细金沙）
      for (let i = 0; i < TAIL_N; i++) {
        const age = tailR[i * 4] * 0.70;
        const tHist = Math.min(tHit, t - age);
        const idx = i * 3;
        if (tHist < 0.01 || tHist > tHit) {
          tailPos[idx] = 0; tailPos[idx + 1] = -999; tailPos[idx + 2] = 0;
          tailCol[idx] = tailCol[idx + 1] = tailCol[idx + 2] = 0;
          continue;
        }
        const uh = Math.min(1, tHist / tHit);
        const eh = uh < 1 ? uh * (0.62 + 0.38 * uh) : 1;
        const hp = cometPos(eh);
        const spread = 0.025 + age * 0.26 * tailR[i * 4 + 2];
        const a = tailR[i * 4 + 1] + age * 4.0;
        tailPos[idx] = hp.x + Math.cos(a) * spread;
        tailPos[idx + 1] = hp.y + Math.sin(a) * spread - age * age * 0.9;
        tailPos[idx + 2] = hp.z + (tailR[i * 4 + 3] - 0.5) * spread;
        const lifeFade = Math.pow(1 - age / 0.70, 2.0);
        const bright = (0.28 + tailR[i * 4 + 3] * 0.65) * lifeFade;
        tailCol[idx] = bright * 1.15; tailCol[idx + 1] = bright * 0.58; tailCol[idx + 2] = bright * 0.15;
      }
      tailGeo.attributes.position.needsUpdate = true;
      tailGeo.attributes.color.needsUpdate = true;

      // 流光丝带：尾部在 t - 0.62，头部随彗星前进（撞击后被吸入爆心收拢消失）
      const tHead = Math.min(t, tHit);
      const tTail = Math.max(0, t - 0.62);
      const spanT = Math.max(0.001, tHead - tTail);
      crMat.uniforms.uOpacity.value = t < tHit ? 1.0 : Math.max(0, 1 - (t - tHit) / 0.55);
      crMesh.visible = crMat.uniforms.uOpacity.value > 0.01;
      if (crMesh.visible) {
        // 相机世界位置近似从 projectionMatrix 不可直接取，用视线方向 (0,0,1) 叉积即可（正交感镜头）
        const pts = [];
        for (let i = 0; i <= CR_SEGS; i++) {
          const u = i / CR_SEGS;
          const th = tTail + u * spanT;
          const uh = Math.min(1, th / tHit);
          const eh = uh < 1 ? uh * (0.62 + 0.38 * uh) : 1;
          pts.push(cometPos(eh));
        }
        const tmpT = new THREE.Vector3(), side = new THREE.Vector3(), zAxis = new THREE.Vector3(0, 0, 1);
        for (let i = 0; i <= CR_SEGS; i++) {
          tmpT.subVectors(pts[Math.min(CR_SEGS, i + 1)], pts[Math.max(0, i - 1)]).normalize();
          side.crossVectors(tmpT, zAxis).normalize();
          const u = i / CR_SEGS;
          const w = 0.11 * Math.pow(u, 1.15) * (t < tHit ? 1 : Math.max(0.05, 1 - (t - tHit) / 0.55));
          const p = pts[i];
          crPos[(i * 2) * 3] = p.x - side.x * w * 0.5;
          crPos[(i * 2) * 3 + 1] = p.y - side.y * w * 0.5;
          crPos[(i * 2) * 3 + 2] = p.z - side.z * w * 0.5;
          crPos[(i * 2 + 1) * 3] = p.x + side.x * w * 0.5;
          crPos[(i * 2 + 1) * 3 + 1] = p.y + side.y * w * 0.5;
          crPos[(i * 2 + 1) * 3 + 2] = p.z + side.z * w * 0.5;
        }
        crGeo.attributes.position.needsUpdate = true;
      }
    } else {
      fxGroup.visible = false;
    }
  }

  return { group, fxGroup, update };
}
