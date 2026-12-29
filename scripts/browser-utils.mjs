// 跨平台定位本机 Chrome / Edge 与 ffmpeg（无需写死路径；也可通过环境变量 CHROME_EXE / FFMPEG_EXE 指定）
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright-core';

export function findBrowserExecutable() {
  if (process.env.CHROME_EXE && fs.existsSync(process.env.CHROME_EXE)) return process.env.CHROME_EXE;
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch {}
  }
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser', 'msedge']) {
    const r = spawnSync(bin, ['--version'], { stdio: 'ignore' });
    if (!r.error && r.status === 0) return bin;
  }
  return undefined; // 交由 Playwright 默认浏览器处理
}

export async function launchGpuBrowser({ headless = true } = {}) {
  const executablePath = findBrowserExecutable();
  try {
    return await chromium.launch({
      executablePath,
      headless,
      args: [
        '--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist',
        '--enable-webgl', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required',
      ],
    });
  } catch (err) {
    throw new Error(`无法启动浏览器渲染环境。请安装 Chrome 或 Edge，或设置环境变量 CHROME_EXE 指向浏览器可执行文件。\n原始错误: ${err.message}`);
  }
}

export function findFfmpeg() {
  if (process.env.FFMPEG_EXE && fs.existsSync(process.env.FFMPEG_EXE)) return process.env.FFMPEG_EXE;
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (!r.error && r.status === 0) return 'ffmpeg';
  // 开发机本地 Python imageio-ffmpeg 兜底（存在才用）
  const localFallbacks = [
    process.env.USERPROFILE ? `${process.env.USERPROFILE}\\AppData\\Local\\Doubao\\User Data\\sandbox_runtime\\bases\\443d029cf52a32ab98529bf54f395ce1\\python\\Lib\\site-packages\\imageio_ffmpeg\\binaries\\ffmpeg-win-x86_64-v9.0.2.exe` : '',
  ].filter(Boolean);
  for (const p of localFallbacks) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('未找到 ffmpeg。导出 MP4 视频需要先安装 ffmpeg 并加入 PATH，或设置环境变量 FFMPEG_EXE。（网页与定制器功能不需要 ffmpeg）');
}
