// 全片离线逐帧渲染 MP4（默认 1920x1080，可 --width=1080 --height=1920 出竖屏；含同步配乐）
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { build, parseCliArgs, ROOT } from './build.mjs';
import { launchGpuBrowser, findFfmpeg } from './browser-utils.mjs';

const cli = parseCliArgs();
const FFMPEG = findFfmpeg();
const FPS = 30, DURATION = 26, TOTAL_FRAMES = FPS * DURATION;
const width = Number(cli.width || 1920), height = Number(cli.height || 1080);
const MP4_OUT = path.resolve(typeof cli.out === 'string' ? cli.out : path.join(ROOT, 'dist', `new-year-letter-${width}x${height}.mp4`));
fs.mkdirSync(path.dirname(MP4_OUT), { recursive: true });
console.log('FFmpeg:', FFMPEG);

const params = new URLSearchParams({ export: '1', hud: '0' });
for (const k of ['to', 'from', 'lines', 'blessing', 'seal', 'theme', 'code']) {
  if (typeof cli[k] === 'string') params.set(k, cli[k]);
}

const htmlPath = await build({});
const browser = await launchGpuBrowser({ headless: true });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(pathToFileURL(htmlPath).href + '?' + params.toString(), { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => (window.__V3__ && window.__V3__.ready.ready) || window.__V3_ERROR__, { timeout: 90000 });
const err = await page.evaluate(() => window.__V3_ERROR__);
if (err) { console.error('INIT ERROR:', err); await browser.close(); process.exit(1); }

// 1) 音轨 WAV：优先本地预烘焙母带（git 忽略，仅加速），否则在浏览器 OfflineAudioContext 现场精确合成
const masterWav = path.join(ROOT, 'assets', 'audio', 'soundtrack_master.wav');
const tmpWav = path.join(os.tmpdir(), `nyl-soundtrack-${process.pid}.wav`);
let wavPath = tmpWav, usePreBaked = false, wavMeta = { peak: 0.88 };
if (fs.existsSync(masterWav)) {
  usePreBaked = true;
  wavPath = masterWav;
  console.log('Using local pre-baked master WAV:', wavPath);
} else {
  console.log('Rendering offline soundtrack via OfflineAudioContext...');
  const wavInfo = await page.evaluate(async () => {
    const r = await window.__V3__.renderWav();
    window.__WAV_B64__ = r.b64;
    return { peak: r.peak, b64Len: r.b64.length };
  });
  wavMeta = { peak: wavInfo.peak };
  const parts = [];
  for (let off = 0; off < wavInfo.b64Len; off += (1 << 20)) {
    const s = await page.evaluate(([o, n]) => window.__WAV_B64__.slice(o, o + n), [off, 1 << 20]);
    parts.push(Buffer.from(s, 'base64'));
  }
  fs.writeFileSync(tmpWav, Buffer.concat(parts));
  await page.evaluate(() => { window.__WAV_B64__ = null; });
}

const afArgs = (!usePreBaked && wavMeta.peak > 0.01) ? ['-af', `volume=${Math.min(1.6, 0.88 / wavMeta.peak).toFixed(4)}`] : [];
const ffArgs = [
  '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(FPS), '-i', 'pipe:0',
  '-i', wavPath, '-map', '0:v:0', '-map', '1:a:0',
  '-c:v', 'libx264', '-preset', String(cli.preset || 'medium'), '-crf', String(cli.crf || 20),
  '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
  '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  ...(cli.maxrate === '0' ? [] : ['-maxrate', String(cli.maxrate || '12M'), '-bufsize', String(cli.bufsize || '24M')]),
  '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
  ...afArgs, '-t', String(DURATION), '-movflags', '+faststart', MP4_OUT,
];
const ff = spawn(FFMPEG, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
let ffLog = '';
ff.stderr.on('data', d => { ffLog += d.toString(); if (ffLog.length > 12000) ffLog = ffLog.slice(-8000); });
const ffDone = new Promise((resolve, reject) => {
  ff.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}\n${ffLog}`)));
  ff.on('error', reject);
});

await page.evaluate(() => window.__V3__.resetSequence());
const tStart = Date.now();
for (let f = 0; f < TOTAL_FRAMES; f++) {
  const t = f / FPS;
  await page.evaluate(tt => window.__V3__.renderFrame(tt), t);
  const shot = await page.screenshot({ type: 'jpeg', quality: 97 });
  if (!ff.stdin.write(shot)) await new Promise(res => ff.stdin.once('drain', res));
  if (f % 120 === 0 || f === TOTAL_FRAMES - 1) {
    console.log(`Frame ${f + 1}/${TOTAL_FRAMES} (${((f + 1) / TOTAL_FRAMES * 100).toFixed(1)}%) elapsed=${((Date.now() - tStart) / 1000).toFixed(1)}s`);
  }
}
ff.stdin.end();
await ffDone;
await browser.close();
if (fs.existsSync(tmpWav)) fs.rmSync(tmpWav, { force: true });
console.log('MP4 DONE:', MP4_OUT, (fs.statSync(MP4_OUT).size / 1024 / 1024).toFixed(2), 'MB');
