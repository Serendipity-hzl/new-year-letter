// V3「新岁来信 · 星火剧场」总导演与交互入口（纯原创，统一时间轴，可确定性逐帧渲染）
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import { DURATION, FPS, TL, THEMES, buildScript, parseConfig, FIREWORK_PLAN } from './config.js';
import { INLINE_SOUNDTRACK_B64 } from './soundtrack_inline.js';
import { STAGE_X, buildTargetAtlases, buildInitialSimData } from './pointclouds.js';
import { ParticleSim } from './sim.js';
import { createMainParticles } from './particles_render.js';
import { createFireworks } from './fireworks.js';
import { createEnvelopeCanvas, createEnvelopeScene, ENV_CENTER } from './envelope.js';
import { createRiverNight } from './river_night.js';
import { createCityDawn } from './city_dawn.js';
import { createSnowPalace } from './snow_palace.js';
import { createLanternSystem } from './lanterns.js';
import { createRibbons } from './ribbons.js';
import { createPaperLetter } from './paper_letter.js';
import { createBrushFX } from './brush_fx.js';
import { createPeonySilk } from './peony_silk.js';
import { scheduleSoundtrack, audioBufferToWavBytes } from './audio.js';
import { runMp4Export, probeVideoExportSupport, drawStageOverlay, saveBlobSmart } from './video_export.js';
import { initVideoExportModal } from './video_export_ui.js';

const qParams = new URLSearchParams(location.search);
const EXPORT_MODE = qParams.get('export') === '1' || window.__NYL_EXPORT_MODE__ === true;
const PREVIEW_MODE = window.__NYL_PREVIEW_MODE__ === true || qParams.get('preview') === '1';

// 桌面横屏保持原 1x 渲染（桌面定稿逐像素不变）；手机/窄屏开启最高 2x 物理像素让信纸墨迹与灯笼锐利
function pixelRatioForScreen() {
  if (EXPORT_MODE || window.__NYL_VIDEO_EXPORTING__) return 1;
  if (window.innerWidth >= 900) return 1;
  return Math.min(window.devicePixelRatio || 1, 2);
}
// 竖屏相机权重：aspect <= 9:16 时为 1，aspect >= 1.25（桌面横屏/横屏导出）时严格为 0
function portraitCameraK(aspect) {
  return clamp((1.25 - (aspect || 1.78)) / (1.25 - 0.5625), 0, 1);
}

function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function easeOutCubic(x) { const t = clamp(x, 0, 1); return 1 - Math.pow(1 - t, 3); }
function easeInOut(x) { const t = clamp(x, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function lerp(a, b, t) { return a + (b - a) * t; }

// Catmull-Rom 向量插值（镜头速度连续丝滑）
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return new THREE.Vector3(
    0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3)
  );
}

async function loadAllFonts() {
  if (!document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('900 100px SerifBlack'),
      document.fonts.load('600 30px SerifSemi'),
      document.fonts.load('400 30px LXGWKai'),
      document.fonts.load('400 80px GreatVibes'),
    ]);
    await document.fonts.ready;
  } catch (e) { console.warn('font load warn', e); }
}

function makeRadialCanvasTexture(stops, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

async function init() {
  await loadAllFonts();

  const cfg = parseConfig();
  const T = cfg.theme;
  const canvas = document.getElementById('gl-canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: false, alpha: false, stencil: false,
    powerPreference: 'high-performance', preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(pixelRatioForScreen());
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 500);
  camera.position.set(STAGE_X, 0.25, 12.4);
  camera.lookAt(STAGE_X, 0.2, 0);

  // ===== 灯光（克制物理强度，避免纸面过曝） =====
  scene.add(new THREE.AmbientLight(0xffd9b8, 0.38));
  const keyLight = new THREE.DirectionalLight(0xffe4bd, 1.45);
  keyLight.position.set(STAGE_X - 3.5, 6.5, 8.5);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xff8f5a, 0.70);
  rimLight.position.set(STAGE_X + 6, -2, -5);
  scene.add(rimLight);

  // ===== 背景夜空天幕球（三段渐变 + 地平线暖光 + 极细微星） =====
  const skyUniforms = {
    uTop: { value: new THREE.Color(...T.bgTop) },
    uMid: { value: new THREE.Color(...T.bgMid) },
    uHor: { value: new THREE.Color(...T.bgHorizon) },
    uTime: { value: 0 },
    uWarmth: { value: 0.35 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      varying vec3 vWorld;
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor;
      uniform float uTime; uniform float uWarmth;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vWorld);
        float h = d.y;
        vec3 col = mix(uHor, uMid, smoothstep(-0.18, 0.16, h));
        col = mix(col, uTop, smoothstep(0.12, 0.72, h));
        // 地平线一抹酒红微霞光（极克制，保持夜空深邃）
        float glow = exp(-pow((h + 0.03) * 7.0, 2.0));
        col += vec3(0.020, 0.004, 0.006) * glow * uWarmth;
        // 天幕真实圆点细星（格内随机圆心、圆斑柔边、低亮度暖白，绝不出现方格块）
        vec2 gp = d.xz / max(0.15, abs(d.y) + 0.35) * 130.0;
        vec2 sg = floor(gp);
        float st = hash(sg);
        if (st > 0.9945 && h > 0.05) {
          vec2 cellR = vec2(hash(sg + 17.3), hash(sg + 41.7)) * 0.6 + 0.2;
          float dd = length(fract(gp) - cellR);
          float dotMask = exp(-dd * dd / 0.022);
          float br = (st - 0.9945) / 0.0055;
          col += vec3(1.0, 0.88, 0.70) * dotMask * br * 0.13 * smoothstep(0.05, 0.22, h);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 48, 32), skyMat);
  sky.renderOrder = -100;
  sky.visible = false;
  scene.add(sky);

  // ===== 电影级水墨青黛夜色背景（全屏 NDC 背景片：流云晕染 + 柔雾远山 + 地平线暖金晖映 + 极淡渔火 + 烟花映照天幕） =====
  const bgUniforms = {
    uTime: { value: 0 },
    uWarmth: { value: 0.4 },
    uCloud: { value: 0.85 },
    uMtn: { value: 0.95 },
    uGlowColor: { value: new THREE.Color(0.20, 0.075, 0.022) },
    uGlowPos: { value: new THREE.Vector2(0.52, 0.46) },
    uGlowPower: { value: 0.0 },
    uFireworkGlow: { value: 0.0 },
    uAspect: { value: 16 / 9 },
  };
  const inkBgMat = new THREE.ShaderMaterial({
    uniforms: bgUniforms, depthTest: false, depthWrite: false, transparent: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uWarmth, uCloud, uMtn, uGlowPower, uFireworkGlow, uAspect;
      uniform vec3 uGlowColor;
      uniform vec2 uGlowPos;

      float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
        return s;
      }
      // 山脊轮廓：带峰峦折角的脊线噪声并拉伸至 0~1 全幅，避免平滑正弦圆丘或低幅平线
      float ridge1(float x) {
        float n = 0.0, a = 0.50, sum = 0.0;
        for (int i = 0; i < 6; i++) {
          float v = vnoise(vec2(x, float(i) * 13.7 + 2.3));
          n += a * (0.65 * (1.0 - abs(v * 2.0 - 1.0)) + 0.35 * v);
          sum += a;
          x = x * 2.17 + 7.3; a *= 0.50;
        }
        return clamp((n / sum - 0.36) / 0.38, 0.0, 1.0);
      }

      void main() {
        vec2 uv = vUv;
        // 1) 青黛夜空三段纵深渐变（深邃温润的东方青黛墨蓝）
        vec3 colTop = vec3(0.0040, 0.0098, 0.024);
        vec3 colMid = vec3(0.0095, 0.0245, 0.052);
        vec3 colLow = vec3(0.013, 0.029, 0.055);
        vec3 col = mix(colLow, colMid, smoothstep(0.08, 0.46, uv.y));
        col = mix(col, colTop, smoothstep(0.44, 1.0, uv.y));

        // 2) 左上高天极广极淡的银青天光（无形无斑，仅让天顶夜色通透有呼吸）
        float skyLight = length((uv - vec2(0.16, 1.08)) * vec2(uAspect, 1.0));
        col += vec3(0.007, 0.014, 0.027) * exp(-skyLight * skyLight * 2.6);

        // 3) 天际暖琥珀霞光（先画霞光在远天，后续远山叠在霞光前形成「暖霞映黛山」逆光层次）
        float horBand = exp(-pow((uv.y - 0.158) / 0.068, 2.0));
        float horX = exp(-pow((uv.x - 0.50) / 0.56, 2.0));
        col += vec3(0.088, 0.044, 0.014) * horBand * (0.36 + 0.88 * horX) * uWarmth;

        // 4) 流动水墨薄云（山腰至中天的细腻云丝，低对比，衬托空气纵深）
        vec2 cp1 = vec2(uv.x * 2.8 - uTime * 0.007, uv.y * 6.2 + 1.3);
        float warp = fbm(cp1 * 1.6 + vec2(uTime * 0.002, 0.0));
        float c1 = fbm(cp1 + warp * 0.72);
        float c2 = fbm(vec2(uv.x * 5.4 + uTime * 0.005, uv.y * 11.0 + 7.1));
        float cloudBand = smoothstep(0.12, 0.32, uv.y) * (1.0 - smoothstep(0.52, 0.95, uv.y));
        float cAmt = smoothstep(0.44, 0.82, c1 * 0.72 + c2 * 0.28) * cloudBand * uCloud;
        vec3 cloudCol = mix(vec3(0.018, 0.036, 0.070), vec3(0.038, 0.044, 0.060), uWarmth * 0.42);
        col = mix(col, cloudCol, cAmt * 0.46);

        // 5) 远山如黛三层叠嶂（层峦起伏 50~90px，窄景深柔焦，半透明叠在暖霞前）
        // 远层（最高，映在霞光里最柔淡）
        float hR1 = 0.150 + 0.100 * ridge1(uv.x * 3.8 + 11.3);
        float m1 = 1.0 - smoothstep(hR1 - 0.0065, hR1 + 0.0065, uv.y);
        vec3 cM1 = mix(vec3(0.017, 0.033, 0.062), vec3(0.021, 0.034, 0.058), horBand);
        col = mix(col, cM1, m1 * 0.70 * uMtn);

        // 中层（错落向前，明度更深一档）
        float hR2 = 0.098 + 0.086 * ridge1(uv.x * 5.7 + 27.6);
        float m2 = 1.0 - smoothstep(hR2 - 0.0048, hR2 + 0.0048, uv.y);
        col = mix(col, vec3(0.010, 0.023, 0.046), m2 * 0.82 * uMtn);

        // 近层（最低处近岸坡麓，深黛青墨色托住下缘）
        float hR3 = 0.048 + 0.064 * ridge1(uv.x * 8.2 + 43.2);
        float m3 = 1.0 - smoothstep(hR3 - 0.0040, hR3 + 0.0040, uv.y);
        col = mix(col, vec3(0.005, 0.013, 0.027), m3 * 0.90 * uMtn);

        // 6) 山腰与山谷间横向流雾（只在低山谷间轻盈缭绕，不遮远山峰顶，绝无剪纸硬边）
        float mist = fbm(vec2(uv.x * 1.9 - uTime * 0.009, uv.y * 26.0 + 4.0));
        float mistBand1 = exp(-pow((uv.y - 0.128) / 0.020, 2.0));
        float mistBand2 = exp(-pow((uv.y - 0.078) / 0.016, 2.0));
        float mistAmt = smoothstep(0.38, 0.78, mist) * (mistBand1 * 0.75 + mistBand2) * uMtn;
        vec3 mistCol = mix(vec3(0.026, 0.046, 0.082), vec3(0.068, 0.052, 0.036), uWarmth * 0.55);
        col = mix(col, mistCol, mistAmt * 0.34);

        // 7) 山谷间极稀疏的远方人家灯火（16 颗极细暖金微芒，藏于山雾中若隐若现）
        for (int i = 0; i < 16; i++) {
          float fi = float(i);
          float px = 0.05 + 0.90 * hash21(vec2(fi * 3.17, 9.1));
          float py = 0.072 + 0.072 * hash21(vec2(fi * 7.73, 2.3));
          float d = length((uv - vec2(px, py)) * vec2(uAspect, 1.0));
          float glw = exp(-d * d * 26000.0) * 0.90 + exp(-d * d * 1400.0) * 0.28;
          float tw = 0.76 + 0.24 * sin(uTime * (0.9 + fi * 0.13) + fi * 2.7);
          col += vec3(1.0, 0.52, 0.17) * glw * tw * 0.070 * uWarmth * uMtn;
        }

        // 7) 烟花映照天幕的暖金呼吸（烟花绽放时低空云雾随之被温柔照亮一瞬）
        col += vec3(0.030, 0.017, 0.007) * uFireworkGlow * exp(-pow((uv.y - 0.42) / 0.34, 2.0));

        // 8) 主体背后柔光托底（替代蓝色光雾：红花下托暖琥珀、金字下托淡暖金）
        float gd = length((uv - uGlowPos) * vec2(uAspect, 1.0));
        col += uGlowColor * exp(-gd * gd * 5.0) * uGlowPower;

        // 9) 微抖动根除暗蓝渐变色带（banding）
        col += (hash21(uv * vec2(1920.0, 1080.0) + fract(uTime)) - 0.5) * 0.0012;
        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      }`,
  });
  const inkBg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), inkBgMat);
  inkBg.frustumCulled = false;
  inkBg.renderOrder = -1000;
  scene.add(inkBg);
  inkBg.visible = false;
  const riverNight = createRiverNight(THREE, scene, camera);
  riverNight.root.visible = false; riverNight.skyWater.visible = false; // 保留旧模块不删以便对比，当前隐藏
  const snowPalace = createSnowPalace(THREE, scene, camera); // 当前主线：瑞雪朱门 · 火树银花

  // ===== 水面基底（透明微光，深度不写入，倒影粒子叠在其上） =====
  const WATER_Y = -6.2;
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uGlow: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 wp = modelMatrix*vec4(position,1.0); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform float uGlow;
      void main(){
        float dist = length(vW.xz * vec2(0.06, 0.08));
        float wave = 0.5 + 0.5 * sin(vW.z * 3.2 + uTime * 1.6 + sin(vW.x * 0.8) * 2.0);
        float horizonBand = exp(-pow((vUv.y - 0.78) * 7.0, 2.0));
        // 水面隐入黑夜，只留极淡金色波光，不形成横贯画面的粉紫亮带
        vec3 col = vec3(0.20, 0.04, 0.05) * horizonBand * 0.035 * uGlow + vec3(0.55, 0.28, 0.12) * wave * exp(-dist*2.2) * 0.016 * uGlow;
        float edge = smoothstep(0.5, 0.25, abs(vUv.x - 0.5));
        gl_FragColor = vec4(col * edge * uGlow, 1.0);
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(180, 90), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(STAGE_X, WATER_Y, -22);
  water.renderOrder = -10;
  scene.add(water);

  // ===== 舞台氛围柔光底（牡丹/名字背后的暖色体积光雾） =====
  const auraTex = makeRadialCanvasTexture([[0, 'rgba(255,180,95,0.45)'], [0.4, 'rgba(230,75,40,0.14)'], [1, 'rgba(180,40,40,0)']]);
  const stageAura = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  stageAura.scale.set(13, 9, 1);
  stageAura.position.set(STAGE_X, 0.4, -6);
  scene.add(stageAura);

  // ===== 各视觉子系统 =====
  const envCanvas = createEnvelopeCanvas(cfg);
  const envelope = createEnvelopeScene(cfg, envCanvas);
  scene.add(envelope.group, envelope.fxGroup);

  const atlases = buildTargetAtlases(cfg, envCanvas);
  const initialData = buildInitialSimData();
  const sim = new ParticleSim(renderer, atlases, initialData);
  const mainParticles = createMainParticles(atlases, initialData);
  mainParticles.points.renderOrder = 4; // 针尖火星与花雨金砂浮在描金绡纱层(renderOrder=1)之上
  mainParticles.mirrorMesh.renderOrder = -1;
  scene.add(mainParticles.points, mainParticles.mirrorMesh);

  const fireworks = createFireworks(cfg, 1);
  scene.add(fireworks.group);

  const lanterns = createLanternSystem(cfg, atlases.lamps, envCanvas, atlases.midLamps);
  scene.add(lanterns.group);

  const ribbons = createRibbons();
  scene.add(ribbons.group);

  // 尾帧三维宣纸信笺（灯下展信·墨迹显字）与指尖拨沙风痕粒子
  const paperLetter = createPaperLetter(cfg);
  scene.add(paperLetter.group);
  const brushFX = createBrushFX();
  scene.add(brushFX.points);

  // 金线绣牡丹：十字星芒针尖 + 连续发光细金丝尾迹（THREE.Line 真实细线）+ 稀疏细金粉（绝非大圆珠串）
  function makeFourStarTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,252,232,1)');
    g.addColorStop(0.06, 'rgba(255,228,152,0.92)');
    g.addColorStop(0.18, 'rgba(255,180,74,0.35)');
    g.addColorStop(0.5, 'rgba(255,140,40,0.05)');
    g.addColorStop(1, 'rgba(255,120,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.globalCompositeOperation = 'lighter';
    for (const ang of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      const L = ang % (Math.PI / 2) === 0 ? 122 : 66;
      x.save(); x.translate(128, 128); x.rotate(ang);
      const lg = x.createLinearGradient(-L, 0, L, 0);
      lg.addColorStop(0, 'rgba(255,180,70,0)'); lg.addColorStop(0.5, 'rgba(255,245,210,0.95)'); lg.addColorStop(1, 'rgba(255,180,70,0)');
      x.fillStyle = lg;
      x.beginPath(); x.moveTo(-L, 0); x.lineTo(0, -2.4); x.lineTo(L, 0); x.lineTo(0, 2.4); x.closePath(); x.fill();
      x.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const penGoldTex = makeFourStarTexture();
  const penTipSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: penGoldTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  penTipSprite.scale.set(0.85, 0.85, 1);
  scene.add(penTipSprite);

  const N_THREAD = 240;
  const threadPos = new Float32Array(N_THREAD * 3);
  const threadCol = new Float32Array(N_THREAD * 3);
  const threadGeo = new THREE.BufferGeometry();
  threadGeo.setAttribute('position', new THREE.BufferAttribute(threadPos, 3));
  threadGeo.setAttribute('color', new THREE.BufferAttribute(threadCol, 3));
  threadGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(STAGE_X, 0.5, 0), 40);
  const threadLine = new THREE.Line(threadGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  threadLine.frustumCulled = false;
  scene.add(threadLine);

  // 沿金丝尾迹飘散的极细金粉微粒（1~2px，轻盈微光）
  const N_EMBER = 96;
  const emberPos = new Float32Array(N_EMBER * 3);
  const emberAlp = new Float32Array(N_EMBER);
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('aAlpha', new THREE.BufferAttribute(emberAlp, 1));
  emberGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(STAGE_X, 0.5, 0), 40);
  const emberMat = new THREE.ShaderMaterial({
    uniforms: { uProjScale: { value: 900 } },
    vertexShader: `
      attribute float aAlpha; uniform float uProjScale; varying float vA;
      void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = 0.012 * uProjScale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vA;
      void main(){ vec2 p = (gl_PointCoord - 0.5) * 2.0; float d2 = dot(p, p);
        if (d2 > 1.0 || vA < 0.01) discard;
        gl_FragColor = vec4(vec3(1.5, 0.95, 0.30) * exp(-d2 * 3.0) * vA, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  scene.add(emberPoints);

  function samplePenPath(p, targetVec) {
    const arr = atlases.penPath;
    const n = arr.length / 3;
    const f = clamp(p, 0, 1) * (n - 1);
    const i0 = Math.floor(f), i1 = Math.min(n - 1, i0 + 1), frac = f - i0;
    targetVec.set(
      lerp(arr[i0 * 3], arr[i1 * 3], frac),
      lerp(arr[i0 * 3 + 1], arr[i1 * 3 + 1], frac),
      lerp(arr[i0 * 3 + 2], arr[i1 * 3 + 2], frac),
    );
    return targetVec;
  }
  const tmpPenV = new THREE.Vector3(), prevPenV = new THREE.Vector3();
  function updateEmbroideryFX(t, projScale) {
    // 纯粒子牡丹无需针尖线稿道具：全部强制隐藏
    penTipSprite.visible = false; penTipSprite.material.opacity = 0;
    threadLine.visible = false;
    emberPoints.visible = false;
    return;
    // 茧心金光（1.20~2.06s）-> 线稿展开期从茧心划弧落到第一瓣起点，随后按 weaveP 零误差走针
    if (t >= 1.20 && t < TL.weaveStart + 0.02) {
      const cA = smooth(1.21, 1.42, t);
      const slideK = smooth(1.44, TL.weaveStart, t);
      const eSlide = slideK * slideK * (3 - 2 * slideK);
      samplePenPath(0, tmpPenV);
      const lift = Math.sin(slideK * Math.PI) * 0.65;
      penTipSprite.position.set(
        lerp(STAGE_X + 0.2, tmpPenV.x, eSlide),
        lerp(0.08, tmpPenV.y, eSlide) + lift,
        lerp(0.15, tmpPenV.z, eSlide) + lift * 0.4
      );
      const sGlow = (0.68 + 0.12 * Math.sin(t * 16.0)) * (1 - 0.2 * slideK);
      penTipSprite.scale.set(sGlow, sGlow, 1);
      penTipSprite.material.opacity = cA * 0.95;
      threadLine.visible = false;
      emberPoints.visible = false;
      return;
    }

    const a = smooth(TL.weaveStart - 0.02, TL.weaveStart + 0.06, t) * (1 - smooth(TL.weaveEnd - 0.08, TL.weaveEnd + 0.40, t));
    if (a <= 0.003 || t < TL.weaveStart || t > TL.weaveEnd + 0.5) {
      penTipSprite.material.opacity = 0;
      threadLine.visible = false;
      emberPoints.visible = false;
      return;
    }
    threadLine.visible = false;
    emberPoints.visible = true;
    // p 与粒子 weaveP 严格同相（0 -> 0.045 引线落到第一瓣起点，0.045 -> 1 逐列刺绣）
    const p = clamp((t - TL.weaveStart) / (TL.weaveEnd - TL.weaveStart), 0, 1);
    samplePenPath(p, tmpPenV);
    penTipSprite.position.copy(tmpPenV);
    const tipS = 0.56 + 0.06 * Math.sin(t * 26.0);
    penTipSprite.scale.set(tipS, tipS, 1);
    penTipSprite.material.opacity = a;

    // 按真实路径弧长往回取固定弧长（约 1.85 米）的连续尾迹，线细而连续、头亮尾淡
    const arr = atlases.penPath;
    const nArr = arr.length / 3;
    const maxArc = 1.85;
    const endF = p * (nArr - 1);
    const cumArcAt = new Float32Array(nArr);
    for (let i = 1; i < nArr; i++) {
      const dx = arr[i * 3] - arr[(i - 1) * 3], dy = arr[i * 3 + 1] - arr[(i - 1) * 3 + 1], dz = arr[i * 3 + 2] - arr[(i - 1) * 3 + 2];
      cumArcAt[i] = cumArcAt[i - 1] + Math.hypot(dx, dy, dz);
    }
    const totalArcHere = cumArcAt[Math.min(nArr - 1, Math.round(endF))];
    for (let i = 0; i < N_THREAD; i++) {
      const k = i / (N_THREAD - 1);
      const wantArc = totalArcHere - k * maxArc;
      // 二分查找 cumArcAt >= wantArc
      let lo = 0, hi = nArr - 1;
      if (wantArc <= 0) { threadPos[i * 3] = arr[0]; threadPos[i * 3 + 1] = arr[1]; threadPos[i * 3 + 2] = arr[2]; }
      else {
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cumArcAt[mid] < wantArc) lo = mid; else hi = mid; }
        const segL = cumArcAt[hi] - cumArcAt[lo] || 1e-6;
        const fr = (wantArc - cumArcAt[lo]) / segL;
        threadPos[i * 3] = lerp(arr[lo * 3], arr[hi * 3], fr);
        threadPos[i * 3 + 1] = lerp(arr[lo * 3 + 1], arr[hi * 3 + 1], fr);
        threadPos[i * 3 + 2] = lerp(arr[lo * 3 + 2], arr[hi * 3 + 2], fr);
      }
      const fade = wantArc < 0 ? 0 : Math.pow(1 - k, 1.65) * a;
      threadCol[i * 3] = 2.15 * fade;
      threadCol[i * 3 + 1] = 1.32 * fade;
      threadCol[i * 3 + 2] = 0.36 * fade;
    }
    threadGeo.attributes.position.needsUpdate = true;
    threadGeo.attributes.color.needsUpdate = true;

    emberMat.uniforms.uProjScale.value = projScale;
    for (let j = 0; j < N_EMBER; j++) {
      const age = (j / N_EMBER) * 0.55; // 0~0.55s 前位置回溯
      const pj = clamp(p - age * 0.21, 0, 1);
      samplePenPath(pj, tmpPenV);
      const h1 = Math.sin(j * 12.9898) * 43758.5453; const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin(j * 78.233) * 12345.6789; const r2 = h2 - Math.floor(h2);
      emberPos[j * 3] = tmpPenV.x + (r1 - 0.5) * age * 1.4;
      emberPos[j * 3 + 1] = tmpPenV.y + (r2 - 0.2) * age * 1.1 - age * age * 1.4;
      emberPos[j * 3 + 2] = tmpPenV.z + (r1 - 0.3) * age * 0.9 + 0.05;
      emberAlp[j] = pj > 0 ? Math.pow(1 - age / 0.55, 2) * a * 0.85 : 0;
    }
    emberGeo.attributes.position.needsUpdate = true;
    emberGeo.attributes.aAlpha.needsUpdate = true;
  }

  // ===== 纯粒子牡丹时代：不再挂载 3D 丝绸网格与绣花网格道具（避免遮挡红金砂粒并产生翻背网格感） =====
  const peonySilk = createPeonySilk();
  peonySilk.group.visible = false;

  // ===== 稿 1 左下「绣线红信封」道具 + 绕花外弧的双股流光金丝（1.3~6.4s） =====
  function buildSpoolEnvelope() {
    const g = new THREE.Group();
    const W = 2.12, H = 1.38;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 668;
    const x = c.getContext('2d');
    // 烘焙好的朱红宣纸柔和光影（左上暖光 -> 右下深绯，哑光绸纸质感）
    const bgG = x.createLinearGradient(80, 20, 940, 640);
    bgG.addColorStop(0, '#cc3324'); bgG.addColorStop(0.45, '#b32419'); bgG.addColorStop(1, '#86140d');
    x.fillStyle = bgG; x.fillRect(0, 0, 1024, 668);
    let seed = 123;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 12000; i++) {
      x.fillStyle = rnd() > 0.5 ? `rgba(255,215,180,${rnd() * 0.03})` : `rgba(50,5,4,${rnd() * 0.04})`;
      x.fillRect(rnd() * 1024, rnd() * 668, 1.4, 1.4);
    }
    // 左右柔和折翼（低对比自然折痕，不拼硬色块）
    x.fillStyle = 'rgba(110,16,10,0.16)';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(505, 395); x.lineTo(0, 668); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(1024, 0); x.lineTo(519, 395); x.lineTo(1024, 668); x.closePath(); x.fill();
    // 底部封口圆角弧盖（柔和起伏而非死板尖三角）
    x.save();
    x.shadowColor = 'rgba(45,4,2,0.42)'; x.shadowBlur = 26; x.shadowOffsetY = -8;
    const botG = x.createLinearGradient(0, 330, 0, 668);
    botG.addColorStop(0, '#c62e21'); botG.addColorStop(1, '#9a1a12');
    x.fillStyle = botG;
    x.beginPath(); x.moveTo(0, 668); x.quadraticCurveTo(230, 520, 512, 378); x.quadraticCurveTo(794, 520, 1024, 668); x.closePath(); x.fill();
    x.restore();
    // 顶部信封封舌（圆润弧线倒盖，带柔和下投影）
    x.save();
    x.shadowColor = 'rgba(40,3,2,0.55)'; x.shadowBlur = 22; x.shadowOffsetY = 10;
    const topG = x.createLinearGradient(0, 0, 0, 420);
    topG.addColorStop(0, '#d63a2a'); topG.addColorStop(1, '#ad2117');
    x.fillStyle = topG;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(1024, 0); x.quadraticCurveTo(760, 300, 512, 372); x.quadraticCurveTo(264, 300, 0, 0); x.closePath(); x.fill();
    x.restore();
    // 极细烫金折线与底边金线（低调华贵）
    x.strokeStyle = 'rgba(244,192,108,0.34)'; x.lineWidth = 2.4;
    x.beginPath(); x.moveTo(6, 4); x.quadraticCurveTo(264, 300, 512, 372); x.quadraticCurveTo(760, 300, 1018, 4); x.stroke();
    x.strokeStyle = 'rgba(244,192,108,0.20)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(18, 660); x.lineTo(1006, 660); x.stroke();
    const bodyTex = new THREE.CanvasTexture(c); bodyTex.colorSpace = THREE.SRGBColorSpace; bodyTex.anisotropy = 8;
    const bodyMat = new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.78, metalness: 0.06, transparent: true });
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.05), bodyMat);
    // 正面 UV 映射（BoxGeometry 正面自带 [0,1] 映射）
    g.add(body);

    // 手工火漆蜡封（不规则圆润边缘 + 浮雕鎏金春字）
    const waxC = document.createElement('canvas'); waxC.width = waxC.height = 512;
    const wx = waxC.getContext('2d');
    const wg = wx.createRadialGradient(205, 190, 18, 256, 256, 248);
    wg.addColorStop(0, '#e83d2a'); wg.addColorStop(0.55, '#bd2115'); wg.addColorStop(0.88, '#94140b'); wg.addColorStop(1, '#741008');
    wx.fillStyle = wg; wx.beginPath(); wx.arc(256, 256, 248, 0, Math.PI * 2); wx.fill();
    const ringG = wx.createLinearGradient(120, 120, 390, 390);
    ringG.addColorStop(0, '#f8d384'); ringG.addColorStop(0.5, '#d49b3c'); ringG.addColorStop(1, '#9c6a1e');
    wx.strokeStyle = ringG; wx.lineWidth = 8;
    wx.beginPath(); wx.arc(256, 256, 190, 0, Math.PI * 2); wx.stroke();
    wx.lineWidth = 3; wx.beginPath(); wx.arc(256, 256, 172, 0, Math.PI * 2); wx.stroke();
    wx.font = '700 184px LXGWKai, SerifBlack, serif'; wx.textAlign = 'center'; wx.textBaseline = 'middle';
    wx.fillStyle = 'rgba(70,8,4,0.85)'; wx.fillText('春', 262, 268);
    wx.fillStyle = ringG; wx.fillText('春', 256, 256);
    const waxTex = new THREE.CanvasTexture(waxC); waxTex.colorSpace = THREE.SRGBColorSpace;
    const waxGeo = new THREE.CylinderGeometry(0.275, 0.292, 0.055, 96, 1);
    const wp = waxGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const px = wp.getX(i), pz = wp.getZ(i);
      const r = Math.hypot(px, pz);
      if (r > 0.2) {
        const a = Math.atan2(pz, px);
        const k = 1 + 0.032 * Math.sin(a * 7 + 0.6) + 0.018 * Math.sin(a * 13 + 2.1);
        wp.setX(i, px * k); wp.setZ(i, pz * k);
      }
    }
    waxGeo.computeVertexNormals();
    // 顶面 UV 映射到圆形贴图
    const uvAttr = waxGeo.attributes.uv;
    for (let i = 0; i < wp.count; i++) {
      uvAttr.setXY(i, 0.5 + wp.getX(i) / 0.61, 0.5 + wp.getZ(i) / 0.61);
    }
    const waxMat = new THREE.MeshStandardMaterial({ map: waxTex, roughness: 0.34, metalness: 0.18, emissive: new THREE.Color(0.06, 0.012, 0.004), transparent: true });
    const wax = new THREE.Mesh(waxGeo, waxMat);
    wax.rotation.x = Math.PI / 2;
    wax.position.set(0, 0.04, 0.068);
    g.add(wax);
    const waxGlow = new THREE.PointLight(0xffc06a, 0.55, 5.0, 2);
    waxGlow.position.set(-0.55, 0.85, 1.2);
    g.add(waxGlow);
    const mats = [bodyMat, waxMat];
    return { group: g, mats, wax, waxGlow };
  }
  const spoolEnv = buildSpoolEnvelope();
  scene.add(spoolEnv.group);

  // 流光金丝带（面向镜头的柔亮金芯 + 金晕 + 流动光珠，远比 1px 线段高级）
  const RIB_SEG = 112;
  function makeFlowRibbon(halfWidth, alphaScale) {
    const nV = (RIB_SEG + 1) * 2;
    const pos = new Float32Array(nV * 3);
    const tan = new Float32Array(nV * 3);
    const side = new Float32Array(nV);
    const uArr = new Float32Array(nV);
    const idx = [];
    for (let i = 0; i <= RIB_SEG; i++) {
      const u = i / RIB_SEG;
      side[i * 2] = -1; side[i * 2 + 1] = 1;
      uArr[i * 2] = u; uArr[i * 2 + 1] = u;
      if (i < RIB_SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aTangent', new THREE.BufferAttribute(tan, 3));
    geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    geo.setAttribute('aU', new THREE.BufferAttribute(uArr, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(STAGE_X, 0, 0), 60);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uHalfWidth: { value: halfWidth }, uAlpha: { value: 0 }, uTime: { value: 0 }, uScale: { value: alphaScale } },
      vertexShader: `
        attribute vec3 aTangent; attribute float aSide; attribute float aU;
        uniform float uHalfWidth;
        varying float vSide; varying float vU;
        void main() {
          vSide = aSide; vU = aU;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec4 mv2 = modelViewMatrix * vec4(position + aTangent * 0.1, 1.0);
          vec2 d = mv2.xy - mv.xy;
          float dl = length(d);
          vec2 dir = dl > 1e-5 ? d / dl : vec2(1.0, 0.0);
          vec2 n = vec2(-dir.y, dir.x);
          mv.xy += n * aSide * uHalfWidth;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uAlpha; uniform float uTime; uniform float uScale;
        varying float vSide; varying float vU;
        void main() {
          float r = abs(vSide);
          // 细金线温润香槟实芯（低亮度不泛白、保留饱和金线色），流光珠如金砂在丝线上滑过
          float core = 1.0 - smoothstep(0.16, 0.34, r);
          float halo = exp(-r * r * 6.5) * 0.24;
          float stream = 0.88 + 0.22 * sin(vU * 32.0 - uTime * 6.0);
          float pulse = pow(max(0.0, sin(vU * 14.0 - uTime * 4.5)), 20.0);
          float fade = smoothstep(0.0, 0.018, vU) * smoothstep(1.0, 0.985, vU);
          vec3 col = vec3(1.02, 0.60, 0.18) * core * stream + vec3(0.72, 0.38, 0.09) * halo + vec3(1.30, 0.92, 0.38) * core * pulse;
          gl_FragColor = vec4(col * fade * uAlpha * uScale, 1.0);
        }`,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 30;
    scene.add(mesh);
    return { mesh, geo, mat, pos, tan };
  }
  const ribbonMain = makeFlowRibbon(0.052, 1.0);
  const ribbonSub = makeFlowRibbon(0.034, 0.72);

  // 沿长金线流动的金砂微粒流（向笔尖源源不断输送金丝）
  const N_LEADDUST = 520;
  const leadDustPos = new Float32Array(N_LEADDUST * 3);
  const leadDustAlp = new Float32Array(N_LEADDUST);
  const leadDustGeo = new THREE.BufferGeometry();
  leadDustGeo.setAttribute('position', new THREE.BufferAttribute(leadDustPos, 3));
  leadDustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(leadDustAlp, 1));
  leadDustGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(STAGE_X, 0, 0), 60);
  const leadDustMat = new THREE.ShaderMaterial({
    uniforms: { uProjScale: { value: 1600 } },
    vertexShader: `attribute float aAlpha; uniform float uProjScale; varying float vA;
      void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = clamp(uProjScale * 0.022 / -mv.z, 1.5, 5.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ vec2 p = gl_PointCoord*2.0-1.0; float d2 = dot(p,p);
      if (d2 > 1.0 || vA < 0.01) discard; gl_FragColor = vec4(vec3(1.55, 0.96, 0.30) * exp(-d2*2.4) * vA, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const leadDustPoints = new THREE.Points(leadDustGeo, leadDustMat);
  leadDustPoints.frustumCulled = false;
  scene.add(leadDustPoints);

  // 青黛山水夜景长卷（世界坐标精确投影：与 z=-32 远景平面严格对应，全时段铺满相机视锥、底部纯深青蓝不露地平线）
  const nightScape = (() => {
    const CW = 2560, CH = 1120; // 对应世界宽 128m、高 56m
    const WW = 128, WH = 56, YC = -6.0;
    const X0 = STAGE_X - WW * 0.5, YTOP = YC + WH * 0.5; // YTOP = 22
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, CW, CH);
    const px = wx => (wx - X0) / WW * CW;
    const py = wy => (YTOP - (wy - 7.2)) / WH * CH; // 整体下移 7.2m 世界距离，让山水居画面下缘 1/4，留出纯净青黛夜空托牡丹
    const sx = m => m / WW * CW; // 米 -> 像素横向比例

    // 1) 四层青黛远山（基线在世界 y=-2.0 ~ -5.2，波幅 1~2m，如黛远山层叠于主舞台下方）
    const mtn = [
      { base: -2.1, amp: 2.1, col0: 'rgba(44, 86, 124, 0.55)', col1: 'rgba(26, 54, 88, 0.85)', f1: 0.21, f2: 0.61, ph: 1.1 },
      { base: -3.0, amp: 1.55, col0: 'rgba(31, 63, 98, 0.78)', col1: 'rgba(17, 37, 66, 0.94)', f1: 0.27, f2: 0.83, ph: 3.4 },
      { base: -3.9, amp: 1.05, col0: 'rgba(20, 44, 75, 0.90)', col1: 'rgba(12, 27, 50, 0.98)', f1: 0.33, f2: 1.05, ph: 5.2 },
      { base: -4.8, amp: 0.65, col0: 'rgba(12, 27, 50, 0.98)', col1: 'rgba(8, 20, 39, 1.0)', f1: 0.42, f2: 1.35, ph: 0.4 },
    ];
    mtn.forEach((L, li) => {
      const yTopPx = py(L.base + L.amp + 1.2);
      const grad = g.createLinearGradient(0, yTopPx, 0, py(-5.6));
      grad.addColorStop(0, L.col0); grad.addColorStop(1, L.col1);
      g.fillStyle = grad;
      g.beginPath(); g.moveTo(0, py(-35)); g.lineTo(0, py(L.base));
      for (let wx = X0; wx <= X0 + WW; wx += 0.15) {
        const y = L.base + L.amp * (0.55 * Math.sin(wx * L.f1 + L.ph) + 0.30 * Math.sin(wx * L.f2 + L.ph * 1.7) + 0.15 * Math.cos(wx * 2.3 + li));
        g.lineTo(px(wx), py(y));
      }
      g.lineTo(px(X0 + WW), py(-35)); g.closePath(); g.fill();
    });
    // 山腰薄雾
    for (let k = 0; k < 9; k++) {
      const mx = -22 + k * 5.6, my = -3.1 + (k % 3) * 0.35;
      const rg = g.createRadialGradient(px(mx), py(my), 0, px(mx), py(my), sx(5.5));
      rg.addColorStop(0, 'rgba(115, 165, 208, 0.09)'); rg.addColorStop(1, 'rgba(115, 165, 208, 0)');
      g.save(); g.translate(px(mx), py(my)); g.scale(1.7, 0.24); g.translate(-px(mx), -py(my));
      g.fillStyle = rg; g.beginPath(); g.arc(px(mx), py(my), sx(5.5), 0, Math.PI * 2); g.fill();
      g.restore();
    }

    // 地平线以下（世界 y=-5.0 往下）统一铺深青黛水岸夜色（底部渐变为深青，绝不露粉棕地平线）
    const botG = g.createLinearGradient(0, py(-4.6), 0, py(-14.0));
    botG.addColorStop(0, 'rgba(11, 26, 49, 0.72)');
    botG.addColorStop(0.35, 'rgba(9, 22, 43, 0.95)');
    botG.addColorStop(1, 'rgba(8, 19, 38, 1.0)');
    g.fillStyle = botG; g.fillRect(0, py(-4.6), CW, py(-34) - py(-4.6));

    function glowM(wx, wy, rM, core, halo) {
      const x = px(wx), y = py(wy), r = sx(rM);
      const rg = g.createRadialGradient(x, y, 0, x, y, r * 4.2);
      rg.addColorStop(0, halo); rg.addColorStop(1, 'rgba(255,170,70,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r * 4.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = core; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }

    // 飞檐屋顶（世界坐标宽 w、起翘 lift）
    function drawRoof(cx, yTop, w, lift, col) {
      const x0 = px(cx - w * 0.5 - 0.35), x1 = px(cx + w * 0.5 + 0.35), xm = px(cx);
      const yy = py(yTop), yl = py(yTop + lift), yt = py(yTop + 0.32);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x0, yl);
      g.quadraticCurveTo(px(cx - w * 0.30), yy + sx(0.12), xm - sx(w * 0.12), yt + sx(0.06));
      g.lineTo(xm, yt);
      g.lineTo(xm + sx(w * 0.12), yt + sx(0.06));
      g.quadraticCurveTo(px(cx + w * 0.30), yy + sx(0.12), x1, yl);
      g.quadraticCurveTo(px(cx + w * 0.34), yy + sx(0.30), xm, yy + sx(0.28));
      g.quadraticCurveTo(px(cx - w * 0.34), yy + sx(0.30), x0, yl);
      g.closePath(); g.fill();
    }

    // 左侧五层宝塔（世界 x = STAGE_X-9.6，塔基 y=-4.4，高 5.9m）
    (function drawPagoda(cx, baseY) {
      const col = 'rgba(11, 25, 48, 0.96)';
      let y = baseY;
      for (let i = 0; i < 5; i++) {
        const bw = 1.75 - i * 0.25, bh = 0.56 - i * 0.05;
        g.fillStyle = col; g.fillRect(px(cx - bw * 0.5), py(y + bh), sx(bw), sx(bh));
        glowM(cx - bw * 0.20, y + bh * 0.52, 0.055, 'rgba(255,206,126,0.85)', 'rgba(255,172,76,0.28)');
        glowM(cx + bw * 0.20, y + bh * 0.52, 0.055, 'rgba(255,206,126,0.85)', 'rgba(255,172,76,0.28)');
        drawRoof(cx, y + bh, bw + 0.85, 0.26, col);
        y += (bh + 0.52);
      }
      g.strokeStyle = col; g.lineWidth = sx(0.06);
      g.beginPath(); g.moveTo(px(cx), py(y)); g.lineTo(px(cx), py(y + 0.85)); g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(px(cx), py(y + 0.5), sx(0.10), 0, Math.PI * 2); g.fill();
      g.fillStyle = col; g.fillRect(px(cx - 1.25), py(baseY), sx(2.5), sx(0.22));
    })(STAGE_X - 11.4, -4.4);

    // 右侧重檐楼阁（世界 x = STAGE_X+10.6，基 y=-4.6，高 3.8m）
    (function drawPavilion(cx, baseY) {
      const col = 'rgba(10, 23, 44, 0.97)', w = 4.6, h1 = 0.95, h2 = 0.78;
      g.fillStyle = col; g.fillRect(px(cx - w * 0.46), py(baseY + h1), sx(w * 0.92), sx(h1));
      for (let k = -2; k <= 2; k++) glowM(cx + k * 0.78, baseY + 0.46, 0.045, 'rgba(255,196,106,0.62)', 'rgba(255,170,76,0.20)');
      drawRoof(cx, baseY + h1, w + 0.7, 0.42, col);
      g.fillStyle = col; g.fillRect(px(cx - w * 0.34), py(baseY + h1 + 0.30 + h2), sx(w * 0.68), sx(h2));
      for (let k = -1; k <= 1; k++) glowM(cx + k * 0.82, baseY + h1 + 0.3 + h2 * 0.5, 0.042, 'rgba(255,200,112,0.64)', 'rgba(255,176,80,0.20)');
      drawRoof(cx, baseY + h1 + 0.30 + h2, w * 0.86, 0.48, col);
      glowM(cx - w * 0.37, baseY + h1 - 0.05, 0.11, 'rgba(255,124,74,0.92)', 'rgba(255,92,46,0.36)');
      glowM(cx + w * 0.37, baseY + h1 - 0.05, 0.11, 'rgba(255,124,74,0.92)', 'rgba(255,92,46,0.36)');
      g.fillStyle = col; g.fillRect(px(cx - w * 0.56), py(baseY), sx(w * 1.12), sx(0.20));
    })(STAGE_X + 12.4, -4.6);

    // 远处小凉亭
    (function (cx, by) {
      g.fillStyle = 'rgba(14, 32, 58, 0.92)';
      g.fillRect(px(cx - 0.40), py(by + 0.58), sx(0.08), sx(0.58));
      g.fillRect(px(cx + 0.32), py(by + 0.58), sx(0.08), sx(0.58));
      drawRoof(cx, by + 0.58, 1.4, 0.24, 'rgba(14, 32, 58, 0.92)');
      glowM(cx, by + 0.30, 0.045, 'rgba(255,200,110,0.8)', 'rgba(255,165,70,0.25)');
    })(STAGE_X - 4.8, -4.8);

    // 水岸暖灯散景 bokeh 与水面碎金倒影（集中在世界 y=-5.4~-12，位于下半屏灯火人间）
    let bseed = 951;
    const br = () => { bseed = (bseed * 16807) % 2147483647; return bseed / 2147483647; };
    for (let i = 0; i < 72; i++) {
      const bx = X0 + br() * WW, by = -5.6 - br() * 8.5;
      const rad = 0.18 + br() * 0.52;
      const warmR = br() > 0.20;
      const x = px(bx), y = py(by), r = sx(rad);
      const rg = g.createRadialGradient(x, y, 0, x, y, r * 1.9);
      rg.addColorStop(0, warmR ? `rgba(255,184,92,${0.16 + br() * 0.15})` : `rgba(255,112,72,${0.14 + br() * 0.12})`);
      rg.addColorStop(0.6, warmR ? 'rgba(245,146,54,0.05)' : 'rgba(230,70,50,0.05)');
      rg.addColorStop(1, 'rgba(255,150,60,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r * 1.9, 0, Math.PI * 2); g.fill();
      g.fillStyle = warmR ? 'rgba(255,214,142,0.26)' : 'rgba(255,140,100,0.24)';
      g.beginPath(); g.arc(x, y, r * 0.34, 0, Math.PI * 2); g.fill();
      // 水面水平碎金波光（扁椭圆横波微漾，绝无竖直灯杆感）
      for (let q = 0; q < 3; q++) {
        const ry2 = y + r * (1.15 + q * 0.95), rw = sx(rad * (1.4 - q * 0.32));
        g.fillStyle = warmR ? `rgba(255,190,100,${0.11 - q * 0.03})` : `rgba(255,120,82,${0.09 - q * 0.025})`;
        g.beginPath(); g.ellipse(x + (q - 1) * sx(0.12), ry2, rw, Math.max(1.2, sx(0.035)), 0, 0, Math.PI * 2); g.fill();
      }
    }


    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(WW, WH),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.NormalBlending })
    );
    m.position.set(STAGE_X, YC, -32.0);
    m.renderOrder = -50;
    scene.add(m);
    return m;
  })();

  const waxWorldV = new THREE.Vector3();
  const bezP = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const pSubTmp = new THREE.Vector3(), pPrevS = new THREE.Vector3(), pCurS = new THREE.Vector3(), pNextS = new THREE.Vector3();

  function evalLeadBezier(u, out, subOffset, physClock) {
    const iu = 1 - u;
    const b0 = iu * iu * iu, b1 = 3 * iu * iu * u, b2 = 3 * iu * u * u, b3 = u * u * u;
    // 贝塞尔绕花左外缘 -> 左上方高空拱起 -> 顺垂向针尖（永不横穿花面）
    const bx = b0 * bezP[0].x + b1 * bezP[1].x + b2 * bezP[2].x + b3 * bezP[3].x;
    const by = b0 * bezP[0].y + b1 * bezP[1].y + b2 * bezP[2].y + b3 * bezP[3].y;
    const bz = b0 * bezP[0].z + b1 * bezP[1].z + b2 * bezP[2].z + b3 * bezP[3].z;
    const arcWave = Math.sin(u * Math.PI) * (0.13 * Math.sin(physClock * 1.7 + u * 4.2) + 0.06 * Math.cos(physClock * 2.3 + u * 7.0));
    // subOffset 作为缠绕振幅相位：两股金线沿主轴做双螺旋缠绕
    const braid = subOffset * 2.2 * Math.sin(u * 19.0 - physClock * 3.2) * Math.sin(u * Math.PI);
    out.set(
      bx + arcWave * 0.6 + braid * 0.82,
      by + arcWave + braid * 0.57 + subOffset * 0.5 * Math.sin(u * Math.PI),
      bz + subOffset * 0.6 * Math.sin(u * Math.PI)
    );
    return out;
  }

  function updateRibbonGeom(rb, subOffset, physClock) {
    for (let i = 0; i <= RIB_SEG; i++) {
      const u = i / RIB_SEG;
      evalLeadBezier(Math.max(0, u - 0.008), pPrevS, subOffset, physClock);
      evalLeadBezier(Math.min(1, u + 0.008), pNextS, subOffset, physClock);
      evalLeadBezier(u, pCurS, subOffset, physClock);
      const tx = pNextS.x - pPrevS.x, ty = pNextS.y - pPrevS.y, tz = pNextS.z - pPrevS.z;
      const tl = Math.hypot(tx, ty, tz) || 1;
      for (let s = 0; s < 2; s++) {
        const k = (i * 2 + s);
        rb.pos[k * 3] = pCurS.x; rb.pos[k * 3 + 1] = pCurS.y; rb.pos[k * 3 + 2] = pCurS.z;
        rb.tan[k * 3] = tx / tl; rb.tan[k * 3 + 1] = ty / tl; rb.tan[k * 3 + 2] = tz / tl;
      }
    }
    rb.geo.attributes.position.needsUpdate = true;
    rb.geo.attributes.aTangent.needsUpdate = true;
  }

  // 青黛山水远景长卷全程贯穿：信封段淡入，牡丹段最浓衬红花，题名段略收衬托金字，烟花段与尾帧化作深远除夕夜色陪衬
  function updateNightScape(t) {
    // 硬边剪纸山水贴图已退役：由全屏水墨流云远山 Shader（inkBg）统一承接背景
    nightScape.visible = false;
  }

  function updateSpoolAndLeadThread(t, physClock) {
    updateNightScape(t);
    // 撤掉左下线轴信封与连向针尖的金线（改为信封抽出的三道 S 形流光丝带由 ribbons.js 驱动）
    spoolEnv.group.visible = false;
    ribbonMain.mesh.visible = false;
    ribbonSub.mesh.visible = false;
    leadDustPoints.visible = false;
    return;

    const tIn0 = 1.30, tIn1 = 1.86, tOut0 = 6.35, tOut1 = 7.10;
    const vis = t >= tIn0 - 0.05 && t <= tOut1 + 0.05;
    spoolEnv.group.visible = vis;
    if (vis) {
      const kIn = smooth(tIn0, tIn1, t);
      const eIn = 1 - Math.pow(1 - kIn, 3);
      const kOut = smooth(tOut0, tOut1, t);
      const basePos = new THREE.Vector3(STAGE_X - 3.12, -2.30, 3.50);
      const startPos = new THREE.Vector3(STAGE_X - 4.0, -4.3, 1.6);
      spoolEnv.group.position.lerpVectors(startPos, basePos, eIn);
      // 退场时轻盈向上飘散化烟，不做生硬缩没
      pSubTmp.copy(basePos).add(new THREE.Vector3(0.85, 1.35, -0.9));
      spoolEnv.group.position.lerp(pSubTmp, kOut * kOut);
      spoolEnv.group.position.y += Math.sin(t * 1.3) * 0.045 * eIn;
      const sc = (0.74 + 0.26 * eIn) * (1 - 0.20 * kOut);
      spoolEnv.group.scale.setScalar(Math.max(0.01, sc * 0.88));
      spoolEnv.group.rotation.set(-0.16 + Math.sin(t * 0.8) * 0.025, 0.34 + Math.sin(t * 0.5) * 0.035, 0.20 + Math.sin(t * 1.1) * 0.022 - kOut * 0.25);
      const op = eIn * (1 - smooth(tOut0 + 0.1, tOut1, t));
      for (const m of spoolEnv.mats) m.opacity = op;
      spoolEnv.waxGlow.intensity = 0.55 * op;
      spoolEnv.group.updateMatrixWorld();
      spoolEnv.wax.getWorldPosition(waxWorldV);
    }

    const ribbonA = smooth(1.80, 2.04, t) * (1 - smooth(6.50, 6.95, t));
    const showR = ribbonA > 0.003;
    ribbonMain.mesh.visible = showR;
    ribbonSub.mesh.visible = showR;
    leadDustPoints.visible = showR;
    leadDustPoints.material.depthTest = true;
    leadDustPoints.renderOrder = 29;
    if (!showR) return;

    bezP[0].copy(waxWorldV);
    bezP[3].copy(penTipSprite.position);
    // 三维绕后金线：从火漆向左上抛出柔美金弧，在花左外缘外自然钻入绣绷后方（被花瓣真实深度遮挡），最后从针尖处穿出！
    ribbonMain.mat.depthTest = true;
    ribbonSub.mat.depthTest = true;
    bezP[1].set(STAGE_X - 4.35, lerp(bezP[0].y, bezP[3].y, 0.42) + Math.sin(physClock * 1.1) * 0.10, 2.65);
    bezP[2].set(STAGE_X - 4.10, bezP[3].y + 0.95, -2.2);

    // 细若发丝的双股金线
    updateRibbonGeom(ribbonMain, 0.024, physClock);
    updateRibbonGeom(ribbonSub, -0.016, physClock + Math.PI / 3.2);
    ribbonMain.mat.uniforms.uAlpha.value = ribbonA;
    ribbonMain.mat.uniforms.uTime.value = physClock;
    ribbonSub.mat.uniforms.uAlpha.value = ribbonA;
    ribbonSub.mat.uniforms.uTime.value = physClock + 2.0;

    // 流动金砂：在信封退场期加速向牡丹输送最后一捧金粉
    const sendBoost = 1 + 2.2 * smooth(5.45, 5.95, t);
    const dustFlowT = physClock * 0.36 * sendBoost;
    for (let j = 0; j < N_LEADDUST; j++) {
      const u = (j / N_LEADDUST + dustFlowT) % 1.0;
      evalLeadBezier(u, pCurS, (j % 2 === 0 ? 0.06 : -0.05), physClock);
      const h1 = Math.sin(j * 12.9898) * 43758.5453; const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin(j * 78.233) * 12345.6789; const r2 = h2 - Math.floor(h2);
      const jit = 0.055;
      leadDustPos[j * 3] = pCurS.x + (r1 - 0.5) * jit;
      leadDustPos[j * 3 + 1] = pCurS.y + (r2 - 0.5) * jit;
      leadDustPos[j * 3 + 2] = pCurS.z + (h1 - Math.floor(h1) - 0.5) * jit;
      leadDustAlp[j] = ribbonA * Math.sin(u * Math.PI) * (0.68 + 0.32 * Math.sin(j * 3.7 + physClock * 6.0));
    }
    leadDustGeo.attributes.position.needsUpdate = true;
    leadDustGeo.attributes.aAlpha.needsUpdate = true;
  }

  const skyBaseMid = skyUniforms.uMid.value.clone();
  const skyBaseTop = skyUniforms.uTop.value.clone();
  const skyBaseHor = skyUniforms.uHor.value.clone();

  // ===== 后处理管线（Bloom + ACES 输出 + 暗角胶片颗粒） =====
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.36, 0.28, 1.85);
  composer.addPass(bloomPass);
  const outputPass = new OutputPass();
  composer.addPass(outputPass);
  const gradePass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec4 c = texture2D(tDiffuse, vUv);
        vec2 q = vUv - 0.5;
        float vig = 1.0 - dot(q, q) * 0.52;
        c.rgb *= clamp(vig, 0.55, 1.0);
        float n = (hash(vUv * 917.0 + fract(uTime * 0.37)) - 0.5) * 0.016;
        c.rgb = max(vec3(0.0), c.rgb + n);
        gl_FragColor = vec4(c.rgb, 1.0);
      }`,
  });
  composer.addPass(gradePass);

  // ===== 形态阶段表（新叙事：信封火星→金线绣牡丹→花落成字→名字化灯→尾帧灯尘灯海；定形后低湍流绝不动摇） =====
  const STAGES = [
    { start: TL.sealHit,     slotA: 0, slotB: 0, maxDelay: 0.04, spring: 11.0, damping: 4.8, turb: 0.10, swirl: 0.06, tDecay: 4.0 },
    { start: 1.44,           slotA: 0, slotB: 2, maxDelay: 0.32, spring: 64.0, damping: 16.2, turb: 0.50, swirl: 0.52, tDecay: 1.8, swirlDecay: 1.4 },
    { start: TL.nameStart,   slotA: 2, slotB: 3, maxDelay: 0.42, spring: 82.0, damping: 13.5, turb: 0.0, swirl: 0.0, tDecay: 0.8, swirlDecay: 1.0 },
    { start: TL.nameLaunch,  slotA: 3, slotB: 4, maxDelay: 0.38, spring: 10.5, damping: 6.2, turb: 0.20, swirl: 0.72, tDecay: 1.2, swirlDecay: 1.0 },
    { start: TL.finaleStart, slotA: 4, slotB: 5, maxDelay: 1.35, spring: 6.5, damping: 4.2, turb: 0.14, swirl: 0.2, tDecay: 1.4 },
  ];

  function getStageAt(tau) {
    let idx = 0;
    for (let i = 0; i < STAGES.length; i++) if (tau >= STAGES[i].start) idx = i;
    return { st: STAGES[idx], prev: STAGES[Math.max(0, idx - 1)], idx };
  }

  function weavePAt(tau) {
    // 逐瓣绽放窗口 1.92~5.32s：外层先绽、层层推进，5.32s 后弹簧落座，6.0~6.76s 全盛雍容
    if (tau < 1.92) return 0;
    if (tau >= 5.32) return 1;
    return clamp((tau - 1.92) / (5.32 - 1.92), 0, 1);
  }

  function simParamsAt(tau, pointerOverride, physClock) {
    const { st, prev } = getStageAt(tau);
    const mt = Math.max(0, tau - st.start);
    // 弹簧刚度平滑上升（还原 v4_1 自然弯曲绽放轨迹），火星入苞瞬间仅给短暂温和收束
    const k = smooth(0, 1.0, mt);
    const cocoonBoost = smooth(1.18, 1.28, tau) * (1 - smooth(1.38, 1.48, tau));
    const p = {
      uSlotA: st.slotA, uSlotB: st.slotB, uMix: 0,
      uTime: tau, uPhysTime: physClock !== undefined ? physClock : tau,
      uMorphTime: mt, uMaxDelay: st.maxDelay,
      uSpring: lerp(prev.spring, st.spring, k) + cocoonBoost * 45.0,
      uDamping: lerp(prev.damping, st.damping, k) + cocoonBoost * 6.0,
      uTurb: lerp(prev.turb, st.turb, k) * (st.tDecay > 0 ? Math.exp(-mt * st.tDecay) : 1.0),
      uSwirl: lerp(prev.swirl, st.swirl, k) * Math.exp(-mt * (st.swirlDecay || 0.25)),
      uBloomOpen: 1,
      uWeaveP: weavePAt(tau),
      uWeaveActive: (tau >= 1.46 && tau <= TL.nameStart) ? 1 : 0,
      uSilkFloat: smooth(2.22, 3.25, tau),
      uNameLift: tau < TL.nameLaunch ? 0 : 4.6 * Math.pow(clamp((tau - TL.nameLaunch) / (TL.firstBurst - TL.nameLaunch), 0, 1), 1.4),
      uSwirlCenter: new THREE.Vector3(STAGE_X + 0.2, (tau >= 1.44 && tau < TL.nameStart) ? 0.55 : 1.15, 0),
    };

    // 指尖扇风：只有真实鼠标/显式传入的指针才会吹动沙粒；无人触碰时绝不自动散字！
    let px = 0, py = 0, pw = 0, prad = 2.05;
    const pv = [0, 0, 0];
    if (pointerOverride && pointerOverride.active) {
      px = pointerOverride.x; py = pointerOverride.y; pw = pointerOverride.force;
      prad = pointerOverride.radius || 2.05;
      pv[0] = pointerOverride.vx || 0; pv[1] = pointerOverride.vy || 0;
    }
    p.uPointer = new THREE.Vector4(px, py, 0.15, pw);
    p.uPointerRadius = prad;
    p.uPointerVel = pv;
    return p;
  }

  // 物理积分管理
  const PHYS_DT = 1 / 60;
  let burstStarted = false;
  let simClock = TL.sealHit;
  let livePhysClock = 0;

  function projScalePx() {
    return (window.__NYL_EXPORT_H__ || window.innerHeight) / (2 * Math.tan(camera.fov * Math.PI / 360));
  }

  function brushInfoFromPointer(pOv) {
    if (!pOv || !pOv.active || !pOv.force) return null;
    return { x: pOv.x, y: pOv.y, z: 0.15, vx: pOv.vx || 0, vy: pOv.vy || 0, force: pOv.force };
  }

  function resetSimState() {
    sim.reset();
    brushFX.reset();
    burstStarted = false;
    simClock = TL.sealHit;
    livePhysClock = 0;
  }

  // 离线确定性顺序积分到时刻 t
  function advanceSimTo(t, pointerOv = null) {
    if (t < TL.sealHit) {
      if (burstStarted) resetSimState();
      return;
    }
    if (!burstStarted || simClock > t + 0.05) {
      sim.reset();
      brushFX.reset();
      burstStarted = true;
      simClock = TL.sealHit;
    }
    let guard = 0;
    while (simClock < t - 1e-5 && guard < 120) {
      const dt = Math.min(PHYS_DT, t - simClock);
      sim.setParams(simParamsAt(simClock + dt * 0.5, pointerOv, simClock + dt * 0.5));
      sim.step(dt);
      brushFX.step(dt, brushInfoFromPointer(pointerOv), projScalePx());
      simClock += dt;
      guard++;
    }
  }

  // 实时物理积分：按真实帧间隔推进物理，即使剧情时钟暂停（用户正在拨沙）物理依然流动！
  function advanceSimLive(dtReal, storyT, pointerOv) {
    if (dtReal <= 0.0001) {
      sim.setParams(simParamsAt(storyT, pointerOv, livePhysClock));
      return;
    }
    if (!burstStarted) {
      advanceSimTo(storyT, pointerOv);
      simClock = storyT;
      livePhysClock = storyT;
      return;
    }
    const n = Math.max(1, Math.ceil(dtReal / PHYS_DT));
    const subDt = dtReal / n;
    for (let i = 0; i < n; i++) {
      livePhysClock += subDt;
      sim.setParams(simParamsAt(storyT, pointerOv, livePhysClock));
      sim.step(subDt);
      brushFX.step(subDt, brushInfoFromPointer(pointerOv), projScalePx());
    }
    simClock = storyT;
  }

  // ===== 镜头关键帧（跟随金线微环绕绣牡丹 -> 定机展名便于拨沙 -> 仰拍烟花 -> 推近横移进入灯下展信） =====
  const CAM_KEYS = [
    { t: 0.0,   p: [STAGE_X - 0.05, 0.22, 12.5], l: [STAGE_X, 0.2, 0] },
    { t: 1.15,  p: [STAGE_X, 0.26, 12.4], l: [STAGE_X, 0.2, 0] },
    { t: 2.10,  p: [STAGE_X - 0.1, 1.10, 15.0], l: [STAGE_X - 0.25, -0.12, 0] },
    { t: 3.50,  p: [STAGE_X - 0.45, 1.30, 14.8], l: [STAGE_X - 0.22, -0.10, 0] },
    { t: 4.80,  p: [STAGE_X + 0.35, 1.18, 14.6], l: [STAGE_X - 0.15, -0.08, 0] },
    { t: 5.95,  p: [STAGE_X + 0.2, 0.85, 14.0], l: [STAGE_X + 0.2, 0.12, 0] },
    { t: 7.20,  p: [STAGE_X + 0.2, 0.50, 14.2], l: [STAGE_X + 0.2, 0.35, 0] },
    { t: 8.50,  p: [STAGE_X + 0.2, 0.36, 14.0], l: [STAGE_X + 0.2, 0.35, 0] },
    { t: 12.20, p: [STAGE_X + 0.2, 0.38, 14.2], l: [STAGE_X + 0.2, 0.35, 0] },
    { t: 13.30, p: [STAGE_X + 0.2, 0.65, 15.2], l: [STAGE_X + 0.2, 0.9, 0] },
    { t: 14.60, p: [STAGE_X + 0.1, 2.4, 21.8], l: [STAGE_X + 0.2, 4.4, -2] },
    { t: 17.80, p: [STAGE_X - 0.2, 2.2, 22.8], l: [STAGE_X, 4.0, -4] },
    { t: 19.20, p: [STAGE_X + 0.2, 1.6, 20.6], l: [STAGE_X - 0.1, 2.0, -2] },
    { t: 20.60, p: [STAGE_X + 0.35, 1.10, 16.4], l: [STAGE_X + 0.2, 0.38, 0.4] },
    { t: 22.40, p: [STAGE_X + 0.28, 1.02, 15.55], l: [STAGE_X + 0.2, 0.35, 0.4] },
    { t: 26.00, p: [STAGE_X + 0.12, 0.95, 15.15], l: [STAGE_X + 0.18, 0.33, 0.45] },
  ];

  function evalVecField(keys, field, t) {
    let i = 0;
    while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[Math.min(keys.length - 1, i + 1)], k3 = keys[Math.min(keys.length - 1, i + 2)];
    const span = Math.max(1e-4, k2.t - k1.t);
    const u = clamp((t - k1.t) / span, 0, 1);
    const v0 = new THREE.Vector3(...k0[field]), v1 = new THREE.Vector3(...k1[field]), v2 = new THREE.Vector3(...k2[field]), v3 = new THREE.Vector3(...k3[field]);
    // 用非均匀时间缩放简化：标准 Catmull-Rom 在 u∈[0,1]
    return catmull(v0, v1, v2, v3, u);
  }

  // 竖屏水平构图宽度曲线（米）：fov 恒为 36 不变，仅通过相机沿视线拉远（dolly-out）缩放 3D 主体，
  // 这样挂在相机前方 D=80 的背景宫阙 Quad 比例与位置保持横屏一致，绝不散架或悬空。
  function targetPortraitWorldWidth(t) {
    const nameChars = Array.from(cfg.to || '').length || 2;
    const nameW = nameChars <= 2 ? 8.2 : nameChars === 3 ? 9.3 : 10.6; // 竖屏收紧主视觉宽度，名字与题句更大更饱满
    if (t < 2.0) return lerp(5.8, 6.2, smooth(0.5, 2.0, t));
    if (t < TL.nameStart - 0.4) return lerp(6.2, 7.5, smooth(2.0, 2.8, t));
    if (t < TL.nameStart + 0.4) return lerp(7.5, nameW, smooth(TL.nameStart - 0.4, TL.nameStart + 0.4, t));
    if (t < TL.nameLaunch) return nameW;
    if (t < TL.finaleStart) return lerp(nameW, 10.8, smooth(TL.nameLaunch, TL.firstBurst + 0.5, t));
    return 10.8;
  }

  function updateCamera(t) {
    const p = evalVecField(CAM_KEYS, 'p', t);
    const l = evalVecField(CAM_KEYS, 'l', t);
    // 开场信封阶段绝不横摆视角（根治边界扭曲），后期极轻微呼吸
    if (t > 1.2) {
      p.x += Math.sin(t * 0.45) * 0.05;
      p.y += Math.cos(t * 0.38) * 0.04;
    }
    camera.fov = 36; // 任何屏幕比例下恒定 36°，保证 addQuadMat 初始化几何永远精确
    camera.updateProjectionMatrix();

    const portraitK = portraitCameraK(camera.aspect);
    if (portraitK > 0) {
      const tanHalfV = Math.tan(THREE.MathUtils.degToRad(18));
      const finaleP = smooth(19.4, 21.15, t) * portraitK;
      // 前中段常规 dolly（尾帧权重升高时平滑交棒给竖屏展信专属机位）
      const wDist = portraitK * (1 - smooth(19.4, 21.15, t));
      if (wDist > 0) {
        const origDist = Math.max(1, p.distanceTo(l));
        const pDist = (targetPortraitWorldWidth(t) * 0.5) / (tanHalfV * Math.max(0.3, camera.aspect));
        const pr = p.clone().sub(l).normalize().multiplyScalar(lerp(origDist, Math.max(origDist, pDist), wDist)).add(l);
        // 竖屏顶部留给品牌字与单行代码胶囊：相机与视点同步微上移，让牡丹与名字在屏幕上略往下落、远离顶部区域
        const dNow = Math.max(1, pr.distanceTo(l));
        const liftY = dNow * tanHalfV * 0.09 * wDist;
        pr.y += liftY; l.y += liftY;
        p.copy(pr);
      }
      // 竖屏「灯下展信」专属机位：主灯悬于信纸上方、信纸正面迎人占屏宽 86%，落款印章清晰可读
      if (finaleP > 0) {
        const D = 6.30 / (0.86 * 2 * tanHalfV * Math.max(0.32, camera.aspect));
        const viewH = 2 * D * tanHalfV;
        const lPort = new THREE.Vector3(STAGE_X - 0.05, -0.55 + (0.585 - 0.5) * viewH, 1.8);
        const dirPort = new THREE.Vector3(0, 0.07, 1).normalize();
        const pPort = lPort.clone().addScaledVector(dirPort, D);
        p.lerp(pPort, finaleP);
        l.lerp(lPort, finaleP);
      }
    }
    camera.position.copy(p);
    camera.lookAt(l);
    camera.updateMatrixWorld();
  }

  // ===== DOM 代码打字与信笺控制 =====
  const script = buildScript(cfg);
  const codePanel = document.getElementById('code-panel');
  const codeBody = document.getElementById('code-body');
  const lineEls = [];
  script.forEach((ln, i) => {
    const div = document.createElement('div');
    div.className = 'cl';
    const num = document.createElement('span'); num.className = 'ln'; num.textContent = String(i + 1);
    const ct = document.createElement('span'); ct.className = 'ct';
    div.appendChild(num); div.appendChild(ct);
    codeBody.appendChild(div);
    lineEls.push({ div, ct, ln });
  });

  const lScript = document.getElementById('l-script');
  const lScriptChars = [];
  {
    const raw = lScript.textContent;
    lScript.textContent = '';
    for (const ch of Array.from(raw)) {
      const s = document.createElement('span');
      s.textContent = ch === ' ' ? ' ' : ch;
      lScript.appendChild(s);
      lScriptChars.push(s);
    }
    // 自适应字号：确保 Happy New Year 不超出右栏宽度
    let fs = 108;
    lScript.style.fontSize = fs + 'px';
    for (let it = 0; it < 4; it++) {
      const w = lScript.getBoundingClientRect().width;
      if (w > 590 && w > 0) { fs *= 590 / w; lScript.style.fontSize = fs.toFixed(2) + 'px'; }
      else break;
    }
  }
  const lTo = document.getElementById('l-to'); lTo.textContent = `致 ${cfg.to}：`;
  const lRule = document.getElementById('l-rule');
  const lBody = document.getElementById('l-body');
  const lBodyRows = [];
  cfg.lines.forEach(text => {
    const row = document.createElement('div'); row.className = 'row';
    const spans = [];
    for (const ch of Array.from(text)) {
      const s = document.createElement('span'); s.textContent = ch;
      row.appendChild(s); spans.push(s);
    }
    lBody.appendChild(row);
    lBodyRows.push(spans);
  });
  const lFrom = document.getElementById('l-from'); lFrom.textContent = `${cfg.from} 敬上`;
  const lSeal = document.getElementById('l-seal');
  {
    const st = cfg.sealText || '新岁';
    if (st.length <= 1) lSeal.textContent = st;
    else { lSeal.innerHTML = `<div>${st[0]}</div><div>${st[1] || st[0]}</div>`; }
  }
  const topBrand = document.getElementById('top-brand');
  const progressBar = document.getElementById('progress-bar');
  const uiStage = document.getElementById('ui-stage');
  const hud = document.getElementById('hud');
  const soundTip = document.getElementById('sound-tip');
  const IS_TOUCH_UI = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
  soundTip.textContent = IS_TOUCH_UI ? '手指轻扫名字 · 吹起金砂，松手复原' : '鼠标划过名字 · 吹起金砂，松手复原';
  const letterPanelDom = document.getElementById('letter-panel');
  if (letterPanelDom) letterPanelDom.style.display = 'none';

  function escapeHtml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function updateUI(t) {
    const W = window.innerWidth, H = window.innerHeight;
    const isPortraitUI = (W / Math.max(1, H)) < 1.05;
    const portraitAspect = W / Math.max(1, H) < 1.45;
    const s = W / 1920;
    document.body.classList.toggle('portrait-mode', isPortraitUI);

    if (!isPortraitUI) {
      // 横屏：与原「固定 1920×1080 舞台整体缩放」逐像素等价，桌面定稿与离线横屏 16:9 完全不变
      const uiLeft = portraitAspect ? 0 : (W - 1920 * s) * 0.5;
      const uiTop = portraitAspect ? Math.max(8, H * 0.028) : (H - 1080 * s) * 0.5;
      uiStage.style.transform = `scale(${s})`;
      uiStage.style.left = `${uiLeft}px`;
      uiStage.style.top = `${uiTop}px`;

      topBrand.style.left = `${uiLeft + 52 * s}px`;
      topBrand.style.top = `${uiTop + 56 * s}px`;
      topBrand.style.transform = `scale(${s})`;
      topBrand.style.transformOrigin = 'top left';

      const cpIn = smooth(0.0, 0.45, t);
      const retire = smooth(TL.finaleStart + 0.1, TL.finaleStart + 1.45, t);
      const sc = (1 - retire * 0.62) * s;
      if (cfg.hideCode) codePanel.style.display = 'none';
      else {
        codePanel.style.display = '';
        codePanel.style.transformOrigin = 'top left';
        codePanel.style.transform = `scale(${sc.toFixed(4)})`;
        codePanel.style.left = `${(uiLeft + lerp(48, 34, retire) * s).toFixed(2)}px`;
        codePanel.style.top = `${(uiTop + lerp(138, 104, retire) * s).toFixed(2)}px`;
        codePanel.style.opacity = (cpIn * lerp(0.96, 0.24, retire)).toFixed(3);
        codePanel.style.visibility = 'visible';
      }
    } else {
      // 竖屏：代码窗与品牌字按屏幕像素独立排版，清晰可读；尾帧展信时轻盈上浮干净隐去（不留灰斑）
      uiStage.style.transform = 'scale(1)';
      uiStage.style.left = '0px';
      uiStage.style.top = '0px';

      const bigPortrait = W > 760;
      const leftX = W * (bigPortrait ? 0.05 : 0.055);
      const brandTop = bigPortrait ? H * 0.022 : Math.max(14, H * 0.018);
      const t1fs = bigPortrait ? W * 0.026 : Math.max(12.5, W * 0.034);
      const t2fs = bigPortrait ? W * 0.015 : Math.max(8, W * 0.022);
      topBrand.style.setProperty('--t1fs', `${t1fs.toFixed(1)}px`);
      topBrand.style.setProperty('--t2fs', `${t2fs.toFixed(1)}px`);
      topBrand.style.left = `${leftX.toFixed(1)}px`;
      topBrand.style.top = `${brandTop.toFixed(1)}px`;
      topBrand.style.transform = 'scale(1)';
      topBrand.style.transformOrigin = 'top left';

      const cpIn = smooth(0.0, 0.45, t);
      const retireV = smooth(TL.finaleStart + 0.4, TL.finaleStart + 2.0, t);
      const expanded = codePanel.classList.contains('cp-expanded');
      const cfs = expanded ? clamp(W * 0.028, 10.5, 12) : clamp(W * 0.027, 10.5, 11.5);
      codePanel.style.setProperty('--cfs', `${cfs.toFixed(2)}px`);
      codePanel.style.setProperty('--lnfs', `${(cfs * 0.78).toFixed(2)}px`);
      codePanel.style.setProperty('--lnw', `${(cfs * 1.95).toFixed(1)}px`);
      codePanel.style.setProperty('--clh', `${(cfs * 1.8).toFixed(2)}px`);
      codePanel.style.setProperty('--chh', `28px`);
      codePanel.style.setProperty('--chfs', `10px`);
      codePanel.style.setProperty('--bfs', `9px`);
      codePanel.style.setProperty('--cbpy', `6px`);
      codePanel.style.setProperty('--cbpy2', `7px`);
      codePanel.style.setProperty('--caph', expanded ? 'auto' : '30px');
      if (cfg.hideCode || retireV >= 0.999) codePanel.style.display = 'none';
      else {
        codePanel.style.display = '';
        codePanel.style.width = `${(bigPortrait ? W * 0.5 : W * (expanded ? 0.89 : 0.84)).toFixed(1)}px`;
        codePanel.style.left = `${leftX.toFixed(1)}px`;
        codePanel.style.top = `${(brandTop + t1fs + 7 - retireV * 14).toFixed(1)}px`;
        codePanel.style.transformOrigin = 'top left';
        codePanel.style.transform = `scale(${(1 - retireV * 0.06).toFixed(4)})`;
        codePanel.style.opacity = (cpIn * lerp(0.96, 0, retireV)).toFixed(3);
        codePanel.style.visibility = 'visible';
      }
    }

    const brandOp = smooth(0.0, 0.6, t);
    topBrand.style.opacity = (brandOp * 0.9).toFixed(3);
    progressBar.style.width = `${(t / DURATION * 100).toFixed(2)}%`;

    // DOM 信笺已由 3D 宣纸与墨迹取代，永久隐藏不再重叠
    if (letterPanelDom && letterPanelDom.style.display !== 'none') letterPanelDom.style.display = 'none';

    const curLineForCapsule = currentStoryLine(t);
    for (const item of lineEls) {
      const { div, ct, ln } = item;
      if (ln.blank) { div.className = 'cl'; ct.innerHTML = ''; continue; }
      const [t0, t1] = ln.typeAt;
      const prog = clamp((t - t0) / (t1 - t0), 0, 1);
      const total = ln.toks.reduce((sum, tk) => sum + Array.from(tk[1]).length, 0);
      let budget = Math.floor(total * prog + 1e-6);
      if (t >= t1) budget = total;
      let html = '', isTyping = false;
      for (const [cls, str] of ln.toks) {
        const chars = Array.from(str);
        if (budget <= 0) break;
        const take = Math.min(chars.length, budget);
        html += `<span class="tok-${cls}">${escapeHtml(chars.slice(0, take).join(''))}</span>`;
        budget -= take;
        if (budget > 0 && take < chars.length) budget = 0;
      }
      if (t >= t0 && t < t1) isTyping = true;
      const showCaret = isTyping || (t >= t1 && t < t1 + 1.6 && (Math.floor(t * 4) % 2 === 0) && ln === lastActiveLine(t));
      if (showCaret) html += `<span class="caret">▍</span>`;
      const isActive = !ln.blank && t >= t0 && t <= t1 + 1.15;
      div.className = isActive ? 'cl active' : 'cl';
      if (ln === curLineForCapsule) div.classList.add('cp-current');
      ct.innerHTML = html;
    }

    // 信笺文字与印章全部由 3D 宣纸 Mesh 与墨迹 Shader 在三维灯光中呈现
  }

  function lastActiveLine(t) {
    for (let i = lineEls.length - 1; i >= 0; i--) {
      const ln = lineEls[i].ln;
      if (!ln.blank && t >= ln.typeAt[1]) return ln;
    }
    return null;
  }

  // 当前正在书写（或最近开始书写）的那句代码：用于手机顶部单行施法胶囊同步逐字显示
  function currentStoryLine(t) {
    for (let i = lineEls.length - 1; i >= 0; i--) {
      const ln = lineEls[i].ln;
      if (!ln.blank && t >= ln.typeAt[0] + 0.05) return ln;
    }
    for (let i = 0; i < lineEls.length; i++) {
      if (!lineEls[i].ln.blank) return lineEls[i].ln;
    }
    return null;
  }

  // 手机竖屏下轻点顶部代码胶囊：在「单行胶囊」与「完整代码浮层」之间切换
  codePanel.addEventListener('click', (e) => {
    if (document.body.classList.contains('portrait-mode')) {
      e.stopPropagation();
      codePanel.classList.toggle('cp-expanded');
    }
  });

  // ===== 指针交互（鼠标扇风拨沙：大范围、顺鼠标速度风向、低阻尼吹起金雾烟带） =====
  const pointerState = {
    active: false, lastMove: -99, x: 0, y: 0, force: 0, nx: 0, ny: 0,
    vx: 0, vy: 0, lastSampleT: 0, lastHx: 0, lastHy: 0, hasWorld: false,
  };
  const raycaster = new THREE.Raycaster();
  const planeZ0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.15);
  const hitVec = new THREE.Vector3();

  function handlePointerClient(cx, cy) {
    if (EXPORT_MODE) return;
    pointerState.nx = (cx / window.innerWidth) * 2 - 1;
    pointerState.ny = -(cy / window.innerHeight) * 2 + 1;
    pointerState.lastMove = performance.now() / 1000;
  }
  let lastInputTouch = false, touchDown = false;
  function isModalOpenNow() {
    const m1 = document.getElementById('reply-modal'), m2 = document.getElementById('video-modal');
    return !!((m1 && m1.classList.contains('show')) || (m2 && m2.classList.contains('show')));
  }
  window.addEventListener('pointermove', (e) => {
    lastInputTouch = (e.pointerType === 'touch');
    handlePointerClient(e.clientX, e.clientY);
  }, { passive: true });
  window.addEventListener('touchstart', (e) => {
    lastInputTouch = true; touchDown = true;
    if (e.touches && e.touches[0]) handlePointerClient(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    lastInputTouch = true; touchDown = true;
    if (!isModalOpenNow() && e.cancelable) e.preventDefault(); // 拨沙时阻止下拉刷新/橡皮筋，弹窗内允许滚动
    if (e.touches && e.touches[0]) handlePointerClient(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: false });
  window.addEventListener('touchend', () => { touchDown = false; }, { passive: true });
  window.addEventListener('touchcancel', () => { touchDown = false; }, { passive: true });

  function computeRealPointer(t, overrideForceTime) {
    const now = overrideForceTime !== undefined ? overrideForceTime : (performance.now() / 1000);
    const age = now - pointerState.lastMove;
    const inWindow = (t >= TL.nameLock - 0.1 && t <= TL.nameLaunch);
    const idleLimit = lastInputTouch ? (touchDown ? 0.85 : 0.22) : 0.30;
    const maxAge = lastInputTouch ? 1.0 : 0.65;
    if (!inWindow || age > maxAge) { pointerState.hasWorld = false; pointerState.active = false; return null; }
    if (age > idleLimit) { pointerState.active = false; return null; }
    raycaster.setFromCamera(new THREE.Vector2(pointerState.nx || 0, pointerState.ny || 0), camera);
    if (raycaster.ray.intersectPlane(planeZ0, hitVec)) {
      const dtS = Math.max(0.011, now - (pointerState.lastSampleT || now - 0.016)); // 下限 11ms：防 120Hz 同帧触摸采样把速度误算爆表
      if (!pointerState.hasWorld) {
        pointerState.lastHx = hitVec.x; pointerState.lastHy = hitVec.y;
        pointerState.vx = 0; pointerState.vy = 0;
        pointerState.hasWorld = true;
      } else {
        const vxRaw = (hitVec.x - pointerState.lastHx) / dtS;
        const vyRaw = (hitVec.y - pointerState.lastHy) / dtS;
        // 指数平滑手指世界速度（滤波避免抖动，钳制 ±18 防瞬时跳变）
        pointerState.vx = lerp(pointerState.vx, clamp(vxRaw, -18, 18), 0.38);
        pointerState.vy = lerp(pointerState.vy, clamp(vyRaw, -18, 18), 0.38);
        pointerState.lastHx = hitVec.x; pointerState.lastHy = hitVec.y;
      }
      pointerState.lastSampleT = now;
      pointerState.active = true;
      pointerState.x = hitVec.x; pointerState.y = hitVec.y;
      const speed = Math.hypot(pointerState.vx, pointerState.vy);
      pointerState.force = lastInputTouch
        ? (64 + Math.min(speed * 7.0, 54)) * (touchDown ? (0.72 + 0.28 * Math.max(0, 1 - age / 0.85)) : Math.max(0, 1 - age / 0.22))
        : (76 + Math.min(speed * 13, 92)) * Math.max(0, 1 - age / 0.28);
      pointerState.radius = 1.28;
      return pointerState;
    }
    return null;
  }

  // ===== 单帧场景更新（除模拟步进外所有元素均按 t 纯函数计算） =====
  function applySceneAt(t, pointerOv = null, dtOverride = null, physClockOverride = undefined) {
    // 「金风过字」自动演示（10.05~10.85s）：一阵柔和的春风只拂过主名中段，轻轻撩起一缕暖金纱，大部分笔画仍清晰可读，随即完整聚回；
    // 用户真实鼠标一介入 pointerOv 非空即自动接管，不抢鼠标！
    if (!pointerOv && t >= 10.05 && t <= 10.85) {
      const k = (t - 10.05) / 0.8;
      const env = smooth(0.0, 0.24, k) * (1 - smooth(0.64, 1.0, k));
      const wx = (STAGE_X + 0.2) - 1.95 + k * 3.9;
      const wy = 1.08 + Math.sin(k * Math.PI * 1.6) * 0.42 - 0.12;
      const vx = 4.8, vy = Math.cos(k * Math.PI * 1.6) * 0.6;
      pointerOv = { active: true, x: wx, y: wy, force: 86 * env, radius: 1.25, vx, vy };
    }
    skyUniforms.uTime.value = t;
    waterMat.uniforms.uTime.value = t;
    waterMat.uniforms.uGlow.value = smooth(3.0, 7.0, t) * (1 - smooth(TL.finaleStart, TL.finaleStart + 2, t) * 0.6);

    // 全屏水墨背景动态驱动：冷暖晖映、云雾浓淡、远山收敛度、主体暖光托底与烟花映照呼吸
    stageAura.visible = false; // 关闭旧蓝色光雾（避免牡丹泛蓝紫脏边），由 inkBg 内 uGlow 柔光托底
    water.visible = false; // 旧水面网格退役，统一由 riverNight 透视江面与倒影呈现
    bgUniforms.uTime.value = t;
    bgUniforms.uAspect.value = camera.aspect || (16 / 9);
    let bWarmth = 0.46;
    if (t < 2.0) bWarmth = lerp(0.36, 0.46, smooth(0.0, 2.0, t));
    else if (t < TL.nameStart) bWarmth = 0.48;
    else if (t < TL.nameLaunch) bWarmth = lerp(0.48, 0.32, smooth(TL.nameStart, TL.nameStart + 1.0, t));
    else if (t < TL.finaleStart) bWarmth = lerp(0.32, 0.88, smooth(TL.nameLaunch, TL.firstBurst + 0.8, t));
    else bWarmth = lerp(0.88, 0.66, smooth(TL.finaleStart, TL.finaleStart + 2.4, t));
    bgUniforms.uWarmth.value = bWarmth;

    bgUniforms.uCloud.value = t >= TL.nameStart && t < TL.nameLaunch ? 0.62 : 0.88;
    let mtnAmt = 0.96;
    if (t >= TL.nameStart - 0.3 && t < TL.nameLaunch) mtnAmt = lerp(0.96, 0.50, smooth(TL.nameStart - 0.3, TL.nameStart + 0.9, t));
    else if (t >= TL.nameLaunch && t < TL.finaleStart) mtnAmt = lerp(0.50, 0.86, smooth(TL.nameLaunch, TL.firstBurst, t));
    else if (t >= TL.finaleStart) mtnAmt = lerp(0.86, 0.62, smooth(TL.finaleStart, TL.finaleStart + 2.2, t));
    bgUniforms.uMtn.value = mtnAmt;

    // 主体柔光托底颜色与位置随剧情过渡
    if (t < TL.nameStart) {
      bgUniforms.uGlowColor.value.setRGB(0.22, 0.085, 0.026);
      bgUniforms.uGlowPos.value.set(0.52, 0.45);
      bgUniforms.uGlowPower.value = smooth(1.7, 3.4, t) * (1 - smooth(TL.nameStart - 0.2, TL.nameStart + 0.6, t)) * 0.22;
    } else if (t < TL.nameLaunch) {
      bgUniforms.uGlowColor.value.setRGB(0.16, 0.11, 0.036);
      bgUniforms.uGlowPos.value.set(0.52, 0.52);
      bgUniforms.uGlowPower.value = 0.13 * smooth(TL.nameStart, TL.nameStart + 0.8, t);
    } else {
      bgUniforms.uGlowColor.value.setRGB(0.22, 0.10, 0.03);
      bgUniforms.uGlowPos.value.set(t >= TL.finaleStart ? 0.35 : 0.50, t >= TL.finaleStart ? 0.48 : 0.56);
      bgUniforms.uGlowPower.value = t >= TL.finaleStart ? 0.12 : 0.08;
    }

    // 烟花爆炸映照天幕云雾的暖光脉动
    let fwG = 0;
    if (t >= TL.firstBurst - 0.2 && t < TL.finaleStart) {
      for (let i = 0; i < FIREWORK_PLAN.length; i++) {
        const dt = t - FIREWORK_PLAN[i][0];
        if (dt >= 0 && dt < 2.0) fwG += Math.exp(-dt * 2.4) * (FIREWORK_PLAN[i][5] || 1);
      }
    }
    bgUniforms.uFireworkGlow.value = Math.min(fwG, 3.0) * 0.55;

    // 「长河水乡 · 除夕灯火」背景驱动：天际霞光、灯火浓度（名字段降噪护金字）、牡丹/烟花/主灯水面倒影
    {
      let rnDim = 0.88, rnWarm = 0.82;
      if (t < 2.14) { rnDim = lerp(0.68, 0.90, smooth(0, 2.14, t)); rnWarm = lerp(0.64, 0.82, smooth(0, 2.14, t)); }
      else if (t < TL.nameStart) { rnDim = 0.90; rnWarm = 0.85; }
      else if (t < TL.nameLaunch) {
        const k = smooth(TL.nameStart, TL.nameStart + 0.95, t);
        rnDim = lerp(0.90, 0.34, k); rnWarm = lerp(0.85, 0.46, k);
      } else if (t < TL.firstBurst + 0.6) {
        const k = smooth(TL.nameLaunch, TL.firstBurst + 0.6, t);
        rnDim = lerp(0.34, 0.96, k); rnWarm = lerp(0.46, 1.0, k);
      } else if (t < TL.finaleStart) { rnDim = 0.96; rnWarm = 1.0; }
      else { const k = smooth(TL.finaleStart, TL.finaleStart + 2.6, t); rnDim = lerp(0.96, 0.56, k); rnWarm = lerp(1.0, 0.62, k); }

      const peonyGlow = smooth(3.4, 5.9, t) * (1 - smooth(TL.nameStart - 0.3, TL.nameStart + 0.7, t));
      const lampGlow = smooth(19.8, 21.4, t);
      const blooms = [];
      if (t >= 14.0 && t < 22.5) {
        const v = new THREE.Vector3();
        for (let i = 0; i < FIREWORK_PLAN.length; i++) {
          const [bt, dx, oy, oz, type, sc, pal] = FIREWORK_PLAN[i];
          const age = t - bt;
          if (age > 0 && age < 3.6) {
            v.set(STAGE_X + dx, oy, oz).project(camera);
            if (v.z < 1.0) blooms.push([v.x * 0.5 + 0.5, Math.exp(-age * 1.35) * (sc || 1) * smooth(0, 0.12, age), pal]);
          }
        }
      }
      snowPalace.update(t, { warmth: rnWarm, dim: rnDim, peonyGlow, lampGlow, blooms, projScalePx: projScalePx() });
    }

    skyUniforms.uWarmth.value = (0.06 + smooth(12.0, 15.5, t) * 0.50) * smooth(13.0, 15.0, t);

    envelope.update(t);
    fireworks.update(t);
    lanterns.update(t, replyBgCaptureMode ? 0 : portraitCameraK(camera.aspect));

    // 全片青黛夜色天幕：地平线微暖绛紫霞光、天顶深靛蓝（名段略深衬金砂，但保留青蓝夜色骨架不坠入纯黑）
    const nightK = smooth(0.0, 2.2, t);
    const nameDeepen = smooth(TL.nameStart, TL.nameStart + 1.0, t) * (1 - smooth(TL.nameLaunch, TL.nameLaunch + 1.5, t));
    skyUniforms.uMid.value.setRGB(
      lerp(skyBaseMid.r, 0.010 - nameDeepen * 0.002, nightK),
      lerp(skyBaseMid.g, 0.027 - nameDeepen * 0.005, nightK),
      lerp(skyBaseMid.b, 0.058 - nameDeepen * 0.010, nightK)
    );
    skyUniforms.uTop.value.setRGB(lerp(skyBaseTop.r, 0.0038, nightK), lerp(skyBaseTop.g, 0.0105, nightK), lerp(skyBaseTop.b, 0.026, nightK));
    skyUniforms.uHor.value.setRGB(lerp(skyBaseHor.r, 0.012, nightK), lerp(skyBaseHor.g, 0.034, nightK), lerp(skyBaseHor.b, 0.066, nightK));

    // 镜头
    updateCamera(t);
    ribbons.update(t, camera.position);

    // 粒子阶段参数与渲染
    if (dtOverride !== null && dtOverride !== undefined && !EXPORT_MODE) advanceSimLive(dtOverride, t, pointerOv);
    else advanceSimTo(t, pointerOv);
    const { st } = getStageAt(Math.max(TL.sealHit, t));
    const mt = t >= TL.sealHit ? t - st.start : 0;
    const showAlpha = t >= TL.sealHit ? Math.min(1, (t - TL.sealHit) / 0.06) : 0;
    const finaleSoft = smooth(TL.finaleStart - 0.5, TL.finaleStart + 1.5, t);
    // 名字升空后化作漫天流萤游弋并在烟花心形四周温柔淡隐；尾帧再亮起化作环绕灯火与信笺的浮尘灯海
    const fadeOutStart = TL.firstBurst - 0.25, fadeOutEnd = TL.firstBurst + 0.40; // 13.85~14.50：心愿火种落入灯心化作烛火渐隐
    let fireflyDim = 1.0;
    if (t > fadeOutStart) fireflyDim = lerp(1.0, 0.0, smooth(fadeOutStart, fadeOutEnd, t));
    // 注：心愿灯焰落入灯心后粒子不再回亮，避免污染尾帧宣纸与夜空纯净度
    const fireflyShrink = lerp(1.0, 0.78, smooth(TL.nameLaunch, fadeOutEnd, t)) * (1 - smooth(TL.finaleStart - 0.2, TL.finaleStart + 1.2, t)) + smooth(TL.finaleStart - 0.2, TL.finaleStart + 1.2, t);
    mainParticles.update(sim, {
      slotA: t < TL.sealHit ? 0 : st.slotA,
      slotB: t < TL.sealHit ? 0 : st.slotB,
      morphTime: mt,
      maxDelay: st.maxDelay,
      time: (dtOverride !== null && dtOverride !== undefined && !EXPORT_MODE) ? livePhysClock : t,
      alpha: showAlpha * fireflyDim,
      sizeScale: lerp(1.0, 1.06, finaleSoft) * fireflyShrink,
      stretch: t < 1.42 ? 0.0012 : ((0.0014 * smooth(6.80, 7.08, t) * (1 - smooth(7.65, 8.05, t))) + 0.0024 * smooth(TL.nameLock - 0.2, TL.nameLock + 0.3, t) * (1 - smooth(TL.nameLaunch - 0.2, TL.nameLaunch, t))),
      showReflection: t > 11.5 && t < TL.finaleStart,
      weaveP: weavePAt(t),
      weaveActive: (t >= 1.46 && t <= TL.nameStart) ? 1 : 0,
      silkMix: smooth(2.18, 2.95, t),
      cocoonDim: 1.0 - 0.84 * smooth(1.19, 1.28, t) * (1 - smooth(1.44, 1.62, t)),
      brushBoost: (pointerOv && pointerOv.active) ? Math.min(1, (pointerOv.force || 0) / 130) : 0,
    });
    mainParticles.mirrorMesh.visible = showAlpha * fireflyDim > 0.3 && t > 11.5 && t < TL.finaleStart;

    // 纯粒子牡丹与流光丝带：关闭 3D 丝绸网格更新，只保留轻量引线更新（内部隐藏线轴）与青黛山水远景
    updateEmbroideryFX(t, projScalePx());
    updateSpoolAndLeadThread(t, physClockOverride !== undefined ? physClockOverride : t);

    // 灯下展信：主灯烛火世界坐标与亮度传给 3D 宣纸，让纸面光影跟随真实灯笼位置摇曳
    lanterns.mainLamp.updateMatrixWorld();
    const lampFlamePos = lanterns.mainLamp.localToWorld(new THREE.Vector3(0, 0.38, 0));
    const lampPowerForPaper = 0.35 + 0.65 * smooth(TL.paperReveal[0], TL.paperReveal[0] + 1.0, t);
    paperLetter.update(t, lampFlamePos, lampPowerForPaper, projScalePx(), replyBgCaptureMode ? 0 : portraitCameraK(camera.aspect) * smooth(19.4, 21.15, t));

    // Bloom 强度与阈值随节奏呼吸：绣花段高阈值防金丝起黄雾，烟花与灯海保持通透辉光
    let bloomStr = 0.38;
    bloomPass.threshold = 1.15;
    if (t < 1.15) { bloomStr = 0.45; bloomPass.threshold = 1.15; }
    else if (t < TL.nameStart) { bloomStr = 0.24; bloomPass.threshold = 1.85; }
    else if (t < TL.nameLaunch) { bloomStr = 0.25; bloomPass.threshold = 1.38; }
    else if (t < TL.firstBurst) bloomStr = 0.34;
    else if (t < TL.finaleStart) bloomStr = 0.46 + Math.sin(t * 3.0) * 0.04;
    else bloomStr = 0.32;
    bloomPass.strength = bloomStr;
    gradePass.uniforms.uTime.value = t;

    updateUI(t);
    // 拨沙提示只在名字互动窗口轻轻浮现，用户已开始拨沙时提前温柔退场不打扰
    if (!EXPORT_MODE && !PREVIEW_MODE) {
      let tipA = smooth(TL.nameLock + 0.35, TL.nameLock + 0.75, t) * (1 - smooth(TL.nameLaunch - 1.35, TL.nameLaunch - 0.85, t));
      if (pointerOv && pointerOv.active) tipA *= 0.25;
      soundTip.style.opacity = tipA.toFixed(3);
    }
  }

  function renderSceneAt(t) {
    applySceneAt(t, null);
    composer.render();
  }

  // ===== 暴露确定性逐帧接口（供 Playwright 离线高清逐帧录片） =====
  const readyState = { ready: false };
  window.__V3__ = {
    cfg, duration: DURATION, fps: FPS, ready: readyState,
    _dbg: { scene, sky, water, stageAura, envelope, mainParticles, fireworks, lanterns, ribbons, composer, bloomPass, camera, sim },
    // 从 0 秒顺序重放并逐帧精确渲染（导出前调一次 resetSequence）
    resetSequence() { resetSimState(); },
    renderFrame(t, pointerOv = null) {
      applySceneAt(t, pointerOv);
      composer.render();
      return true;
    },
    // 直接渲染任意时刻（用于抽帧预览，自动从上一关键状态快进补齐模拟）
    seekAndRender(t) {
      resetSimState();
      renderSceneAt(t);
      return true;
    },
    seekLive(t) {
      const target = Math.max(0, Math.min(DURATION - 0.05, Number(t) || 0));
      // 与离线逐帧 renderFrame 完全同一路径（dtOverride=null → advanceSimTo 顺序补齐物理与墨迹），只跳过中间全屏绘制
      resetSimState();
      const steps = Math.max(1, Math.round(target * 30));
      for (let i = 1; i <= steps; i++) applySceneAt(i / 30, null);
      liveTime = steps / 30;
      livePhysClock = steps / 30;
      lastRaf = performance.now();
      livePlaying = true;
      ensureLoopRunning();
      composer.render();
      return liveTime;
    },
    getLiveTime() { return liveTime; },
    async renderWav() {
      const sr = 44100;
      const offline = new OfflineAudioContext(2, Math.ceil(DURATION * sr), sr);
      scheduleSoundtrack(offline, offline.destination, cfg);
      const buf = await offline.startRendering();
      // 检查峰值
      let peak = 0;
      const d0 = buf.getChannelData(0), d1 = buf.getChannelData(1);
      for (let i = 0; i < buf.length; i++) { const a = Math.abs(d0[i]), b = Math.abs(d1[i]); if (a > peak) peak = a; if (b > peak) peak = b; }
      const bytes = audioBufferToWavBytes(buf);
      return { peak, sampleRate: sr, length: buf.length, b64: uint8ToBase64(bytes) };
    },
    probeMp4Support: () => probeVideoExportSupport(),
    async exportMp4(opts = {}) {
      return performMp4Export(opts);
    },
  };

  // ===== v1.1 浏览器内一键导出 MP4：隔离实时循环与尺寸，导出后完整恢复现场 =====
  let activeExportToken = null;
  let activeExportReqId = '';
  async function performMp4Export(opts = {}) {
    if (window.__NYL_VIDEO_EXPORTING__) throw new Error('已有视频导出任务正在进行中');
    const token = { cancelled: false, externalCancel: opts.shouldCancel || null };
    activeExportToken = token;

    const prevW = window.innerWidth, prevH = window.innerHeight, prevAspect = camera.aspect, prevPixelRatio = renderer.getPixelRatio();
    const prevLiveTime = liveTime, prevLivePlaying = livePlaying, prevSoundOn = soundEnabled;
    const prevExportH = window.__NYL_EXPORT_H__ || 0;
    let began = false;

    const beginRenderSize = (w, h) => {
      if (began) return;
      began = true;
      window.__NYL_VIDEO_EXPORTING__ = true; // loop() 下一帧自动退出，不抢渲染器
      livePlaying = false;
      stopActiveAudio(15);
      window.__NYL_EXPORT_H__ = h;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };

    const endRenderSize = () => {
      activeExportToken = null;
      activeExportReqId = '';
      if (!began) return;
      window.__NYL_EXPORT_H__ = prevExportH || 0;
      renderer.setPixelRatio(prevPixelRatio || 1);
      renderer.setSize(prevW, prevH, false);
      composer.setSize(prevW, prevH);
      camera.aspect = prevAspect;
      camera.updateProjectionMatrix();
      window.__NYL_VIDEO_EXPORTING__ = false;

      if (!EXPORT_MODE) {
        // 顺序补齐物理与墨迹状态至原进度，再继续原播放状态与配乐
        resetSimState();
        const targetT = clamp(prevLiveTime, 0, DURATION - 0.05);
        const steps = Math.max(1, Math.round(targetT * 30));
        for (let i = 1; i <= steps; i++) applySceneAt(i / 30, null);
        liveTime = steps / 30;
        livePhysClock = steps / 30;
        livePlaying = prevLivePlaying;
        lastRaf = performance.now();
        composer.render();
        soundEnabled = opts.resumeAudio === false ? false : (prevSoundOn && prevLivePlaying);
        updateSoundBtnUI();
        if (soundEnabled) playSoundtrackFrom(liveTime);
        ensureLoopRunning();
      }
    };

    return runMp4Export({
      width: opts.width || 1920,
      height: opts.height || 1080,
      fps: FPS,
      duration: DURATION,
      withAudio: opts.withAudio !== false,
      bitrate: opts.bitrate || ((opts.width || 1920) >= 1600 ? 12000000 : 7000000),
      soundtrackB64: INLINE_SOUNDTRACK_B64,
      scriptLines: lineEls.map(x => x.ln),
      hideCode: !!cfg.hideCode,
      resetSequence: () => resetSimState(),
      renderFrame: (t) => window.__V3__.renderFrame(t),
      getWebGLCanvas: () => renderer.domElement,
      beginRenderSize,
      endRenderSize,
      onProgress: opts.onProgress || (() => {}),
      shouldCancel: () => token.cancelled || (token.externalCancel ? !!token.externalCancel() : false),
      onPreviewFrame: opts.onPreviewFrame || null,
    });
  }

  // 供定制器跨 iframe 驱动导出（postMessage 指令 + Transferable 零拷贝回传 MP4 ArrayBuffer）
  function onExportCommand(ev) {
    const d = ev && ev.data;
    if (!d || typeof d !== 'object') return;
    const replyTo = ev.source || window.parent;
    if (d.type === 'nyl-video-export-cancel' && d.reqId) {
      if (activeExportReqId === d.reqId || activeExportToken) {
        if (activeExportToken) activeExportToken.cancelled = true;
      } else {
        preCancelledExportReqs.add(d.reqId);
      }
      return;
    }
    if (d.type !== 'nyl-video-export-start' || !d.reqId) return;
    if (preCancelledExportReqs.has(d.reqId)) { preCancelledExportReqs.delete(d.reqId); return; }
    if (activeExportReqId === d.reqId) return; // 同 reqId 幂等：忽略重复 start
    if (window.__NYL_VIDEO_EXPORTING__ || activeExportReqId) {
      try { replyTo.postMessage({ type: 'nyl-video-export-error', reqId: d.reqId, error: '导出任务正在进行中' }, '*'); } catch (e) {}
      return;
    }
    activeExportReqId = d.reqId;
    const startWhenReady = () => new Promise(resolve => {
      if (readyState.ready) resolve();
      else {
        const t = setInterval(() => { if (readyState.ready) { clearInterval(t); resolve(); } }, 50);
      }
    });
    startWhenReady().then(() => {
      if (activeExportReqId !== d.reqId || preCancelledExportReqs.has(d.reqId)) {
        preCancelledExportReqs.delete(d.reqId);
        if (activeExportReqId === d.reqId) activeExportReqId = '';
        return;
      }
      return performMp4Export({
        width: Number(d.width) || 1920,
        height: Number(d.height) || 1080,
        withAudio: d.withAudio !== false,
        bitrate: Number(d.bitrate) || undefined,
        onProgress: (info) => {
          try { replyTo.postMessage({ type: 'nyl-video-export-progress', reqId: d.reqId, ...info }, '*'); } catch (e) {}
        },
      }).then(res => {
        try {
          replyTo.postMessage({
            type: 'nyl-video-export-done',
            reqId: d.reqId,
            buffer: res.buffer,
            meta: {
              hasAudio: res.hasAudio, width: res.width, height: res.height,
              duration: res.duration, fps: res.fps, frames: res.frames,
              elapsedMs: res.elapsedMs, byteLength: res.byteLength, warning: res.warning || '',
            },
          }, '*', [res.buffer]);
        } catch (e) {
          try { replyTo.postMessage({ type: 'nyl-video-export-error', reqId: d.reqId, error: '回传视频数据失败：' + e.message }, '*'); } catch (_) {}
        }
      }).catch(err => {
        const cancelled = !!(err && (err.cancelled || err.message === 'CANCELLED'));
        if (activeExportReqId === d.reqId) activeExportReqId = '';
        try {
          replyTo.postMessage({
            type: 'nyl-video-export-error', reqId: d.reqId, cancelled,
            error: cancelled ? '已取消导出' : String(err && err.message || err),
          }, '*');
        } catch (_) {}
      });
    }).catch(err => {
      if (activeExportReqId === d.reqId) activeExportReqId = '';
      try {
        replyTo.postMessage({ type: 'nyl-video-export-error', reqId: d.reqId, error: String(err && err.message || err) }, '*');
      } catch (_) {}
    });
  }

  window.addEventListener('message', onExportCommand);
  exportBridgeReady = true;
  if (earlyExportEvents.length) {
    const queued = earlyExportEvents.splice(0, earlyExportEvents.length);
    for (const qev of queued) {
      try { onExportCommand(qev); } catch (e) { console.warn('重放导出指令失败', e); }
    }
  }

  function uint8ToBase64(u8) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      binary += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  // ===== 交互模式：实时播放循环与音频 =====
  let livePlaying = !EXPORT_MODE;
  let liveTime = 0;
  let lastRaf = performance.now();
  let audioCtx = null;
  let soundEnabled = false;
  let soundSourceBuf = null;
  let soundBufPromise = null;
  let activeAudioSrc = null;
  let activeAudioGain = null;
  let audioState = 'stopped'; // 'stopped' | 'playing' | 'waitingBuf' | 'pausedByBrush'
  let audioStartCtxT = 0, audioStartStoryT = 0;
  let audioMasterGain = null, audioAnalyser = null;
  let loopRunning = false;
  let useHtmlAudio = false, htmlAudio = null, htmlAudioUrl = '';
  const isiOSLike = /iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);

  // iOS 关键：声明媒体播放会话，避免机身静音拨片把网页声音当作提示音静音
  function ensurePlaybackAudioSession() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  }

  function updateSoundBtnUI() {
    const bs = document.getElementById('btn-sound');
    if (!bs) return;
    bs.textContent = soundEnabled ? '声音已开' : '开启声音';
    bs.classList.toggle('sound-off', !soundEnabled);
  }

  // 原生 <audio> 播放通道：iOS 上天然属于媒体播放，静音拨片开着也能外放，且不依赖 AudioContext 解锁状态机
  function ensureHtmlAudio() {
    if (htmlAudio) return htmlAudio;
    try {
      if (!INLINE_SOUNDTRACK_B64 || INLINE_SOUNDTRACK_B64.length < 1000) return null;
      const bin = atob(INLINE_SOUNDTRACK_B64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      htmlAudioUrl = URL.createObjectURL(new Blob([u8], { type: 'audio/wav' }));
      htmlAudio = new Audio();
      htmlAudio.preload = 'auto';
      htmlAudio.setAttribute('playsinline', '');
      htmlAudio.setAttribute('webkit-playsinline', '');
      htmlAudio.volume = 1.0;
      htmlAudio.src = htmlAudioUrl;
      htmlAudio.load();
    } catch (e) { htmlAudio = null; }
    return htmlAudio;
  }

  function playHtmlAudioFrom(storyOffset) {
    const a = ensureHtmlAudio();
    if (!a) return false;
    useHtmlAudio = true;
    const off = Math.max(0, Math.min(DURATION - 0.05, storyOffset));
    try { a.currentTime = off; } catch (e) {}
    try { a.volume = 1.0; } catch (e) {}
    try {
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { return false; }
    audioState = 'playing';
    return true;
  }

  function ensureSoundBuffer() {
    if (soundSourceBuf) return Promise.resolve(soundSourceBuf);
    if (!soundBufPromise) {
      if (INLINE_SOUNDTRACK_B64 && INLINE_SOUNDTRACK_B64.length > 1000) {
        // 优先解码内嵌母带音轨（与 MP4 完全同源、已归一化，解码仅约 20ms，杜绝现场 OfflineAudioContext 26 秒合成卡顿）
        unlockAudioCtxSync();
        soundBufPromise = new Promise((resolve, reject) => {
          try {
            const b64 = INLINE_SOUNDTRACK_B64;
            const bin = atob(b64);
            const u8 = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
            const done = (buf) => { soundSourceBuf = buf; resolve(buf); };
            const p = audioCtx.decodeAudioData(u8.buffer, done, reject);
            if (p && typeof p.then === 'function') p.then(done).catch(reject);
          } catch (e) { reject(e); }
        }).catch(err => { soundBufPromise = null; throw err; });
      } else {
        // 兜底：仅当内嵌音轨缺失时才现场离线合成
        const sr = 44100;
        const offline = new OfflineAudioContext(2, Math.ceil(DURATION * sr), sr);
        scheduleSoundtrack(offline, offline.destination, cfg);
        soundBufPromise = offline.startRendering().then(buf => { soundSourceBuf = buf; return buf; });
      }
    }
    return soundBufPromise;
  }

  function unlockAudioCtxSync() {
    ensurePlaybackAudioSession();
    try {
      if (!audioCtx) {
        // 不硬编码 44100 采样率：让系统使用原生硬件采样率（iPhone 常为 48kHz），decodeAudioData 会自动重采样
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioMasterGain = audioCtx.createGain(); audioMasterGain.gain.value = 1.0;
        audioMasterGain.connect(audioCtx.destination);
        audioAnalyser = audioCtx.createAnalyser(); audioAnalyser.fftSize = 2048;
        audioMasterGain.connect(audioAnalyser);
      }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    } catch (e) {}
  }

  function stopActiveAudio(fadeMs = 0) {
    if (htmlAudio) { try { htmlAudio.pause(); } catch (e) {} }
    const old = activeAudioSrc, oldG = activeAudioGain;
    activeAudioSrc = null; activeAudioGain = null;
    if (audioState !== 'waitingBuf') audioState = 'stopped';
    if (!old) return;
    try {
      if (fadeMs > 0 && audioCtx && oldG) {
        const now = audioCtx.currentTime;
        oldG.gain.cancelScheduledValues(now);
        oldG.gain.setTargetAtTime(0.0001, now, Math.max(0.008, fadeMs / 1000 / 3));
        setTimeout(() => { try { old.stop(); old.disconnect(); oldG.disconnect(); } catch (e) {} }, fadeMs + 25);
      } else {
        old.stop(); old.disconnect();
        if (oldG) oldG.disconnect();
      }
    } catch (e) {}
  }

  // 开启声音瞬间的清磬泛音反馈（纯振荡器实时合成，0ms 响应，绝不依赖离线 Buffer 合成耗时）
  function playInstantChime(peak = 0.042) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    try {
      const now = audioCtx.currentTime;
      const notes = [587.33, 880.0, 1174.66]; // D5, A5, D6 清亮泛音
      notes.forEach((f, i) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const t0 = now + i * 0.045;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak * (1 - i * 0.24), t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6 - i * 0.25);
        o.connect(g); g.connect(audioMasterGain || audioCtx.destination);
        o.start(t0); o.stop(t0 + 1.7);
      });
    } catch (e) {}
  }

  // 从指定剧情时间无缝播放配乐（35ms 淡入防爆音；若离线 buffer 未就绪则置 waitingBuf，由 loop 就绪后自动按最新进度拉起）
  function playSoundtrackFrom(storyOffset) {
    ensurePlaybackAudioSession();
    // iOS 优先走原生 <audio>（静音拨片开着也能外放）；非 iOS 若 WebAudio 不可用也自动回退到此通道
    if (isiOSLike || useHtmlAudio) {
      if (playHtmlAudioFrom(storyOffset)) return;
    }
    unlockAudioCtxSync();
    if (!audioCtx) {
      if (playHtmlAudioFrom(storyOffset)) return;
    }
    if (!soundSourceBuf) {
      audioState = 'waitingBuf';
      ensureSoundBuffer().catch(() => {});
      return;
    }
    const off = Math.max(0, Math.min(DURATION - 0.05, storyOffset));
    stopActiveAudio(30);
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = soundSourceBuf;
      const g = audioCtx.createGain();
      const now = audioCtx.currentTime;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(1.0, now + 0.035);
      src.connect(g); g.connect(audioMasterGain || audioCtx.destination);
      src.start(0, off);
      activeAudioSrc = src; activeAudioGain = g;
      audioStartCtxT = now; audioStartStoryT = off;
      audioState = 'playing';
      src.onended = () => {
        if (activeAudioSrc === src) {
          activeAudioSrc = null; activeAudioGain = null;
          audioState = 'stopped';
        }
      };
    } catch (e) { audioState = 'stopped'; }
  }

  function doReplay(withSound) {
    stopActiveAudio(20);
    audioState = 'stopped';
    resetSimState();
    liveTime = 0;
    lastRaf = performance.now();
    livePlaying = true;
    soundEnabled = !!withSound;
    updateSoundBtnUI();
    ensureLoopRunning();
    if (soundEnabled) playSoundtrackFrom(0);
  }

  function enableSoundInPlace() {
    ensurePlaybackAudioSession();
    if (isiOSLike) useHtmlAudio = true;
    unlockAudioCtxSync(); // 必须在用户点击手势同步栈内执行，确保浏览器解锁音频
    soundEnabled = true;
    updateSoundBtnUI();
    // 已播完时在尾帧点击开启声音：从头重播完整声画，体验明确
    if (liveTime >= DURATION - 0.35) { doReplay(true); return; }
    if (!useHtmlAudio && !isiOSLike && !soundSourceBuf) playInstantChime(0.04);
    playSoundtrackFrom(liveTime);
  }

  function disableSound() {
    soundEnabled = false;
    audioState = 'stopped';
    stopActiveAudio(35);
    updateSoundBtnUI();
  }

  // 每帧音画同步：预热完成后自动从最新剧情时间起播；拨沙暂停剧情时同步暂停配乐、松手后从当前进度无缝续播；漂移超 0.25s 自动追齐
  function syncAudioToStory(dStory) {
    if (!soundEnabled || EXPORT_MODE) {
      if (activeAudioSrc || (htmlAudio && !htmlAudio.paused)) stopActiveAudio(20);
      return;
    }
    ensurePlaybackAudioSession();
    if (useHtmlAudio && htmlAudio) {
      if (liveTime >= DURATION - 0.12) return;
      try {
        if (htmlAudio.paused) {
          htmlAudio.currentTime = Math.max(0, Math.min(DURATION - 0.1, liveTime));
          const p = htmlAudio.play(); if (p && p.catch) p.catch(() => {});
        } else if (Math.abs(htmlAudio.currentTime - liveTime) > 0.35) {
          htmlAudio.currentTime = Math.max(0, Math.min(DURATION - 0.1, liveTime));
        }
      } catch (e) {}
      return;
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (!soundSourceBuf) {
      if (audioState !== 'waitingBuf') { audioState = 'waitingBuf'; ensureSoundBuffer().catch(() => {}); }
      return;
    }
    // 音画永不因拨沙或帧步长微小停顿而切断配乐（真正暂停由 !livePlaying 控制）
    if (liveTime >= DURATION - 0.12) return; // 结尾自然淡出，不重复拉起
    if (audioState !== 'playing' || !activeAudioSrc) {
      playSoundtrackFrom(liveTime);
    } else if (audioCtx) {
      const audioPos = audioStartStoryT + (audioCtx.currentTime - audioStartCtxT);
      if (Math.abs(audioPos - liveTime) > 0.25) playSoundtrackFrom(liveTime);
    }
  }

  function onResize() {
    if (window.__NYL_VIDEO_EXPORTING__) return;
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(pixelRatioForScreen());
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    try { updateUI(typeof liveTime === 'number' ? liveTime : 0); } catch (e) {}
  }
  window.addEventListener('resize', onResize);

  document.getElementById('btn-replay').addEventListener('click', (e) => { e.stopPropagation(); doReplay(soundEnabled); });
  document.getElementById('btn-code').addEventListener('click', (e) => {
    e.stopPropagation();
    cfg.hideCode = !cfg.hideCode;
    document.getElementById('btn-code').textContent = cfg.hideCode ? '代码施法' : '纯净星空';
  });
  document.getElementById('btn-sound').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!soundEnabled) enableSoundInPlace(); else disableSound();
  });
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'h' || e.key === 'H') hud.classList.toggle('hidden');
    if (e.key === ' ') { e.preventDefault(); doReplay(soundEnabled); }
  });

  let replyBgCaptureMode = false;
  // 「收藏这封信」：导出 1920x1080 纯 3D 尾帧高清海报（含灯笼、灯光宣纸、墨迹与印章，零 DOM 遮挡与按钮）
  document.getElementById('btn-save').addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = document.getElementById('btn-save');
    const oldText = btn.textContent;
    btn.textContent = '正在凝成海报…';
    setTimeout(() => {
      const prevW = window.innerWidth, prevH = window.innerHeight, prevAspect = camera.aspect, prevPR = renderer.getPixelRatio();
      try {
        // 先顺序积分到尾帧确保墨迹完整写完
        resetSimState();
        for (let t = 0; t <= DURATION - 1 / 30 + 1e-4; t += 1 / 30) renderSceneAt(t);
        renderSceneAt(DURATION);

        // 临时切到 1920x1080 @1x 输出渲染一帧超清画面（桌面横屏构图海报）
        camera.aspect = 16 / 9; camera.updateProjectionMatrix();
        renderer.setPixelRatio(1);
        renderer.setSize(1920, 1080, false);
        composer.setSize(1920, 1080);
        applySceneAt(DURATION, null, 0.016, DURATION);
        composer.render();

        const outW = 1920, outH = 1080;
        const c = document.createElement('canvas'); c.width = outW; c.height = outH;
        const ctx = c.getContext('2d');
        ctx.drawImage(renderer.domElement, 0, 0, outW, outH);
        ctx.fillStyle = 'rgba(248,216,158,0.52)';
        ctx.font = `400 19px LXGWKai, serif`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('新岁来信 · 见字如面', 48, 44);

        c.toBlob(async (blob) => {
          if (!blob) return;
          try { await saveBlobSmart(blob, `新岁来信-致${cfg.to}.png`); } catch (err) {}
        }, 'image/png');
      } finally {
        camera.aspect = prevAspect; camera.updateProjectionMatrix();
        renderer.setPixelRatio(prevPR);
        renderer.setSize(prevW, prevH, false);
        composer.setSize(prevW, prevH);
        liveTime = DURATION; livePlaying = true; lastRaf = performance.now();
        btn.textContent = oldText;
      }
    }, 40);
  });

  // 回信海报生成（背景缓存真实瑞雪朱门 3:4 尾帧，先预览再保存；改文字时秒级重绘无需重跑粒子积分）
  const modal = document.getElementById('reply-modal');
  const replyImg = document.getElementById('reply-preview-img');
  const replyTip = document.getElementById('reply-preview-tip');
  const replyGenBtn = document.getElementById('reply-preview-btn');
  const replyDlBtn = document.getElementById('reply-download');
  let replyBgCanvas = null;
  let replyPosterDataUrl = '';

  function captureReplyBackground() {
    if (replyBgCanvas) return replyBgCanvas;
    const prevAspect = camera.aspect, prevW = window.innerWidth, prevH = window.innerHeight, prevPR = renderer.getPixelRatio();
    const prevPlaying = livePlaying;
    // 临时切到 3:4 竖版镜头渲染尾帧（固定海报取景使用横屏灯纸摆位，不受手机竖屏镜头影响）
    replyBgCaptureMode = true;
    camera.aspect = 3 / 4;
    renderer.setPixelRatio(1);
    renderer.setSize(1080, 1440, false);
    composer.setSize(1080, 1440);
    resetSimState();
    for (let t = 0; t <= DURATION - 1 / 30 + 1e-4; t += 1 / 30) renderSceneAt(t);
    renderSceneAt(DURATION - 0.05);
    // 背景海报用取景：镜头略往下看并微退，让「主灯 + 宣纸信笺」整体呈现在海报上半部（y≈18%~50%），给下方回信卡留出舞台
    const bgTarget = new THREE.Vector3(STAGE_X - 0.35, -2.85, 0.3);
    camera.position.set(STAGE_X - 0.35, 1.45, 31.5);
    camera.lookAt(bgTarget);
    camera.updateMatrixWorld();
    composer.render();

    const bg = document.createElement('canvas');
    bg.width = 1080; bg.height = 1440;
    bg.getContext('2d').drawImage(renderer.domElement, 0, 0, 1080, 1440);

    // 恢复屏幕与镜头状态，停留在尾帧供用户对照
    replyBgCaptureMode = false;
    camera.aspect = prevAspect;
    renderer.setPixelRatio(prevPR);
    renderer.setSize(prevW, prevH, false);
    composer.setSize(prevW, prevH);
    liveTime = DURATION - 0.05;
    livePhysClock = DURATION - 0.05;
    lastRaf = performance.now();
    livePlaying = true;
    applySceneAt(liveTime, null, 0.016, livePhysClock);
    composer.render();
    ensureLoopRunning();
    replyBgCanvas = bg;
    return bg;
  }

  function renderReplyPreview() {
    const rName = cleanInputName(document.getElementById('reply-name').value, 6) || cfg.to;
    const rText = String(document.getElementById('reply-text').value || '').replace(/</g, '〈').replace(/>/g, '〉').trim().slice(0, 64) || '新岁也要常见面';
    const bg = captureReplyBackground();
    replyPosterDataUrl = drawReplyPoster(cfg, rName, rText, bg);
    replyImg.src = replyPosterDataUrl;
    replyImg.style.display = 'block';
    if (replyTip) replyTip.style.display = 'none';
    replyDlBtn.disabled = false;
    replyDlBtn.style.opacity = '1';
    return replyPosterDataUrl;
  }

  function cleanInputName(s, maxN) {
    return Array.from(String(s || '').replace(/[<>\r\n]/g, '').trim()).slice(0, maxN).join('');
  }

  document.getElementById('btn-reply').addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('reply-name').value = cfg.to;
    modal.classList.add('show');
  });
  document.getElementById('reply-close').addEventListener('click', () => modal.classList.remove('show'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('show'); });
  replyGenBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (replyGenBtn.disabled) return;
    replyGenBtn.disabled = true;
    const oldTxt = replyGenBtn.textContent;
    replyGenBtn.textContent = replyBgCanvas ? '更新中…' : '凝灯成信中…';
    setTimeout(() => {
      try {
        renderReplyPreview();
        if (window.innerWidth <= 820) {
          setTimeout(() => { try { document.querySelector('.reply-preview-box').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }, 80);
        }
      } finally {
        replyGenBtn.disabled = false;
        replyGenBtn.textContent = '更新预览';
      }
    }, 40);
  });
  function dataUrlToBlobSync(dataUrl) {
    const idx = dataUrl.indexOf(',');
    const head = dataUrl.slice(0, idx);
    const mime = (head.match(/data:(.*?);base64/) || [])[1] || 'image/png';
    const bin = atob(dataUrl.slice(idx + 1));
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: mime });
  }
  replyDlBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (replyDlBtn.disabled) return;
    const url = replyPosterDataUrl || renderReplyPreview();
    const rName = cleanInputName(document.getElementById('reply-name').value, 6) || cfg.to;
    const filename = `新岁回灯-${rName}敬复${cfg.from}.png`;
    // 同步构造 Blob 并在点击手势栈内立即发起 Web Share（保证 iOS Safari 不丢失 transient activation）
    try {
      const blob = dataUrlToBlobSync(url);
      saveBlobSmart(blob, filename);
    } catch (err) {
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      a.click();
    }
  });

  // 首次点击画布开启声音（从当前进度续播，绝不打断正在播放的画面）
  canvas.addEventListener('click', () => {
    if (!soundEnabled) enableSoundInPlace();
  });
  if (!EXPORT_MODE && !cfg.auto) livePlaying = false;

  // 隐藏导出/内嵌预览不需要的 HUD 元素
  if (cfg.clean || EXPORT_MODE || PREVIEW_MODE || qParams.get('hud') === '0') {
    hud.classList.add('hidden');
    soundTip.style.display = 'none';
    document.getElementById('progress-track').style.display = 'none';
  }

  // 先渲染首帧
  resetSimState();
  renderSceneAt(0);
  readyState.ready = true;
  if (!EXPORT_MODE) {
    initVideoExportModal({
      performMp4Export,
      probeSupport: () => probeVideoExportSupport(),
      getRecipient: () => cfg.to,
      silenceMainAudio: () => {
        soundEnabled = false;
        updateSoundBtnUI();
        stopActiveAudio(40);
      },
      drawCoverTo: (canvas, targetW = 1280, targetH = 720) => {
        // 按所选导出画幅真实渲染封面（9:16 用竖屏取景、16:9 用横屏取景，所见即所得），渲染后完整恢复实时画面现场
        const m = Math.max(targetW, targetH, 1);
        const rw = Math.round(targetW / m * 720), rh = Math.round(targetH / m * 720);
        const prevW = window.innerWidth, prevH = window.innerHeight, prevAspect = camera.aspect, prevPR = renderer.getPixelRatio();
        const curT = typeof liveTime === 'number' ? liveTime : 0;
        canvas.width = rw; canvas.height = rh;
        try {
          renderer.setPixelRatio(1);
          renderer.setSize(rw, rh, false);
          composer.setSize(rw, rh);
          camera.aspect = rw / rh; camera.updateProjectionMatrix();
          applySceneAt(curT, null);
          composer.render();
          const g = canvas.getContext('2d');
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.globalAlpha = 1;
          g.drawImage(renderer.domElement, 0, 0, rw, rh);
          drawStageOverlay(g, curT, rw, rh, lineEls.map(x => x.ln), !!cfg.hideCode);
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.globalAlpha = 1;
        } finally {
          renderer.setPixelRatio(prevPR || 1);
          renderer.setSize(prevW, prevH, false);
          composer.setSize(prevW, prevH);
          camera.aspect = prevAspect; camera.updateProjectionMatrix();
          try { applySceneAt(curT, null); composer.render(); } catch (e) {}
        }
      },
    });
  }
  try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'nyl-ready', frameId: window.__NYL_FRAME_ID__ || 0 }, '*'); } catch (e) {}

  // 定制器实时预览定位：URL 带 seek=秒数 或烧录 window.__NYL_SEEK__ 时跳到对应高光段实时播放（仅网页模式）
  if (!EXPORT_MODE) {
    const seekNow = (tv) => {
      try {
        window.__V3__.seekLive(Math.max(0, Math.min(DURATION - 0.05, Number(tv) || 0)));
      } catch (e) {
        console.warn('跳段预览失败', e);
      }
    };
    if (qParams.get('seek') !== null) {
      const sv = parseFloat(qParams.get('seek'));
      if (!Number.isNaN(sv)) seekNow(sv);
    } else if (typeof window.__NYL_SEEK__ === 'number') {
      seekNow(window.__NYL_SEEK__);
    }
    // 定制器 iframe 内免重载跳段：postMessage({ type: 'nyl-seek', t: 秒数 })
    window.addEventListener('message', (ev) => {
      const d = ev && ev.data;
      if (d && typeof d === 'object' && d.type === 'nyl-seek' && typeof d.t === 'number') seekNow(d.t);
    });
  }

  function loop(now) {
    if (!livePlaying || window.__NYL_VIDEO_EXPORTING__) { loopRunning = false; return; }
    const dtReal = Math.min(0.05, Math.max(0.001, (now - lastRaf) / 1000));
    lastRaf = now;
    const rp = computeRealPointer(liveTime);
    // 拨沙只作用于名字金砂粒子物理（uPhysTime 持续前进），绝不冻结剧情时钟：
    // 飞雪、流云、光影与配乐始终连贯流动，松手后名字金砂在弹簧力下复原，到 nameLaunch 随钟声自然升空化烟花。
    const dStory = dtReal;
    liveTime = Math.min(DURATION, liveTime + dStory);
    applySceneAt(liveTime, rp, dtReal, livePhysClock + dtReal);
    composer.render();
    if (!EXPORT_MODE) syncAudioToStory(dtReal);
    if (livePlaying) requestAnimationFrame(loop);
    else loopRunning = false;
  }
  function ensureLoopRunning() {
    if (!loopRunning && livePlaying) { loopRunning = true; lastRaf = performance.now(); requestAnimationFrame(loop); }
  }
  if (livePlaying) ensureLoopRunning();
  // 后台立即预渲染配乐 Buffer：用户看片头动画时配乐已在后台合成，首次点「开启声音」零等待命中缓存
  if (!EXPORT_MODE) setTimeout(() => { if (isiOSLike) ensureHtmlAudio(); else ensureSoundBuffer().catch(() => {}); }, 100);

  // 暴露音频诊断接口（供自动化测试验证 AudioContext 状态与送往声卡的真实波形 RMS 电平）
  window.__AUDIO_DEBUG__ = {
    getState: () => ({
      soundEnabled, audioState, ctxState: audioCtx ? audioCtx.state : 'null',
      useHtmlAudio, htmlPaused: htmlAudio ? htmlAudio.paused : null, htmlCurrentTime: htmlAudio ? Number(htmlAudio.currentTime.toFixed(2)) : 0,
      audioSessionType: (() => { try { return navigator.audioSession ? navigator.audioSession.type : 'unsupported'; } catch (e) { return 'err'; } })(),
      hasBuf: !!soundSourceBuf, bufDuration: soundSourceBuf ? soundSourceBuf.duration : 0,
      hasActiveSrc: !!activeAudioSrc, liveTime, btnText: (document.getElementById('btn-sound') || {}).textContent,
    }),
    measureRms: (durMs = 300) => new Promise((resolve) => {
      if (!audioAnalyser || !audioCtx) { resolve({ peakRms: 0, avgRms: 0 }); return; }
      const buf = new Float32Array(audioAnalyser.fftSize);
      let peakRms = 0, sumSq = 0, n = 0;
      const t0 = performance.now();
      const sample = () => {
        audioAnalyser.getFloatTimeDomainData(buf);
        let s = 0;
        for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
        const r = Math.sqrt(s / buf.length);
        if (r > peakRms) peakRms = r;
        sumSq += s / buf.length; n++;
        if (performance.now() - t0 < durMs) setTimeout(sample, 12);
        else resolve({ peakRms: Number(peakRms.toFixed(5)), avgRms: Number(Math.sqrt(sumSq / Math.max(1, n)).toFixed(5)) });
      };
      sample();
    }),
  };
}

// Canvas 2D 绘制「瑞雪朱门 · 回灯信笺」海报：上半部露出真实 3:4 尾帧主灯与信笺，下半部为自适应高度宣纸回信卡
function drawReplyPoster(cfg, rName, rText, bgCanvas) {
  const W = 1080, H = 1440;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  if (bgCanvas && bgCanvas.width > 0) {
    x.drawImage(bgCanvas, 0, 0, W, H);
  } else {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#3a1624'); g.addColorStop(0.55, '#7a3032'); g.addColorStop(1, '#d8cbd2');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  // 上半部轻透暖雾与下半部柔和过渡，保证花体字清晰、宣纸卡下缘自然融入
  const topVeil = x.createLinearGradient(0, 0, 0, 300);
  topVeil.addColorStop(0, 'rgba(28,10,20,0.62)');
  topVeil.addColorStop(0.65, 'rgba(30,12,20,0.22)');
  topVeil.addColorStop(1, 'rgba(30,12,20,0)');
  x.fillStyle = topVeil; x.fillRect(0, 0, W, 300);

  // 外圈细金装裱线
  x.strokeStyle = 'rgba(242,200,122,0.42)'; x.lineWidth = 2;
  roundRect(x, 34, 34, W - 68, H - 68, 20); x.stroke();
  x.strokeStyle = 'rgba(242,200,122,0.18)'; x.lineWidth = 1;
  roundRect(x, 42, 42, W - 84, H - 84, 16); x.stroke();

  // 顶部紧凑花体与赠言（把 y=200~690 完整留给主灯与宣纸信笺）
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  const tg = x.createLinearGradient(0, 44, 0, 124);
  tg.addColorStop(0, '#fce7b0'); tg.addColorStop(0.55, '#f2c878'); tg.addColorStop(1, '#d29a3e');
  x.font = '400 72px GreatVibes, cursive';
  x.shadowColor = 'rgba(20,6,10,0.6)'; x.shadowBlur = 14; x.shadowOffsetY = 2;
  x.fillStyle = tg;
  x.fillText('Happy New Year', W / 2, 112);
  x.font = '600 24px LXGWKai, serif';
  x.fillStyle = '#fbe3b8';
  x.fillText(`${cfg.from} 寄给 ${cfg.to} 的新岁来信  ·  「${cfg.blessing}」`, W / 2, 172);
  x.shadowColor = 'rgba(0,0,0,0)'; x.shadowBlur = 0; x.shadowOffsetY = 0;

  // 先测算正文行数以确定宣纸卡精确高度（字少卡小巧、字多卡舒展）
  const inkFontPx = 37, inkLineH = 57, inkMaxW = W - 184 - 160;
  x.font = `400 ${inkFontPx}px LXGWKai, serif`;
  const nTextLines = measureWrappedLines(x, rText, inkMaxW, 6);

  const ch = Math.min(650, Math.round(318 + nTextLines * inkLineH + 96));
  const cx = 92, cw = W - 184, cy = H - 118 - ch;

  // 卡片背后底部柔影过渡
  const botVeil = x.createLinearGradient(0, cy - 110, 0, H);
  botVeil.addColorStop(0, 'rgba(24,8,16,0)');
  botVeil.addColorStop(1, 'rgba(24,8,16,0.45)');
  x.fillStyle = botVeil; x.fillRect(0, cy - 110, W, H - (cy - 110));

  // ===== 温润宣纸回信卡 =====
  x.save();
  x.shadowColor = 'rgba(18,5,10,0.48)'; x.shadowBlur = 40; x.shadowOffsetY = 18;
  roundRect(x, cx, cy, cw, ch, 14);
  const pg = x.createLinearGradient(cx, cy, cx + cw, cy + ch);
  pg.addColorStop(0, '#f7eedd'); pg.addColorStop(0.55, '#f2e5cf'); pg.addColorStop(1, '#e8d8bc');
  x.fillStyle = pg; x.fill();
  x.restore();

  // 宣纸纤维肌理与描金双线框
  x.save();
  roundRect(x, cx, cy, cw, ch, 14); x.clip();
  let seed = 20270207;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 1500; i++) {
    const px = cx + rnd() * cw, py = cy + rnd() * ch;
    x.fillStyle = rnd() > 0.5 ? 'rgba(140,105,62,0.045)' : 'rgba(255,252,242,0.16)';
    x.fillRect(px, py, 1 + rnd() * 2.2, 1 + rnd() * 1.4);
  }
  x.strokeStyle = 'rgba(166,118,48,0.52)'; x.lineWidth = 2;
  roundRect(x, cx + 15, cy + 15, cw - 30, ch - 30, 8); x.stroke();
  x.strokeStyle = 'rgba(166,118,48,0.26)'; x.lineWidth = 1;
  roundRect(x, cx + 22, cy + 22, cw - 44, ch - 44, 6); x.stroke();
  for (const [ax, ay, sx, sy] of [[cx + 34, cy + 34, 1, 1], [cx + cw - 34, cy + 34, -1, 1], [cx + 34, cy + ch - 34, 1, -1], [cx + cw - 34, cy + ch - 34, -1, -1]]) {
    x.save(); x.translate(ax, ay); x.scale(sx, sy);
    x.strokeStyle = 'rgba(172,122,52,0.46)'; x.lineWidth = 2.2;
    x.beginPath(); x.moveTo(0, 20); x.lineTo(0, 0); x.lineTo(20, 0);
    x.moveTo(6, 14); x.lineTo(6, 6); x.lineTo(14, 6); x.stroke();
    x.restore();
  }
  x.restore();

  // 卡内正文排版
  x.textBaseline = 'alphabetic';
  x.textAlign = 'center';
  x.fillStyle = '#b3271e';
  x.font = '600 26px LXGWKai, serif';
  x.fillText('新 岁 回 灯', W / 2, cy + 84);
  x.strokeStyle = 'rgba(179,39,30,0.40)'; x.lineWidth = 1.5;
  x.beginPath();
  x.moveTo(cx + 110, cy + 75); x.lineTo(cx + 238, cy + 75);
  x.moveTo(cx + cw - 238, cy + 75); x.lineTo(cx + cw - 110, cy + 75);
  x.stroke();

  const inkX = cx + 80;
  x.textAlign = 'left';
  x.fillStyle = '#4a3326';
  x.font = '400 29px LXGWKai, serif';
  x.fillText(`致 ${cfg.from}：`, inkX, cy + 156);

  x.fillStyle = '#261810';
  x.font = `400 ${inkFontPx}px LXGWKai, serif`;
  const endY = wrapTextLeft(x, rText, inkX, cy + 230, inkMaxW, inkLineH, 6);

  // 落款与印章固定在卡底舒适位置（与正文至少隔 36px）
  const signBaseY = Math.max(cy + ch - 74, endY + 50);
  const signUseY = Math.min(cy + ch - 66, signBaseY);
  x.textAlign = 'right';
  x.font = '400 31px LXGWKai, serif';
  x.fillStyle = '#3d281b';
  x.fillText(`${rName} 敬复`, cx + cw - 196, signUseY - 12);
  x.font = '400 20px LXGWKai, serif';
  x.fillStyle = 'rgba(96,68,46,0.72)';
  x.fillText('丁未新岁 · 回执', cx + cw - 196, signUseY + 22);
  drawSeal(x, cx + cw - 162, signUseY - 48, '回灯', 70);

  x.textAlign = 'center';
  x.font = '400 22px LXGWKai, serif';
  x.fillStyle = 'rgba(250,227,186,0.78)';
  x.shadowColor = 'rgba(18,5,10,0.65)'; x.shadowBlur = 8;
  x.fillText('新岁来信 · 以代码为火，以字为灯 · 2027', W / 2, H - 74);
  x.shadowColor = 'rgba(0,0,0,0)'; x.shadowBlur = 0;
  return c.toDataURL('image/png');
}

function drawCoverImage(x, img, W, H) {
  const s = Math.max(W / img.width, H / img.height);
  const dw = img.width * s, dh = img.height * s;
  x.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

function roundRect(x, rx, ry, rw, rh, r) {
  x.beginPath();
  x.moveTo(rx + r, ry); x.arcTo(rx + rw, ry, rx + rw, ry + rh, r); x.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
  x.arcTo(rx, ry + rh, rx, ry, r); x.arcTo(rx, ry, rx + rw, ry, r); x.closePath();
}
function drawSeal(x, sx, sy, text, size = 68) {
  x.save();
  x.fillStyle = '#bd221d'; roundRect(x, sx, sy, size, size, 8); x.fill();
  x.strokeStyle = 'rgba(255,238,220,0.8)'; x.lineWidth = 2.5;
  roundRect(x, sx + 5, sy + 5, size - 10, size - 10, 5); x.stroke();
  x.fillStyle = '#fff2df'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const chars = Array.from(text || '回灯').slice(0, 2);
  x.font = `900 ${Math.round(size * 0.37)}px SerifBlack, serif`;
  if (chars.length <= 1) x.fillText(chars[0] || '春', sx + size / 2, sy + size * 0.53);
  else { x.fillText(chars[0], sx + size / 2, sy + size * 0.34); x.fillText(chars[1], sx + size / 2, sy + size * 0.71); }
  x.restore();
}
const NO_LINE_START_PUNCT = new Set(Array.from('，。！？、；：」』）》”’％%…—·'));
function breakLinesCJK(ctx, text, maxW, maxLines) {
  const paras = String(text || '').replace(/\r/g, '').split('\n');
  const lines = [];
  for (const para of paras) {
    let line = '';
    for (const ch of Array.from(para)) {
      if (!line) { line = ch; continue; }
      if (ctx.measureText(line + ch).width > maxW) {
        // 标点避头：标点不放到下一行行首，允许轻微悬挂在上一行末尾
        if (NO_LINE_START_PUNCT.has(ch)) { line += ch; continue; }
        lines.push(line);
        line = ch;
        if (lines.length >= maxLines) return lines.slice(0, maxLines);
      } else {
        line += ch;
      }
    }
    if (line) {
      lines.push(line);
      if (lines.length >= maxLines) return lines.slice(0, maxLines);
    }
  }
  return lines.length ? lines : [''];
}
function measureWrappedLines(ctx, text, maxW, maxLines) {
  return breakLinesCJK(ctx, text, maxW, maxLines).length;
}
function wrapTextLeft(ctx, text, leftX, y, maxW, lineH, maxLines = 6) {
  const lines = breakLinesCJK(ctx, text, maxW, maxLines);
  lines.forEach((ln, i) => ctx.fillText(ln, leftX, y + i * lineH));
  return y + lines.length * lineH;
}

// 模块顶层提前接住定制器发来的导出指令（正片 init 前段有字体/资源 await，防止监听器未挂时丢消息）
let exportBridgeReady = false;
const earlyExportEvents = [];
const preCancelledExportReqs = new Set();
window.addEventListener('message', (ev) => {
  if (exportBridgeReady) return;
  const d = ev && ev.data;
  if (!d || typeof d !== 'object') return;
  if (d.type === 'nyl-video-export-start') earlyExportEvents.push(ev);
  else if (d.type === 'nyl-video-export-cancel' && d.reqId) preCancelledExportReqs.add(d.reqId);
});

init().catch(e => {
  console.error('V3 init failed:', e);
  window.__V3_ERROR__ = String(e && e.stack || e);
});
