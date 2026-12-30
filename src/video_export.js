// 新岁来信 v1.1 · 纯浏览器端一键导出 MP4（WebCodecs 硬件/软件编码 H.264 + AAC，mp4-muxer 封装）
// 特性：离线逐帧精确渲染（不等满 26 秒、不怕掉帧）、内嵌母带同源音轨、代码窗/品牌头 2D 同步叠加、跨 iframe Transferable 零拷贝回传
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { TL } from './config.js';

function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function lerp(a, b, t) { return a + (b - a) * t; }

/**
 * 智能保存 Blob：移动端优先调起系统分享面板（iPhone 可直接「存储视频/存储图像」到相册或发微信），
 * 桌面端或环境不支持时回退标准浏览器下载。
 * 返回 'shared' | 'cancelled' | 'downloaded'
 */
export async function saveBlobSmart(blob, filename, preferShare) {
  const wantShare = preferShare !== undefined
    ? !!preferShare
    : (typeof window !== 'undefined' && ((('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0) || window.innerWidth <= 820));
  if (wantShare && typeof navigator !== 'undefined' && navigator.share && typeof File !== 'undefined') {
    try {
      const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return 'shared';
      }
    } catch (err) {
      // 用户主动取消系统分享面板：安静返回，不强行触发下载打扰
      if (err && err.name === 'AbortError') return 'cancelled';
      // 其余错误（如部分内置 WebView 不支持 file 分享）继续走下方回退下载
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 2500);
  return 'downloaded';
}

// 让出主线程的宏任务（MessageChannel 不受 setTimeout 嵌套 4ms 钳制，逐帧让出 UI 几乎零额外开销）
function createYielder() {
  let port = null;
  return function yieldMacrotask() {
    return new Promise(resolve => {
      if (typeof MessageChannel !== 'undefined') {
        if (!port) {
          const mc = new MessageChannel();
          port = mc;
        }
        port.port1.onmessage = () => resolve();
        port.port2.postMessage(null);
      } else {
        setTimeout(resolve, 0);
      }
    });
  };
}

function onceDequeue(encoder) {
  return new Promise(resolve => {
    const handler = () => resolve();
    encoder.addEventListener('dequeue', handler, { once: true });
  });
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}

// 环境能力预检
export async function probeVideoExportSupport() {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return { ok: false, reason: '当前浏览器不支持 WebCodecs 视频编码。请用最新版 Chrome 或 Edge 打开后再导出 MP4。' };
  }
  const candidates = ['avc1.64002a', 'avc1.640028', 'avc1.4d002a', 'avc1.42e02a'];
  for (const codec of candidates) {
    try {
      const r = await VideoEncoder.isConfigSupported({
        codec, width: 1280, height: 720, framerate: 30, bitrate: 7000000,
        hardwareAcceleration: 'prefer-hardware', avc: { format: 'avc' },
      });
      if (r.supported) {
        let hasAac = false;
        if (typeof AudioEncoder !== 'undefined') {
          const ar = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 44100, numberOfChannels: 2, bitrate: 192000 });
          hasAac = !!ar.supported;
        }
        return { ok: true, codec, hasAac };
      }
    } catch (e) {}
  }
  return { ok: false, reason: '当前设备不支持 H.264 编码器，可改用 Chrome/Edge 浏览器导出。' };
}

async function pickVideoConfig(width, height, bitrate) {
  const candidates = ['avc1.64002a', 'avc1.640028', 'avc1.4d002a', 'avc1.42e02a'];
  const hwModes = ['prefer-hardware', 'prefer-software'];
  for (const hw of hwModes) {
    for (const codec of candidates) {
      try {
        const cfg = { codec, width, height, framerate: 30, bitrate, hardwareAcceleration: hw, avc: { format: 'avc' } };
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res && res.supported) return res.config || cfg;
      } catch (e) {}
    }
  }
  throw new Error('未找到可用的 H.264 视频编码器（请使用最新版 Chrome / Edge 浏览器）');
}

const TOK_COLORS = {
  k: '#ea8ebd', v: '#9ed8ff', f: '#f7cf7d', s: '#ff9478', n: '#ffd77e',
  p: 'rgba(228,220,210,0.76)', c: 'rgba(178,186,210,0.58)',
};

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

// 生成符合 ISO 14496-3 的 2 字节 AudioSpecificConfig（AAC-LC）
function makeAacAudioSpecificConfig(sampleRate, numberOfChannels) {
  const freqTable = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
  let idx = freqTable.indexOf(sampleRate);
  if (idx < 0) idx = 4;
  const objType = 2; // AAC LC
  const byte0 = ((objType & 0x1f) << 3) | ((idx >> 1) & 0x07);
  const byte1 = ((idx & 0x01) << 7) | ((numberOfChannels & 0x0f) << 3);
  return new Uint8Array([byte0, byte1]);
}

// 与 src/main.js 的 updateUI(t) 完全同一组公式，把左上角品牌字与代码窗精确画到视频合成帧上
export function drawStageOverlay(g, t, W, H, scriptLines, hideCode) {
  if (W / H < 1.05) {
    drawPortraitOverlay(g, t, W, H, scriptLines, hideCode);
    return;
  }
  const s = W / 1920;
  g.save();
  g.scale(s, s);

  // 1) 左上「新岁来信」品牌小签
  const brandOp = smooth(0.0, 0.6, t) * 0.9;
  if (brandOp > 0.002) {
    g.save();
    g.globalAlpha = brandOp;
    g.textBaseline = 'top';
    g.textAlign = 'left';
    if ('letterSpacing' in g) g.letterSpacing = '6px';
    g.font = '600 18px SerifSemi, serif';
    g.fillStyle = 'rgba(248,216,158,0.62)';
    g.fillText('新岁来信', 52, 56);
    if ('letterSpacing' in g) g.letterSpacing = '2.5px';
    g.font = 'italic 12px Georgia, serif';
    g.fillStyle = 'rgba(248,216,158,0.34)';
    g.fillText('NEW YEAR LETTER · 2027', 52 + 108, 60);
    g.restore();
  }

  // 2) 代码窗（纯净星空 hideCode=true 时与页面一致不绘制）
  if (hideCode || !scriptLines || !scriptLines.length) { g.restore(); return; }
  const cpIn = smooth(0.0, 0.45, t);
  const retire = smooth(TL.finaleStart + 0.1, TL.finaleStart + 1.45, t);
  const sc = 1 - retire * 0.62;
  const left = lerp(48, 34, retire);
  const top = lerp(138, 104, retire);
  const panelAlpha = cpIn * lerp(0.96, 0.24, retire);
  if (panelAlpha <= 0.002) { g.restore(); return; }

  const N = scriptLines.length;
  const panelW = 414, panelH = 71 + N * 36;
  g.save();
  g.translate(left, top);
  g.scale(sc, sc);
  g.globalAlpha = panelAlpha;

  // 卡片背景与金边
  g.save();
  roundRectPath(g, 0, 0, panelW, panelH, 14);
  const bgGrad = g.createLinearGradient(0, 0, panelW, panelH);
  bgGrad.addColorStop(0, 'rgba(13,15,27,0.66)');
  bgGrad.addColorStop(1, 'rgba(8,9,18,0.44)');
  g.fillStyle = bgGrad;
  g.fill();
  g.strokeStyle = 'rgba(255,208,132,0.14)';
  g.lineWidth = 1;
  g.stroke();
  g.clip();

  // 顶部标题栏
  g.strokeStyle = 'rgba(255,208,132,0.10)';
  g.beginPath(); g.moveTo(0, 42.5); g.lineTo(panelW, 42.5); g.stroke();

  g.save();
  g.globalAlpha = panelAlpha * 0.78;
  const dots = [['#e5534b', 20.5], ['#e8ae36', 35.5], ['#37b56b', 50.5]];
  for (const [c, cx] of dots) {
    g.beginPath(); g.arc(cx, 21, 4.5, 0, Math.PI * 2); g.fillStyle = c; g.fill();
  }
  g.restore();

  g.textBaseline = 'middle';
  g.textAlign = 'left';
  if ('letterSpacing' in g) g.letterSpacing = '2px';
  g.font = '13px Consolas, "Cascadia Code", monospace';
  g.fillStyle = 'rgba(244,214,166,0.56)';
  g.fillText('new-year.js', 65, 21.5);
  if ('letterSpacing' in g) g.letterSpacing = '1.5px';
  g.font = '11px Consolas, monospace';
  g.fillStyle = 'rgba(247,202,120,0.42)';
  g.textAlign = 'right';
  g.fillText('for you', panelW - 16, 21.5);
  if ('letterSpacing' in g) g.letterSpacing = '0.1px';

  // 计算 lastActiveLine（与页面完全一致的打字后光标停留行）
  let lastActive = null;
  for (let i = scriptLines.length - 1; i >= 0; i--) {
    const ln = scriptLines[i];
    if (!ln.blank && t >= ln.typeAt[1]) { lastActive = ln; break; }
  }

  for (let i = 0; i < N; i++) {
    const ln = scriptLines[i];
    if (ln.blank) continue;
    const rowY = 42 + 13 + i * 36;
    const cy = rowY + 18;
    const [t0, t1] = ln.typeAt;
    if (t < t0 - 0.05 && t > 0.3) {
      // 尚未开始打字的行：只画行号（与页面一致 ct 为空）
    }
    const isActive = t >= t0 && t <= t1 + 1.15;
    if (isActive) {
      const rowGrad = g.createLinearGradient(0, rowY, panelW, rowY);
      rowGrad.addColorStop(0, 'rgba(255,196,96,0.11)');
      rowGrad.addColorStop(1, 'rgba(255,196,96,0.0)');
      g.fillStyle = rowGrad;
      g.fillRect(0, rowY, panelW, 36);
      g.fillStyle = '#ffcc72';
      g.fillRect(0, rowY, 2, 36);
    }

    // 行号
    g.textAlign = 'right';
    g.font = '12px Consolas, monospace';
    g.fillStyle = 'rgba(245,205,145,0.26)';
    g.fillText(String(i + 1), 24, cy + 0.5);

    // 逐字预算绘制
    const prog = clamp((t - t0) / (t1 - t0), 0, 1);
    const total = ln.toks.reduce((sum, tk) => sum + Array.from(tk[1]).length, 0);
    let budget = Math.floor(total * prog + 1e-6);
    if (t >= t1) budget = total;

    g.textAlign = 'left';
    g.font = '500 16.5px "Cascadia Code", "JetBrains Mono", Consolas, monospace';
    let cx = 36;
    for (const [cls, str] of ln.toks) {
      if (budget <= 0) break;
      const chars = Array.from(str);
      const take = Math.min(chars.length, budget);
      const sub = chars.slice(0, take).join('');
      if (sub) {
        g.fillStyle = TOK_COLORS[cls] || TOK_COLORS.p;
        g.fillText(sub, cx, cy);
        cx += g.measureText(sub).width;
      }
      budget -= take;
      if (budget > 0 && take < chars.length) budget = 0;
    }

    const isTyping = t >= t0 && t < t1;
    const showCaret = isTyping || (t >= t1 && t < t1 + 1.6 && (Math.floor(t * 4) % 2 === 0) && ln === lastActive);
    if (showCaret) {
      g.save();
      g.shadowColor = 'rgba(255,200,100,0.8)';
      g.shadowBlur = 8;
      g.fillStyle = '#ffd275';
      g.fillRect(cx + 2, cy - 8.5, 2.5, 17);
      g.restore();
    }
  }

  g.restore(); // clip
  g.restore(); // panel transform
  g.restore(); // stage scale
}

// 竖屏导出叠加层：与手机页面一致的品牌小签 + 顶部单行施法胶囊（只显示当前一句代码，绝不遮挡牡丹与名字，尾帧平滑隐去）
function drawPortraitOverlay(g, t, W, H, scriptLines, hideCode) {
  const s = W / 402; // 以 402 逻辑宽为设计基准等比缩放
  const Hcss = H / s;
  const leftCss = W / s * 0.055;
  const brandTopCss = Math.max(14, Hcss * 0.018);
  const t1fsCss = Math.max(12.5, 402 * 0.034);

  g.save();
  g.scale(s, s);

  const brandOp = smooth(0.0, 0.6, t) * 0.9;
  if (brandOp > 0.002) {
    g.save();
    g.globalAlpha = brandOp;
    g.textBaseline = 'top';
    g.textAlign = 'left';
    if ('letterSpacing' in g) g.letterSpacing = '3px';
    g.font = `600 ${t1fsCss.toFixed(1)}px SerifSemi, serif`;
    g.fillStyle = 'rgba(248,216,158,0.78)';
    g.fillText('新岁来信', leftCss, brandTopCss);
    const t1w = g.measureText('新岁来信').width + 8;
    if ('letterSpacing' in g) g.letterSpacing = '1.4px';
    g.font = 'italic 8.8px Georgia, serif';
    g.fillStyle = 'rgba(248,216,158,0.44)';
    g.fillText('NEW YEAR LETTER · 2027', leftCss + t1w, brandTopCss + 4);
    g.restore();
  }

  const retireV = smooth(TL.finaleStart + 0.4, TL.finaleStart + 2.0, t);
  if (hideCode || !scriptLines || !scriptLines.length || retireV >= 0.999) { g.restore(); return; }

  const cpIn = smooth(0.0, 0.45, t);
  const panelAlpha = cpIn * lerp(0.96, 0, retireV);
  if (panelAlpha <= 0.003) { g.restore(); return; }

  const capW = 402 * 0.84, capH = 30;
  const capX = leftCss, capY = brandTopCss + t1fsCss + 7 - retireV * 14;
  g.save();
  g.globalAlpha = panelAlpha;
  roundRectPath(g, capX, capY, capW, capH, 15);
  const bgGrad = g.createLinearGradient(capX, capY, capX + capW, capY + capH);
  bgGrad.addColorStop(0, 'rgba(16,14,28,0.68)');
  bgGrad.addColorStop(1, 'rgba(12,11,22,0.52)');
  g.fillStyle = bgGrad; g.fill();
  g.strokeStyle = 'rgba(255,208,132,0.22)'; g.lineWidth = 1; g.stroke();

  // 左侧 >_ 前缀与右侧展开小标记
  g.font = '600 11px Consolas, monospace';
  g.fillStyle = 'rgba(255,206,120,0.86)';
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('>_', capX + 11, capY + capH * 0.5 + 0.5);
  g.font = '13px sans-serif';
  g.fillStyle = 'rgba(255,214,150,0.52)';
  g.fillText('⌄', capX + capW - 19, capY + capH * 0.5 + 1);

  // 当前正在书写的代码行
  let curLn = null;
  for (let i = scriptLines.length - 1; i >= 0; i--) {
    const ln = scriptLines[i];
    if (!ln.blank && t >= ln.typeAt[0] + 0.05) { curLn = ln; break; }
  }
  if (!curLn) curLn = scriptLines.find(l => !l.blank) || scriptLines[0];

  const [t0, t1] = curLn.typeAt;
  const prog = clamp((t - t0) / (t1 - t0), 0, 1);
  const total = curLn.toks.reduce((sum, tk) => sum + Array.from(tk[1]).length, 0);
  let budget = t >= t1 ? total : Math.floor(total * prog + 1e-6);

  g.save();
  roundRectPath(g, capX + 33, capY + 2, capW - 64, capH - 4, 6);
  g.clip();
  g.font = '500 11px "Cascadia Code", "JetBrains Mono", Consolas, monospace';
  g.textAlign = 'left'; g.textBaseline = 'middle';
  let cx = capX + 35;
  const cy = capY + capH * 0.5 + 0.5;
  for (const [cls, str] of curLn.toks) {
    if (budget <= 0) break;
    const chars = Array.from(str);
    const take = Math.min(chars.length, budget);
    const sub = chars.slice(0, take).join('');
    if (sub) {
      g.fillStyle = TOK_COLORS[cls] || TOK_COLORS.p;
      g.fillText(sub, cx, cy);
      cx += g.measureText(sub).width;
    }
    budget -= take;
    if (budget > 0 && take < chars.length) budget = 0;
  }
  const showCaret = (t >= t0 && t < t1) || (t >= t1 && t < t1 + 1.6 && Math.floor(t * 4) % 2 === 0);
  if (showCaret) {
    g.fillStyle = '#ffd275';
    g.fillRect(cx + 2, cy - 6.5, 2, 13);
  }
  g.restore();
  g.restore();
  g.restore(); // 退出 drawPortraitOverlay 顶部的 g.save()（scale(s, s)），防止 2D 矩阵跨帧累乘放大
}

/**
 * 浏览器内离线逐帧导出 MP4（H.264 High + AAC）
 * 返回 { buffer: ArrayBuffer, hasAudio: bool, width, height, duration, frames, elapsedMs, codec }
 */
export async function runMp4Export(opts) {
  const {
    width = 1920, height = 1080, fps = 30, duration = 26,
    withAudio = true, bitrate = 12000000,
    soundtrackB64 = '', scriptLines = null, hideCode = false,
    resetSequence, renderFrame, getWebGLCanvas,
    beginRenderSize, endRenderSize,
    onProgress = () => {}, shouldCancel = () => {}, onPreviewFrame = null,
  } = opts;

  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('当前浏览器不支持 WebCodecs 导出，请使用最新版 Chrome 或 Edge 浏览器。');
  }

  const totalFrames = Math.round(fps * duration);
  const yieldTask = createYielder();
  const tStart = performance.now();
  let videoEncoder = null, audioEncoder = null;
  let encoderError = null;

  // 1) 准备音轨：优先用与网页「开启声音」完全同源的内嵌母带解码，离线 AudioEncoder 一次性编码成 AAC chunks
  let audioChunks = []; // [{ chunk, meta }]
  let audioCtxDesc = null;
  let hasAudio = false;
  let audioWarning = '';

  const emit = (stage, percent, extra = {}) => {
    try { onProgress({ stage, percent: clamp(Math.round(percent), 0, 100), ...extra }); } catch (e) {}
  };

  try {
    if (withAudio) {
      if (typeof AudioEncoder === 'undefined') {
        audioWarning = '当前浏览器不支持 AAC 音频编码，已仅导出画面';
      } else {
        try {
          emit('audio', 2, { message: '正在准备配乐与音效…' });
          await yieldTask();
          const ar = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 44100, numberOfChannels: 2, bitrate: 192000 });
          if (!ar.supported) throw new Error('AAC unsupported');

          // 用 OfflineAudioContext.decodeAudioData 解码内嵌母带（无需 AudioContext 用户手势解锁，约几十毫秒）
          const sr = 44100;
          const bytes = b64ToBytes(soundtrackB64).buffer;
          const offCtx = new OfflineAudioContext(2, sr, sr);
          const audioBuf = await offCtx.decodeAudioData(bytes);

          audioEncoder = new AudioEncoder({
            output: (chunk, meta) => {
              // WebKit Bug #302253 workaround：iOS/Safari 的 AudioEncoder 返回的 decoderConfig.description 可能是整个 esds box
              // 而非规范的 AudioSpecificConfig，直接 mux 进 MP4 会被播放器识别成 22050Hz/0声道 造成整段无声。
              // 这里统一强制改写为标准的 AAC-LC 44.1kHz 立体声 AudioSpecificConfig（字节 [0x12, 0x10]）。
              let cleanMeta = meta;
              if (meta && meta.decoderConfig) {
                cleanMeta = {
                  ...meta,
                  decoderConfig: {
                    ...meta.decoderConfig,
                    codec: 'mp4a.40.2',
                    sampleRate: 44100,
                    numberOfChannels: 2,
                    description: makeAacAudioSpecificConfig(44100, 2),
                  },
                };
              }
              audioChunks.push({ chunk, meta: cleanMeta });
            },
            error: (e) => { encoderError = e; },
          });
          audioEncoder.configure({ codec: 'mp4a.40.2', sampleRate: audioBuf.sampleRate, numberOfChannels: 2, bitrate: 192000 });

          const ch0 = audioBuf.getChannelData(0);
          const ch1 = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : ch0;
          const totalSamples = Math.min(audioBuf.length, Math.floor(duration * audioBuf.sampleRate));
          const block = 1024;
          for (let off = 0; off < totalSamples; off += block) {
            if (encoderError) throw encoderError;
            const n = Math.min(block, totalSamples - off);
            const planar = new Float32Array(n * 2);
            planar.set(ch0.subarray(off, off + n), 0);
            planar.set(ch1.subarray(off, off + n), n);
            const ad = new AudioData({
              format: 'f32-planar',
              sampleRate: audioBuf.sampleRate,
              numberOfFrames: n,
              numberOfChannels: 2,
              timestamp: Math.round(off * 1000000 / audioBuf.sampleRate),
              data: planar,
            });
            audioEncoder.encode(ad);
            ad.close();
            if (audioEncoder.encodeQueueSize > 16) await onceDequeue(audioEncoder);
          }
          await audioEncoder.flush();
          audioEncoder.close(); audioEncoder = null;
          // 去掉 null/undefined 数据并确认有有效编码结果
          audioChunks = audioChunks.filter(x => x && x.chunk && x.chunk.byteLength > 0);
          hasAudio = audioChunks.length > 0;
          if (!hasAudio) audioWarning = '音轨编码结果为空，已仅导出画面';
          emit('audio', 6, { message: hasAudio ? '配乐已就绪，开始逐帧绘制画面…' : audioWarning });
        } catch (e) {
          if (audioEncoder) { try { audioEncoder.close(); } catch (_) {} audioEncoder = null; }
          for (const c of audioChunks) { try { c.chunk.close(); } catch (_) {} }
          audioChunks = [];
          hasAudio = false;
          audioWarning = '配乐编码不可用，已仅导出画面（画面不受影响）';
        }
      }
    }

    await yieldTask();

    // 2) 配置视频编码器与 MP4 封装器
    const vcfg = await pickVideoConfig(width, height, bitrate);
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width, height, frameRate: fps },
      ...(hasAudio ? { audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 44100 } } : {}),
      fastStart: 'in-memory',
      firstTimestampBehavior: 'cross-track-offset',
    });

    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        muxer.addVideoChunk(chunk, meta);
      },
      error: (e) => { encoderError = e; },
    });
    videoEncoder.configure(vcfg);

    // 3) 开始逐帧精确渲染与合成
    if (beginRenderSize) beginRenderSize(width, height);
    resetSequence();
    const glCanvas = getWebGLCanvas();
    const compCanvas = document.createElement('canvas');
    compCanvas.width = width; compCanvas.height = height;
    const g2d = compCanvas.getContext('2d', { alpha: false });
    g2d.imageSmoothingEnabled = true;
    g2d.imageSmoothingQuality = 'high';

    let audioIdx = 0;
    const emitAudioUntil = (maxTsUs) => {
      if (!hasAudio) return;
      while (audioIdx < audioChunks.length) {
        const c = audioChunks[audioIdx];
        if (!c) { audioIdx++; continue; }
        const ts = c.chunk.timestamp;
        if (maxTsUs !== null && ts > maxTsUs) break;
        // 若编码器首帧未附带 decoderConfig，兜底补齐标准 AAC-LC 描述字节，保证 MP4 esds 可正确解析
        const metaToUse = c.meta && c.meta.decoderConfig
          ? c.meta
          : (audioIdx === 0 ? { decoderConfig: { codec: 'mp4a.40.2', sampleRate: 44100, numberOfChannels: 2, description: makeAacAudioSpecificConfig(44100, 2) } } : c.meta);
        muxer.addAudioChunk(c.chunk, metaToUse);
        try { c.chunk.close(); } catch (_) {}
        audioChunks[audioIdx] = null;
        audioIdx++;
      }
    };

    for (let f = 0; f < totalFrames; f++) {
      if (shouldCancel()) { const err = new Error('CANCELLED'); err.cancelled = true; throw err; }
      if (encoderError) throw encoderError;

      const t = f / fps;
      renderFrame(t);
      // 必须在同一同步 tick 内抓取 WebGL canvas（preserveDrawingBuffer=false 下提交后仍有效）
      // 每帧显式重置 2D 变换矩阵，杜绝任何叠加层变换跨帧残留
      g2d.setTransform(1, 0, 0, 1, 0, 0);
      g2d.globalAlpha = 1;
      g2d.drawImage(glCanvas, 0, 0, width, height);
      drawStageOverlay(g2d, t, width, height, scriptLines, hideCode);
      g2d.setTransform(1, 0, 0, 1, 0, 0);
      g2d.globalAlpha = 1;

      const ts = Math.round(f * 1000000 / fps);
      const dur = Math.round((f + 1) * 1000000 / fps) - ts;
      const vf = new VideoFrame(compCanvas, { timestamp: ts, duration: dur });
      videoEncoder.encode(vf, { keyFrame: f % 90 === 0 || f === totalFrames - 1 });
      vf.close();

      // 按时间顺序交错喂入不晚于当前视频帧时间戳的音频块
      emitAudioUntil(ts + Math.round(500000 / fps));

      if (onPreviewFrame && (f % 2 === 0 || f === totalFrames - 1)) {
        try { onPreviewFrame(compCanvas, f, totalFrames); } catch (e) {}
      }

      // 编码背压与 UI 让出
      while (videoEncoder.encodeQueueSize > 4) {
        await onceDequeue(videoEncoder);
        if (shouldCancel()) { const err = new Error('CANCELLED'); err.cancelled = true; throw err; }
      }
      await yieldTask();

      if (f % 5 === 0 || f === totalFrames - 1) {
        const pct = 6 + ((f + 1) / totalFrames) * 88;
        emit('video', pct, { frame: f + 1, totalFrames, message: `正在逐帧绘制星雪与烟花 · 第 ${f + 1} / ${totalFrames} 帧` });
      }
    }

    emit('mux', 95, { frame: totalFrames, totalFrames, message: '正在合成 MP4 音画轨并写入索引…' });
    await yieldTask();
    await videoEncoder.flush();
    videoEncoder.close(); videoEncoder = null;
    emitAudioUntil(null); // 收尾剩余音频块

    muxer.finalize();
    const buffer = target.buffer;
    const elapsedMs = Math.round(performance.now() - tStart);
    emit('done', 100, { message: '成片已生成，先预览确认再保存' });
    return {
      buffer, hasAudio, width, height, duration, fps, frames: totalFrames,
      codec: vcfg.codec, elapsedMs, warning: audioWarning || '',
      byteLength: buffer.byteLength,
    };
  } finally {
    if (videoEncoder) { try { videoEncoder.close(); } catch (e) {} }
    if (audioEncoder) { try { audioEncoder.close(); } catch (e) {} }
    for (const c of audioChunks) { if (c && c.chunk) { try { c.chunk.close(); } catch (_) {} } }
    if (endRenderSize) { try { endRenderSize(); } catch (e) {} }
  }
}
