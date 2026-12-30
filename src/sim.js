// GPGPU 物理粒子模拟（基于 GPUComputationRenderer，位置+速度双纹理积分）
// 特点：引力弹簧 + 错峰启程 + 旋涡切向力 + Curl 湍流 + 鼠标拨散力场 + 孔明灯整体漂移 + 花开收拢
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';
import { SIM_W, SIM_H, STAGE_X } from './pointclouds.js';

const COMMON_GLSL = `
  uniform sampler2D tGoals;
  uniform sampler2D tLamp;
  uniform float uSlotA;
  uniform float uSlotB;
  uniform float uMix;
  uniform float uTime;
  uniform float uMorphTime;
  uniform float uMaxDelay;
  uniform float uBloomOpen;
  uniform float uNameLift;
  uniform float uWeaveP;
  uniform float uWeaveActive;
  uniform float uSilkFloat;
  uniform float uPhysTime;
  uniform vec3 uPointerVel;

  vec2 atlasUV(vec2 uv, float slot) {
    float col = mod(floor(slot + 0.5), 2.0);
    float row = floor(floor(slot + 0.5) / 2.0);
    return (vec2(col, row) + uv) / vec2(2.0, 3.0);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  // 动态目标位置解算（把银河自转、星环旋转、孔明灯漂移、花苞收拢统一处理）
  vec3 resolveGoal(vec2 uv, float slot, vec4 raw) {
    vec3 p = raw.xyz;
    float meta = raw.w;

    // 火漆火星茧球：与解析绽放起点 pStart 保持一致（松散花苞云，非实心小球）
    if (slot < 0.5 && uTime > 1.20) {
      float kC = smoothstep(1.20, 1.44, uTime);
      float sx = hash12(uv * 17.31) - 0.5, sy = hash12(uv * 31.77) - 0.5, sz = hash12(uv * 47.13) - 0.5;
      vec3 cocoon = vec3(${(STAGE_X + 0.25).toFixed(2)}, 0.22, -0.05) + vec3(sx * 3.0, sy * 2.5, sz * 3.0);
      return mix(p, cocoon, kC);
    }

    // 名字整体升空托举
    if (slot > 2.5 && slot < 3.5) p.y += uNameLift;

    // 孔明灯：局部轮廓 + 整灯空间漂移上升
    if (meta > 100.5) {
      float li = meta - 101.0;
      vec2 luv0 = vec2((floor(li) + 0.5) / 256.0, 0.25);
      vec2 luv1 = vec2((floor(li) + 0.5) / 256.0, 0.75);
      vec4 l0 = texture2D(tLamp, luv0);
      vec4 l1 = texture2D(tLamp, luv1);
      float lt = max(0.0, uTime - 12.85 - l1.w * 0.7 - l0.w * 0.28);
      vec3 drift = vec3(
        sin(lt * l1.z + l0.w) * l1.y + lt * 0.12,
        lt * l1.x,
        cos(lt * l1.z * 0.83 + l0.w) * l1.y * 0.6
      );
      p += l0.xyz + drift;
      return p;
    }

    // 星云盘自转（先逆倾斜还原盘面局部 -> 盘面自转 -> 再倾斜回世界；与 pointclouds 的 R_x(-tilt) 严格一致）
    if (abs(meta - 10.0) < 0.5) {
      float tilt = 0.48;
      float ct = cos(tilt), st = sin(tilt);
      vec3 q = vec3(p.x - ${(STAGE_X + 0.9).toFixed(2)}, p.y - 0.35, p.z);
      vec3 local = vec3(q.x, q.y * ct - q.z * st, q.y * st + q.z * ct);
      float a = (uTime - 1.56) * 0.11;
      float ca = cos(a), sa = sin(a);
      local = vec3(local.x * ca - local.y * sa, local.x * sa + local.y * ca, local.z);
      vec3 rot = vec3(local.x, local.y * ct + local.z * st, -local.y * st + local.z * ct);
      return rot + vec3(${(STAGE_X + 0.9).toFixed(2)}, 0.35, 0.0);
    }
    // 流萤群：每只萤火虫在各自目标附近轻柔游弋起伏（真实活物感，绝不死寂）
    if (abs(meta - 12.0) < 0.5) {
      vec2 h1 = vec2(hash12(uv * 31.1), hash12(uv * 67.7)) * 6.28318;
      float ph1 = hash12(uv * 13.3) * 6.28318;
      float tSlow = max(0.0, uTime - 12.6);
      p.x += sin(tSlow * (0.9 + h1.x * 0.12) + ph1) * 0.55 + sin(uTime * 2.3 + ph1 * 3.0) * 0.10;
      p.y += sin(tSlow * (1.1 + h1.y * 0.1) + ph1 * 1.7) * 0.48 + cos(uTime * 3.1 + ph1) * 0.08 + tSlow * 0.28;
      p.z += cos(tSlow * 0.85 + ph1 * 2.1) * 0.42;
      return p;
    }

    // 名字星环旋转（绕 Y 轴）
    if (abs(meta - 11.0) < 0.5) {
      vec3 c = vec3(${(STAGE_X + 0.2).toFixed(2)}, 0.35, -0.6);
      vec3 q = p - c;
      float a = uTime * 0.30;
      float ca = cos(a), sa = sin(a);
      return vec3(q.x * ca + q.z * sa, q.y, -q.x * sa + q.z * ca) + c;
    }

    // 漫天星尘呼吸缓漂（Slot 4 背景星幕）
    if (abs(meta - 12.0) < 0.5) {
      float ph = hash12(uv * 71.3) * 6.2831;
      p.x += sin(uTime * 0.22 + ph) * 0.9;
      p.y += sin(uTime * 0.31 + ph * 1.7) * 0.65 + uTime * 0.06;
      p.z += cos(uTime * 0.19 + ph * 0.6) * 0.6;
      return p;
    }

    // 2027 外围星环缓旋（尾帧苍穹）
    if (abs(meta - 13.0) < 0.5) {
      vec3 c = vec3(${(STAGE_X - 2.4).toFixed(2)}, 4.85, -11.0);
      vec3 q = p - c;
      float a = uTime * 0.12;
      float ca = cos(a), sa = sin(a);
      return vec3(q.x * ca + q.z * sa, q.y, -q.x * sa + q.z * ca) + c;
    }

    // 尾帧近景暖金浮尘（meta=14）与远景灯海散景（meta=15）轻柔呼吸漂浮
    if (abs(meta - 14.0) < 0.5) {
      float ph = hash12(uv * 43.7) * 6.28318;
      p.x += sin(uPhysTime * 0.42 + ph) * 0.45;
      p.y += sin(uPhysTime * 0.56 + ph * 1.3) * 0.38;
      p.z += cos(uPhysTime * 0.37 + ph * 2.1) * 0.34;
      return p;
    }
    if (abs(meta - 15.0) < 0.5) {
      float ph = hash12(uv * 91.3) * 6.28318;
      p.x += sin(uPhysTime * 0.24 + ph) * 0.36;
      p.y += sin(uPhysTime * 0.31 + ph * 1.7) * 0.22;
      return p;
    }

    // 纯粒子重瓣牡丹（v4_1 原版机制）：uWeaveP 笔尖进度扫到哪里，哪片花瓣从 0.3 倍牡丹花苞原位舒展成花瓣
    if (slot > 1.5 && slot < 2.5) {
      if (uWeaveActive > 0.5) {
        float uEmb = clamp(meta, 0.0, 1.0);
        float bl = smoothstep(uEmb, uEmb + 0.026, uWeaveP);
        if (bl < 0.999) {
          vec3 bc = vec3(${(STAGE_X + 0.2).toFixed(2)}, 0.70, 0.0);
          vec3 q = p - vec3(${(STAGE_X + 0.2).toFixed(2)}, 0.02, 0.0);
          vec3 bud = bc + vec3(q.x * 0.40, q.y * 0.42 + 0.06, q.z * 0.40);
          float e = bl * bl * (3.0 - 2.0 * bl);
          return mix(bud, p, e);
        }
      }
      return p;
    }
    return p;
  }

  // 无缝三维旋涡湍流（无散度解析场近似）
  vec3 curlField(vec3 p, float t) {
    float s = 0.42;
    vec3 q = p * s;
    float x = sin(q.y * 1.3 + t * 0.7) * cos(q.z * 1.1 - t * 0.5) - cos(q.x * 1.7 - t * 0.6) * sin(q.y * 0.8 + t);
    float y = sin(q.z * 1.5 - t * 0.6) * cos(q.x * 1.2 + t * 0.4) - cos(q.y * 1.4 + t * 0.5) * sin(q.z * 0.9 - t * 0.8);
    float z = sin(q.x * 1.4 + t * 0.5) * cos(q.y * 1.6 - t * 0.3) - cos(q.z * 1.3 - t * 0.4) * sin(q.x * 1.1 + t * 0.7);
    return vec3(x, y, z);
  }
`;

const VEL_SHADER = `
  uniform float uDelta;
  uniform float uSpring;
  uniform float uDamping;
  uniform float uTurb;
  uniform float uSwirl;
  uniform vec3 uSwirlCenter;
  uniform vec4 uPointer; // xyz 世界坐标, w 力度
  uniform float uPointerRadius;

  ${COMMON_GLSL}

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec3 pos = texture2D(texturePosition, uv).xyz;
    vec3 vel = texture2D(textureVelocity, uv).xyz;

    vec4 gA = texture2D(tGoals, atlasUV(uv, uSlotA));
    vec4 gB = texture2D(tGoals, atlasUV(uv, uSlotB));
    float rDelay = hash12(uv * 97.31 + 13.7);

    // === 花落成字（花瓣 Slot2 -> 名字 Slot3）前 1.12s：双旋臂 quintic 运动学导引 ===
    // 左瓣金砂向左外绕弧汇入左字、右瓣向右外绕弧汇入右字，零过冲、零碰撞火球、零乱飞，1.06s 准时落座！
    if (uSlotA > 1.5 && uSlotA < 2.5 && uSlotB > 2.5 && uSlotB < 3.5 && uMorphTime < 1.05) {
      float delay = gB.w; // 每颗粒子从 Slot 3 meta 读取与其花瓣位置同步的起飞延迟（外瓣先落）
      float dur = 0.48;
      float k = clamp((uMorphTime - delay) / dur, 0.0, 1.0);
      if (k <= 0.0 || k >= 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
      vec3 pA = gA.xyz, pB = gB.xyz;
      vec3 dv = pB - pA;
      float de = 30.0 * k * k * (k - 1.0) * (k - 1.0) / dur;
      float cArc = 3.14159265 * cos(k * 3.14159265) / dur;
      vec3 dArc = vec3(-dv.y * 0.16, dv.x * 0.16, 0.26) * cArc;
      gl_FragColor = vec4(dv * de + dArc, 1.0);
      return;
    }
    float w = smoothstep(rDelay * uMaxDelay, rDelay * uMaxDelay + 0.32, uMorphTime);
    // 目标切换是引力目标的跳变，粒子轨迹完全由物理积分自然弯曲
    vec4 gUse = w < 0.5 ? gA : gB;
    float slotUse = w < 0.5 ? uSlotA : uSlotB;
    vec3 goal = resolveGoal(uv, slotUse, gUse);

    vec3 toGoal = goal - pos;
    float dist = length(toGoal);

    // 弹簧刚度带个体微差，避免千人一面
    float stiff = uSpring * (0.72 + 0.56 * hash12(uv * 31.7));
    vec3 acc = toGoal * stiff;

    // 旋涡切向力：转换初期最强，随时间衰减，让粒子绕中心旋卷着奔赴目标
    vec3 toC = pos - uSwirlCenter;
    float cd = length(toC) + 1e-4;
    vec3 tang = normalize(cross(vec3(0.0, 0.0, 1.0), toC));
    float swirlEnv = exp(-uMorphTime * 0.45) * uSwirl;
    float coreMask = smoothstep(0.7, 2.5, cd); // 核球保护：中心不受切向力甩离，保持浑圆银心
    acc += tang * swirlEnv * (0.6 + 0.8 * hash12(uv * 53.1)) * clamp(cd * 0.35, 0.2, 2.2) * coreMask;

    // 湍流场（用独立物理时钟 uPhysTime，剧情等人时湍流依然流动）
    float turbAmp = uTurb * (0.35 + min(dist, 4.0) * 0.35);
    acc += curlField(pos, uPhysTime) * turbAmp;

    float localDamping = uDamping;

    // 名字升空后化作漫天流萤：轻柔向上托举飘洒，不猛推挤成光团（亮度由 main.js 渐隐配合）
    if (uSlotB > 3.5 && uSlotB < 4.5 && uMorphTime < 1.2) {
      vec3 centerB = vec3(${(STAGE_X + 0.2).toFixed(2)}, 3.2, -0.8);
      vec3 jitterB = vec3(hash12(uv * 17.0) - 0.5, hash12(uv * 29.0) * 0.7 + 0.2, (hash12(uv * 41.0) - 0.5) * 0.7) * 1.8;
      vec3 dirB = normalize(pos - centerB + jitterB + vec3(0.0, 2.2, -0.5));
      float kick = exp(-uMorphTime * 6.5);
      vel += dirB * (52.0 * kick * uDelta);
      acc -= toGoal * uSpring * (0.85 * exp(-uMorphTime * 3.2));
      localDamping = min(localDamping, 3.5);
    }

    // 风场拨散：uPointerRadius > 3.0 为自动演示大风（漫天金砂云再复原）；
    // 小半径为真实鼠标「指尖拨流沙」（局部轻拨开、强阻尼不飞散、松手即合）
    if (uPointer.w > 0.001) {
      vec3 dp = pos - uPointer.xyz;
      float d2 = dot(dp, dp);
      float r2 = uPointerRadius * uPointerRadius;
      float infl = exp(-d2 / r2);
      if (uPointerRadius > 3.0) {
        float wAmt = clamp(uPointer.w / 110.0, 0.0, 1.5) * infl;
        acc -= toGoal * stiff * clamp(wAmt * 1.4, 0.0, 0.985);
        vec3 relP = pos - uPointer.xyz;
        float rLen = length(relP) + 1e-3;
        vec3 outDir = relP / rLen;
        float r1 = hash12(uv * 13.7) - 0.5, r2j = hash12(uv * 29.3) - 0.5, r3j = hash12(uv * 41.7) - 0.5;
        vec3 randV = vec3(r1, r2j, r3j) * 2.6;
        float indiv = 0.10 + 1.35 * pow(hash12(uv * 53.3), 1.8);
        localDamping *= (1.0 - clamp(wAmt * 0.72, 0.0, 0.78));
        vec3 wind = normalize(outDir * 1.1 + randV * 1.15 + vec3(0.0, 0.15, 0.0));
        vec3 jitter = curlField(pos * 2.4, uTime * 2.4) * 0.40;
        acc += (wind + jitter) * (uPointer.w * 1.15 * indiv) * infl;
      } else {
        // 指尖扇风拨沙：顺手指方向吹起顺滑暖金沙带、松手丝滑复原（中阻尼防抱团重叠发白）
        float wAmt = clamp(uPointer.w / 165.0, 0.0, 0.95) * infl;
        // 风力核心处适度解除弹簧束缚，金砂吹得开但保留回位牵引
        acc -= toGoal * stiff * clamp(wAmt * 0.92, 0.0, 0.95);
        // 保留适度颗粒阻尼（不低到无摩擦抱团），吹开的沙粒分明、如烟似雾
        localDamping = mix(localDamping, 4.4, clamp(wAmt * 1.2, 0.0, 1.0));
        float vLen = length(uPointerVel);
        vec3 vDir = vLen > 0.5 ? uPointerVel / vLen : vec3(1.0, 0.0, 0.0);
        vec3 outDir = dp / (sqrt(d2) + 0.12);
        vec3 windDir = normalize(vDir * 0.92 + outDir * 0.14 + vec3(0.0, 0.26, 0.04));
        float windPower = uPointer.w * (0.85 + min(vLen * 0.05, 0.8));
        acc += windDir * windPower * infl * 0.88;
        // 旋涡湍流卷起烟绸感（收小幅度，轻拂成柔金纱而非把字吹碎）
        acc += curlField(pos * 3.1, uPhysTime * 2.0) * (windPower * 0.26) * infl;
      }
    }

    vel += acc * uDelta;
    // 指数阻尼（数值稳定）
    vel *= exp(-localDamping * uDelta);
    // 限速保护：扇风与阵风都吹得开，但限速温和防止粒子冲过头在字心交汇叠白
    float sp = length(vel);
    float maxSp = uPointer.w > 0.001 && uPointerRadius < 3.0 ? 7.2 : 45.0;
    if (sp > maxSp) vel *= maxSp / sp;

    gl_FragColor = vec4(vel, 1.0);
  }
`;

const POS_SHADER = `
  uniform float uDelta;
  ${COMMON_GLSL}
  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec3 pos = texture2D(texturePosition, uv).xyz;
    vec3 vel = texture2D(textureVelocity, uv).xyz;

    // 与 VEL_SHADER 同一解析曲线同步写位置：起止位置严格精确，交还时 vel 已为 0，无缝衔接弹簧与鼠标拨沙
    if (uSlotA > 1.5 && uSlotA < 2.5 && uSlotB > 2.5 && uSlotB < 3.5 && uMorphTime < 1.05) {
      vec4 gA = texture2D(tGoals, atlasUV(uv, uSlotA));
      vec4 gB = texture2D(tGoals, atlasUV(uv, uSlotB));
      float delay = gB.w;
      float dur = 0.48;
      float k = clamp((uMorphTime - delay) / dur, 0.0, 1.0);
      float e = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
      vec3 dv = gB.xyz - gA.xyz;
      float wave = sin(k * 3.14159265);
      vec3 arcOff = vec3(-dv.y * 0.16, dv.x * 0.16, 0.26) * wave;
      vec3 outPos = mix(gA.xyz, gB.xyz, e) + arcOff;
      gl_FragColor = vec4(outPos, 1.0);
      return;
    }
    pos += vel * uDelta;
    // NaN 与爆炸兜底
    if (pos.x != pos.x || pos.y != pos.y || pos.z != pos.z || length(pos) > 120.0) {
      vec4 gB = texture2D(tGoals, atlasUV(uv, uSlotB));
      pos = gB.xyz + (vec3(hash12(uv), hash12(uv+1.3), hash12(uv+2.7)) - 0.5);
    }
    gl_FragColor = vec4(pos, 1.0);
  }
`;

export class ParticleSim {
  constructor(renderer, atlases, initialData) {
    this.renderer = renderer;
    this.gpu = new GPUComputationRenderer(SIM_W, SIM_H, renderer);
    const dtPos = this.gpu.createTexture();
    const dtVel = this.gpu.createTexture();
    dtPos.image.data.set(initialData.pos0);
    dtVel.image.data.set(initialData.vel0);
    dtPos.needsUpdate = true;
    dtVel.needsUpdate = true;

    const sharedUniforms = () => ({
      tGoals: { value: atlases.posTex },
      tLamp: { value: atlases.lampTex },
      uSlotA: { value: 0 },
      uSlotB: { value: 0 },
      uMix: { value: 0 },
      uTime: { value: 0 },
      uMorphTime: { value: 10 },
      uMaxDelay: { value: 1.0 },
      uBloomOpen: { value: 1 },
      uNameLift: { value: 0 },
      uWeaveP: { value: 1 },
      uWeaveActive: { value: 0 },
      uSilkFloat: { value: 0 },
      uPhysTime: { value: 0 },
      uPointerVel: { value: new THREE.Vector3(0, 0, 0) },
      uDelta: { value: 1 / 60 },
    });

    this.velVar = this.gpu.addVariable('textureVelocity', VEL_SHADER, dtVel);
    this.posVar = this.gpu.addVariable('texturePosition', POS_SHADER, dtPos);
    this.gpu.setVariableDependencies(this.velVar, [this.posVar, this.velVar]);
    this.gpu.setVariableDependencies(this.posVar, [this.posVar, this.velVar]);

    Object.assign(this.velVar.material.uniforms, sharedUniforms(), {
      uSpring: { value: 16 },
      uDamping: { value: 3.2 },
      uTurb: { value: 3.0 },
      uSwirl: { value: 2.0 },
      uSwirlCenter: { value: new THREE.Vector3(STAGE_X, 0.3, 0) },
      uPointer: { value: new THREE.Vector4(0, 0, 0, 0) },
      uPointerRadius: { value: 2.0 },
    });
    Object.assign(this.posVar.material.uniforms, sharedUniforms());

    const err = this.gpu.init();
    if (err) console.error('GPUComputationRenderer init error:', err);

    this.initialData = initialData;
    this.simTime = 0;
  }

  reset() {
    // 将初始位置/速度写回两个 render target（用 GPU 直接写回简单可靠：重新 init 开销大，这里用 raw 复制 pass）
    this.writeDataToTexture(this.initialData.pos0, this.gpu.getCurrentRenderTarget(this.posVar));
    this.writeDataToTexture(this.initialData.vel0, this.gpu.getCurrentRenderTarget(this.velVar));
    // 同时清理 alternate buffer
    this.writeDataToTexture(this.initialData.pos0, this.gpu.getAlternateRenderTarget(this.posVar));
    this.writeDataToTexture(this.initialData.vel0, this.gpu.getAlternateRenderTarget(this.velVar));
    this.simTime = 0;
  }

  writeDataToTexture(floatArray, renderTarget) {
    // 通过临时 DataTexture + 简单全屏 copy shader 写入 renderTarget
    if (!this._copyScene) {
      this._copyScene = new THREE.Scene();
      this._copyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this._copyMat = new THREE.ShaderMaterial({
        uniforms: { tSrc: { value: null } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv); }',
        depthTest: false, depthWrite: false,
      });
      this._copyScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._copyMat));
    }
    const tex = new THREE.DataTexture(floatArray, SIM_W, SIM_H, THREE.RGBAFormat, THREE.FloatType);
    tex.needsUpdate = true;
    this._copyMat.uniforms.tSrc.value = tex;
    const prevRT = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(renderTarget);
    this.renderer.render(this._copyScene, this._copyCam);
    this.renderer.setRenderTarget(prevRT);
    tex.dispose();
  }

  setParams(p) {
    for (const v of [this.velVar.material.uniforms, this.posVar.material.uniforms]) {
      if (p.uSlotA !== undefined) v.uSlotA.value = p.uSlotA;
      if (p.uSlotB !== undefined) v.uSlotB.value = p.uSlotB;
      if (p.uMix !== undefined) v.uMix.value = p.uMix;
      if (p.uTime !== undefined) v.uTime.value = p.uTime;
      if (p.uMorphTime !== undefined) v.uMorphTime.value = p.uMorphTime;
      if (p.uMaxDelay !== undefined) v.uMaxDelay.value = p.uMaxDelay;
      if (p.uBloomOpen !== undefined) v.uBloomOpen.value = p.uBloomOpen;
      if (p.uNameLift !== undefined) v.uNameLift.value = p.uNameLift;
      if (p.uWeaveP !== undefined) v.uWeaveP.value = p.uWeaveP;
      if (p.uWeaveActive !== undefined) v.uWeaveActive.value = p.uWeaveActive;
      if (p.uSilkFloat !== undefined && v.uSilkFloat) v.uSilkFloat.value = p.uSilkFloat;
      if (p.uPhysTime !== undefined) v.uPhysTime.value = p.uPhysTime;
      if (p.uPointerVel !== undefined && v.uPointerVel) v.uPointerVel.value.set(p.uPointerVel[0], p.uPointerVel[1], p.uPointerVel[2]);
      if (p.uSwirl !== undefined && v.uSwirl) v.uSwirl.value = p.uSwirl;
      if (p.uTurb !== undefined && v.uTurb) v.uTurb.value = p.uTurb;
      if (p.uSpring !== undefined && v.uSpring) v.uSpring.value = p.uSpring;
      if (p.uDamping !== undefined && v.uDamping) v.uDamping.value = p.uDamping;
      if (p.uSwirlCenter && v.uSwirlCenter) v.uSwirlCenter.value.copy(p.uSwirlCenter);
      if (p.uPointer && v.uPointer) v.uPointer.value.copy(p.uPointer);
      if (p.uPointerRadius !== undefined && v.uPointerRadius) v.uPointerRadius.value = p.uPointerRadius;
    }
  }

  step(dt) {
    this.velVar.material.uniforms.uDelta.value = dt;
    this.posVar.material.uniforms.uDelta.value = dt;
    this.gpu.compute();
    this.simTime += dt;
  }

  getPositionTexture() { return this.gpu.getCurrentRenderTarget(this.posVar).texture; }
  getVelocityTexture() { return this.gpu.getCurrentRenderTarget(this.velVar).texture; }
}
