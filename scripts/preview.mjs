// 关键帧实拍预览：npm run preview -- 1.2,5.6,8.4 --out=shots/demo --width=1920 --height=1080
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { build, parseCliArgs, ROOT } from './build.mjs';
import { launchGpuBrowser } from './browser-utils.mjs';

const cli = parseCliArgs();
const times = (typeof cli.times === 'string' ? cli.times : (cli._[0] || '1.2,5.6,8.4,14.5,16.8,23.4'))
  .split(',').map(Number).filter(n => !Number.isNaN(n));
const outDir = path.resolve(typeof cli.out === 'string' ? cli.out : (cli._[1] || path.join(ROOT, 'dist', 'preview')));
const width = Number(cli.width || 1920), height = Number(cli.height || 1080);
fs.mkdirSync(outDir, { recursive: true });

const params = new URLSearchParams({ export: '1', hud: '0' });
for (const k of ['to', 'from', 'lines', 'blessing', 'seal', 'theme', 'code']) {
  if (typeof cli[k] === 'string') params.set(k, cli[k]);
}

const htmlPath = await build({});
const browser = await launchGpuBrowser({ headless: true });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', e.message));

const url = pathToFileURL(htmlPath).href + '?' + params.toString();
await page.goto(url, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => (window.__V3__ && window.__V3__.ready.ready) || window.__V3_ERROR__, { timeout: 90000 });
const err = await page.evaluate(() => window.__V3_ERROR__);
if (err) { console.error('INIT ERROR:', err); await browser.close(); process.exit(1); }

await page.evaluate(() => window.__V3__.resetSequence());
const shotSet = new Map();
for (const ts of [...new Set(times)].sort((a, b) => a - b)) {
  const frame = Math.round(ts * 30);
  if (!shotSet.has(frame)) shotSet.set(frame, []);
  shotSet.get(frame).push(ts);
}

const maxFrame = Math.max(...shotSet.keys());
const t0 = Date.now();
for (let f = 0; f <= maxFrame; f++) {
  await page.evaluate(tt => window.__V3__.renderFrame(tt), f / 30);
  if (shotSet.has(f)) {
    for (const ts of shotSet.get(f)) {
      const fname = `t_${ts.toFixed(2).padStart(5, '0')}.png`;
      await page.screenshot({ path: path.join(outDir, fname), type: 'png' });
      console.log(`Shot ${fname}`);
    }
  }
}
await browser.close();
console.log(`Preview done in ${Date.now() - t0}ms -> ${outDir}`);
