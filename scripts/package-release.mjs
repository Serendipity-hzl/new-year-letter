// 本地打包发布资产（不访问网络、不 push、不上传任何远端仓库）
// 输出：
//   1) dist/release-assets/ —— 解压即用的分享包目录（定制器 HTML、默认模板 HTML、演示 MP4、说明与许可）
//   2) dist/new-year-letter-v<version>-share-kit.zip —— 上面目录的压缩包，可直接上传 GitHub Release
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { build, parseCliArgs, ROOT } from './build.mjs';
import { buildCustomizer } from './build-customizer.mjs';

// ---------- 极简标准 ZIP 写入器（UTF-8 文件名 + deflate，兼容 Win/macOS/Linux 自带解压） ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(date = new Date()) {
  const time = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((date.getSeconds() >> 1) & 0x1f);
  const d = (((date.getFullYear() - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0xf) << 5) | (date.getDate() & 0x1f);
  return { time, d };
}

export function createZip(entries, outPath) {
  const { time, d } = dosDateTime();
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name.replace(/\\/g, '/'), 'utf8');
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const compressed = raw.length ? zlib.deflateRawSync(raw, { level: 6 }) : raw;
    const crc = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 flag
    local.writeUInt16LE(8, 8);      // deflate
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(d, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(d, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(0, 30);
    central.writeUInt32LE(0, 34);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);
    offset += local.length + nameBuf.length + compressed.length;
  }
  const centralBuf = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.concat([...localParts, centralBuf, end]));
  return outPath;
}

function walkFiles(baseDir, sub = '') {
  const dir = path.join(baseDir, sub);
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = path.join(sub, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(baseDir, rel));
    else out.push(rel);
  }
  return out;
}

export async function packageRelease({ mp4 = null } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const ver = pkg.version || '1.0.0';
  const releaseDir = path.join(ROOT, 'dist', 'release-assets');
  fs.rmSync(releaseDir, { recursive: true, force: true });
  fs.mkdirSync(releaseDir, { recursive: true });

  const customizerPath = await buildCustomizer({ out: path.join(releaseDir, '新岁来信-定制器.html') });
  const defaultTplPath = await build({ out: path.join(releaseDir, '新岁来信-默认模板.html') });

  const mp4Src = mp4
    ? path.resolve(mp4)
    : path.join(ROOT, 'dist', '新岁来信-瑞雪朱门-横屏1080p.mp4');
  let mp4Copied = false;
  if (fs.existsSync(mp4Src)) {
    fs.copyFileSync(mp4Src, path.join(releaseDir, '新岁来信-演示视频-1080p.mp4'));
    mp4Copied = true;
  } else {
    console.log('提示：未找到横屏演示 MP4，本次 zip 不含 MP4（可先用 npm run render 渲染后再打包）。');
  }

  // 说明、许可与文档
  for (const rel of ['README.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md']) {
    fs.copyFileSync(path.join(ROOT, rel), path.join(releaseDir, rel));
  }
  for (const rel of walkFiles(ROOT, 'licenses')) {
    const dst = path.join(releaseDir, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(path.join(ROOT, rel), dst);
  }

  fs.writeFileSync(path.join(releaseDir, '先看这里-使用说明.txt'), [
    '新岁来信 · New Year Letter（v' + ver + '）',
    '======================================',
    '',
    '【送法一：发互动 HTML 信】',
    '  双击打开「新岁来信-定制器.html」',
    '  → 左边填名字、挑模板或自己写几句正文',
    '  → 右边会实时预览整封信的效果（可以直接点「开启声音」听配乐）',
    '  → 点「生成并导出专属来信 HTML」',
    '  → 把导出的那个 HTML 文件通过微信 / QQ / 邮件发给对方',
    '  → 对方保存到电脑后双击，用浏览器（Chrome / Edge / Safari）打开就能看',
    '',
    '【送法二：直接发定制 MP4 视频】',
    '  1. 在「新岁来信-定制器.html」里填好名字和正文，点「导出定制视频 MP4 · 带配乐」',
    '     （也可以在任意一封 HTML 信里点右下角「导出视频」按钮）。',
    '  2. 先选画幅：9:16 竖屏（手机观看/抖音小红书默认推荐）或 16:9 横屏；再选 1080P 高清或 720P 轻量，点开始生成。',
    '     建议用最新版 Chrome / Edge（手机可用 Safari 或 Edge），生成期间保持窗口在前台。',
    '  3. 硬件加速下约 6~15 秒即可生成完成（不用等满 26 秒），先在弹窗里播放试听确认画面与声音。',
    '  4. 满意后点「保存 MP4 视频」（iPhone 支持直接存储到相册），就能发微信聊天、或上传抖音、B站、小红书。',
    '  注：MP4 为 26 秒、30fps、H.264 + AAC 格式，支持 9:16 与 16:9 两种画幅；视频里不包含拨沙互动和回灯按钮。',
    '',
    '【注意事项】',
    '  1. 纯离线运行，不需要联网，也不需要部署网站；名字和正文只存在你本机浏览器里，不上传到任何服务器。',
    '  2. 微信聊天窗口里直接点 .html 文件有时会打不开，让对方「保存文件到电脑，选择用浏览器打开」即可。',
    '  3. 浏览器默认不允许网页自动出声，打开 HTML 信后点一下底部的「开启声音」就有配乐和音效了。',
    '  4. HTML 信的收信人可以点右下角的「回一盏灯」写一句回信，生成一张 3:4 的回信海报保存下来回发给你。',
    '',
    '开源许可：代码 MIT License；内嵌 Three.js、mp4-muxer 与开源字体许可详见 THIRD_PARTY_NOTICES.md 与 licenses/ 目录。',
    '',
  ].join('\r\n'), 'utf8');

  // 打成 Release 分享包 zip
  const entries = [];
  for (const rel of walkFiles(releaseDir)) {
    entries.push({ name: `new-year-letter-share-kit/${rel.replace(/\\/g, '/')}`, data: fs.readFileSync(path.join(releaseDir, rel)) });
  }
  const zipPath = path.join(ROOT, 'dist', `new-year-letter-v${ver}-share-kit.zip`);
  createZip(entries, zipPath);
  const zipMb = (fs.statSync(zipPath).size / 1024 / 1024).toFixed(2);
  console.log(`Release 分享包目录: ${releaseDir}`);
  console.log(`Release 分享包 ZIP: ${zipPath} (${zipMb} MB, 含MP4=${mp4Copied})`);
  return { releaseDir, zipPath, customizerPath, defaultTplPath, mp4Copied };
}

import { fileURLToPath } from 'node:url';
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const cli = parseCliArgs();
  packageRelease({ mp4: typeof cli.mp4 === 'string' ? cli.mp4 : null })
    .catch(e => { console.error(e); process.exit(1); });
}
