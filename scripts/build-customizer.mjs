// 新岁来信 · 单文件纯前端定制器构建脚本
// 把正片引擎完整内嵌进定制器 HTML（作为预览 srcdoc 与导出母版），构建出的定制器本身也是单个离线 HTML，双击即用。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, buildHtmlString, parseCliArgs } from './build.mjs';

export async function buildCustomizer({ out = null } = {}) {
  const baseHtml = await buildHtmlString({ preset: null });
  // JSON 字符串内转义所有 <，杜绝内嵌 HTML 中的 </script> 提前闭合外层脚本
  const baseHtmlJson = JSON.stringify(baseHtml).replace(/</g, '\\u003c');
  let tpl = fs.readFileSync(path.join(ROOT, 'customizer', 'index.html'), 'utf8');
  if (!tpl.includes('/*__BASE_HTML_JSON__*/')) {
    throw new Error('customizer/index.html 缺少 /*__BASE_HTML_JSON__*/ 占位符');
  }
  const fontsCss = fs.readFileSync(path.join(ROOT, 'src', 'fonts.css'), 'utf8');
  tpl = tpl.replace('/*__FONTS_CSS__*/', () => fontsCss);
  tpl = tpl.replace('/*__BASE_HTML_JSON__*/', () => baseHtmlJson);
  const outPath = out
    ? path.resolve(out)
    : path.join(ROOT, 'dist', 'new-year-letter-customizer.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, tpl, 'utf8');
  const mb = (Buffer.byteLength(tpl, 'utf8') / 1024 / 1024).toFixed(2);
  console.log(`Built customizer: ${outPath} (${mb} MB)`);
  return outPath;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cli = parseCliArgs();
  buildCustomizer({ out: typeof cli.out === 'string' ? cli.out : null })
    .catch(e => { console.error(e); process.exit(1); });
}
