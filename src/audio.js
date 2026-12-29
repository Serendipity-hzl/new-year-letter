// 全合成 Web Audio 音效引擎（无外部音频文件；同时支持实时 AudioContext 与 OfflineAudioContext 精确导出 WAV）
import { DURATION, TL, buildScript, FIREWORK_PLAN } from './config.js';
import { STAGE_X } from './pointclouds.js';
import { mulberry32 } from './pointclouds.js';

// D 调五声音阶（宫商角徵羽）
const NOTE = {
  D2: 73.42, A2: 110.0, B2: 123.47,
  D3: 146.83, E3: 164.81, Fs3: 185.0, A3: 220.0, B3: 246.94,
  D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440.0, B4: 493.88,
  D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880.0, B5: 987.77,
  D6: 1174.66, E6: 1318.51, Fs6: 1479.98,
};

// Karplus-Strong 拨弦采样生成（古筝/竖琴质感）
function renderPluckBuffer(ctx, freq, dur = 2.8, brightness = 0.5) {
  const sr = ctx.sampleRate;
  const N = Math.floor(sr * dur);
  const buf = ctx.createBuffer(1, N, sr);
  const out = buf.getChannelData(0);
  const period = Math.round(sr / freq);
  const line = new Float32Array(period);
  let prev = 0;
  for (let i = 0; i < period; i++) {
    const w = Math.random() * 2 - 1;
    prev = prev * (1 - brightness) + w * brightness;
    line[i] = prev;
  }
  let ptr = 0;
  const decay = 0.9962 - (freq / 3000) * 0.0025;
  for (let n = 0; n < N; n++) {
    const cur = line[ptr];
    const next = line[(ptr + 1) % period];
    const v = (cur + next) * 0.5 * decay;
    out[n] = cur * Math.min(1, n / 12);
    line[ptr] = v;
    ptr = (ptr + 1) % period;
  }
  return buf;
}

// 生成混响脉冲响应（温暖厅堂）
function makeImpulse(ctx, seconds = 2.8, decay = 2.8) {
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, decay) * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
      const w = Math.random() * 2 - 1;
      lp = lp * 0.62 + w * 0.38; // 暗一点的高频混响更柔和
      d[i] = lp * env * 0.55;
    }
  }
  return buf;
}

function makeNoiseBuffer(ctx, seconds = 2.0) {
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function scheduleSoundtrack(ctx, destination, cfg) {
  const T0 = 0.02; // 整体微偏移防止 0 秒爆音
  const at = (t) => Math.max(0, t) + T0;

  // 母线：压缩器防爆音 + 末尾总淡出（让混响尾音自然消散不硬切）
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -15;
  comp.knee.value = 18;
  comp.ratio.value = 4;
  comp.attack.value = 0.005;
  comp.release.value = 0.22;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(1.0, 0);
  masterGain.gain.setValueAtTime(1.0, at(25.20));
  masterGain.gain.linearRampToValueAtTime(0.0001, at(25.99));
  masterGain.connect(destination);
  comp.connect(masterGain);

  // 混响支路
  const convolver = ctx.createConvolver();
  convolver.buffer = makeImpulse(ctx, 3.0, 2.7);
  const wetGain = ctx.createGain(); wetGain.gain.value = 0.34;
  convolver.connect(wetGain); wetGain.connect(comp);

  const noiseBuf = makeNoiseBuffer(ctx, 2.0);

  // 路由工具：信号接干声与混响
  function route(node, dryLevel = 1, wetLevel = 1, pan = 0) {
    const dry = ctx.createGain(); dry.gain.value = dryLevel;
    const wet = ctx.createGain(); wet.gain.value = wetLevel;
    node.connect(dry); node.connect(wet);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner(); p.pan.value = pan;
      dry.connect(p); p.connect(comp);
      wet.connect(convolver);
    } else {
      dry.connect(comp); wet.connect(convolver);
    }
  }

  // ---------- 1. 背景五声氛围 Pad（温暖底色，随情绪铺陈） ----------
  function padChord(start, end, freqs, peakGain = 0.03, attack = 2.2, release = 2.4) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at(start));
    g.gain.linearRampToValueAtTime(peakGain, at(start + attack));
    g.gain.setValueAtTime(peakGain, at(Math.max(start + attack, end - release)));
    g.gain.linearRampToValueAtTime(0.0001, at(end));
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 620; lp.Q.value = 0.4;
    g.connect(lp);
    route(lp, 0.85, 1.2, 0);
    freqs.forEach((f, i) => {
      for (const det of [-4, 4]) {
        const o = ctx.createOscillator();
        o.type = i === 0 ? 'sine' : 'triangle';
        o.frequency.value = f;
        o.detune.value = det;
        const og = ctx.createGain(); og.gain.value = i === 0 ? 0.9 : 0.45;
        o.connect(og); og.connect(g);
        o.start(at(start)); o.stop(at(end + 0.05));
      }
    });
  }
  // 夜晚序曲：D2-A2-D3 深邃和弦
  padChord(0.0, 4.4, [NOTE.D2, NOTE.A2, NOTE.D3], 0.036, 0.8, 1.6);
  // 花开：叠入五声暖音
  padChord(3.9, 8.6, [NOTE.D2, NOTE.A2, NOTE.Fs3, NOTE.A3], 0.030, 1.5, 2.0);
  // 聚名：宽广挂留和弦
  padChord(8.0, 12.6, [NOTE.D2, NOTE.A2, NOTE.E3, NOTE.A3, NOTE.E4], 0.034, 1.4, 2.0);
  // 放飞与烟花：最丰满的五声群和弦推高潮
  padChord(12.0, 19.8, [NOTE.D2, NOTE.A2, NOTE.D3, NOTE.Fs3, NOTE.A3, NOTE.E4], 0.046, 1.6, 2.4);
  // 尾帧读信：宁静致远的五声泛音和弦
  padChord(18.8, 26.1, [NOTE.B2, NOTE.Fs3, NOTE.A3, NOTE.D4], 0.034, 2.2, 3.0);

  // ---------- 2. 机械键盘敲击声（精确匹配每行打字区间） ----------
  function keyClick(time, accent = false) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = (accent ? 1700 : 2500) + Math.random() * 1100;
    bp.Q.value = 1.9;
    const g = ctx.createGain();
    const vol = accent ? 0.24 : 0.13 + Math.random() * 0.05;
    g.gain.setValueAtTime(0.0001, at(time));
    g.gain.linearRampToValueAtTime(vol, at(time + 0.0015));
    g.gain.exponentialRampToValueAtTime(0.0008, at(time + (accent ? 0.055 : 0.034)));
    src.connect(bp); bp.connect(g);
    route(g, 1.0, 0.12, (Math.random() - 0.5) * 0.18);
    src.start(at(time), Math.random() * 1.5, 0.08);

    // 键帽低频触底小闷音
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(accent ? 620 : 950 + Math.random() * 240, at(time));
    o.frequency.exponentialRampToValueAtTime(240, at(time + 0.018));
    const og = ctx.createGain();
    og.gain.setValueAtTime(vol * 0.55, at(time));
    og.gain.exponentialRampToValueAtTime(0.001, at(time + 0.022));
    o.connect(og); route(og, 1.0, 0, 0);
    o.start(at(time)); o.stop(at(time + 0.03));
  }

  const script = buildScript(cfg);
  const runNotes = [NOTE.A5, NOTE.E5, NOTE.D5, NOTE.A4, NOTE.Fs4, NOTE.A5];
  let ri = 0;
  script.forEach((line, idx) => {
    if (line.blank) return;
    const [t0, t1] = line.typeAt;
    const totalChars = line.toks.reduce((s, tk) => s + Array.from(tk[1]).length, 0);
    // 每个字符敲一声（行首注释和变量略密，模拟真实手速起伏）
    for (let c = 0; c < totalChars; c++) {
      const frac = (c + 0.15 + Math.random() * 0.7) / totalChars;
      keyClick(t0 + (t1 - t0) * frac, c === totalChars - 1);
    }
    // 回车执行清脆确认音 + 一颗五声水晶泛音（代码生效的旋律暗示！）
    if (idx > 0) {
      chimeBell(at(t1 + 0.01), runNotes[ri % runNotes.length], 0.048, 2.0, 0.18);
      ri++;
    }
  });

  // 通用水晶磬音（sine + 泛音）
  function chimeBell(time, freq, vol = 0.1, dur = 2.5, wet = 1.0, pan = 0) {
    const ratios = [1, 2.0, 3.0];
    const amps = [1, 0.28, 0.1];
    ratios.forEach((r, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * r;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol * amps[i], time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur / (1 + i * 0.6));
      o.connect(g); route(g, 1.0, wet, pan);
      o.start(time); o.stop(time + dur + 0.05);
    });
  }

  // ---------- 3. 彗星升空呼啸 (0.05 ~ 1.15s) ----------
  {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(260, at(0.05));
    bp.frequency.exponentialRampToValueAtTime(3100, at(TL.sealHit));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at(0.05));
    g.gain.exponentialRampToValueAtTime(0.22, at(TL.sealHit - 0.03));
    g.gain.linearRampToValueAtTime(0.0001, at(TL.sealHit + 0.03));
    src.connect(bp); bp.connect(g); route(g, 0.9, 0.8, 0.2);
    src.start(at(0.05)); src.stop(at(TL.sealHit + 0.06));
  }

  // ---------- 4. 火漆爆裂 + 冲击低频 + 星火风铃洒落 (1.15s 起) ----------
  function impactBoom(time, strength = 1, dur = 0.9, pan = 0) {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(105, at(time));
    o.frequency.exponentialRampToValueAtTime(30, at(time + dur * 0.7));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at(time));
    g.gain.linearRampToValueAtTime(0.62 * strength, at(time + 0.008));
    g.gain.exponentialRampToValueAtTime(0.001, at(time + dur));
    o.connect(g); route(g, 1.0, 0.25, pan);
    o.start(at(time)); o.stop(at(time + dur + 0.05));
  }
  function noiseHit(time, dur, filterType, fStart, fEnd, vol, pan = 0, wet = 0.8) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = filterType; f.Q.value = 0.9;
    f.frequency.setValueAtTime(fStart, at(time));
    if (fEnd) f.frequency.exponentialRampToValueAtTime(fEnd, at(time + dur));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at(time));
    g.gain.linearRampToValueAtTime(vol, at(time + 0.004));
    g.gain.exponentialRampToValueAtTime(0.0005, at(time + dur));
    src.connect(f); f.connect(g); route(g, 1.0, wet, pan);
    src.start(at(time), Math.random(), dur + 0.05);
  }

  impactBoom(TL.sealHit, 1.15, 1.3);
  noiseHit(TL.sealHit, 0.55, 'lowpass', 3600, 280, 0.42, 0, 0.9);
  // 火漆碎片叮当飞溅
  for (let i = 0; i < 14; i++) {
    const dt = 0.03 + Math.random() * 0.55;
    noiseHit(TL.sealHit + dt, 0.045, 'bandpass', 2800 + Math.random() * 3800, 1800, 0.11, (Math.random() - 0.5) * 1.2, 0.6);
  }
  // 金线穿引细风铃（随绣花进度绵延洒落，音高渐入五声亮部）
  const bellPool = [NOTE.D5, NOTE.E5, NOTE.Fs5, NOTE.A5, NOTE.B5, NOTE.D6, NOTE.E6];
  const nWeaveBells = 54;
  for (let i = 0; i < nWeaveBells; i++) {
    const u = i / (nWeaveBells - 1);
    const tt = TL.weaveStart + (TL.weaveEnd - TL.weaveStart) * u + Math.random() * 0.03;
    const idx = Math.min(bellPool.length - 1, Math.floor(u * 4.5 + Math.random() * 2.5));
    chimeBell(at(tt), bellPool[idx], 0.028 * (1 - u * 0.3), 1.8, 1.2, (Math.random() - 0.5) * 1.3);
  }

  // ---------- 5. 金线绣牡丹古筝上行琶音与盛放对位花腔 ----------
  const pluckCache = new Map();
  function pluck(time, freq, vol = 0.16, pan = 0) {
    let buf = pluckCache.get(freq);
    if (!buf) { buf = renderPluckBuffer(ctx, freq, 3.0, 0.52); pluckCache.set(freq, buf); }
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(g); route(g, 0.92, 1.0, pan);
    src.start(at(time)); src.stop(at(time) + 3.0);
  }
  // 第一乐句：金线逐瓣绣花，五声自低而高层层绽放，末音 A5 落在花蕊绣成瞬间
  const phraseNotes = [NOTE.D3, NOTE.A3, NOTE.D4, NOTE.E4, NOTE.Fs4, NOTE.A4, NOTE.B4, NOTE.D5, NOTE.E5, NOTE.Fs5, NOTE.A5];
  phraseNotes.forEach((f, i) => {
    const t = TL.weaveStart + 0.14 + (TL.weaveEnd - TL.weaveStart - 0.14) * (i / (phraseNotes.length - 1));
    pluck(t, f, 0.13 + i * 0.007, (i / phraseNotes.length - 0.5) * 0.9);
  });
  // 第二乐句：牡丹盛放后的清亮花腔装饰
  const phrase2Notes = [NOTE.A3, NOTE.D4, NOTE.Fs4, NOTE.A4, NOTE.B4, NOTE.A4, NOTE.Fs4, NOTE.E4];
  phrase2Notes.forEach((f, i) => {
    const t = TL.bloomFull + 0.03 + (TL.nameStart - TL.bloomFull - 0.10) * (i / (phrase2Notes.length - 1));
    pluck(t, f, 0.11, (0.5 - i / phrase2Notes.length) * 0.8);
  });

  // ---------- 6. 聚名蓄力与编钟定音（精确对齐花落成字与名字凝成瞬间） ----------
  {
    const tA = TL.nameStart - 0.05, tB = TL.nameLock + 0.05;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3.0;
    bp.frequency.setValueAtTime(520, at(tA));
    bp.frequency.exponentialRampToValueAtTime(1650, at(TL.nameLock - 0.04));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at(tA));
    g.gain.exponentialRampToValueAtTime(0.15, at(TL.nameLock - 0.06));
    g.gain.linearRampToValueAtTime(0.0001, at(tB));
    src.connect(bp); bp.connect(g); route(g, 0.9, 1.1, 0);
    src.start(at(tA)); src.stop(at(tB + 0.05));
  }
  {
    const base = NOTE.D4;
    const nameLock = TL.nameLock;
    const partials = [[1, 0.32, 4.6], [2.0, 0.18, 3.4], [2.76, 0.12, 2.5], [4.07, 0.07, 1.6], [5.40, 0.04, 1.0]];
    partials.forEach(([r, v, d]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = base * r;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at(nameLock));
      g.gain.linearRampToValueAtTime(v, at(nameLock + 0.012));
      g.gain.exponentialRampToValueAtTime(0.0004, at(nameLock + d));
      o.connect(g); route(g, 0.85, 1.3, 0);
      o.start(at(nameLock)); o.stop(at(nameLock + d + 0.1));
    });
    impactBoom(nameLock, 0.85, 1.5);
    chimeBell(at(nameLock + 0.35), NOTE.A4, 0.07, 3.4, 1.4, -0.2);
    chimeBell(at(nameLock + 0.75), NOTE.D5, 0.06, 3.6, 1.4, 0.25);
  }
  // 指尖拨沙金风铺底（名字展示期柔和风卷细沙声）
  {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.5;
    bp.frequency.setValueAtTime(1750, at(TL.nameLock + 0.55));
    bp.frequency.linearRampToValueAtTime(2550, at(TL.nameLock + 2.1));
    bp.frequency.linearRampToValueAtTime(1650, at(TL.nameLaunch - 1.4));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at(TL.nameLock + 0.5));
    g.gain.linearRampToValueAtTime(0.026, at(TL.nameLock + 1.6));
    g.gain.linearRampToValueAtTime(0.020, at(TL.nameLock + 2.8));
    g.gain.linearRampToValueAtTime(0.0001, at(TL.nameLaunch - 1.3));
    src.connect(bp); bp.connect(g); route(g, 0.85, 1.0, 0);
    src.start(at(TL.nameLock + 0.5)); src.stop(at(TL.nameLaunch - 1.25));
  }

  // ---------- 6.5 金风过字（10.05~10.85 柔金风拂过沙字的沙沙风鸣） + 心愿灯焰入灯心（13.3~14.12） ----------
  noiseHit(10.05, 0.76, 'bandpass', 1900, 3200, 0.036, -0.15, 0.7);
  noiseHit(10.22, 0.62, 'highpass', 3200, 2500, 0.016, 0.2, 0.6);
  // 名字静置欣赏段清雅泛音点缀（10.7~13.0s 温润古筝余音，填补旋律空档，任意时刻开启声音都有悦耳回应）
  const holdNotes = [[10.72, NOTE.A4], [11.10, NOTE.D5], [11.54, NOTE.B4], [11.98, NOTE.A4], [12.40, NOTE.Fs4], [12.80, NOTE.A4]];
  holdNotes.forEach(([t, f], i) => pluck(t, f, 0.058, Math.sin(i * 1.3) * 0.45));
  {
    // 名字金砂旋聚成灯焰：由低向高汇聚的暖音滑音
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(392, at(13.26));
    o.frequency.exponentialRampToValueAtTime(1174, at(14.08));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at(13.26));
    g.gain.linearRampToValueAtTime(0.045, at(13.85));
    g.gain.linearRampToValueAtTime(0.0001, at(14.16));
    o.connect(g); route(g, 0.8, 1.0, 0);
    o.start(at(13.26)); o.stop(at(14.20));
    // 14.10 灯焰落入灯心「噗」地燃起：暖铜磬泛音 + 轻柔烛火气息
    chimeBell(at(14.10), NOTE.D5 || 587.33, 0.075, 2.4, 1.1, 0.0);
    chimeBell(at(14.10), 880, 0.04, 1.9, 1.0, 0.0);
    noiseHit(14.11, 0.26, 'lowpass', 1100, 380, 0.075, 0, 0.35);
  }

  // ---------- 7. 烟花齐放（与视觉共用 FIREWORK_PLAN 精确对齐） ----------
  FIREWORK_PLAN.forEach(([bt, dx, oy, oz, type, scale]) => {
    const pan = Math.max(-0.85, Math.min(0.85, dx / 9.0));
    // 发射哨音（bt - 0.95s 升空）
    {
      const st = bt - 0.92;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(650, at(st));
      o.frequency.exponentialRampToValueAtTime(1650, at(bt - 0.06));
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at(st));
      g.gain.linearRampToValueAtTime(0.024, at(st + 0.35));
      g.gain.linearRampToValueAtTime(0.0001, at(bt - 0.04));
      o.connect(g); route(g, 0.8, 1.0, pan);
      o.start(at(st)); o.stop(at(bt));
    }
    // 爆炸炮响：低频重锤 + 空气爆裂噪声滤波扫频
    const sc = scale;
    impactBoom(bt, 0.78 * sc, 1.15 * sc, pan * 0.7);
    noiseHit(bt, 0.62, 'lowpass', 2400, 220, 0.36 * Math.min(1.3, sc), pan, 1.1);
    // 山谷回响（0.22s 后一声远处闷炮）
    impactBoom(bt + 0.24, 0.24 * sc, 0.9, -pan * 0.4);
    // 余烬噼啪碎响（0.35s 后持续 2.5 秒的细碎爆裂声群，大小与烟花规模成正比）
    const crackles = Math.floor(36 * sc);
    for (let i = 0; i < crackles; i++) {
      const dt = 0.35 + Math.pow(Math.random(), 1.4) * 2.5;
      noiseHit(bt + dt, 0.014 + Math.random() * 0.014, 'bandpass', 2600 + Math.random() * 4200, 1800, (0.022 + Math.random() * 0.04) * Math.min(1.2, sc), Math.max(-1, Math.min(1, pan + (Math.random() - 0.5) * 0.35)), 0.5);
    }
  });

  // ---------- 8. 尾奏读信古筝和弦与印章音 (19.0 ~ 26.0s) ----------
  const tailChords = [
    [19.25, NOTE.D4], [19.42, NOTE.A4], [19.60, NOTE.E5], [19.80, NOTE.Fs5], [20.05, NOTE.A5],
    [20.85, NOTE.B3], [21.02, NOTE.Fs4], [21.20, NOTE.A4], [21.42, NOTE.D5],
    [22.10, NOTE.E4], [22.28, NOTE.A4], [22.46, NOTE.B4], [22.68, NOTE.Fs5],
    [23.45, NOTE.D3], [23.62, NOTE.A3], [23.80, NOTE.D4], [24.00, NOTE.Fs4], [24.22, NOTE.A4], [24.50, NOTE.D5],
  ];
  tailChords.forEach(([t, f], i) => pluck(t, f, i > 13 ? 0.13 : 0.11, (Math.sin(i * 1.7)) * 0.5));
  // 19.35s 标题浮现风铃
  chimeBell(at(TL.letterTitle[0]), NOTE.A5, 0.05, 3.0, 1.4, 0.3);
  // 朱砂印章落纸（与 3D 落印仪式卡点严丝合缝，短泛音包络自然收尾不硬切）
  noiseHit(TL.sealAt, 0.065, 'lowpass', 980, 330, 0.26, 0.18, 0.3);
  chimeBell(at(TL.sealAt + 0.02), NOTE.D4, 0.05, 0.58, 0.9, 0.2);

  // 最后整体淡出保护（25.6 ~ 26.05 毫秒级平滑）
  // 由于所有子节点自带包络，由 OfflineAudioContext 截断与 padChord 的 release 收尾即可
}

// 导出离线渲染后的 AudioBuffer 为 16-bit WAV 字节（Uint8Array）
export function audioBufferToWavBytes(buffer) {
  const numCh = buffer.numberOfChannels;
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numCh * bytesPerSample;
  const dataSize = len * blockAlign;
  const out = new Uint8Array(44 + dataSize);
  const view = new DataView(out.buffer);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) out[off + i] = s.charCodeAt(i); };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numCh, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const chans = [];
  for (let c = 0; c < numCh; c++) chans.push(buffer.getChannelData(c));
  let off = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < numCh; c++) {
      let v = chans[c][i];
      v = Math.max(-1, Math.min(1, v));
      view.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7FFF, true);
      off += 2;
    }
  }
  return out;
}
