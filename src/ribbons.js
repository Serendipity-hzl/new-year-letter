// 流光金线（抽丝生长式 Billboard Ribbon）：从火漆信封方向抽出的两道细亮金线，绕牡丹外圈拱弧与托弧流转，不压花心、不成绸布
import * as THREE from 'three';
import { STAGE_X } from './pointclouds.js';

const RIBBON_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`;

const RIBBON_FRAG = `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uHead;
  uniform float uTail;
  uniform float uCoreK; // 细核相对整条 billboard 宽度的占比
  uniform vec3 uColCore;
  uniform vec3 uColHalo;

  void main() {
    float x = vUv.x;
    float y = (vUv.y - 0.5) * 2.0; // -1..1（整条宽度）

    // 只在 [uTail, uHead] 存活段发光：实现从信封抽丝生长的动画
    float alive = smoothstep(uTail, uTail + 0.035, x) * (1.0 - smoothstep(uHead - 0.03, uHead, x));
    if (alive * uOpacity < 0.002) discard;

    // 两端细收尖（整条曲线的首尾渐隐为发丝，不生硬截断）
    float taper = pow(sin(clamp(x, 0.0, 1.0) * 3.14159265), 0.85);

    // 换算到「细金线芯」自己的半宽坐标 yCore：细核集中发光，外圈是极柔的金晕
    // 流光沿线宽度轻微呼吸起伏，像液态金丝而非均匀霓虹灯管
    float wBreath = uCoreK * (0.72 + 0.28 * sin(x * 17.0 - uTime * 4.2) * sin(x * 7.3 - uTime * 2.1));
    float yCore = y / max(wBreath, 0.02);
    float core = exp(-yCore * yCore * 2.4);
    float halo = exp(-y * y * 4.2) * 0.16;

    // 沿金线奔跑的流光波（让细金线像液态光在流动，而非静态铁丝）
    float wave = 0.72 + 0.28 * sin(x * 26.0 - uTime * 7.5) + 0.18 * sin(x * 53.0 - uTime * 13.0);
    // 生长头部亮金珠（抽丝前沿的炽热亮点，随 x 接近 uHead 增强）
    float headGlow = exp(-pow((uHead - x) / 0.028, 2.0)) * step(x, uHead) * 1.35 * (1.0 - smoothstep(0.98, 1.0, uHead));

    vec3 col = uColCore * core * wave + uColHalo * halo;
    col += vec3(2.2, 1.55, 0.62) * headGlow * exp(-yCore * yCore * 0.8);
    gl_FragColor = vec4(col * taper * alive * uOpacity, 1.0);
  }
`;

export function createRibbons() {
  const group = new THREE.Group();
  group.renderOrder = 8;
  const SEGS = 260;
  const X = STAGE_X;

  function curveFrom(points) {
    return new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal', 0.5);
  }

  // 三条空间流光轨道（一外拱上弧、一下托弧、一前掠细游丝）：穿插在花冠外圈，绕出层次而不遮花瓣
  const tracks = [
    {
      // 主流光：从左下信封抽丝而起，绕花冠左外侧拱上高空圆月弧，向右上方轻轻飘远
      curve: curveFrom([
        [X - 3.2, -2.05, 1.8],
        [X - 4.95, -0.95, 1.9],
        [X - 5.15, 1.05, 1.2],
        [X - 3.85, 2.95, 0.3],
        [X - 1.25, 3.95, -0.7],
        [X + 1.65, 3.75, -1.3],
        [X + 4.15, 2.45, -0.5],
        [X + 5.65, 1.05, 0.6],
      ]),
      halfW: 0.15, coreK: 0.23, opacity: 0.92,
      tIn: 1.42, tGrow: 2.85, tTail: 0, tTailDur: 1, tailEnd: 0.0, tOut: 6.35, outDur: 1.25,
      coreCol: new THREE.Color(1.72, 1.06, 0.34), haloCol: new THREE.Color(0.85, 0.46, 0.12),
    },
    {
      // 副流光：沿花冠左下向左下裙摆外掠过，贴下方托弧划出柔金弧线，向右侧舒展飞远
      curve: curveFrom([
        [X - 5.65, -2.55, 2.2],
        [X - 3.65, -2.85, 3.3],
        [X - 0.85, -2.85, 3.65],
        [X + 2.05, -2.35, 3.15],
        [X + 4.25, -1.10, 2.1],
        [X + 5.95, 0.25, 1.2],
      ]),
      halfW: 0.13, coreK: 0.23, opacity: 0.86,
      tIn: 1.62, tGrow: 2.65, tTail: 0, tTailDur: 1, tailEnd: 0.0, tOut: 6.25, outDur: 1.2,
      coreCol: new THREE.Color(1.65, 0.98, 0.30), haloCol: new THREE.Color(0.85, 0.38, 0.10),
    },
  ];

  const items = tracks.map((tr) => {
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array((SEGS + 1) * 2 * 3);
    const uvs = new Float32Array((SEGS + 1) * 2 * 2);
    const idx = [];
    for (let i = 0; i <= SEGS; i++) {
      const s = i / SEGS;
      uvs[i * 4] = s; uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = s; uvs[i * 4 + 3] = 1;
      if (i < SEGS) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uHead: { value: 0 },
        uTail: { value: 0 },
        uCoreK: { value: tr.coreK },
        uColCore: { value: tr.coreCol },
        uColHalo: { value: tr.haloCol },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    group.add(mesh);

    // 预计算曲线骨架与法向（丝带宽度方向在水平-竖直平面内偏转，避免与视线平行时变没）
    const pts = [], tangents = [];
    for (let i = 0; i <= SEGS; i++) {
      const p = tr.curve.getPoint(i / SEGS);
      const tg = tr.curve.getTangent(i / SEGS).normalize();
      pts.push(p); tangents.push(tg);
    }
    return { tr, geo, mat, pts, tangents };
  });

  const camDir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);

  function update(t, cameraPos) {
    for (const it of items) {
      const { tr, geo, mat, pts, tangents } = it;
      // 存活时间窗
      if (t < tr.tIn || t > tr.tOut + tr.outDur) {
        it.mat.uniforms.uOpacity.value = 0;
        continue;
      }
      const head = Math.min(1, Math.max(0, (t - tr.tIn) / tr.tGrow));
      const tailK = Math.min(1, Math.max(0, (t - tr.tTail) / tr.tTailDur));
      const tail = tailK * tr.tailEnd;
      const fadeIn = Math.min(1, Math.max(0, (t - tr.tIn) / 0.35));
      const fadeOut = 1 - Math.min(1, Math.max(0, (t - tr.tOut) / tr.outDur));
      mat.uniforms.uTime.value = t;
      mat.uniforms.uHead.value = head;
      mat.uniforms.uTail.value = tail;
      mat.uniforms.uOpacity.value = tr.opacity * fadeIn * (fadeOut * fadeOut * (3 - 2 * fadeOut));

      const posArr = geo.attributes.position.array;
      const camP = cameraPos || new THREE.Vector3(X, 1, 14.5);
      for (let i = 0; i <= SEGS; i++) {
        const p = pts[i], tg = tangents[i];
        camDir.subVectors(camP, p).normalize();
        // 侧向向量 = tangent × camDir，稍微向竖直方向偏转 0.5 以保证屏幕投影始终有一定宽度（不断线）
        side.crossVectors(tg, camDir);
        if (side.lengthSq() < 1e-4) side.crossVectors(tg, upRef);
        side.normalize();
        side.y += 0.42;
        side.normalize();
        const w = tr.halfW;
        posArr[i * 6]     = p.x - side.x * w;
        posArr[i * 6 + 1] = p.y - side.y * w;
        posArr[i * 6 + 2] = p.z - side.z * w;
        posArr[i * 6 + 3] = p.x + side.x * w;
        posArr[i * 6 + 4] = p.y + side.y * w;
        posArr[i * 6 + 5] = p.z + side.z * w;
      }
      geo.attributes.position.needsUpdate = true;
    }
  }

  return { group, update };
}
