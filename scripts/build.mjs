// 新岁来信 · 单文件离线构建器
// 将 src/main.js（含 Three.js、合成音轨、场景）与内嵌字体 CSS 打包进单个 HTML，双击离线可玩，无需后端。
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 把用户自定义配置直接「烧录」进单文件 HTML，不依赖 URL 参数，微信改名/转发也不丢配置
export function embedPresetIntoHtml(html, preset) {
  if (!preset) return html;
  const safeJson = JSON.stringify(preset).replace(/</g, '\\u003c');
  return html.replace('window.__NYL_PRESET__=null;', () => `window.__NYL_PRESET__=${safeJson};`);
}

// 将 <title> 自定义为「新岁来信 · 致 XX」，让 TA 收到后浏览器标签页也带着名字
export function customizeTitle(html, to) {
  const cleanTo = String(to || '').replace(/[<>&"']/g, '').trim().slice(0, 4);
  if (!cleanTo) return html;
  return html.replace(/<title>[^<]*<\/title>/, () => `<title>新岁来信 · 致 ${cleanTo}</title>`);
}

export async function buildHtmlString({ preset = null } = {}) {
  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, 'src', 'main.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    write: false,
    target: 'es2020',
    nodePaths: [path.join(ROOT, 'node_modules')],
    logLevel: 'warning',
  });
  const js = result.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');
  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const fontsCss = fs.readFileSync(path.join(ROOT, 'src', 'fonts.css'), 'utf8');
  html = html.replace('/*__FONTS_CSS__*/', () => fontsCss);
  html = html.replace('/*__APP_JS__*/', () => js);
  html = embedPresetIntoHtml(html, preset);
  return html;
}

export async function build({ preset = null, out = null } = {}) {
  let html = await buildHtmlString({ preset });
  if (preset && preset.to) html = customizeTitle(html, preset.to);
  const outPath = out ? path.resolve(out) : path.join(ROOT, 'dist', 'new-year-letter.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  const mb = (Buffer.byteLength(html, 'utf8') / 1024 / 1024).toFixed(2);
  console.log(`Built: ${outPath} (${mb} MB)`);
  return outPath;
}

export function parseCliArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const body = a.slice(2);
      const eq = body.indexOf('=');
      if (eq !== -1) {
        out[body.slice(0, eq)] = body.slice(eq + 1);
      } else {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('--')) { out[body] = next; i++; }
        else out[body] = true;
      }
    } else out._.push(a);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cli = parseCliArgs();
  let preset = null;
  if (cli.preset && typeof cli.preset === 'string') {
    preset = JSON.parse(fs.readFileSync(path.resolve(cli.preset), 'utf8'));
  } else {
    const fields = {};
    for (const k of ['to', 'from', 'lines', 'blessing', 'seal']) {
      if (typeof cli[k] === 'string') fields[k === 'seal' ? 'sealText' : k] = cli[k];
    }
    if (Object.keys(fields).length) preset = fields;
  }
  build({ preset, out: typeof cli.out === 'string' ? cli.out : null })
    .catch(e => { console.error(e); process.exit(1); });
}
