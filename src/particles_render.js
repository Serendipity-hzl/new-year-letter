// 主粒子渲染器：InstancedBufferGeometry 公告板 + 屏幕速度拉伸流光 + 十字星芒 + 错峰颜色晕染 + 水面倒影
import * as THREE from 'three';
import { SIM_W, SIM_H, SIM_N, STAGE_X } from './pointclouds.js';

const VERT = `
  attribute vec2 aUv;
  attribute float aSeed;
  uniform sampler2D tPositions;
  uniform sampler2D tVelocity;
  uniform sampler2D tGoals;
  uniform sampler2D tPosGoals;
  uniform float uSlotA;
  uniform float uSlotB;
  uniform float uMorphTime;
  uniform float uMaxDelay;
  uniform float uTime;
  uniform float uSizeScale;
  uniform float uStretch;
  uniform float uAlpha;
  uniform float uMirror;
  uniform float uWaterY;
  uniform float uWeaveP;
  uniform float uWeaveActive;
  uniform float uSilkMix;
  uniform float uBrushBoost;
  uniform float uCocoonDim;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vFlare;
  varying float vBokeh;

  vec2 atlasUV(vec2 uv, float slot) {
    float s = floor(slot + 0.5);
    float col = mod(s, 2.0);
    float row = floor(s / 2.0);
    return (vec2(col, row) + uv) / vec2(2.0, 3.0);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec3 pos = texture2D(tPositions, aUv).xyz;
    vec3 vel = texture2D(tVelocity, aUv).xyz;

    float rDelay = hash12(aUv * 97.31 + 13.7);
    float wc = smoothstep(rDelay * uMaxDelay, rDelay * uMaxDelay + 0.60, uMorphTime);

    vec4 colA = texture2D(tGoals, atlasUV(aUv, uSlotA) + vec2(0.0, 0.0)); // 颜色与位置同图集不同纹理，由外部绑定正确
    vec4 colB = texture2D(tGoals, atlasUV(aUv, uSlotB));

    vec4 mvPos = viewMatrix * vec4(pos, 1.0);
    vec3 velView = (viewMatrix * vec4(vel, 0.0)).xyz;
    vec2 vel2 = velView.xy;
    float sp = length(vel2);
    vec2 dir = sp > 0.001 ? vel2 / sp : vec2(1.0, 0.0);
    vec2 perp = vec2(-dir.y, dir.x);

    // 点基础尺寸（世界半径：屏幕直径 px = colB.a * 12.94 / dist）
    float baseSize = colB.a * 0.0046 * uSizeScale;
    float stretchLen = min(sp * uStretch, baseSize * 4.5);

    if (uMirror > 0.5) {
      // 倒影：先在水下空间镜像位置，再在水平方向做水波扭曲
      float depthBelow = pos.y - uWaterY;
      vec3 mpos = vec3(pos.x, uWaterY - depthBelow, pos.z);
      mpos.x += sin(pos.y * 2.4 + uTime * 2.2 + pos.x * 0.5) * 0.18 * clamp(depthBelow * 0.15 + 0.2, 0.0, 1.4);
      mvPos = viewMatrix * vec4(mpos, 1.0);
      float fade = exp(-max(0.0, depthBelow) * 0.085);
      vAlpha = uAlpha * fade * 0.22;
      baseSize *= 1.35;
    } else {
      vAlpha = uAlpha;
    }

    vBokeh = 0.0;

    // 纯粒子重瓣牡丹（v4_1 原版机制）：含苞暗金铜花苞 -> 笔尖 uWeaveP 扫过泛起柔金点亮闪光 -> 花瓣丝绒本色
    float slot2AlphaMul = 1.0;
    float bloomK = -1.0;
    float slot2Flash = 0.0;
    bool isSlot2Target = (uSlotB > 1.5 && uSlotB < 2.5);
    if (isSlot2Target && uWeaveActive > 0.5) {
      float uEmb = texture2D(tPosGoals, atlasUV(aUv, 2.0)).w;
      float bl = smoothstep(uEmb, uEmb + 0.026, uWeaveP);
      bloomK = bl;
      slot2Flash = exp(-pow(max(0.0, uWeaveP - uEmb) / 0.012, 2.0)) * step(uEmb, uWeaveP);
      slot2AlphaMul = mix(0.32, 0.78, bl);
      baseSize = colB.a * 0.0046 * uSizeScale * mix(0.85, 1.0, bl);
      stretchLen = min(sp * uStretch, baseSize * 3.0);
    }

    // 花落成字「花瓣化砂」：未轮到起飞的花瓣继续在枝头盛放；起飞后离枝化作一缕暖红金砂，落座时柔和隐入金砂题名之下
    if (uSlotA > 1.5 && uSlotA < 2.5 && uSlotB > 2.5 && uSlotB < 3.5) {
      float dly = texture2D(tPosGoals, atlasUV(aUv, uSlotB)).w;
      if (uMorphTime >= dly && uMorphTime < 1.05) {
        float durF = 0.48;
        float kL = clamp((uMorphTime - dly) / durF, 0.0, 1.0);
        float fade = 1.0 - smoothstep(0.42, 0.98, kL);
        float ignite = smoothstep(0.0, 0.16, kL) * (1.0 - smoothstep(0.16, 0.55, kL));
        slot2AlphaMul = mix(0.035, 0.72, fade);
        colB.rgb = mix(colB.rgb, vec3(0.74, 0.42, 0.12), ignite * 0.50);
        baseSize = colB.a * 0.0046 * uSizeScale * (0.95 - 0.15 * kL);
        stretchLen = min(sp * 0.0012, baseSize * 2.2) * (1.0 - kL) * 0.65;
      }
    }

    // 尾帧 Slot 5：粒子只做极细小星尘（大散景与灯河由独立 Sprite 呈现，彻底杜绝叠成白云海）
    if (uBrushBoost > 0.01 && uMirror < 0.5) {
      // 拨沙拉伸收敛在 2.2 倍宽内：吹起的仍是一颗颗分明暖金砂粒，而不是长亮丝叠成白网
      stretchLen = max(stretchLen, min(sp * 0.00095, baseSize * 2.2) * uBrushBoost);
    }

    vec2 offset = dir * position.x * (baseSize * 2.0 + stretchLen) + perp * position.y * baseSize * 2.0;
    mvPos.xy += offset;
    gl_Position = projectionMatrix * mvPos;

    // 颜色在混合窗口内平滑流淌
    vColor = mix(colA.rgb, colB.rgb, smoothstep(0.0, 1.0, wc));
    if (isSlot2Target && uWeaveActive > 0.5 && bloomK >= 0.0) {
      vec3 budCol = vec3(0.11, 0.028, 0.010) + vec3(0.12, 0.055, 0.016) * hash12(aUv * 19.3);
      vColor = mix(budCol, colB.rgb, bloomK) + vec3(0.90, 0.54, 0.16) * slot2Flash * 0.38;
    }
    // 亮度呼吸微闪（幅度克制，保持字形稳定）
    float tw = 0.88 + 0.18 * sin(uTime * (2.4 + aSeed * 4.0) + aSeed * 60.0);
    vColor *= tw;
    // 名字凝成后「丝绒鎏金流光」：每 8 秒一道柔和暖金辉自左向右轻抚掠过「小梁」，金砂温润呼吸如活物，绝不刺白
    if (uSlotB > 2.5 && uSlotB < 3.5 && uMorphTime > 0.88) {
      float dxS = (pos.x - ${(STAGE_X + 0.2).toFixed(2)}) - (mod(uTime * 1.35, 12.0) - 6.0);
      float sweep = exp(-dxS * dxS * 1.5);
      float vis = smoothstep(0.88, 1.05, uMorphTime);
      vColor += vec3(0.30, 0.165, 0.035) * sweep * vis;
    }
    // 心愿灯焰段（Slot 4）保持通透柔光，避免万粒重叠烧白盖住灯笼本体
    if (uSlotB > 3.5 && uSlotB < 4.5 && uMirror < 0.5) {
      vAlpha *= 0.62;
    }

    // 拨沙与聚名「离字雾化」：粒子偏离原字目标笔画越远，越化作稀薄金雾（远端烟带即使堆积也不烧白）；
    // 停留在原字位置的粒子 offD≈0 完全保持醇厚亮度！松手回流时则呈现「远雾如烟、近字点亮」的凝聚奇观！
    if (uSlotB > 2.5 && uSlotB < 3.5 && uMirror < 0.5 && uMorphTime > 0.75) {
      vec3 goalP = texture2D(tPosGoals, atlasUV(aUv, uSlotB)).xyz;
      float offD = length(pos - goalP);
      float thinFog = 0.09 + 0.91 * exp(-offD * 3.3);
      vAlpha *= mix(1.0, thinFog, smoothstep(0.025, 0.18, offD));
      // 拨沙活跃时适度柔化粒子总曝光，金砂保色不发白
      vAlpha *= mix(1.0, 0.70, clamp(uBrushBoost, 0.0, 1.0));
    }
    vAlpha *= slot2AlphaMul * uCocoonDim;
    vUv = uv;
    vFlare = step(0.986, aSeed) * slot2AlphaMul; // 排线间隙粒子不带星芒
  }
`;

const FRAG = `
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vFlare;
  uniform float uMirror;
  varying float vBokeh;

  void main() {
    if (vAlpha < 0.003) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    float d2 = dot(p, p);
    if (d2 > 1.0) discard;
    float I = 0.0;
    if (vBokeh > 0.5 && uMirror < 0.5) {
      float r = sqrt(d2);
      float disc = smoothstep(1.0, 0.82, r);
      float ring = exp(-pow((r - 0.86) / 0.08, 2.0)) * 0.38;
      I = (disc * 0.48 + ring * 0.48) * 0.42 * vAlpha;
    } else {
      float body = pow(1.0 - d2, 1.35);
      float flare = 0.0;
      if (vFlare > 0.5 && uMirror < 0.5) {
        float d = sqrt(d2);
        flare = (exp(-abs(p.x) * 10.0) * exp(-p.y * p.y * 55.0) + exp(-abs(p.y) * 10.0) * exp(-p.x * p.x * 55.0)) * 0.55 * smoothstep(1.0, 0.3, d);
      }
      I = (body + flare) * vAlpha;
    }
    gl_FragColor = vec4(vColor * I, 1.0);
  }
`;

export function createMainParticles(atlases, initialData) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = plane.index;
  geo.attributes.position = plane.attributes.position;
  geo.attributes.uv = plane.attributes.uv;
  geo.instanceCount = SIM_N;

  const uvs = new Float32Array(SIM_N * 2);
  const seeds = new Float32Array(SIM_N);
  for (let i = 0; i < SIM_N; i++) {
    uvs[i * 2] = initialData.randAttr[i * 4];
    uvs[i * 2 + 1] = initialData.randAttr[i * 4 + 1];
    seeds[i] = initialData.randAttr[i * 4 + 2];
  }
  geo.setAttribute('aUv', new THREE.InstancedBufferAttribute(uvs, 2));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 200);

  const mkUniforms = (mirror) => ({
    tPositions: { value: null },
    tVelocity: { value: null },
    tGoals: { value: atlases.colTex }, // 颜色与尺寸来自 colTex
    tPosGoals: { value: atlases.posTex }, // uEmb 刺绣顺序与 meta 来自 posTex
    uSlotA: { value: 0 },
    uSlotB: { value: 0 },
    uMorphTime: { value: 10 },
    uMaxDelay: { value: 1.0 },
    uTime: { value: 0 },
    uSizeScale: { value: 1.0 },
    uStretch: { value: 0.028 },
    uAlpha: { value: 0 },
    uMirror: { value: mirror },
    uWaterY: { value: -6.2 },
    uWeaveP: { value: 1 },
    uWeaveActive: { value: 0 },
    uSilkMix: { value: 0 },
    uBrushBoost: { value: 0 },
    uCocoonDim: { value: 1 },
  });

  const mat = new THREE.ShaderMaterial({
    uniforms: mkUniforms(0),
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Mesh(geo, mat);
  points.frustumCulled = false;

  const mirrorMat = new THREE.ShaderMaterial({
    uniforms: mkUniforms(1),
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.AdditiveBlending,
  });
  const mirrorMesh = new THREE.Mesh(geo, mirrorMat);
  mirrorMesh.frustumCulled = false;

  function update(sim, params) {
    for (const m of [mat, mirrorMat]) {
      m.uniforms.tPositions.value = sim.getPositionTexture();
      m.uniforms.tVelocity.value = sim.getVelocityTexture();
      m.uniforms.uSlotA.value = params.slotA;
      m.uniforms.uSlotB.value = params.slotB;
      m.uniforms.uMorphTime.value = params.morphTime;
      m.uniforms.uMaxDelay.value = params.maxDelay;
      m.uniforms.uTime.value = params.time;
      m.uniforms.uAlpha.value = params.alpha;
      m.uniforms.uSizeScale.value = params.sizeScale ?? 1.0;
      m.uniforms.uStretch.value = params.stretch ?? 0.028;
      m.uniforms.uWeaveP.value = params.weaveP ?? 1.0;
      m.uniforms.uWeaveActive.value = params.weaveActive ?? 0.0;
      m.uniforms.uSilkMix.value = params.silkMix ?? 0.0;
      m.uniforms.uBrushBoost.value = params.brushBoost ?? 0.0;
      m.uniforms.uCocoonDim.value = params.cocoonDim ?? 1.0;
    }
    // 倒影只在粒子显现后渲染
    mirrorMesh.visible = params.alpha > 0.01 && (params.showReflection !== false);
  }

  return { points, mirrorMesh, update };
}
