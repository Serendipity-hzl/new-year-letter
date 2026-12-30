// 瑞雪朱门 · 雪兆丰年（新年年味专属背景：朱红宫墙 + 厚雪 + 琉璃覆雪门楼 + 哑光绢纱大红灯笼 + 水墨红梅 + 三层景深飞雪）
// 保留「背景随时间叙事变化」机制：雪夜封岁 -> 千灯映雪 -> 火树银花跨年高潮 -> 雪霁春信（梅瓣寄信）
import * as THREE from 'three';
import { STAGE_X, mulberry32 } from './pointclouds.js';

const GROUND_Y = 0.224;

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function softGlow(ctx, x, y, r, a, r0 = 255, g0 = 150, b0 = 70) {
  if (a <= 0.002) return;
  const maxR = Math.min(x, y, ctx.canvas.width - x, ctx.canvas.height - y) * 0.92;
  r = Math.min(r, maxR);
  if (r < 1) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  // 平滑钟形衰减，末端导数趋零，绝不在边界留下可见圆环
  g.addColorStop(0, `rgba(${r0},${g0},${b0},${a})`);
  g.addColorStop(0.15, `rgba(${r0},${g0},${b0},${a * 0.80})`);
  g.addColorStop(0.32, `rgba(${r0},${g0},${b0},${a * 0.46})`);
  g.addColorStop(0.52, `rgba(${r0},${g0},${b0},${a * 0.21})`);
  g.addColorStop(0.72, `rgba(${r0},${g0},${b0},${a * 0.075})`);
  g.addColorStop(0.88, `rgba(${r0},${g0},${b0},${a * 0.02})`);
  g.addColorStop(1, `rgba(${r0},${g0},${b0},0)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// 给画布表面添加细腻哑光颗粒（去塑料感的关键）
function addGrain(canvas, seed, amount = 8) {
  const ctx = canvas.getContext('2d');
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const r = mulberry32(seed);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 10) continue;
    const n = (r() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

// 厚雪盖顶：蓬松不规则的积雪（冷白天光顶面 -> 藕灰中腹 -> 朱红墙反光底缘，绝不画硬白描边）
function drawSnowCap(b, x0, yBase, w, thick, seed, curveUp = 0) {
  const r = mulberry32(seed);
  b.save();
  b.beginPath();
  const N = 40;
  const bumps = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const capShape = Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, t))), 0.32);
    bumps.push(Math.sin(t * 13.0 + seed) * 0.14 + Math.sin(t * 29.0 + seed * 1.7) * 0.07 + (r() - 0.5) * 0.08);
  }
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = x0 + t * w;
    const capShape = Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, t))), 0.32);
    const y = yBase - curveUp * Math.sin(Math.PI * t) - thick * capShape * (0.92 + bumps[i]);
    if (i === 0) b.moveTo(x, y); else b.lineTo(x, y);
  }
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    const x = x0 + t * w;
    const sag = Math.pow(Math.sin(Math.PI * t), 0.5) * thick * 0.26 * (0.75 + 0.25 * Math.sin(t * 23 + seed * 2.1) + bumps[N - i] * 0.5);
    b.lineTo(x, yBase + sag);
  }
  b.closePath();
  const g = b.createLinearGradient(0, yBase - thick * 1.15, 0, yBase + thick * 0.28);
  g.addColorStop(0, '#f6f3f0');
  g.addColorStop(0.38, '#ebe5e8');
  g.addColorStop(0.76, '#d3c2cb');
  g.addColorStop(1, '#b796a1');
  b.fillStyle = g;
  b.fill();
  b.restore();

  // 零星细小冰凌（极淡半透明，只在背光檐下偶见）
  const icN = Math.floor(w / Math.max(8, thick * 2.2));
  for (let i = 0; i < icN; i++) {
    if (r() > 0.28) continue;
    const x = x0 + (i + 0.5) / icN * w + (r() - 0.5) * 5;
    const ih = thick * (0.16 + r() * 0.26);
    b.fillStyle = 'rgba(235, 226, 232, 0.42)';
    b.beginPath();
    b.moveTo(x - 0.9, yBase + thick * 0.12); b.lineTo(x + 0.9, yBase + thick * 0.12); b.lineTo(x, yBase + thick * 0.12 + ih);
    b.closePath(); b.fill();
  }
}

// 金琉璃瓦屋顶（深琥珀琉璃瓦垄体积 + 檐口瓦当滴水 + 屋坡不规则残雪露出下部瓦垄，绝不画白圆饼）
function drawGoldRoofSnow(b, g, cx, yEave, w, h, lift, snowCover = 0.58, seed = 1) {
  const r = mulberry32(seed);
  const x0 = cx - w * 0.5, x1 = cx + w * 0.5;
  const yTop = yEave - h;
  const fly = w * 0.082;

  // 屋面主体轮廓
  const roofPath = (ctx) => {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.17, yTop);
    ctx.quadraticCurveTo(x0 + w * 0.11, yEave - h * 0.44, x0 - lift, yEave - fly);
    ctx.quadraticCurveTo(cx, yEave + h * 0.15, x1 + lift, yEave - fly);
    ctx.quadraticCurveTo(x1 - w * 0.11, yEave - h * 0.44, cx + w * 0.17, yTop);
    ctx.closePath();
  };

  b.save();
  roofPath(b);
  const rg = b.createLinearGradient(0, yTop, 0, yEave + h * 0.15);
  rg.addColorStop(0, '#3f2510');
  rg.addColorStop(0.35, '#6b4219');
  rg.addColorStop(0.78, '#946324');
  rg.addColorStop(1, '#573312');
  b.fillStyle = rg; b.fill();

  // 琉璃瓦垄（每条筒瓦是一根圆柱：暗沟 + 窄高光棱，近大远小向正脊收拢）
  b.clip();
  const nLines = Math.max(18, Math.round(w / 8.5));
  for (let i = 0; i <= nLines; i++) {
    const t = i / nLines;
    const xt = cx + (t - 0.5) * w * 0.32;
    const xb = cx + (t - 0.5) * w * 1.15;
    const qcx = (xt + xb) * 0.5, qcy = yEave - h * 0.28;
    b.strokeStyle = 'rgba(34, 16, 5, 0.42)';
    b.lineWidth = Math.max(1.0, w * 0.0038);
    b.beginPath(); b.moveTo(xt, yTop); b.quadraticCurveTo(qcx, qcy, xb, yEave + h * 0.15); b.stroke();
    b.strokeStyle = 'rgba(210, 158, 76, 0.14)';
    b.lineWidth = Math.max(0.8, w * 0.0024);
    b.beginPath(); b.moveTo(xt + 1.8, yTop); b.quadraticCurveTo(qcx + 1.8, qcy, xb + 1.8, yEave + h * 0.15); b.stroke();
  }
  // 屋面横向瓦当接缝（极淡）
  b.strokeStyle = 'rgba(40, 20, 8, 0.22)';
  b.lineWidth = 1;
  for (let k = 1; k < 5; k++) {
    const yy = yTop + (yEave - yTop) * (k / 5);
    b.beginPath(); b.moveTo(x0 - lift, yy); b.quadraticCurveTo(cx, yy + h * 0.12, x1 + lift, yy); b.stroke();
  }

  // 檐口一排琉璃瓦当圆片与滴水尖（故宫屋檐标志性的圆当尖水序列）
  const tileN = Math.max(16, Math.round(w / 10));
  for (let i = 0; i <= tileN; i++) {
    const t = i / tileN;
    // 沿底边二次贝塞尔求点
    const bx0 = x0 - lift, by0 = yEave - fly, bxc = cx, byc = yEave + h * 0.15, bx1 = x1 + lift, by1 = yEave - fly;
    const mt = 1 - t;
    const tx = mt * mt * bx0 + 2 * mt * t * bxc + t * t * bx1;
    const ty = mt * mt * by0 + 2 * mt * t * byc + t * t * by1;
    const rr = Math.max(1.4, w * 0.0042);
    b.fillStyle = '#7c5120';
    b.beginPath(); b.arc(tx, ty - rr * 0.3, rr, 0, Math.PI * 2); b.fill();
    b.fillStyle = 'rgba(232, 186, 96, 0.65)';
    b.beginPath(); b.arc(tx - rr * 0.2, ty - rr * 0.5, rr * 0.52, 0, Math.PI * 2); b.fill();
    // 三角形琉璃滴水
    b.fillStyle = '#5e3a16';
    b.beginPath();
    b.moveTo(tx - rr * 0.85, ty); b.lineTo(tx + rr * 0.85, ty); b.lineTo(tx, ty + rr * 1.7); b.closePath(); b.fill();
  }

  // 檐下背阴投影带
  b.fillStyle = 'rgba(24, 10, 8, 0.50)';
  b.beginPath();
  b.moveTo(x0 - lift, yEave - fly + 2);
  b.quadraticCurveTo(cx, yEave + h * 0.15 + 2, x1 + lift, yEave - fly + 2);
  b.lineTo(x1 + lift, yEave + h * 0.10);
  b.quadraticCurveTo(cx, yEave + h * 0.28, x0 - lift, yEave + h * 0.10);
  b.closePath(); b.fill();
  b.restore();

  // 正脊（深金琉璃脊筒 + 鸱吻剪影，去掉亮黄圆点）
  b.strokeStyle = '#4c2d12'; b.lineWidth = Math.max(2.2, h * 0.075); b.lineCap = 'round';
  b.beginPath(); b.moveTo(cx - w * 0.18, yTop); b.lineTo(cx + w * 0.18, yTop); b.stroke();
  b.strokeStyle = 'rgba(214, 166, 80, 0.55)'; b.lineWidth = Math.max(1, h * 0.022);
  b.beginPath(); b.moveTo(cx - w * 0.18, yTop - h * 0.025); b.lineTo(cx + w * 0.18, yTop - h * 0.025); b.stroke();
  b.fillStyle = '#4c2d12';
  for (const sgn of [-1, 1]) {
    const ox = cx + sgn * w * 0.18;
    b.beginPath();
    b.moveTo(ox - sgn * h * 0.03, yTop + h * 0.02);
    b.quadraticCurveTo(ox + sgn * h * 0.11, yTop - h * 0.14, ox + sgn * h * 0.04, yTop - h * 0.17);
    b.quadraticCurveTo(ox - sgn * h * 0.05, yTop - h * 0.09, ox - sgn * h * 0.05, yTop + h * 0.02);
    b.closePath(); b.fill();
  }

  // 屋顶覆雪：上脊厚雪 + 沿屋坡向下不规则融雪边界（有雪舌下探、有瓦垄露出，绝不是标准椭圆饼！）
  b.save();
  roofPath(b);
  b.clip();
  b.beginPath();
  b.moveTo(cx - w * 0.2, yTop - 6);
  b.lineTo(cx + w * 0.2, yTop - 6);
  b.lineTo(x1 + lift + 4, yEave + h * 0.2);
  const steps = 36;
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    // 融雪边界是一条自左向右微弯的弧线，叠加多个频率的起伏形成雪舌
    const bx = (x0 - lift) + (x1 - x0 + lift * 2) * t;
    const curveBase = yEave - h * (1.0 - snowCover) - Math.sin(Math.PI * t) * h * 0.17 + (0.5 - t) * 0 ;
    // 注意底部曲线与屋坡弧度贴合：中低两端高，模拟屋坡弧形积雪线
    const arch = yEave - h * (1.0 - snowCover) - Math.sin(Math.PI * t) * h * 0.14 + h * 0.04 * Math.cos(Math.PI * (t - 0.5));
    const wob = h * (0.06 * Math.sin(t * 23 + seed) + 0.035 * Math.sin(t * 53 + seed * 3) + 0.03 * (r() - 0.5));
    b.lineTo(bx, arch + wob);
  }
  b.lineTo(x0 - lift - 4, yEave + h * 0.2);
  b.closePath();
  // 先画一层雪下厚度暗边（模拟积雪隆起厚度投在瓦上的窄影）
  b.save();
  b.shadowColor = 'rgba(32, 16, 8, 0.55)';
  b.shadowBlur = 5;
  b.shadowOffsetY = 3.5;
  b.fillStyle = '#cbb8c2';
  b.fill();
  b.restore();
  const sg = b.createLinearGradient(0, yTop - thickSafe(h), 0, yEave - h * (1 - snowCover) + h * 0.2);
  sg.addColorStop(0, '#f5f2f0');
  sg.addColorStop(0.55, '#e8e0e4');
  sg.addColorStop(0.88, '#cdbac4');
  sg.addColorStop(1, '#ad8f9b');
  b.fillStyle = sg; b.fill();
  b.restore();

  // 屋脊顶厚雪小帽
  drawSnowCap(b, cx - w * 0.19, yTop + h * 0.02, w * 0.38, Math.max(2, h * 0.10), seed + 7, 1.5);

  // 暗哑金檐线（不发光刺眼，只一线温润琉璃光）
  g.strokeStyle = 'rgba(226, 162, 74, 0.34)';
  g.lineWidth = Math.max(0.8, w * 0.0028);
  g.beginPath();
  g.moveTo(x0 - lift, yEave - fly);
  g.quadraticCurveTo(cx, yEave + h * 0.15, x1 + lift, yEave - fly);
  g.stroke();
}
function thickSafe(v) { return Math.max(4, v * 0.2); }

// 朱红柱身（圆柱哑光朱漆 + 雀替木雕 + 青白石鼓柱础覆薄雪）
function drawRedPillar(b, cx, yBase, h, w, shade = 1.0) {
  const g = b.createLinearGradient(cx - w * 0.5, 0, cx + w * 0.5, 0);
  g.addColorStop(0, '#4a0b0f');
  g.addColorStop(0.26, '#8e1717');
  g.addColorStop(0.44, '#b3221d');
  g.addColorStop(0.68, '#96191a');
  g.addColorStop(1, '#4d0b10');
  b.fillStyle = g;
  b.fillRect(cx - w * 0.5, yBase - h, w, h);

  // 柱顶雀替（两侧木雕小托，青绿描金暗纹）
  if (w >= 4) {
    b.fillStyle = '#1c403b';
    const qh = Math.max(2, h * 0.10), qw = w * 1.05;
    for (const sgn of [-1, 1]) {
      b.beginPath();
      b.moveTo(cx + sgn * w * 0.35, yBase - h);
      b.lineTo(cx + sgn * (w * 0.5 + qw), yBase - h);
      b.lineTo(cx + sgn * (w * 0.5 + qw), yBase - h + qh * 0.45);
      b.quadraticCurveTo(cx + sgn * w * 0.65, yBase - h + qh * 0.55, cx + sgn * w * 0.5, yBase - h + qh);
      b.closePath(); b.fill();
    }
    b.strokeStyle = 'rgba(206, 160, 74, 0.45)'; b.lineWidth = Math.max(0.6, w * 0.06);
    b.beginPath(); b.moveTo(cx - w * 0.5 - qw, yBase - h + 1); b.lineTo(cx + w * 0.5 + qw, yBase - h + 1); b.stroke();
  }

  // 青白石鼓柱础（鼓形圆石墩，不是白方块）
  const bw = w * 1.32, bh = Math.max(2.5, h * 0.045);
  const sg = b.createLinearGradient(cx - bw * 0.5, 0, cx + bw * 0.5, 0);
  sg.addColorStop(0, '#4a444e'); sg.addColorStop(0.4, '#8a828c'); sg.addColorStop(1, '#3e3842');
  b.fillStyle = sg;
  b.beginPath();
  b.moveTo(cx - w * 0.52, yBase - bh);
  b.quadraticCurveTo(cx - bw * 0.58, yBase - bh * 0.5, cx - bw * 0.5, yBase);
  b.lineTo(cx + bw * 0.5, yBase);
  b.quadraticCurveTo(cx + bw * 0.58, yBase - bh * 0.5, cx + w * 0.52, yBase - bh);
  b.closePath(); b.fill();
}

// 宫廷瓜棱绢纱大红灯笼：内部烛火透纱、五道瓜棱柔沟、细竹篾与绢丝经纬、描金团纹、青铜绿琉璃伞盖、鎏金连珠铜箍、盘长结与白玉珠多缕流苏
function makePalaceLanternPair(seed = 1, withTassel = true) {
  const W = 512, H = 700;
  const [bC, b] = makeCanvas(W, H);
  const [gC, g] = makeCanvas(W, H);
  const r = mulberry32(seed);
  const cx = 256, cy = 286, rx = 88, ry = 98;

  // 挂绳（深褐丝绳 + 顶端金属小钩）
  b.strokeStyle = '#2c1610'; b.lineWidth = 4.5;
  b.beginPath(); b.moveTo(cx, 0); b.lineTo(cx, cy - ry - 38); b.stroke();
  b.strokeStyle = 'rgba(146, 102, 52, 0.55)'; b.lineWidth = 1.2;
  b.beginPath(); b.moveTo(cx - 1, 0); b.lineTo(cx - 1, cy - ry - 38); b.stroke();

  const pathLantern = (ctx) => {
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.55, cy - ry);
    ctx.bezierCurveTo(cx - rx * 1.20, cy - ry * 0.90, cx - rx * 1.12, cy + ry * 0.86, cx - rx * 0.53, cy + ry);
    ctx.quadraticCurveTo(cx, cy + ry * 1.05, cx + rx * 0.53, cy + ry);
    ctx.bezierCurveTo(cx + rx * 1.12, cy + ry * 0.86, cx + rx * 1.20, cy - ry * 0.90, cx + rx * 0.55, cy - ry);
    ctx.closePath();
  };

  // 柔和外部暖红光晕（收敛、不越界、无硬环）
  softGlow(g, cx, cy + 8, rx * 1.65, 0.11, 255, 62, 24);
  softGlow(g, cx, cy + 10, rx * 1.18, 0.18, 255, 104, 40);

  // ===== 灯身本体 =====
  pathLantern(b);
  b.save();
  b.clip();

  // 1) 透纱底色：烛火暖橘金在中腹大面积柔透 -> 朱红 -> 上下收口深绛（不是圆饼高光）
  const lg = b.createRadialGradient(cx, cy + ry * 0.05, rx * 0.08, cx, cy, rx * 1.18);
  lg.addColorStop(0, '#f6983c');
  lg.addColorStop(0.34, '#e54b1e');
  lg.addColorStop(0.66, '#cc1c17');
  lg.addColorStop(0.90, '#981013');
  lg.addColorStop(1, '#680a10');
  b.fillStyle = lg;
  b.fillRect(0, 0, W, H);

  // 上下口箍遮挡形成的纵向暗角（真实灯笼上下最暗、中腹透亮）
  const vg = b.createLinearGradient(0, cy - ry, 0, cy + ry);
  vg.addColorStop(0, 'rgba(72, 6, 12, 0.62)');
  vg.addColorStop(0.18, 'rgba(72, 6, 12, 0.20)');
  vg.addColorStop(0.46, 'rgba(255, 150, 60, 0.06)');
  vg.addColorStop(0.80, 'rgba(72, 6, 12, 0.24)');
  vg.addColorStop(1, 'rgba(58, 4, 10, 0.66)');
  b.fillStyle = vg;
  b.fillRect(0, 0, W, H);

  // 2) 五道瓜棱柔沟与瓣面柔亮（用 blur 柔化，做出圆润分瓣体积）
  b.save();
  b.filter = 'blur(5px)';
  for (let k = -2; k <= 2; k++) {
    const gx = cx + k * rx * 0.40;
    b.strokeStyle = 'rgba(255, 154, 72, 0.17)';
    b.lineWidth = 16;
    b.beginPath(); b.moveTo(gx, cy - ry); b.quadraticCurveTo(cx + (gx - cx) * 1.62, cy, gx, cy + ry); b.stroke();
    const dx = gx + rx * 0.20;
    b.strokeStyle = 'rgba(96, 8, 14, 0.32)';
    b.lineWidth = 8;
    b.beginPath(); b.moveTo(dx, cy - ry); b.quadraticCurveTo(cx + (dx - cx) * 1.58, cy, dx, cy + ry); b.stroke();
  }
  b.restore();

  // 3) 细密竹篾（22 根，深浅随透光位置变化，中间透纱处骨影更清晰）
  for (let i = -11; i <= 11; i++) {
    const t = i / 11;
    const sx = cx + t * rx * 0.55;
    const mx = cx + t * rx * 1.08;
    const centerWeight = 1 - Math.abs(t) * 0.55;
    b.strokeStyle = `rgba(92, 10, 14, ${(0.20 * centerWeight + 0.06).toFixed(3)})`;
    b.lineWidth = 1.15;
    b.beginPath(); b.moveTo(sx, cy - ry); b.quadraticCurveTo(mx, cy, sx, cy + ry); b.stroke();
  }

  // 4) 绢纱经纬编织纹（极细横竖纱线，近看有织物肌理，远看不显脏）
  b.strokeStyle = 'rgba(255, 206, 150, 0.038)';
  b.lineWidth = 0.8;
  for (let yy = cy - ry; yy < cy + ry; yy += 3) {
    b.beginPath(); b.moveTo(cx - rx * 1.3, yy); b.lineTo(cx + rx * 1.3, yy); b.stroke();
  }
  b.strokeStyle = 'rgba(80, 8, 12, 0.035)';
  for (let xx = cx - rx * 1.2; xx < cx + rx * 1.2; xx += 3) {
    b.beginPath(); b.moveTo(xx, cy - ry); b.lineTo(xx, cy + ry); b.stroke();
  }

  // 5) 灯腹描金「春」字团纹（金粉印纱质感，柔淡不抢戏）与双环如意细金圈
  b.save();
  b.strokeStyle = 'rgba(248, 198, 112, 0.17)';
  b.lineWidth = 1.6;
  b.beginPath(); b.ellipse(cx, cy + ry * 0.04, rx * 0.44, ry * 0.40, 0, 0, Math.PI * 2); b.stroke();
  b.strokeStyle = 'rgba(248, 198, 112, 0.10)';
  b.lineWidth = 1.1;
  b.beginPath(); b.ellipse(cx, cy + ry * 0.04, rx * 0.49, ry * 0.45, 0, 0, Math.PI * 2); b.stroke();
  b.font = 'bold 62px "KaiTi", "STKaiti", "SimSun", serif';
  b.textAlign = 'center'; b.textBaseline = 'middle';
  b.fillStyle = 'rgba(252, 210, 122, 0.34)';
  b.fillText('春', cx, cy + ry * 0.06);
  b.restore();

  // 两侧轮廓柔暗收边（增强球体体积，不像平片）
  b.save();
  b.filter = 'blur(7px)';
  b.strokeStyle = 'rgba(66, 4, 10, 0.42)';
  b.lineWidth = 18;
  pathLantern(b); b.stroke();
  b.restore();
  b.restore();

  // ===== 鎏金连珠铜箍（金属多段渐变 + 连珠金点 + 回纹刻线） =====
  const metalGrad = (x0, x1) => {
    const mg = b.createLinearGradient(x0, 0, x1, 0);
    mg.addColorStop(0, '#2c190b');
    mg.addColorStop(0.18, '#6e481c');
    mg.addColorStop(0.38, '#c99a4b');
    mg.addColorStop(0.50, '#e8c372');
    mg.addColorStop(0.66, '#a67630');
    mg.addColorStop(0.86, '#4e3012');
    mg.addColorStop(1, '#241409');
    return mg;
  };
  const drawCollar = (y, w, h, isTop) => {
    b.fillStyle = metalGrad(cx - w * 0.5, cx + w * 0.5);
    b.fillRect(cx - w * 0.5, y, w, h);
    // 上下细暗线与高光棱
    b.fillStyle = 'rgba(26, 13, 6, 0.8)';
    b.fillRect(cx - w * 0.5, isTop ? y : y + h - 2, w, 2);
    b.fillStyle = 'rgba(246, 210, 126, 0.55)';
    b.fillRect(cx - w * 0.5, isTop ? y + h - 2.5 : y + 1.2, w, 1.6);
    // 连珠纹（一排小金珠点）
    const beadN = Math.floor(w / 7);
    for (let i = 0; i <= beadN; i++) {
      const bx = cx - w * 0.5 + (i / beadN) * w;
      b.fillStyle = 'rgba(255, 226, 148, 0.62)';
      b.beginPath(); b.arc(bx, y + h * 0.48, 1.15, 0, Math.PI * 2); b.fill();
      b.fillStyle = 'rgba(40, 20, 8, 0.5)';
      b.beginPath(); b.arc(bx, y + h * 0.48 + 1.4, 1.0, 0, Math.PI * 2); b.fill();
    }
    // 木底托深色薄沿
    if (!isTop) {
      b.fillStyle = '#2b1510';
      b.fillRect(cx - w * 0.46, y + h, w * 0.92, 5);
    }
  };

  // ===== 顶部青铜绿琉璃伞盖 + 金葫芦顶珠 + 薄雪 =====
  const topCollarY = cy - ry - 14;
  drawCollar(topCollarY, rx * 1.13, 14, true);
  // 伞盖（深孔雀绿釉渐变梯形小攒尖盖，故宫宫灯标志性色彩层次）
  const uy0 = topCollarY - 22, uy1 = topCollarY;
  const uw0 = rx * 0.40, uw1 = rx * 0.70;
  const ug = b.createLinearGradient(cx - uw1, 0, cx + uw1, 0);
  ug.addColorStop(0, '#0d2826');
  ug.addColorStop(0.34, '#1e524b');
  ug.addColorStop(0.48, '#377f73');
  ug.addColorStop(0.68, '#1a4a43');
  ug.addColorStop(1, '#0b2321');
  b.fillStyle = ug;
  b.beginPath();
  b.moveTo(cx - uw0, uy0);
  b.quadraticCurveTo(cx - uw1 * 0.8, uy1 - 4, cx - uw1, uy1 + 1);
  b.lineTo(cx + uw1, uy1 + 1);
  b.quadraticCurveTo(cx + uw1 * 0.8, uy1 - 4, cx + uw0, uy0);
  b.closePath(); b.fill();
  // 伞盖檐口细金线
  b.strokeStyle = 'rgba(218, 176, 92, 0.72)'; b.lineWidth = 1.6;
  b.beginPath(); b.moveTo(cx - uw1, uy1 + 0.5); b.lineTo(cx + uw1, uy1 + 0.5); b.stroke();
  // 伞盖上薄雪（只覆上脊一点，不规则）
  drawSnowCap(b, cx - uw0 * 1.1, uy0 + 7, uw0 * 2.2, 6.5, seed + 31, 2);

  // 金葫芦顶珠
  const beadY = uy0 - 7;
  b.fillStyle = metalGrad(cx - 7, cx + 7);
  b.beginPath(); b.arc(cx, beadY + 3, 6.5, 0, Math.PI * 2); b.fill();
  b.beginPath(); b.arc(cx, beadY - 4, 4.4, 0, Math.PI * 2); b.fill();
  b.fillStyle = 'rgba(255, 240, 186, 0.75)';
  b.beginPath(); b.arc(cx - 2.2, beadY + 1.5, 1.8, 0, Math.PI * 2); b.fill();

  // ===== 底部鎏金铜箍与流苏（金盘长结 -> 白玉珠 -> 金丝束颈 -> 多缕深浅丝穗） =====
  drawCollar(cy + ry - 3, rx * 1.06, 13, false);
  if (withTassel) {
    let ty = cy + ry + 11;
    // 盘长结（金色双层菱结）
    b.save();
    b.strokeStyle = '#c9963f'; b.lineWidth = 2.6;
    b.beginPath();
    b.moveTo(cx, ty); b.lineTo(cx + 10, ty + 10); b.lineTo(cx, ty + 20); b.lineTo(cx - 10, ty + 10); b.closePath(); b.stroke();
    b.strokeStyle = '#f0c96e'; b.lineWidth = 1.3;
    b.beginPath();
    b.moveTo(cx, ty + 3.5); b.lineTo(cx + 6.5, ty + 10); b.lineTo(cx, ty + 16.5); b.lineTo(cx - 6.5, ty + 10); b.closePath(); b.stroke();
    b.restore();
    ty += 22;
    // 温润白玉/羊脂珠（柔和高光、玉质暖白不透荧光）
    const jg = b.createRadialGradient(cx - 2.5, ty + 4, 0.8, cx, ty + 7, 8.5);
    jg.addColorStop(0, '#fbf4e2'); jg.addColorStop(0.55, '#dccbaa'); jg.addColorStop(1, '#8a7656');
    b.fillStyle = jg;
    b.beginPath(); b.arc(cx, ty + 7, 7.6, 0, Math.PI * 2); b.fill();
    ty += 16;
    // 金丝缠穗颈
    b.fillStyle = '#a61b19';
    b.fillRect(cx - 5.5, ty, 11, 12);
    b.strokeStyle = '#d8a84e'; b.lineWidth = 1.4;
    for (let k = 0; k < 4; k++) {
      b.beginPath(); b.moveTo(cx - 5.8, ty + 2 + k * 2.8); b.lineTo(cx + 5.8, ty + 2.8 + k * 2.8); b.stroke();
    }
    ty += 12;
    // 多缕丝线流苏（三层深浅红，末端自然参差微散，绝无整片塑料锥感）
    const y0 = ty;
    for (let i = 0; i < 58; i++) {
      const t = (i / 57 - 0.5) * 2;
      const spread = t * (15 + r() * 7) + (r() - 0.5) * 3;
      const len = 52 + r() * 22 - Math.abs(t) * 12;
      const shade = i % 3;
      b.strokeStyle = shade === 0 ? 'rgba(148, 20, 20, 0.88)' : shade === 1 ? 'rgba(198, 32, 28, 0.86)' : 'rgba(232, 56, 42, 0.78)';
      b.lineWidth = 1.15 + r() * 0.4;
      b.beginPath();
      b.moveTo(cx + t * 4.5, y0);
      b.quadraticCurveTo(cx + spread * 0.45, y0 + len * 0.55, cx + spread, y0 + len);
      b.stroke();
    }
  }

  // glow 层：灯笼半透发光（均匀柔和的烛火透纱，边缘暗，不在外部形成亮圈）
  pathLantern(g);
  g.save();
  g.clip();
  const gg = g.createRadialGradient(cx, cy + ry * 0.04, rx * 0.1, cx, cy, rx * 1.05);
  gg.addColorStop(0, 'rgba(255, 152, 62, 0.46)');
  gg.addColorStop(0.5, 'rgba(255, 82, 30, 0.24)');
  gg.addColorStop(0.88, 'rgba(220, 36, 16, 0.07)');
  gg.addColorStop(1, 'rgba(200, 24, 12, 0.0)');
  g.fillStyle = gg; g.fillRect(0, 0, W, H);
  g.restore();

  addGrain(bC, seed + 99, 11);
  return { bC, gC };
}

// 朱红宫墙长廊（正朱砂红墙 + 琉璃瓦当檐口 + 厚雪帽 + 雪帽上一座座攒尖小宫灯 + 墙根雪堆）
// 雪帽上的攒尖小宫灯（深木细柱 + 温润绢纱微光 + 攒尖覆雪顶，光晕柔和收敛）
function drawWallLanternPost(b, g, x, ySnowTop, s) {
  const postH = s * 3.1;
  b.fillStyle = '#381b13';
  b.fillRect(x - s * 0.75, ySnowTop - s * 0.7, s * 1.5, s * 0.8);
  b.fillStyle = '#4a2118';
  b.fillRect(x - s * 0.34, ySnowTop - postH, s * 0.68, postH - s * 0.7);

  const ly0 = ySnowTop - postH - s * 2.2, ly1 = ySnowTop - postH;
  b.beginPath();
  b.moveTo(x - s * 0.92, ly0);
  b.lineTo(x + s * 0.92, ly0);
  b.lineTo(x + s * 1.06, ly1);
  b.lineTo(x - s * 1.06, ly1);
  b.closePath();
  const lg = b.createRadialGradient(x, (ly0 + ly1) * 0.5, 0.3, x, (ly0 + ly1) * 0.5, s * 1.5);
  lg.addColorStop(0, '#f0b264');
  lg.addColorStop(0.45, '#d45826');
  lg.addColorStop(1, '#7e1614');
  b.fillStyle = lg; b.fill();
  b.strokeStyle = '#3d1110'; b.lineWidth = Math.max(0.7, s * 0.16);
  b.beginPath();
  b.moveTo(x - s * 0.36, ly0); b.lineTo(x - s * 0.42, ly1);
  b.moveTo(x + s * 0.36, ly0); b.lineTo(x + s * 0.42, ly1);
  b.stroke();

  b.fillStyle = '#2c1610';
  b.beginPath();
  b.moveTo(x - s * 1.32, ly0);
  b.quadraticCurveTo(x, ly0 - s * 0.4, x, ly0 - s * 1.25);
  b.quadraticCurveTo(x, ly0 - s * 0.4, x + s * 1.32, ly0);
  b.closePath(); b.fill();
  b.fillStyle = '#eee8e8';
  b.beginPath();
  b.moveTo(x - s * 0.72, ly0 - s * 0.42);
  b.quadraticCurveTo(x - s * 0.12, ly0 - s * 1.42, x, ly0 - s * 1.40);
  b.quadraticCurveTo(x + s * 0.12, ly0 - s * 1.42, x + s * 0.72, ly0 - s * 0.42);
  b.closePath(); b.fill();
  softGlow(g, x, (ly0 + ly1) * 0.5, s * 2.1, 0.15, 255, 124, 44);
}

// 墙面风化斑驳、雨水竖痕、若隐若现错缝砖（消除平涂红塑料板）
function wallPatina(b, pNearBottom, pNearTop, pFarBottom, pFarTop, seed) {
  const r = mulberry32(seed);
  const W = b.canvas.width, H = b.canvas.height;
  const yT = (t) => pNearTop[1] + (pFarTop[1] - pNearTop[1]) * t;
  const yB = (t) => pNearBottom[1] + (pFarBottom[1] - pNearBottom[1]) * t;
  const x0 = Math.min(pNearBottom[0], pFarBottom[0]) - 20;
  const x1 = Math.max(pNearBottom[0], pFarBottom[0]) + 20;

  for (let i = 0; i < 130; i++) {
    const t = r();
    const x = x0 + (x1 - x0) * t;
    const yt = yT(t), yb = yB(t);
    const y = yt + (yb - yt) * r();
    const rad = (yb - yt) * (0.10 + r() * 0.32) + 6;
    const dark = r() < 0.56;
    const a = 0.03 + r() * 0.055;
    const g = b.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, dark ? `rgba(50, 8, 12, ${a})` : `rgba(224, 136, 110, ${a * 0.75})`);
    g.addColorStop(0.55, dark ? `rgba(50, 8, 12, ${a * 0.4})` : `rgba(224, 136, 110, ${a * 0.3})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = g;
    b.beginPath(); b.arc(x, y, rad, 0, Math.PI * 2); b.fill();
  }
  // 雨水冲刷竖痕（从檐口往下淡去）
  for (let i = 0; i < 95; i++) {
    const t = r();
    const x = x0 + (x1 - x0) * t;
    const yt = yT(t), yb = yB(t);
    const len = (yb - yt) * (0.22 + r() * 0.68);
    const w = 1.2 + r() * 4.5;
    const lg = b.createLinearGradient(0, yt, 0, yt + len);
    lg.addColorStop(0, 'rgba(42, 7, 10, 0.08)');
    lg.addColorStop(1, 'rgba(42, 7, 10, 0)');
    b.fillStyle = lg;
    b.fillRect(x, yt, w, len);
  }
  // 灰浆遮盖下的若隐若现错缝砖（不规则断续、极低对比）
  const wallH = Math.max(24, yB(0) - yT(0));
  const bh = Math.max(4, wallH * 0.048), bw = bh * 2.9;
  for (let yy = yT(0.5) + bh; yy < H; yy += bh) {
    const row = Math.round(yy / bh);
    for (let xx = (row % 2) * bw * 0.5; xx < W; xx += bw) {
      if (r() < 0.56) continue;
      const a = 0.016 + r() * 0.028;
      b.fillStyle = r() < 0.5 ? `rgba(56,10,12,${a.toFixed(3)})` : `rgba(228,140,118,${a.toFixed(3)})`;
      b.fillRect(xx, yy, bw * (0.8 + r() * 0.14), bh * 0.88);
    }
  }
}

// 女儿墙垛口（城墙/城台顶小方垛 + 每座垛顶小方雪帽，皇家城墙标志性剪影）
function drawCrenels(b, x0, y0, x1, y1, hNear, count, seed) {
  const r = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    const ch = Math.max(2.5, hNear * (1.0 - t * 0.48));
    const cw = ch * 1.25;
    const cg = b.createLinearGradient(x - cw * 0.5, 0, x + cw * 0.5, 0);
    cg.addColorStop(0, '#a1201b'); cg.addColorStop(1, '#6c1012');
    b.fillStyle = cg;
    b.fillRect(x - cw * 0.5, y - ch, cw, ch + 1);
    b.fillStyle = '#efe9ea';
    b.fillRect(x - cw * 0.56, y - ch - ch * 0.22, cw * 1.12, ch * 0.28);
  }
}

// 步步锦纸窗（b 画深木棂格与宣纸透光底，g 画羽化柔光晕；绝不画实心橙方块）
function drawLatticeWindow(b, g, wx, wy, ww, wh, lit, r) {
  // 窗洞深槽与木框
  b.fillStyle = '#2a080a';
  b.fillRect(wx - 1.6, wy - 1.6, ww + 3.2, wh + 3.2);
  if (lit) {
    // 宣纸透出的暖烛光底色（上稍亮下稍暗，中心一团柔暖）
    const pg = b.createRadialGradient(wx + ww * 0.5, wy + wh * 0.42, ww * 0.06, wx + ww * 0.5, wy + wh * 0.5, ww * 0.95);
    pg.addColorStop(0, '#d88a40');
    pg.addColorStop(0.6, '#9e4e22');
    pg.addColorStop(1, '#5a2212');
    b.fillStyle = pg;
    b.fillRect(wx, wy, ww, wh);
    // 发光层：柔和大光晕 + 窗内椭圆透光（边缘羽化，绝不硬切）
    const gx = wx + ww * 0.5, gy = wy + wh * 0.5;
    const rr = Math.max(ww, wh) * 1.15;
    const gl = g.createRadialGradient(gx, gy, ww * 0.1, gx, gy, rr);
    gl.addColorStop(0, 'rgba(246, 156, 66, 0.42)');
    gl.addColorStop(0.42, 'rgba(230, 120, 46, 0.20)');
    gl.addColorStop(0.75, 'rgba(210, 92, 34, 0.05)');
    gl.addColorStop(1, 'rgba(200, 80, 30, 0)');
    g.save();
    g.translate(gx, gy); g.scale(ww / (2 * rr), wh / (2 * rr) * 1.1); g.translate(-gx, -gy);
    g.fillStyle = gl;
    g.beginPath(); g.arc(gx, gy, rr, 0, Math.PI * 2); g.fill();
    g.restore();
  } else {
    b.fillStyle = '#3c1211';
    b.fillRect(wx, wy, ww, wh);
  }
  // 步步锦棂格（外框 + 内部交错横竖短棂，传统窗格纹样）
  b.strokeStyle = '#3a0d0c';
  b.lineWidth = Math.max(1.0, ww * 0.055);
  b.strokeRect(wx, wy, ww, wh);
  b.lineWidth = Math.max(0.7, ww * 0.035);
  const cols = Math.max(3, Math.round(ww / Math.max(4, wh / 7)));
  const rows = Math.max(5, Math.round(wh / Math.max(4, ww / 3.2)));
  const cw = ww / cols, rh = wh / rows;
  b.beginPath();
  for (let c = 1; c < cols; c++) {
    const x = wx + c * cw;
    const off = (c % 2) * rh * 0.5;
    for (let rr2 = 0; rr2 < rows; rr2++) {
      const yA = wy + rr2 * rh + off;
      if (yA + rh * 0.72 < wy + wh) {
        b.moveTo(x, yA); b.lineTo(x, Math.min(wy + wh, yA + rh * 0.72));
      }
    }
  }
  for (let rr2 = 1; rr2 < rows; rr2++) {
    const y = wy + rr2 * rh;
    const seg = (rr2 % 2 === 0) ? [0, 1, 2] : [1, 3];
    for (const c of seg) {
      if (c * cw < ww - 0.5 && (c + 1) * cw <= ww + 0.5) {
        b.moveTo(wx + c * cw, y); b.lineTo(wx + Math.min(ww, (c + 1) * cw), y);
      }
    }
  }
  // 下部裙板（实心朱漆木板带描金线）
  b.fillStyle = '#6e1414';
  b.fillRect(wx, wy + wh * 0.84, ww, wh * 0.16);
}

function drawRedWallSegment(b, g, pNearBottom, pNearTop, pFarBottom, pFarTop, opts = {}) {
  const W = b.canvas.width, H = b.canvas.height;
  const seed = opts.seed || Math.round(pNearTop[0] + pNearTop[1] * 3);
  const r = mulberry32(seed);

  // ===== 墙体本体：哑光朱砂（顶微受天光、中沉稳朱红、底映雪暖光） =====
  b.save();
  b.beginPath();
  b.moveTo(pNearBottom[0], pNearBottom[1]);
  b.lineTo(pNearTop[0], pNearTop[1]);
  b.lineTo(pFarTop[0], pFarTop[1]);
  b.lineTo(pFarBottom[0], pFarBottom[1]);
  b.closePath();
  const topY = Math.min(pNearTop[1], pFarTop[1]);
  const botY = Math.max(pNearBottom[1], pFarBottom[1]);
  const wg = b.createLinearGradient(0, topY, 0, botY);
  wg.addColorStop(0, '#9e1b18');
  wg.addColorStop(0.28, '#971816');
  wg.addColorStop(0.74, '#841315');
  wg.addColorStop(0.93, '#7c1618');
  wg.addColorStop(1, '#9e3a36');
  b.fillStyle = wg; b.fill();
  b.clip();
  wallPatina(b, pNearBottom, pNearTop, pFarBottom, pFarTop, seed + 17);
  b.restore();

  // ===== 琉璃筒瓦墙檐（深琥珀金瓦垄小斜坡 + 筒瓦纹理 + 瓦当滴水 + 檐下红墙投影） =====
  const capH = Math.max(3, Math.abs(pNearBottom[1] - pNearTop[1]) * 0.072);
  // 檐下投在红墙上的柔和阴影（立体感关键！）
  b.save();
  b.beginPath();
  b.moveTo(pNearTop[0], pNearTop[1] + capH * 0.55);
  b.lineTo(pFarTop[0], pFarTop[1] + capH * 0.55);
  b.lineTo(pFarTop[0], pFarTop[1] + capH * 2.3);
  b.lineTo(pNearTop[0], pNearTop[1] + capH * 2.3);
  b.closePath();
  const es = b.createLinearGradient(0, topY + capH * 0.5, 0, topY + capH * 2.3);
  es.addColorStop(0, 'rgba(28, 4, 8, 0.46)');
  es.addColorStop(1, 'rgba(28, 4, 8, 0)');
  b.fillStyle = es; b.fill();
  b.restore();

  // 瓦檐斜坡面
  b.save();
  b.beginPath();
  b.moveTo(pNearTop[0], pNearTop[1] - capH * 0.15);
  b.lineTo(pFarTop[0], pFarTop[1] - capH * 0.15);
  b.lineTo(pFarTop[0], pFarTop[1] + capH * 0.65);
  b.lineTo(pNearTop[0], pNearTop[1] + capH * 0.65);
  b.closePath();
  const eg = b.createLinearGradient(0, topY - capH * 0.2, 0, topY + capH * 0.7);
  eg.addColorStop(0, '#5a3715');
  eg.addColorStop(0.5, '#8e5d25');
  eg.addColorStop(1, '#4a2b10');
  b.fillStyle = eg; b.fill();
  b.clip();
  // 筒瓦小竖条（沿墙近密远疏视觉：按近大远小间距）
  const toothN = Math.max(30, Math.round(Math.abs(pNearTop[0] - pFarTop[0]) / 8));
  for (let i = 0; i <= toothN; i++) {
    const tt = i / toothN;
    const tx = pNearTop[0] + (pFarTop[0] - pNearTop[0]) * tt;
    const ty = pNearTop[1] + (pFarTop[1] - pNearTop[1]) * tt;
    b.strokeStyle = 'rgba(34, 16, 5, 0.48)';
    b.lineWidth = Math.max(0.8, capH * 0.12);
    b.beginPath(); b.moveTo(tx, ty - capH * 0.2); b.lineTo(tx, ty + capH * 0.7); b.stroke();
    b.strokeStyle = 'rgba(232, 182, 92, 0.30)';
    b.lineWidth = Math.max(0.6, capH * 0.08);
    b.beginPath(); b.moveTo(tx + capH * 0.18, ty - capH * 0.2); b.lineTo(tx + capH * 0.18, ty + capH * 0.7); b.stroke();
    // 瓦当圆片（带一点金高光，不是黑圆点）
    const tr = Math.max(0.8, capH * (0.22 * (1 - tt) + 0.13));
    b.fillStyle = '#6e471c';
    b.beginPath(); b.arc(tx, ty + capH * 0.62, tr, 0, Math.PI * 2); b.fill();
    b.fillStyle = 'rgba(226, 178, 92, 0.55)';
    b.beginPath(); b.arc(tx - tr * 0.2, ty + capH * 0.62 - tr * 0.2, tr * 0.5, 0, Math.PI * 2); b.fill();
  }
  b.restore();

  // ===== 墙帽厚雪（不规则雪舌与融雪缺口微露金瓦，底缘无锯齿函数、无白描边） =====
  b.save();
  b.beginPath();
  const steps = 64;
  const nearThick = Math.abs(pNearBottom[1] - pNearTop[1]) * 0.13 + 3;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = pNearTop[0] + (pFarTop[0] - pNearTop[0]) * t;
    const yTopLine = pNearTop[1] + (pFarTop[1] - pNearTop[1]) * t;
    const localThick = nearThick * (1 - t) + Math.max(2.5, nearThick * 0.32) * t;
    const y = yTopLine - localThick * (0.92 + 0.11 * Math.sin(t * 23 + seed) + 0.06 * Math.sin(t * 57 + seed * 2) + 0.04 * Math.sin(t * 113));
    if (i === 0) b.moveTo(x, y); else b.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const x = pNearTop[0] + (pFarTop[0] - pNearTop[0]) * t;
    const yTopLine = pNearTop[1] + (pFarTop[1] - pNearTop[1]) * t;
    // 平滑不规则下垂，局部略薄露出一点琉璃檐
    const sag = (0.35 + 0.25 * Math.sin(t * 41 + seed) + 0.18 * Math.sin(t * 97 + seed * 3)) * capH;
    b.lineTo(x, yTopLine - capH * 0.12 + sag);
  }
  b.closePath();
  const sg = b.createLinearGradient(0, topY - nearThick * 1.1, 0, topY + capH * 0.9);
  sg.addColorStop(0, '#f5f2f0');
  sg.addColorStop(0.45, '#e9e2e6');
  sg.addColorStop(0.82, '#d3bfc9');
  sg.addColorStop(1, '#b594a2');
  b.fillStyle = sg; b.fill();
  b.restore();

  // 蹲在雪帽上的小宫灯：减少数量、带轻微错落，不做「一排整齐 LED 灯」
  const lampN = opts.lamps || 5;
  for (let i = 0; i < lampN; i++) {
    const t = (i + 0.65) / (lampN + 0.3);
    const tt = Math.pow(t, 1.15);
    const lx = pNearTop[0] + (pFarTop[0] - pNearTop[0]) * tt + (r() - 0.5) * 8;
    const lyTop = pNearTop[1] + (pFarTop[1] - pNearTop[1]) * tt;
    const lyBase = pNearBottom[1] + (pFarBottom[1] - pNearBottom[1]) * tt;
    const wallH = Math.max(12, lyBase - lyTop);
    const s = Math.max(1.4, wallH * 0.046);
    const snowTopY = lyTop - (nearThick * (1 - tt)) * 0.84;
    drawWallLanternPost(b, g, lx, snowTopY + 1, s);
  }

  // 墙根自然分散的积雪小丘（一簇簇圆润雪堆渐变融进雪原，绝无连续水平白带）
  const driftN = Math.max(7, Math.round(Math.abs(pNearBottom[0] - pFarBottom[0]) / 95));
  for (let k = 0; k < driftN; k++) {
    const t = (k + 0.5) / driftN + (r() - 0.5) * 0.03;
    const x = pNearBottom[0] + (pFarBottom[0] - pNearBottom[0]) * t;
    const yBase = pNearBottom[1] + (pFarBottom[1] - pNearBottom[1]) * t;
    const wallH = Math.abs(pNearBottom[1] - pNearTop[1]) * (1 - t) + 20;
    const dh = Math.max(5, wallH * 0.065) * (0.8 + r() * 0.45);
    const dw = dh * (2.2 + r() * 0.9);
    const dg = b.createRadialGradient(x, yBase - dh * 0.25, 0, x, yBase, dw);
    dg.addColorStop(0, 'rgba(240, 234, 238, 0.94)');
    dg.addColorStop(0.55, 'rgba(222, 210, 220, 0.72)');
    dg.addColorStop(0.85, 'rgba(206, 190, 204, 0.25)');
    dg.addColorStop(1, 'rgba(200, 184, 198, 0)');
    b.save();
    b.translate(x, yBase); b.scale(1, (dh * 1.35) / dw); b.translate(-x, -yBase);
    b.fillStyle = dg;
    b.beginPath(); b.arc(x, yBase, dw, 0, Math.PI * 2); b.fill();
    b.restore();
  }

  addGrain(b.canvas, seed + 3, 11);
}

// 宫殿重檐楼阁（青绿旋子彩画梁枋 + 斗拱攒簇 + 檐下深影 + 步步锦纸窗透烛光 + 覆雪琉璃檐）
function drawPalaceHall(b, g, cx, yBase, w, stories, storyH, r, opts = {}) {
  const litRatio = opts.litRatio ?? 0.46;
  let yb = yBase;
  let curW = w;
  for (let s = 0; s < stories; s++) {
    const sh = storyH * (s === 0 ? 1.08 : 0.92);
    const colW = curW * 0.78;
    // 墙身（哑光朱红微渐变）
    const bg = b.createLinearGradient(cx - colW * 0.5, 0, cx + colW * 0.5, 0);
    bg.addColorStop(0, '#4e0d10'); bg.addColorStop(0.28, '#8c1717'); bg.addColorStop(0.55, '#9c1b19'); bg.addColorStop(1, '#520d11');
    b.fillStyle = bg;
    b.fillRect(cx - colW * 0.5, yb - sh, colW, sh);

    // 檐下阴影（屋顶投在隔扇墙上的深影，建筑立刻从平面变立体）
    const shG = b.createLinearGradient(0, yb - sh, 0, yb - sh * 0.55);
    shG.addColorStop(0, 'rgba(22, 4, 7, 0.62)');
    shG.addColorStop(1, 'rgba(22, 4, 7, 0)');
    b.fillStyle = shG;
    b.fillRect(cx - colW * 0.5, yb - sh, colW, sh * 0.45);

    // 步步锦隔扇门窗（两扇一组夹实心朱漆槛窗墙，疏密有度）
    const cols = Math.max(3, Math.round(curW / (opts.bayW || 46)));
    const gap = colW / cols;
    for (let i = 0; i < cols; i++) {
      const wx = cx - colW * 0.5 + i * gap + gap * 0.18;
      const ww = gap * 0.64;
      const wy = yb - sh * 0.80, wh = sh * 0.66;
      drawLatticeWindow(b, g, wx, wy, ww, wh, r() < litRatio, r);
      // 每开间分隔处的槛墙暗红柱身（加宽立柱感）
      b.fillStyle = 'rgba(58, 10, 12, 0.65)';
      b.fillRect(cx - colW * 0.5 + i * gap, yb - sh * 0.88, Math.max(1.5, gap * 0.10), sh * 0.88);
    }

    // 朱红檐柱
    for (let i = 0; i <= cols; i++) {
      const px = cx - colW * 0.5 + i * gap;
      drawRedPillar(b, px, yb, sh, Math.max(3, colW * 0.026), 0.9);
    }

    // 额枋 + 青绿旋子彩画带（青绿配朱红描金，故宫建筑最重要的色彩密码！）
    const bandY = yb - sh - sh * 0.085, bandH = sh * 0.085;
    b.fillStyle = '#5c1213';
    b.fillRect(cx - curW * 0.44, yb - sh, curW * 0.88, sh * 0.02 + 1);
    b.fillStyle = '#1a423d';
    b.fillRect(cx - curW * 0.44, bandY, curW * 0.88, bandH);
    // 旋子彩画分段：青绿交替小块与暗金旋花小点
    const patN = Math.max(8, Math.round(curW / 14));
    for (let k = 0; k < patN; k++) {
      const px = cx - curW * 0.44 + (k / patN) * curW * 0.88;
      const pw = (curW * 0.88) / patN;
      b.fillStyle = k % 2 === 0 ? '#24564f' : '#6e1d19';
      b.fillRect(px + pw * 0.15, bandY + bandH * 0.18, pw * 0.7, bandH * 0.64);
      b.fillStyle = 'rgba(226, 184, 94, 0.68)';
      b.beginPath(); b.arc(px + pw * 0.5, bandY + bandH * 0.5, Math.max(0.6, bandH * 0.16), 0, Math.PI * 2); b.fill();
    }
    b.strokeStyle = 'rgba(218, 174, 88, 0.68)'; b.lineWidth = Math.max(0.7, bandH * 0.12);
    b.beginPath();
    b.moveTo(cx - curW * 0.44, bandY + 0.6); b.lineTo(cx + curW * 0.44, bandY + 0.6);
    b.moveTo(cx - curW * 0.44, bandY + bandH - 0.6); b.lineTo(cx + curW * 0.44, bandY + bandH - 0.6);
    b.stroke();

    // 斗拱层（一攒攒交错小木块托起屋檐，形成丰富细碎阴影）
    const dgN = Math.max(8, Math.round(curW / 9));
    for (let k = 0; k <= dgN; k++) {
      const dx = cx - curW * 0.46 + (k / dgN) * curW * 0.92;
      const dw = curW / dgN * 0.62;
      b.fillStyle = '#4d2b14';
      b.fillRect(dx - dw * 0.5, bandY - sh * 0.05, dw, sh * 0.05);
      b.fillStyle = '#7a4b22';
      b.fillRect(dx - dw * 0.34, bandY - sh * 0.082, dw * 0.68, sh * 0.032);
    }

    // 屋顶与覆雪
    drawGoldRoofSnow(b, g, cx, yb - sh - sh * 0.08, curW * 1.16, sh * 0.56, curW * 0.045, 0.56, Math.round(cx + yb));

    // 檐下挂小红灯笼（少量、精致微光，沿开间柱侧挂）
    const ln = Math.max(2, Math.floor(curW / 88));
    for (let i = 0; i < ln; i++) {
      const lx = cx - curW * 0.33 + (i / Math.max(1, ln - 1)) * curW * 0.66;
      const ly = yb - sh * 0.03;
      const lr = Math.max(2, curW * 0.014);
      const lg2 = b.createRadialGradient(lx, ly, 0.4, lx, ly, lr * 1.15);
      lg2.addColorStop(0, '#f27034'); lg2.addColorStop(0.6, '#c9241a'); lg2.addColorStop(1, '#7e1212');
      b.fillStyle = lg2;
      b.beginPath(); b.ellipse(lx, ly, lr, lr * 1.12, 0, 0, Math.PI * 2); b.fill();
      softGlow(g, lx, ly, lr * 2.6, 0.26, 255, 72, 26);
    }
    yb -= sh + sh * 0.48 + sh * 0.08;
    curW *= 0.82;
  }
}

// 中央午门城楼（斑驳朱红城台 + 青白石券脸 + 紧闭朱门金门钉 + 女儿墙雉堞覆雪 + 重檐金瓦大殿）
function drawMeridianGate(b, g, W, H, seed) {
  const r = mulberry32(seed);
  const baseY = H * 0.955;
  const wallW = W * 0.96, wallH = H * 0.29;
  const x0 = (W - wallW) * 0.5;

  b.save();
  b.beginPath();
  b.moveTo(x0 - 5, baseY); b.lineTo(x0 + 8, baseY - wallH);
  b.lineTo(x0 + wallW - 8, baseY - wallH); b.lineTo(x0 + wallW + 5, baseY);
  b.closePath();
  const cg = b.createLinearGradient(0, baseY - wallH, 0, baseY);
  cg.addColorStop(0, '#7e1514'); cg.addColorStop(0.55, '#931917'); cg.addColorStop(0.92, '#781417'); cg.addColorStop(1, '#8e3232');
  b.fillStyle = cg; b.fill();
  b.clip();
  wallPatina(b, [x0 - 5, baseY], [x0 + 8, baseY - wallH], [x0 + wallW + 5, baseY], [x0 + wallW - 8, baseY - wallH], seed + 3);
  b.restore();

  // 女儿墙雉堞垛口与墙帽薄雪（让城台顶部不再是一根平板直线！）
  drawCrenels(b, x0 + 8, baseY - wallH, x0 + wallW - 8, baseY - wallH, wallH * 0.11, 44, seed + 9);
  b.fillStyle = '#ebe4e6';
  b.fillRect(x0 + 6, baseY - wallH - 2, wallW - 12, 3.5);
  b.fillStyle = 'rgba(36, 6, 9, 0.32)';
  b.fillRect(x0 + 6, baseY - wallH + 1.5, wallW - 12, 4);

  // 三座拱券门洞：青白石券脸砖拱 + 洞内深邃朱门 + 金门钉
  const gates = [[0.5, 0.15, 0.82], [0.285, 0.115, 0.66], [0.715, 0.115, 0.66]];
  for (const [gx, gw, ghMul] of gates) {
    const cx = x0 + wallW * gx, ww = wallW * gw, hh = wallH * ghMul;
    const archPath = (inset) => {
      const w2 = ww - inset * 2, h2 = hh - inset * 1.4;
      b.beginPath();
      b.moveTo(cx - w2 * 0.5, baseY);
      b.lineTo(cx - w2 * 0.5, baseY - h2 * 0.70);
      b.quadraticCurveTo(cx - w2 * 0.5, baseY - h2, cx, baseY - h2);
      b.quadraticCurveTo(cx + w2 * 0.5, baseY - h2, cx + w2 * 0.5, baseY - h2 * 0.70);
      b.lineTo(cx + w2 * 0.5, baseY); b.closePath();
    };
    // 外圈青白石拱券框
    archPath(0);
    b.fillStyle = '#3f353d'; b.fill();
    archPath(ww * 0.09);
    b.fillStyle = '#6b5c66'; b.fill();
    // 门洞内部（幽暗深邃，尽头两扇紧闭朱漆宫门）
    archPath(ww * 0.13);
    b.save();
    b.clip();
    const dg = b.createLinearGradient(0, baseY - hh, 0, baseY);
    dg.addColorStop(0, '#1b070b'); dg.addColorStop(0.55, '#380c10'); dg.addColorStop(1, '#5e1b16');
    b.fillStyle = dg; b.fillRect(cx - ww, baseY - hh, ww * 2, hh + 2);
    // 门内深处双扇朱门
    const doorW = ww * 0.60, doorH = hh * 0.52, dy0 = baseY - doorH;
    b.fillStyle = '#540c10';
    b.fillRect(cx - doorW * 0.5, dy0, doorW, doorH);
    b.fillStyle = '#260609';
    b.fillRect(cx - 0.7, dy0, 1.4, doorH);
    // 门钉（纵横五路暗金小圆钉，极小极精致）
    b.fillStyle = 'rgba(214, 166, 78, 0.78)';
    for (let rr = 0; rr < 5; rr++) {
      for (let cc = 0; cc < 6; cc++) {
        const nx = cx - doorW * 0.42 + cc * (doorW * 0.84 / 5);
        const ny = dy0 + doorH * 0.12 + rr * (doorH * 0.18);
        b.beginPath(); b.arc(nx, ny, Math.max(0.7, ww * 0.009), 0, Math.PI * 2); b.fill();
      }
    }
    b.restore();

    // 券脸砖缝（沿拱圈辐射状细石缝）
    b.strokeStyle = 'rgba(24, 16, 20, 0.45)';
    b.lineWidth = 0.9;
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI + (k / 10) * Math.PI;
      const rx0 = Math.cos(a) * ww * 0.43, ry0 = Math.sin(a) * hh * 0.28;
      const rx1 = Math.cos(a) * ww * 0.50, ry1 = Math.sin(a) * hh * 0.33;
      b.beginPath(); b.moveTo(cx + rx0, baseY - hh * 0.70 + ry0 * 0.9); b.lineTo(cx + rx1, baseY - hh * 0.70 + ry1 * 0.9); b.stroke();
    }

    // 门口暖灯微光（收敛，只照亮门槛一线雪）
    softGlow(g, cx, baseY - hh * 0.08, ww * 0.65, 0.14, 255, 150, 60);
  }

  // 城台底部两侧厚雪堆
  const mgs = b.createLinearGradient(0, baseY - wallH * 0.10, 0, baseY + 6);
  mgs.addColorStop(0, 'rgba(238, 230, 236, 0.98)'); mgs.addColorStop(0.5, 'rgba(216, 202, 214, 0.75)'); mgs.addColorStop(1, 'rgba(206, 190, 204, 0.0)');
  b.fillStyle = mgs;
  b.beginPath();
  b.moveTo(x0 - 12, baseY + 6);
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    b.lineTo(x0 - 12 + (wallW + 24) * t, baseY - wallH * 0.075 * (0.6 + 0.4 * Math.sin(t * 19)));
  }
  b.lineTo(x0 + wallW + 12, baseY + 6); b.closePath(); b.fill();

  // 城台上主殿与左右配殿（窗光温润含蓄）
  drawPalaceHall(b, g, W * 0.5, baseY - wallH, wallW * 0.42, 2, H * 0.168, r, { bayW: 44, litRatio: 0.36 });
  drawPalaceHall(b, g, W * 0.15, baseY - wallH, wallW * 0.19, 1, H * 0.135, r, { bayW: 26, litRatio: 0.34 });
  drawPalaceHall(b, g, W * 0.85, baseY - wallH, wallW * 0.19, 1, H * 0.135, r, { bayW: 26, litRatio: 0.34 });
  addGrain(b.canvas, seed + 21, 10);
}

// 庑殿顶（四坡梯形正立面：短正脊 + 两条长斜垂脊 + 举折扇形琉璃瓦垄 + 贴合坡面的厚雪与瓦当滴水，绝不画白饼圆包）
function drawWudianRoof(b, g, cx, yEave, w, h, lift, snowCover = 0.66, seed = 1) {
  const r = mulberry32(seed);
  const yTop = yEave - h;
  const rxL = cx - w * 0.135, rxR = cx + w * 0.135; // 正脊左右端（短正脊使垂脊斜展，庑殿顶坡度挺拔）
  const fly = lift * 0.90 + w * 0.012;
  const lx0 = cx - w * 0.5 - lift, lx1 = cx + w * 0.5 + lift;
  const qcx = cx, qcy = yEave + h * 0.13;

  // 前檐举折曲线取点（二次贝塞尔）
  function eavePt(t) {
    const mt = 1 - t;
    return [
      mt * mt * lx0 + 2 * mt * t * qcx + t * t * lx1,
      mt * mt * (yEave - fly) + 2 * mt * t * qcy + t * t * (yEave - fly),
    ];
  }

  const roofOutline = (ctx) => {
    ctx.beginPath();
    ctx.moveTo(rxL, yTop);
    ctx.lineTo(rxR, yTop);
    ctx.lineTo(lx1, yEave - fly);
    ctx.quadraticCurveTo(qcx, qcy, lx0, yEave - fly);
    ctx.closePath();
  };

  // 1) 琉璃屋面底色与扇形瓦垄（从短正脊向宽檐口扇形发散，透视极强）
  b.save();
  roofOutline(b);
  const rg = b.createLinearGradient(0, yTop, 0, yEave + 6);
  rg.addColorStop(0, '#3f240d');
  rg.addColorStop(0.42, '#6f4519');
  rg.addColorStop(0.86, '#996724');
  rg.addColorStop(1, '#4d2b0e');
  b.fillStyle = rg; b.fill();

  b.clip();
  const nLines = Math.max(30, Math.round(w / 8.2));
  for (let i = 0; i <= nLines; i++) {
    const t = i / nLines;
    const xt = rxL + (rxR - rxL) * t;
    const [xb, yb] = eavePt(t);
    const mx = (xt + xb) * 0.5, my = yTop + (yb - yTop) * 0.52;
    b.strokeStyle = 'rgba(32, 15, 4, 0.48)';
    b.lineWidth = Math.max(1.1, w * 0.0032);
    b.beginPath(); b.moveTo(xt, yTop); b.quadraticCurveTo(mx, my, xb, yb); b.stroke();
    b.strokeStyle = 'rgba(218, 166, 80, 0.16)';
    b.lineWidth = Math.max(0.8, w * 0.0018);
    b.beginPath(); b.moveTo(xt + 1.6, yTop); b.quadraticCurveTo(mx + 1.8, my, xb + 1.8, yb); b.stroke();
  }
  // 屋面横向瓦缝细弧（极淡）
  b.strokeStyle = 'rgba(38, 18, 5, 0.20)';
  b.lineWidth = 1;
  for (let k = 1; k < 6; k++) {
    const f = k / 6;
    b.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const xt = rxL + (rxR - rxL) * t, [xb, yb] = eavePt(t);
      const px = xt + (xb - xt) * f, py = yTop + (yb - yTop) * (f * f * 0.25 + f * 0.75);
      if (i === 0) b.moveTo(px, py); else b.lineTo(px, py);
    }
    b.stroke();
  }

  // 檐口琉璃瓦当圆片与滴水尖（一排齐整圆润，明暗反光）
  const tileN = Math.max(34, Math.round(w / 11));
  for (let i = 0; i <= tileN; i++) {
    const [tx, ty] = eavePt(i / tileN);
    const rr = Math.max(1.8, w * 0.0038);
    b.fillStyle = '#7e5420';
    b.beginPath(); b.arc(tx, ty - rr * 0.35, rr, 0, Math.PI * 2); b.fill();
    b.fillStyle = 'rgba(236, 192, 104, 0.66)';
    b.beginPath(); b.arc(tx - rr * 0.22, ty - rr * 0.55, rr * 0.52, 0, Math.PI * 2); b.fill();
    b.fillStyle = '#583312';
    b.beginPath();
    b.moveTo(tx - rr * 0.85, ty); b.lineTo(tx + rr * 0.85, ty); b.lineTo(tx, ty + rr * 1.85);
    b.closePath(); b.fill();
  }

  // 2) 厚雪覆盖上部坡面（下沿严格贴合屋面坡形且自然融雪起伏，露出下沿琉璃瓦垄与瓦当滴水）
  b.save();
  b.beginPath();
  b.moveTo(rxL - 4, yTop - 8);
  b.lineTo(rxR + 4, yTop - 8);
  const steps = 56;
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const xt = rxL + (rxR - rxL) * t;
    const [xb, yb] = eavePt(t);
    // 在正脊与檐口之间按 snowCover 比例插值，加平滑起伏雪舌
    const f = snowCover + 0.035 * Math.sin(t * 19 + seed) + 0.022 * Math.sin(t * 47 + seed * 2) + (r() - 0.5) * 0.014;
    const sx = xt + (xb - xt) * f, sy = yTop + (yb - yTop) * f;
    b.lineTo(sx, sy);
  }
  b.closePath();
  b.shadowColor = 'rgba(28, 14, 6, 0.62)';
  b.shadowBlur = 6;
  b.shadowOffsetY = 4.5;
  b.fillStyle = '#cbb8c4';
  b.fill();
  b.shadowColor = 'rgba(0,0,0,0)'; b.shadowBlur = 0; b.shadowOffsetY = 0;
  const sg = b.createLinearGradient(0, yTop - 12, 0, yEave - h * (1 - snowCover) + 20);
  sg.addColorStop(0, '#f7f4f1');
  sg.addColorStop(0.5, '#ebe5ea');
  sg.addColorStop(0.86, '#d5c5d0');
  sg.addColorStop(1, '#bda3b1');
  b.fillStyle = sg; b.fill();
  b.restore();

  // 檐下背阴暗影带（屋面檐口下压出的深邃暗影，增强出檐深度）
  b.fillStyle = 'rgba(22, 9, 5, 0.42)';
  b.beginPath();
  b.moveTo(lx0, yEave - fly + 1);
  b.quadraticCurveTo(qcx, qcy + 1, lx1, yEave - fly + 1);
  b.lineTo(lx1, yEave - fly + 11);
  b.quadraticCurveTo(qcx, qcy + 12, lx0, yEave - fly + 11);
  b.closePath(); b.fill();
  b.restore();

  // 3) 两条长斜垂脊（琉璃厚脊条 + 金棱高光 + 脊上覆雪窄棱，清晰勾勒庑殿顶轮廓）
  for (const [sx0, sy0, sx1, sy1] of [[rxL, yTop, lx0, yEave - fly], [rxR, yTop, lx1, yEave - fly]]) {
    b.strokeStyle = '#4a2b10'; b.lineWidth = Math.max(7, w * 0.015); b.lineCap = 'round';
    b.beginPath(); b.moveTo(sx0, sy0); b.lineTo(sx1, sy1); b.stroke();
    b.strokeStyle = 'rgba(218, 168, 82, 0.58)'; b.lineWidth = Math.max(1.4, w * 0.0028);
    b.beginPath(); b.moveTo(sx0 + 1, sy0); b.lineTo(sx1 + 1, sy1); b.stroke();
    // 垂脊背雪窄棱（覆雪段连续，伸入露瓦段渐渐变薄）
    b.strokeStyle = 'rgba(242, 237, 241, 0.92)';
    b.lineWidth = Math.max(3, w * 0.0062);
    const ex = sx0 + (sx1 - sx0) * (snowCover + 0.06), ey = sy0 + (sy1 - sy0) * (snowCover + 0.06);
    b.beginPath(); b.moveTo(sx0, sy0 - 2); b.lineTo(ex, ey - 2); b.stroke();
    // 垂脊端部戗兽小翘头剪影
    b.fillStyle = '#3c220c';
    b.beginPath();
    b.arc(sx1, sy1 - 3, Math.max(3, w * 0.0065), 0, Math.PI * 2);
    b.fill();
  }

  // 4) 正脊厚琉璃脊筒 + 两端卷尾鸱吻 + 正脊厚雪
  b.strokeStyle = '#44260e'; b.lineWidth = Math.max(7, h * 0.10); b.lineCap = 'round';
  b.beginPath(); b.moveTo(rxL - 3, yTop); b.lineTo(rxR + 3, yTop); b.stroke();
  b.strokeStyle = 'rgba(214, 166, 82, 0.55)'; b.lineWidth = Math.max(1.4, h * 0.018);
  b.beginPath(); b.moveTo(rxL - 3, yTop + h * 0.025); b.lineTo(rxR + 3, yTop + h * 0.025); b.stroke();
  // 鸱吻（向外上方卷起的尾吻）
  for (const sgn of [-1, 1]) {
    const ox = cx + sgn * (ridgeHalfSafe(w) + 2);
    b.fillStyle = '#4a2b10';
    b.beginPath();
    b.moveTo(ox - sgn * 6, yTop + 4);
    b.bezierCurveTo(ox + sgn * 15, yTop - h * 0.06, ox + sgn * 18, yTop - h * 0.28, ox + sgn * 6, yTop - h * 0.32);
    b.bezierCurveTo(ox + sgn * 1, yTop - h * 0.28, ox - sgn * 1, yTop - h * 0.12, ox - sgn * 7, yTop + 4);
    b.closePath(); b.fill();
    b.strokeStyle = 'rgba(224, 178, 94, 0.62)'; b.lineWidth = 1.5;
    b.beginPath(); b.moveTo(ox + sgn * 7, yTop - 2); b.lineTo(ox + sgn * 8, yTop - h * 0.21); b.stroke();
  }
  drawSnowCap(b, rxL - 6, yTop - 2, (rxR - rxL) + 12, Math.max(5, h * 0.09), seed + 3, 1.2);

  // 5) 檐口一线温润琉璃微光（画进 glow 层，极弱不刺眼）
  g.strokeStyle = 'rgba(230, 168, 80, 0.28)';
  g.lineWidth = Math.max(1.0, w * 0.0022);
  g.beginPath(); g.moveTo(lx0, yEave - fly); g.quadraticCurveTo(qcx, qcy, lx1, yEave - fly); g.stroke();
}
function ridgeHalfSafe(w) { return w * 0.135; }

// 左下城门阙楼（高大斑驳朱红城台 + 青白石券脸城门与「迎春」石青金匾 + 单檐庑殿五开间大殿 + 廊下贴柱小红灯笼，无任何内嵌冲突墙）
function drawLeftGateTower(b, g, W, H, seed) {
  const r = mulberry32(seed);
  const cx = W * 0.445;
  const baseY = H * 0.955, topY = H * 0.575;
  const topW = W * 0.78, botW = W * 0.85;
  const x0t = cx - topW * 0.5, x1t = cx + topW * 0.5;
  const x0b = cx - botW * 0.5, x1b = cx + botW * 0.5;

  // ===== 一、高大朱红城台（梯形收分 + 做旧肌理） =====
  b.save();
  b.beginPath();
  b.moveTo(x0b, baseY); b.lineTo(x0t, topY); b.lineTo(x1t, topY); b.lineTo(x1b, baseY);
  b.closePath();
  const tg = b.createLinearGradient(0, topY, 0, baseY);
  tg.addColorStop(0, '#8a1615'); tg.addColorStop(0.38, '#9b1b18'); tg.addColorStop(0.82, '#7c1314'); tg.addColorStop(1, '#9a3835');
  b.fillStyle = tg; b.fill();
  b.clip();
  wallPatina(b, [x0b, baseY], [x0t, topY], [x1b, baseY], [x1t, topY], seed + 11);
  // 城台顶檐下阴影
  const ts = b.createLinearGradient(0, topY, 0, topY + 34);
  ts.addColorStop(0, 'rgba(28, 5, 8, 0.48)'); ts.addColorStop(1, 'rgba(28, 5, 8, 0)');
  b.fillStyle = ts; b.fillRect(x0b, topY, botW, 40);
  b.restore();

  // 城台顶海墁石条压面与厚雪毯
  b.fillStyle = '#544a54';
  b.fillRect(x0t - 4, topY - 1, topW + 8, 7);
  b.save();
  b.beginPath();
  b.moveTo(x0t - 8, topY + 2);
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    b.lineTo(x0t - 8 + (topW + 16) * t, topY - 4 - 3.5 * Math.sin(t * 15 + 1) - 1.5 * Math.sin(t * 37));
  }
  b.lineTo(x1t + 8, topY + 2); b.closePath();
  const stg = b.createLinearGradient(0, topY - 8, 0, topY + 4);
  stg.addColorStop(0, '#f4f0ef'); stg.addColorStop(1, '#cdbcc7');
  b.fillStyle = stg; b.fill();
  b.restore();

  // 城台左右两端露出的青石栏杆望柱（各两根，柱头圆雪团，提供古建尺度参照）
  for (const wx of [x0t + 16, x0t + 42, x1t - 42, x1t - 16]) {
    b.fillStyle = '#6d646e';
    b.fillRect(wx - 4, topY - 26, 8, 26);
    b.fillStyle = '#948b96';
    b.beginPath(); b.arc(wx, topY - 29, 5.5, 0, Math.PI * 2); b.fill();
    b.fillStyle = '#f3eef0';
    b.beginPath(); b.arc(wx, topY - 31, 4.8, Math.PI, Math.PI * 2); b.fill();
  }

  // 城台正中大券门（青白石拱券 + 门钉朱门 + 铺首衔环 + 「迎春」石青金匾）
  {
    const ww = W * 0.122, hh = (baseY - topY) * 0.77;
    const archPath = (inset) => {
      const w2 = ww - inset * 2, h2 = hh - inset * 1.25;
      b.beginPath();
      b.moveTo(cx - w2 * 0.5, baseY);
      b.lineTo(cx - w2 * 0.5, baseY - h2 * 0.70);
      b.quadraticCurveTo(cx - w2 * 0.5, baseY - h2, cx, baseY - h2);
      b.quadraticCurveTo(cx + w2 * 0.5, baseY - h2, cx + w2 * 0.5, baseY - h2 * 0.70);
      b.lineTo(cx + w2 * 0.5, baseY); b.closePath();
    };
    archPath(0); b.fillStyle = '#3e343d'; b.fill();
    archPath(ww * 0.08); b.fillStyle = '#6d5d67'; b.fill();
    archPath(ww * 0.13); b.save(); b.clip();
    const dg = b.createLinearGradient(0, baseY - hh, 0, baseY);
    dg.addColorStop(0, '#180509'); dg.addColorStop(0.5, '#360b0e'); dg.addColorStop(1, '#5c1914');
    b.fillStyle = dg; b.fillRect(cx - ww, baseY - hh - 4, ww * 2, hh + 8);
    // 紧闭双扇朱漆大门与金门钉、铺首衔环
    const dw = ww * 0.66, dh = hh * 0.58, dy = baseY - dh - 4;
    b.fillStyle = '#611013'; b.fillRect(cx - dw * 0.5, dy, dw, dh);
    b.fillStyle = '#28070a'; b.fillRect(cx - 1, dy, 2, dh);
    b.fillStyle = '#d2a24c';
    for (let rr = 0; rr < 5; rr++) {
      for (let cc = 0; cc < 4; cc++) {
        for (const side of [-1, 1]) {
          const nx = cx + side * (dw * 0.07 + cc * dw * 0.115);
          const ny = dy + dh * 0.12 + rr * dh * 0.18;
          b.beginPath(); b.arc(nx, ny, 2.3, 0, Math.PI * 2); b.fill();
        }
      }
    }
    // 铺首衔环
    b.strokeStyle = '#d9aa54'; b.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      const rx = cx + side * dw * 0.22, ry = dy + dh * 0.46;
      b.beginPath(); b.arc(rx, ry, 5.5, 0, Math.PI * 2); b.stroke();
      b.fillStyle = '#b88632'; b.beginPath(); b.arc(rx, ry - 6, 3.2, 0, Math.PI * 2); b.fill();
    }
    // 门洞脚下一线积雪反光
    b.fillStyle = 'rgba(224, 200, 204, 0.42)';
    b.fillRect(cx - ww * 0.45, baseY - 5, ww * 0.90, 5);
    b.restore();

    // 券脸辐射石缝
    b.strokeStyle = 'rgba(22, 14, 18, 0.48)'; b.lineWidth = 1.2;
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI + (k / 10) * Math.PI;
      b.beginPath();
      b.moveTo(cx + Math.cos(a) * ww * 0.43, baseY - hh * 0.70 + Math.sin(a) * hh * 0.24);
      b.lineTo(cx + Math.cos(a) * ww * 0.50, baseY - hh * 0.70 + Math.sin(a) * hh * 0.30);
      b.stroke();
    }
    // 「迎春」石青门匾（嵌于券洞正上方红墙上）
    const pw = ww * 0.78, ph = 34, px0 = cx - pw * 0.5, py0 = baseY - hh - ph - 12;
    b.fillStyle = '#b48a3e'; b.fillRect(px0 - 2.5, py0 - 2.5, pw + 5, ph + 5);
    b.fillStyle = '#183644'; b.fillRect(px0, py0, pw, ph);
    b.strokeStyle = 'rgba(222, 184, 100, 0.55)'; b.lineWidth = 1.2;
    b.strokeRect(px0 + 4, py0 + 4, pw - 8, ph - 8);
    b.font = 'bold 22px "KaiTi", "STKaiti", "SimSun", serif';
    b.textAlign = 'center'; b.textBaseline = 'middle';
    b.fillStyle = '#ecd08c';
    b.fillText('迎春', cx, py0 + ph * 0.54);
    softGlow(g, cx, baseY - hh * 0.16, ww * 0.8, 0.20, 255, 146, 56);
  }

  // 城台墙根连绵自然的不规则积雪坡（底部渐隐融入前景雪原，绝不排成等距圆馒头）
  b.save();
  b.beginPath();
  b.moveTo(x0b - 30, H);
  for (let i = 0; i <= 64; i++) {
    const t = i / 64;
    const x = x0b - 30 + (x1b - x0b + 60) * t;
    // 门洞两侧雪略厚、门前被踩开稍低，整体高低错落
    const distDoor = Math.abs(x - cx) / (W * 0.1);
    const doorMask = 0.45 + 0.55 * Math.min(1.0, distDoor);
    const hDrift = (16 + 13 * Math.sin(t * 9.5 + 1.2) + 8 * Math.sin(t * 23.0) + 5 * (r() - 0.5)) * doorMask;
    b.lineTo(x, baseY - Math.max(6, hDrift));
  }
  b.lineTo(x1b + 30, H); b.closePath();
  const wdg = b.createLinearGradient(0, baseY - 32, 0, baseY + 18);
  wdg.addColorStop(0, 'rgba(238, 231, 237, 0.98)');
  wdg.addColorStop(0.45, 'rgba(216, 203, 215, 0.88)');
  wdg.addColorStop(0.78, 'rgba(204, 188, 202, 0.38)');
  wdg.addColorStop(1, 'rgba(200, 184, 198, 0.0)');
  b.fillStyle = wdg; b.fill();
  b.restore();

  // ===== 二、城台之上的单檐庑殿五开间大殿 =====
  const colW = W * 0.66, yb = topY - 2, sh = H * 0.232;
  // 殿身背墙（暗朱漆 + 檐下深影）
  const bg = b.createLinearGradient(cx - colW * 0.5, 0, cx + colW * 0.5, 0);
  bg.addColorStop(0, '#4e0c0f'); bg.addColorStop(0.3, '#861616'); bg.addColorStop(0.55, '#961b19'); bg.addColorStop(1, '#4e0c0f');
  b.fillStyle = bg; b.fillRect(cx - colW * 0.5, yb - sh, colW, sh);
  const shG = b.createLinearGradient(0, yb - sh, 0, yb - sh * 0.52);
  shG.addColorStop(0, 'rgba(20, 4, 6, 0.64)'); shG.addColorStop(1, 'rgba(20, 4, 6, 0)');
  b.fillStyle = shG; b.fillRect(cx - colW * 0.5, yb - sh, colW, sh * 0.48);

  // 五开间：正中明间暖亮敞亮殿门为视觉核心，两侧步步锦窗由近及远柔和过渡（无死黑窗洞）
  const gap = colW / 5;
  for (let i = 0; i < 5; i++) {
    const wx = cx - colW * 0.5 + i * gap + gap * 0.17;
    const ww = gap * 0.66, wy = yb - sh * 0.82, wh = sh * 0.78;
    if (i === 2) {
      // 明间双扇殿门：上段菱花格心透出殿内明亮宫灯暖橘金光，下段朱漆裙板描金线
      b.fillStyle = '#2c080a'; b.fillRect(wx - 2.5, wy - 2.5, ww + 5, wh + 5);
      const pg = b.createRadialGradient(wx + ww * 0.5, wy + wh * 0.34, 2, wx + ww * 0.5, wy + wh * 0.36, ww * 0.78);
      pg.addColorStop(0, '#ffbe62'); pg.addColorStop(0.5, '#ee9438'); pg.addColorStop(1, '#b85e22');
      b.fillStyle = pg; b.fillRect(wx, wy, ww, wh * 0.72);
      b.fillStyle = '#961c18'; b.fillRect(wx, wy + wh * 0.72, ww, wh * 0.28);
      b.strokeStyle = '#4a100d'; b.lineWidth = 1.5;
      b.beginPath();
      for (let k = 1; k < 8; k++) { b.moveTo(wx + (k / 8) * ww, wy); b.lineTo(wx + (k / 8) * ww, wy + wh * 0.72); }
      for (let k = 1; k < 5; k++) { b.moveTo(wx, wy + (k / 5) * wh * 0.72); b.lineTo(wx + ww, wy + (k / 5) * wh * 0.72); }
      b.moveTo(wx + ww * 0.5, wy); b.lineTo(wx + ww * 0.5, wy + wh); b.stroke();
      b.strokeStyle = 'rgba(240, 196, 108, 0.78)'; b.lineWidth = 1.3;
      b.strokeRect(wx + 2.5, wy + wh * 0.75, ww - 5, wh * 0.21);
      // 明间门前温润大灯晕
      const gx = wx + ww * 0.5, gy = wy + wh * 0.36, rr = ww * 1.25;
      const gl = g.createRadialGradient(gx, gy, 3, gx, gy, rr);
      gl.addColorStop(0, 'rgba(255, 178, 82, 0.62)'); gl.addColorStop(0.45, 'rgba(242, 126, 48, 0.26)'); gl.addColorStop(1, 'rgba(210, 90, 32, 0)');
      g.fillStyle = gl; g.beginPath(); g.arc(gx, gy, rr, 0, Math.PI * 2); g.fill();
    } else {
      // 次间与梢间：四窗全透温润暖光，明度按离明间距离柔和递减（次间亮、梢间柔，绝不死黑）
      const brightIdx = [0, 1, 2, 3];
      drawLatticeWindow(b, g, wx, wy, ww, wh * 0.88, true, r);
      // 在 glow 层对梢间略收一点，形成柔和主次
    }
  }
  // 梢间窗的 glow 柔化由低亮度 warmBase 自然控制

  // 六根朱红檐柱与柱脚石础拥雪
  for (let i = 0; i <= 5; i++) {
    const px = cx - colW * 0.5 + i * gap;
    drawRedPillar(b, px, yb, sh, 14, 1.0);
    drawSnowCap(b, px - 14, yb + 1, 28, 5.5, seed + 50 + i, 1);
  }

  // 额枋青绿旋子彩画 + 斗拱层
  const bandY = yb - sh - sh * 0.09, bandH = sh * 0.09;
  b.fillStyle = '#5c1213'; b.fillRect(cx - colW * 0.52, yb - sh, colW * 1.04, sh * 0.02 + 1.5);
  b.fillStyle = '#1b4741'; b.fillRect(cx - colW * 0.52, bandY, colW * 1.04, bandH);
  const patN = Math.round(colW / 18);
  for (let k = 0; k < patN; k++) {
    const px = cx - colW * 0.52 + (k / patN) * colW * 1.04, pw = (colW * 1.04) / patN;
    b.fillStyle = k % 2 === 0 ? '#275d54' : '#711e19';
    b.fillRect(px + pw * 0.14, bandY + bandH * 0.18, pw * 0.72, bandH * 0.64);
    b.fillStyle = 'rgba(230, 188, 96, 0.74)';
    b.beginPath(); b.arc(px + pw * 0.5, bandY + bandH * 0.5, Math.max(1, bandH * 0.17), 0, Math.PI * 2); b.fill();
  }
  b.strokeStyle = 'rgba(222, 180, 92, 0.72)'; b.lineWidth = 1.2;
  b.beginPath();
  b.moveTo(cx - colW * 0.52, bandY + 0.8); b.lineTo(cx + colW * 0.52, bandY + 0.8);
  b.moveTo(cx - colW * 0.52, bandY + bandH - 0.8); b.lineTo(cx + colW * 0.52, bandY + bandH - 0.8);
  b.stroke();

  const dgN = Math.round(colW / 12);
  for (let k = 0; k <= dgN; k++) {
    const dx = cx - colW * 0.53 + (k / dgN) * colW * 1.06, dw = colW / dgN * 0.64;
    b.fillStyle = '#4a2812'; b.fillRect(dx - dw * 0.5, bandY - sh * 0.055, dw, sh * 0.055);
    b.fillStyle = '#7e4f24'; b.fillRect(dx - dw * 0.34, bandY - sh * 0.092, dw * 0.68, sh * 0.038);
  }

  // 廊下两只贴柱小红灯笼（直接画在贴图内，挂绳连进梁架实体，绝不悬空、不穿屋顶！）
  const hangLantern = (lx, topAnchorY) => {
    const lr = 11.5, lry = 12.5;
    const ly = topAnchorY + 20;
    b.strokeStyle = '#2e1510'; b.lineWidth = 2;
    b.beginPath(); b.moveTo(lx, topAnchorY - 8); b.lineTo(lx, ly - lry - 3); b.stroke();
    const lg = b.createRadialGradient(lx, ly, 1, lx, ly, lr * 1.2);
    lg.addColorStop(0, '#f59642'); lg.addColorStop(0.45, '#d8331c'); lg.addColorStop(1, '#861213');
    b.fillStyle = lg;
    b.beginPath(); b.ellipse(lx, ly, lr, lry, 0, 0, Math.PI * 2); b.fill();
    b.strokeStyle = 'rgba(100, 12, 14, 0.35)'; b.lineWidth = 0.8;
    for (const fx of [-0.6, -0.2, 0.2, 0.6]) {
      b.beginPath(); b.moveTo(lx + fx * lr * 0.6, ly - lry); b.quadraticCurveTo(lx + fx * lr * 1.3, ly, lx + fx * lr * 0.6, ly + lry); b.stroke();
    }
    b.fillStyle = '#6e481c';
    b.fillRect(lx - 6.5, ly - lry - 2.5, 13, 3); b.fillRect(lx - 6, ly + lry - 0.5, 12, 2.8);
    // 短红穗
    b.strokeStyle = '#c9201b'; b.lineWidth = 1.2;
    for (let sIdx = -3; sIdx <= 3; sIdx++) {
      b.beginPath(); b.moveTo(lx + sIdx * 1.2, ly + lry + 2); b.lineTo(lx + sIdx * 2.0, ly + lry + 22 + (sIdx % 2) * 2); b.stroke();
    }
    softGlow(g, lx, ly, lr * 3.2, 0.28, 255, 100, 34);
  };
  // 挂在次间靠柱内侧（明间两侧对称位置）
  hangLantern(cx - colW * 0.5 + gap * 0.93, bandY + bandH + 3);
  hangLantern(cx - colW * 0.5 + gap * 4.07, bandY + bandH + 3);

  // 庑殿顶（四坡梯形大屋顶 + 斜垂脊 + 扇形瓦垄 + 坡面覆雪）
  drawWudianRoof(b, g, cx, yb - sh - sh * 0.095, colW * 1.17, H * 0.178, colW * 0.056, 0.54, seed + 8);

  addGrain(b.canvas, seed + 33, 10);
}

// 水墨红梅（枯笔飞白苍干、断续残雪、阔倒卵楔形朱砂花瓣、工笔细蕊）
function drawPlumBranch(b, g, W, H, seed) {
  const r = mulberry32(seed);
  const SX = W / 1100, SY = H / 560;
  const P = (x, y) => [x * SX, y * SY];

  function inkSeg(x0, y0, x1, y1, w0, w1, depth) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    // 水墨浓淡变化（不每段死黑）
    const tones = ['#1c0e13', '#28141b', '#16090e', '#331b21'];
    b.fillStyle = tones[depth % tones.length];
    const mx = (x0 + x1) * 0.5 + nx * w0 * 0.09, my = (y0 + y1) * 0.5 + ny * w0 * 0.09;
    // 带不规则边缘的笔触多边形
    const pts = [];
    const steps = 7;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cxp = x0 + (x1 - x0) * t, cyp = y0 + (y1 - y0) * t;
      const ww = (w0 + (w1 - w0) * t) * 0.5 * (0.88 + r() * 0.24);
      pts.push([cxp + nx * ww, cyp + ny * ww]);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const cxp = x0 + (x1 - x0) * t, cyp = y0 + (y1 - y0) * t;
      const ww = (w0 + (w1 - w0) * t) * 0.5 * (0.88 + r() * 0.24);
      pts.push([cxp - nx * ww, cyp - ny * ww]);
    }
    b.beginPath();
    b.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) b.lineTo(pts[i][0], pts[i][1]);
    b.closePath(); b.fill();

    // 枯笔飞白（数条断续浅赭擦痕，模拟老干皴擦）
    if (w0 > 4.5) {
      for (let k = 0; k < 3; k++) {
        const off = (k - 1) * w0 * 0.20 + (r() - 0.5) * w0 * 0.08;
        b.strokeStyle = `rgba(116, 74, 62, ${(0.28 + r() * 0.25).toFixed(2)})`;
        b.lineWidth = Math.max(0.7, w0 * (0.06 + r() * 0.08));
        b.beginPath();
        const tA = r() * 0.25, tB = 0.65 + r() * 0.35;
        b.moveTo(x0 + (x1 - x0) * tA - nx * off, y0 + (y1 - y0) * tA - ny * off);
        b.lineTo(x0 + (x1 - x0) * tB - nx * off * 0.8, y0 + (y1 - y0) * tB - ny * off * 0.8);
        b.stroke();
      }
      // 节疤小瘤（老梅枝关键特征）
      if (r() < 0.55) {
        b.fillStyle = '#231117';
        b.beginPath();
        b.arc(x0 + nx * w0 * 0.42, y0 + ny * w0 * 0.42, w0 * 0.28, 0, Math.PI * 2);
        b.fill();
      }
      // 残雪：枝背上 2~3 小团有厚度的不规则积雪斑（不是平行白线）
      for (let k = 0; k < 2; k++) {
        const tSnow = 0.15 + r() * 0.65;
        const sx = x0 + (x1 - x0) * tSnow, sy = y0 + (y1 - y0) * tSnow;
        const sw = len * (0.09 + r() * 0.08), sh = Math.max(1.2, w0 * (0.18 + r() * 0.1));
        const ang = Math.atan2(dy, dx);
        b.fillStyle = `rgba(242, 236, 240, ${(0.80 + r() * 0.16).toFixed(2)})`;
        b.beginPath();
        b.ellipse(sx + nx * w0 * 0.34, sy + ny * w0 * 0.34 - sh * 0.35, sw, sh, ang, 0, Math.PI * 2);
        b.fill();
      }
    }
  }

  const blossomSpots = [];
  function drawLimb(pts, wStart, wEnd, flowerDensity = 1.0, isTwig = false) {
    const scaled = pts.map(([x, y]) => P(x, y));
    for (let i = 0; i < scaled.length - 1; i++) {
      const t0 = i / (scaled.length - 1);
      const w0 = wStart + (wEnd - wStart) * t0;
      const w1 = wStart + (wEnd - wStart) * ((i + 1) / (scaled.length - 1));
      const [x0, y0] = scaled[i], [x1, y1] = scaled[i + 1];
      inkSeg(x0, y0, x1, y1, w0 * SX, w1 * SX, i);
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      const nHere = segLen * flowerDensity / 68;
      for (let k = 0; k < Math.round(nHere); k++) {
        const f = (k + 0.35 + r() * 0.4) / Math.max(1, Math.round(nHere));
        const fx = x0 + (x1 - x0) * Math.min(0.95, f) + (r() - 0.5) * 12;
        const fy = y0 + (y1 - y0) * Math.min(0.95, f) + (r() - 0.5) * 12 - 4;
        blossomSpots.push({ x: fx, y: fy, s: 0.82 + r() * 0.40 });
      }
    }
    if (isTwig && scaled.length >= 2) {
      const [tx, ty] = scaled[scaled.length - 1];
      blossomSpots.push({ x: tx, y: ty, s: 0.80 + r() * 0.35 });
    }
  }

  drawLimb([[1140, 455], [995, 425], [860, 345], [735, 325], [600, 255], [445, 225]], 24, 7, 0.58, false);
  drawLimb([[735, 325], [605, 355], [478, 372], [355, 405], [265, 398]], 9.5, 2.8, 0.85, true);
  drawLimb([[478, 372], [420, 435], [348, 452]], 4.5, 2.0, 0.7, true);
  drawLimb([[600, 255], [495, 205], [395, 178], [318, 142]], 5.5, 2.2, 0.95, true);
  drawLimb([[495, 205], [445, 148]], 3.4, 1.8, 0.6, true);
  drawLimb([[860, 345], [808, 242], [758, 150], [742, 62]], 10.5, 3.0, 0.85, true);
  drawLimb([[808, 242], [705, 222], [632, 176]], 5.2, 2.2, 0.8, true);
  drawLimb([[758, 150], [822, 98]], 3.5, 1.8, 0.6, true);
  drawLimb([[995, 425], [935, 315], [948, 212], [902, 128]], 9, 2.8, 0.78, true);
  drawLimb([[935, 315], [862, 290]], 4.5, 2.0, 0.6, true);
  drawLimb([[1060, 440], [1008, 350], [1030, 255]], 10, 3.2, 0.55, true);

  function drawBlossom(cx, cy, rad, rot, open) {
    b.save();
    b.translate(cx, cy); b.rotate(rot);
    if (open) {
      // 五瓣阔倒卵形（基部尖收、顶端圆阔微缺，真实梅花瓣形而非椭圆球），五瓣大小略错落
      for (let i = 0; i < 5; i++) {
        b.save();
        b.rotate((i / 5) * Math.PI * 2 + 0.22 + (r() - 0.5) * 0.16);
        const rs = rad * (0.90 + r() * 0.18);
        b.beginPath();
        b.moveTo(0, -rs * 0.06);
        b.bezierCurveTo(rs * 0.28, -rs * 0.58, rs * 0.98, -rs * 0.62, rs * 1.06, -rs * 0.04);
        b.bezierCurveTo(rs * 1.04, rs * 0.46, rs * 0.30, rs * 0.56, 0, rs * 0.06);
        b.closePath();
        const pg = b.createRadialGradient(rs * 0.18, 0, rs * 0.05, rs * 0.62, 0, rs * 0.78);
        pg.addColorStop(0, '#4e040c');
        pg.addColorStop(0.28, '#941020');
        pg.addColorStop(0.72, '#c9192c');
        pg.addColorStop(1, '#e23648');
        b.fillStyle = pg; b.fill();
        // 瓣脉极淡一丝
        b.strokeStyle = 'rgba(120, 8, 20, 0.22)'; b.lineWidth = 0.7;
        b.beginPath(); b.moveTo(rs * 0.12, 0); b.lineTo(rs * 0.82, -rs * 0.04); b.stroke();
        b.restore();
      }
      b.fillStyle = '#56040d';
      b.beginPath(); b.arc(0, 0, rad * 0.19, 0, Math.PI * 2); b.fill();
      // 工笔细蕊：14 根纤细微弯长短不一的淡金丝，顶端极小赭金花药
      b.strokeStyle = 'rgba(255, 232, 176, 0.78)';
      b.lineWidth = Math.max(0.65, rad * 0.05);
      for (let k = 0; k < 14; k++) {
        const a = k * 2.399 + rot;
        const len = rad * (0.38 + (k % 3) * 0.08 + r() * 0.1);
        const lx = Math.cos(a) * len, ly = Math.sin(a) * len;
        b.beginPath();
        b.moveTo(Math.cos(a) * rad * 0.10, Math.sin(a) * rad * 0.10);
        b.quadraticCurveTo(Math.cos(a + 0.1) * len * 0.6, Math.sin(a + 0.1) * len * 0.6, lx, ly);
        b.stroke();
        b.fillStyle = '#f2c46b';
        b.beginPath(); b.arc(lx, ly, rad * 0.055, 0, Math.PI * 2); b.fill();
      }
    } else {
      b.fillStyle = '#260e13';
      b.beginPath(); b.arc(-rad * 0.2, rad * 0.2, rad * 0.52, 0, Math.PI * 2); b.fill();
      const bg = b.createRadialGradient(-rad * 0.2, -rad * 0.2, 0.4, 0, 0, rad);
      bg.addColorStop(0, '#dc2c40'); bg.addColorStop(0.65, '#a80f20'); bg.addColorStop(1, '#650813');
      b.fillStyle = bg;
      b.beginPath(); b.arc(0, 0, rad * 0.82, 0, Math.PI * 2); b.fill();
    }
    b.restore();
  }

  for (const sp of blossomSpots) {
    if (sp.x < 30 || sp.x > W - 65 || sp.y < 55 || sp.y > H - 25) continue;
    const rad = (11.5 + r() * 4.5) * sp.s * SX;
    const isBud = r() < 0.24;
    drawBlossom(sp.x, sp.y, isBud ? rad * 0.62 : rad, r() * 6.28, !isBud);
    if (!isBud && r() < 0.34) {
      const a = r() * 6.28, d = rad * (1.05 + r() * 0.45);
      const ox = sp.x + Math.cos(a) * d, oy = sp.y + Math.sin(a) * d;
      if (ox > 25 && ox < W - 60 && oy > 50 && oy < H - 25) {
        drawBlossom(ox, oy, rad * (0.52 + r() * 0.25), r() * 6.28, r() < 0.5);
      }
    }
  }
  addGrain(b.canvas, seed + 5, 8);
}

export function createSnowPalace(THREE_NS, scene, camera) {
  if (!camera.parent) scene.add(camera);
  const root = new THREE.Group();
  root.position.set(0, 0, 0);
  camera.add(root);

  const shared = {
    uTime: { value: 0 },
    uAspect: { value: camera.aspect || (16 / 9) },
    uWarm: { value: 0 },      // 灯笼点亮温暖度 0..1
    uIron: { value: 0 },      // 打铁花火树银花强度 0..1
    uDawn: { value: 0 },      // 雪霁放晴迎晨光 0..1
    uSnow: { value: 1 },      // 雪势大小
    uDim: { value: 1 },
    uPulse: { value: 0 },     // 钟声脉冲
    uFwGlow: { value: 0 },
  };

  // 把一个四边形贴到相机前方深度 D 平面（按屏幕 UV u0,v0,u1,v1）
  // 记录原始 UV 参数：当 camera.aspect 因手机横竖切换或导出画幅切换而改变时，实时重排所有背景宫阙 Quad，绝不挤在中间或散架
  const placedQuads = [];
  let lastPlacedAspect = -1;
  function placeQuadItem(it, aspect) {
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * it.D;
    const halfW = halfH * aspect;
    it.mesh.position.set(((it.u0 + it.u1) * 0.5 - 0.5) * 2 * halfW, ((it.v0 + it.v1) * 0.5 - 0.5) * 2 * halfH, -it.D);
    it.mesh.scale.set((it.u1 - it.u0) * 2 * halfW, (it.v1 - it.v0) * 2 * halfH, 1);
  }
  function layoutPlacedQuads(aspect) {
    for (const it of placedQuads) placeQuadItem(it, aspect);
    shared.uAspect.value = aspect;
  }
  function addQuadMat(mat, u0, v0, u1, v1, order) {
    const D = 80;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    const item = { mesh, u0, v0, u1, v1, D };
    placedQuads.push(item);
    placeQuadItem(item, camera.aspect || (16 / 9));
    root.add(mesh);
    return mesh;
  }

  function makeCanvasLayer(bC, gC, u0, v0, u1, v1, order, opts = {}) {
    const tB = new THREE.CanvasTexture(bC); tB.colorSpace = THREE.NoColorSpace;
    tB.minFilter = THREE.LinearFilter; tB.magFilter = THREE.LinearFilter; tB.generateMipmaps = false;
    const tG = new THREE.CanvasTexture(gC); tG.colorSpace = THREE.NoColorSpace;
    tG.minFilter = THREE.LinearFilter; tG.magFilter = THREE.LinearFilter; tG.generateMipmaps = false;
    const warmBase = opts.warmBase ?? 0.45;

    const mB = new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: tB }, uDawn: shared.uDawn, uDim: shared.uDim, uWarm: shared.uWarm, uIron: shared.uIron,
        uFireLight: shared.uFwGlow, uWarmBase: { value: warmBase }, uFireTint: { value: opts.fireTint ?? 0.55 },
      },
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tMap; uniform float uDawn, uDim, uWarm, uIron, uFireLight, uWarmBase, uFireTint;
        varying vec2 vUv;
        void main() {
          vec4 t = texture2D(tMap, vUv);
          if (t.a < 0.01) discard;
          vec3 lin = pow(max(t.rgb, vec3(0.0)), vec3(2.2));
          // 雪夜暖红环境光 -> 灯火升温 -> 火树银花金红天光 -> 雪霁粉金晨光
          float warmLevel = uWarmBase + (1.0 - uWarmBase) * uWarm;
          vec3 nightTint = mix(vec3(0.80, 0.68, 0.82), vec3(1.10, 0.98, 1.02), warmLevel);
          vec3 fireTint = vec3(1.26, 0.88, 0.78);
          float fireAmt = clamp(uIron * 0.32 + uFireLight * 0.06, 0.0, 0.45) * uFireTint;
          vec3 col = mix(lin * nightTint, lin * fireTint + vec3(0.018, 0.003, 0.003), fireAmt);
          // 雪霁晨光：温暖明亮，略透粉金晨曦（保留朱砂红与金蕊饱和度，不洗白）
          vec3 dawnCol = lin * vec3(1.28, 1.15, 1.20) + vec3(0.032, 0.012, 0.016);
          col = mix(col, dawnCol, uDawn);
          // 灯笼未点亮前的压暗在 glow 层控制，本体只压一点点
          col *= mix(0.78, 1.0, uDim);
          gl_FragColor = vec4(col, t.a);
        }`,
    });
    const mG = new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: tG }, uDawn: shared.uDawn, uDim: shared.uDim, uWarm: shared.uWarm, uPulse: shared.uPulse, uTime: shared.uTime,
        uWarmBase: { value: warmBase }, uSway: { value: opts.sway ?? 0 },
      },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime, uSway; varying vec2 vUv;
        void main(){
          vUv = uv;
          vec3 p = position;
          if (uSway > 0.0) {
            // 围绕挂点（画布上方中点）极轻微摆动（模拟风吹灯笼）
            float ang = sin(uTime * 1.15) * uSway + sin(uTime * 0.53) * uSway * 0.4;
            vec2 pivot = vec2(0.0, 240.0);
            vec2 rel = p.xy - pivot;
            p.xy = pivot + vec2(rel.x * cos(ang) - rel.y * sin(ang), rel.x * sin(ang) + rel.y * cos(ang));
          }
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D tMap; uniform float uDawn, uDim, uWarm, uPulse, uTime, uWarmBase;
        varying vec2 vUv;
        void main() {
          vec4 g = texture2D(tMap, vUv);
          // 必须乘回 alpha！Canvas 非预乘贴图在渐变边缘 alpha 趋零但 RGB 仍满值，不乘 a 会画成硬边圆盘！
          vec3 lin = pow(max(g.rgb * g.a, vec3(0.0)), vec3(2.2));
          float flick = 0.94 + 0.06 * sin(uTime * 2.7 + vUv.x * 19.0) * sin(uTime * 1.3 + vUv.y * 11.0);
          float amp = (uWarmBase + (1.0 - uWarmBase) * uWarm) * flick;
          amp *= (1.0 + uPulse * 0.35);
          // 雪霁后灯笼转为白天柔和的装饰灯，发光大幅退去
          amp *= mix(1.0, 0.10, uDawn);
          amp *= mix(0.65, 1.0, uDim);
          gl_FragColor = vec4(lin * amp * 1.15, 1.0);
        }`,
    });
    const a = addQuadMat(mB, u0, v0, u1, v1, order);
    const bMesh = addQuadMat(mG, u0, v0, u1, v1, order + 1);
    // 让 glow 网格与 base 同步摆动
    bMesh.material.vertexShader = bMesh.material.vertexShader; // 保持引用
    return { mB, mG, a, bMesh };
  }

  // ============ 1) 天空、红霞、午门钟声音环与雪后广场大地（全屏程序化 Shader） ============
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime, uAspect: shared.uAspect, uWarm: shared.uWarm, uIron: shared.uIron, uDawn: shared.uDawn,
      uDim: shared.uDim, uPulse: shared.uPulse, uFwGlow: shared.uFwGlow,
      uFwA: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0.5, 0.5, 0)) },
    },
    depthTest: false, depthWrite: false, transparent: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform float uTime, uAspect, uWarm, uIron, uDawn, uDim, uPulse, uFwGlow;
      uniform vec3 uFwA[8];
      varying vec2 vUv;
      #define H ${GROUND_Y.toFixed(4)}

      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p){
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
        return s;
      }

      // 钟声音环（从午门正楼匾额 (0.5, 0.268) 荡开的金色光环）
      vec3 bellRings(vec2 uv) {
        vec2 d = (uv - vec2(0.50, 0.268)) * vec2(uAspect, 1.0);
        float r = length(d);
        vec3 sum = vec3(0.0);
        float times[4];
        times[0] = 13.35; times[1] = 14.12; times[2] = 17.74; times[3] = 17.90;
        for (int i = 0; i < 4; i++) {
          float age = uTime - times[i];
          if (age > 0.0 && age < 3.2) {
            float rad = age * 0.34;
            float w = 0.0045 + age * 0.0018;
            float ring = exp(-pow((r - rad) / w, 2.0)) * exp(-age * 1.15) * smoothstep(0.0, 0.15, age);
            sum += vec3(1.0, 0.74, 0.30) * ring * 0.85;
          }
        }
        return sum;
      }

      void main() {
        vec2 uv = vUv;
        vec3 col;
        if (uv.y >= H) {
          // ================= 夜空与火树银花天幕 =================
          float h = clamp((uv.y - H) / (1.0 - H), 0.0, 1.0); // 0 地平线 -> 1 天顶
          // 雪夜底色：深绛紫黑天顶 -> 酒红 -> 地平线被宫灯映成暖胭脂红（彻底脱离冷蓝夜空）
          vec3 cTopNight = vec3(0.035, 0.014, 0.032);
          vec3 cMidNight = mix(vec3(0.11, 0.028, 0.045), vec3(0.21, 0.045, 0.048), uWarm);
          vec3 cHorNight = mix(vec3(0.30, 0.075, 0.095), vec3(0.52, 0.125, 0.11), uWarm);
          vec3 sky = mix(cHorNight, cMidNight, smoothstep(0.0, 0.26, h));
          sky = mix(sky, cTopNight, smoothstep(0.18, 0.85, h));

          // 天空云层（被下方灯火与烟花染红的流云）
          vec2 cp = vec2(uv.x * 2.4 * uAspect + uTime * 0.008, uv.y * 5.5);
          float cloud = fbm(cp + vec2(fbm(cp * 1.6) * 0.8, 0.0));
          float cMask = smoothstep(0.42, 0.78, cloud) * (1.0 - smoothstep(0.55, 0.95, h));
          vec3 cloudEdge = mix(vec3(0.30, 0.09, 0.12), vec3(0.78, 0.26, 0.14), uWarm);
          sky = mix(sky, sky * 0.85 + cloudEdge * 0.34, cMask * 0.65);

          // 雪霁春信天空：粉金、蜜桃橘与淡玫瑰紫（雪后初晴的温柔朝霞）
          vec3 cTopD = vec3(0.28, 0.16, 0.26);
          vec3 cMidD = vec3(0.68, 0.32, 0.28);
          vec3 cHorD = vec3(1.05, 0.62, 0.34);
          vec3 skyD = mix(cHorD, cMidD, smoothstep(0.0, 0.28, h));
          skyD = mix(skyD, cTopD, smoothstep(0.22, 0.95, h));
          float cloudD = fbm(vec2(uv.x * 2.6 * uAspect - uTime * 0.006, uv.y * 6.2));
          float cmD = smoothstep(0.45, 0.80, cloudD);
          skyD = mix(skyD, vec3(1.25, 0.88, 0.64), cmD * 0.45 * (1.0 - h * 0.6));
          // 雪后朝阳辉光（从午门上方升起）
          float sunGlow = exp(-pow(length((uv - vec2(0.50, 0.34)) * vec2(uAspect * 0.75, 1.2)), 2.0) / 0.11);
          skyD += vec3(0.95, 0.55, 0.24) * sunGlow * 0.65;

          col = mix(sky, skyD, uDawn);

          // 漫天大雪在低空形成的「暖红雪霭」（贴着宫墙与天脚流动的红雾，让夜空湿润温柔）
          float mist = fbm(vec2(uv.x * 4.0 * uAspect + uTime * 0.03, uv.y * 18.0 - uTime * 0.015));
          float mistBand = exp(-pow(max(0.0, h) / 0.13, 1.4));
          vec3 mistCol = mix(vec3(0.36, 0.12, 0.14), vec3(0.68, 0.23, 0.14), uWarm);
          col = mix(col, mistCol, mistBand * (0.45 + 0.3 * mist) * (1.0 - uDawn * 0.75));
          // 雪后晨雾（金粉玫瑰雾）
          col = mix(col, vec3(0.95, 0.58, 0.44), exp(-pow(max(0.0, h) / 0.09, 1.5)) * uDawn * (0.25 + 0.2 * mist));

          // 火树银花天幕映红（深邃酒红与琥珀云霞，把黑红夜空映暖，但绝不冲成一片橘黄奶茶雾！）
          float skyFire = clamp(uIron * 0.48 + uFwGlow * 0.05, 0.0, 0.95);
          float fireCloud = fbm(vec2(uv.x * 3.0 * uAspect - uTime * 0.05, uv.y * 4.2 + uTime * 0.03));
          vec3 fireSkyCol = mix(vec3(0.56, 0.07, 0.035), vec3(0.92, 0.28, 0.07), fireCloud);
          col += fireSkyCol * skyFire * (0.16 + 0.30 * fireCloud) * (1.0 - smoothstep(0.62, 0.95, h)) * (1.0 - uDawn);

          // 远景雪山/远城柔焦剪影（两层低对比雪岭，融在雪雾里，不做黑硬贴纸）
          float ridge1 = 0.275 + 0.025 * sin(uv.x * 9.0 + 1.2) + 0.015 * sin(uv.x * 23.0) + 0.02 * fbm(vec2(uv.x * 12.0, 3.0));
          float r1m = 1.0 - smoothstep(ridge1 - 0.003, ridge1 + 0.003, uv.y);
          vec3 farMtn1 = mix(vec3(0.19, 0.06, 0.08), vec3(0.30, 0.10, 0.11), uWarm);
          col = mix(col, mix(farMtn1, vec3(0.92, 0.58, 0.48), uDawn), r1m * 0.52 * (1.0 - uDawn * 0.3));
          float ridge2 = 0.250 + 0.014 * sin(uv.x * 14.0 + 4.0) + 0.012 * sin(uv.x * 37.0 + 2.0);
          float r2m = 1.0 - smoothstep(ridge2 - 0.002, ridge2 + 0.002, uv.y);
          col = mix(col, mix(vec3(0.15, 0.05, 0.07), vec3(0.78, 0.44, 0.38), uDawn), r2m * 0.50 * (1.0 - uDawn * 0.3));

          // 名字段与信纸后方对比保护（压暗局部暖雾，让金字朱印和墨迹最突出）
          float nameZone = exp(-pow((uv.x - 0.50) / 0.23, 2.0) - pow((uv.y - 0.52) / 0.24, 2.0));
          col *= (1.0 - nameZone * (1.0 - uDim) * 0.55);
          float paperZone = exp(-pow((uv.x - 0.625) / 0.20, 2.0) - pow((uv.y - 0.49) / 0.24, 2.0));
          col = mix(col, col * 0.68, paperZone * uDawn * 0.65);

          // 天上烟花与钟声的实时光晕
          for (int i = 0; i < 8; i++) {
            vec3 f = uFwA[i];
            if (f.z > 0.001) {
              vec2 d = (uv - f.xy) * vec2(uAspect, 1.0);
              col += vec3(1.0, 0.48, 0.16) * exp(-dot(d, d) / 0.024) * f.z * 0.07;
            }
          }
          col += bellRings(uv);
          col *= uDim;
        } else {
          // ================= 雪后广场大地（透视世界坐标雪原：近大远小雪丘、冷蓝雪影与暖灯受光冷暖对比） =================
          float p = (H - uv.y) / H; // 0 远地平线 -> 1 近镜头地面
          // 把屏幕坐标映射回地面三维平面（透视除法），雪丘与颗粒近大远小，绝不产生水平波纹！
          float depth = 0.14 / max(0.018, p * 0.92 + 0.03);
          vec2 gp = vec2((uv.x - 0.5) * uAspect * depth, depth * 1.35);
          float snowBig = fbm(gp * vec2(0.75, 0.95) + vec2(3.1, 7.2));
          float snowMid2 = fbm(gp * vec2(1.9, 2.3) + vec2(11.0, 2.0));
          float snowFine = vnoise(gp * 18.0);
          float ridgeVal = snowBig * 0.62 + snowMid2 * 0.34 + snowFine * 0.04;
          float ridgeLit = smoothstep(0.28, 0.72, ridgeVal);

          // 雪的本色：受天光处是柔软冷亮雪色，背光处带青蓝雪影，受红灯笼暖照处泛暖米金
          vec3 snowLitNight = mix(vec3(0.40, 0.37, 0.46), vec3(0.62, 0.49, 0.47), uWarm);
          vec3 snowShadeNight = mix(vec3(0.15, 0.14, 0.24), vec3(0.28, 0.22, 0.29), uWarm);
          float fireGround = clamp(uIron * 0.85 + uFwGlow * 0.05, 0.0, 1.1);
          vec3 snowLitFire = vec3(0.88, 0.44, 0.20);
          vec3 snowShadeFire = vec3(0.28, 0.11, 0.16);
          // 雪霁晨光：奶油金暖雪顶 + 藕蓝冷雪影（干净通透，不像草莓奶油）
          vec3 snowLitDawn = vec3(1.06, 0.86, 0.72);
          vec3 snowShadeDawn = vec3(0.50, 0.45, 0.57);

          // 宫墙根下的暖红灯光映雪带（沿着左右宫墙走向自然铺开，用 noise 打散）
          float leftWallBand = exp(-pow(max(0.0, uv.x - 0.02) / 0.20, 1.6));
          float rightWallBand = exp(-pow(max(0.0, 0.98 - uv.x) / 0.20, 1.6));
          float wallGlow = (leftWallBand + rightWallBand) * exp(-p * 2.6) * (0.25 + 0.75 * uWarm);
          float centerLantern = exp(-pow((uv.x - 0.50) / 0.24, 2.0)) * exp(-p * 3.5) * uWarm * 0.35;

          vec3 cNight = mix(snowShadeNight, snowLitNight, ridgeLit);
          cNight += vec3(0.34, 0.06, 0.035) * wallGlow * (0.65 + 0.35 * ridgeLit) + vec3(0.22, 0.10, 0.04) * centerLantern;
          cNight = mix(cNight, mix(snowShadeFire, snowLitFire, ridgeLit), fireGround * 0.46 * (1.0 - uDawn));
          vec3 cDawn = mix(snowShadeDawn, snowLitDawn, clamp(ridgeLit * 0.9 + 0.1, 0.0, 1.0));
          col = mix(cNight, cDawn, uDawn);

          // 雪粒极细微闪（近处几颗冰晶反光，不喧宾夺主）
          float glint = step(0.985, hash(floor(uv * vec2(1920.0, 1080.0)) + floor(uTime * 2.0))) * ridgeLit * 0.08 * smoothstep(0.05, 0.4, p);
          col += vec3(glint);

          // 远处地平线雪雾融入（地平线在 H 处平滑柔化，绝无硬切边）
          float fogEdge = exp(-pow(p / 0.024, 2.0));
          col = mix(col, mix(mix(vec3(0.34, 0.11, 0.13), vec3(0.52, 0.17, 0.12), uWarm), vec3(1.04, 0.66, 0.40), uDawn), fogEdge * 0.86);

          // 烟花/打铁花映在雪地上的金红柔光斑块
          for (int i = 0; i < 8; i++) {
            vec3 f = uFwA[i];
            if (f.z > 0.001) {
              float dx2 = (uv.x - f.x + (snowMid2 - 0.5) * 0.03) * uAspect;
              col += vec3(1.0, 0.45, 0.14) * exp(-dx2 * dx2 / 0.02) * exp(-p * 3.2) * f.z * 0.11;
            }
          }
          // 名字与信纸保护
          float paperZone = exp(-pow((uv.x - 0.625) / 0.20, 2.0) - pow((uv.y - 0.45) / 0.20, 2.0));
          col *= 1.0 - paperZone * uDawn * 0.20;
          col *= mix(0.85, 1.0, uDim);
        }
        // 胶片微抖动 dithering，消除大面积天空/雪地渐变的色带廉价感
        col += (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.007;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const skyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
  skyQuad.frustumCulled = false; skyQuad.renderOrder = -1200;
  scene.add(skyQuad);

  // ============ 2) 两道朱红宫墙长廊（从画面两侧沿透视向午门收拢，墙上挂满红灯笼） ============
  const leftWall = (() => {
    const [bC, b] = makeCanvas(1500, 360);
    const W = bC.width, H = bC.height;
    const [gC, g] = makeCanvas(1500, 360);
    drawRedWallSegment(
      b, g,
      [0, H * 0.94], [0, H * 0.24],
      [W, H * 0.94], [W, H * 0.68],
      { lamps: 5 }
    );
    return { bC, gC };
  })();
  // 左墙平缓向远方收拢（不再是陡滑梯，而是雪道两侧延伸的红宫墙）
  addGrain(leftWall.bC, 71, 9);
  makeCanvasLayer(leftWall.bC, leftWall.gC, -0.03, GROUND_Y - 0.004, 0.42, 0.325, -1030, { warmBase: 0.30 });

  const rightWall = (() => {
    const [bC, b] = makeCanvas(1500, 380);
    const W = bC.width, H = bC.height;
    const [gC, g] = makeCanvas(1500, 380);
    drawRedWallSegment(
      b, g,
      [W, H * 0.94], [W, H * 0.24],
      [0, H * 0.94], [0, H * 0.68],
      { lamps: 4 }
    );
    return { bC, gC };
  })();
  addGrain(rightWall.bC, 72, 9);
  makeCanvasLayer(rightWall.bC, rightWall.gC, 0.725, GROUND_Y - 0.004, 1.03, 0.320, -1030, { warmBase: 0.30 });

  // 竖屏窄画幅专用：午门右侧与右宫墙之间的连接宫墙垫层（横屏 aspect>=1.45 时隐藏，保证横屏定稿 0 像素变化）
  const wallJoinLayer = (() => {
    const [bC, b] = makeCanvas(600, 380);
    const [gC, g] = makeCanvas(600, 380);
    drawRedWallSegment(
      b, g,
      [600, 380 * 0.94], [600, 380 * 0.58],
      [0, 380 * 0.94], [0, 380 * 0.62],
      { lamps: 1 }
    );
    addGrain(bC, 73, 9);
    return makeCanvasLayer(bC, gC, 0.60, GROUND_Y - 0.004, 0.80, 0.320, -1032, { warmBase: 0.30 });
  })();

  // ============ 3) 中央午门城楼（宽阔低平、比例端正地立在雪雾里，窗光含蓄） ============
  const gate = pairGate();
  function pairGate() {
    const [bC, b] = makeCanvas(1400, 290);
    const [gC, g] = makeCanvas(1400, 290);
    drawMeridianGate(b, g, 1400, 290, 888);
    addGrain(bC, 889, 5);
    return { bC, gC };
  }
  // 宽 0.31（595px），画布比 1400:290 -> 高 = 595 * (290/1400) / 1080 = 0.1142，顶 v=0.3342 低于下句诗
  makeCanvasLayer(gate.bC, gate.gC, 0.345, GROUND_Y - 0.002, 0.655, 0.3342, -1015, { warmBase: 0.35 });

  // ============ 4) 左下前景：迎春阙楼（单檐庑殿顶门楼骑坐在朱红城台上，右接连续宫墙通往午门，无内嵌冲突墙、无悬空灯） ============
  // 画布 1144x600 与屏幕世界宽高比严格 1:1 匹配（宽 0.27 屏宽 -> 高 = 0.27*16/(9*(1144/600)) = 0.25175），绝不拉伸压扁
  const leftFore = (() => {
    const [bC, b] = makeCanvas(1144, 600);
    const [gC, g] = makeCanvas(1144, 600);
    drawLeftGateTower(b, g, 1144, 600, 202601);
    return { bC, gC };
  })();
  makeCanvasLayer(leftFore.bC, leftFore.gC, -0.045, GROUND_Y - 0.004, 0.225, GROUND_Y - 0.004 + 0.25175, -960, { warmBase: 0.34 });

  // ============ 5) 右侧前景：近景朱红大柱 + 覆雪飞檐 + 两只精致大红灯笼（在宣纸右侧 u>0.83，绝不挡信笺） ============
  // 灯笼使用独立 Quad 贴图（带摆动动画）
  function addSwingLantern(pair, u0, v0, u1, v1, order, swayAmp, pivotUvX, pivotUvY) {
    const tB = new THREE.CanvasTexture(pair.bC); tB.colorSpace = THREE.NoColorSpace;
    tB.minFilter = THREE.LinearFilter; tB.magFilter = THREE.LinearFilter; tB.generateMipmaps = false;
    const tG = new THREE.CanvasTexture(pair.gC); tG.colorSpace = THREE.NoColorSpace;
    tG.minFilter = THREE.LinearFilter; tG.magFilter = THREE.LinearFilter; tG.generateMipmaps = false;
    const vert = `
      uniform float uTime, uSway; varying vec2 vUv;
      void main(){
        vUv = uv;
        // 围绕画布顶部挂点 (0.5, 1.0) 摆动
        vec3 p = position;
        float ang = sin(uTime * 1.05 + ${pivotUvX.toFixed(2)}) * uSway + sin(uTime * 2.1) * uSway * 0.2;
        vec2 piv = vec2(0.0, ${(v1 - v0).toFixed(5)} * 40.0); // 挂点相对 quad 局部中心的偏移（在局部空间算）
        // PlaneGeometry(1,1) 的局部坐标在 [-0.5,0.5]，缩放前 pivot 在 (0, 0.5)
        vec2 rel = position.xy - vec2(0.0, 0.5);
        float c = cos(ang), s = sin(ang);
        p.xy = vec2(0.0, 0.5) + vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p * vec3(1.0), 1.0);
        // 注意：mesh.scale 已乘在 modelMatrix 里，若直接在 position.xy（-0.5..0.5）旋转再乘 scale，挂点偏移会随 scale 不同而变化
        // 改为在变换后的局部坐标中旋转，这里直接在 JS 传世界尺寸比例
      }`;
    // 更精确的顶点 shader：在局部 [-0.5,0.5] 归一化坐标中按真实宽高比旋转
    const wWorld = (u1 - u0), hWorld = (v1 - v0);
    const vertExact = `
      uniform float uTime; varying vec2 vUv;
      void main(){
        vUv = uv;
        vec2 local = position.xy; // [-0.5, 0.5]
        // 转换成真实像素比例（以 1920x1080 屏宽为参考）
        vec2 wp = vec2(local.x * ${wWorld.toFixed(4)} * 16.0, local.y * ${hWorld.toFixed(4)} * 9.0);
        vec2 piv = vec2(0.0, ${(hWorld * 0.5 * 9.0).toFixed(5)}); // 顶部中点为挂点
        vec2 rel = wp - piv;
        float ang = sin(uTime * 1.05 + ${pivotUvX.toFixed(2)}) * ${swayAmp.toFixed(4)} + sin(uTime * 2.1 + ${pivotUvY.toFixed(2)}) * ${(swayAmp * 0.22).toFixed(4)};
        float c = cos(ang), s = sin(ang);
        wp = piv + vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c);
        local = vec2(wp.x / (${wWorld.toFixed(4)} * 16.0), wp.y / (${hWorld.toFixed(4)} * 9.0));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(local, position.z, 1.0);
      }`;

    const mB = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: tB }, uTime: shared.uTime, uDawn: shared.uDawn, uWarm: shared.uWarm, uDim: shared.uDim, uIron: shared.uIron },
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: vertExact,
      fragmentShader: `
        uniform sampler2D tMap; uniform float uDawn, uWarm, uDim, uIron; varying vec2 vUv;
        void main(){
          vec4 t = texture2D(tMap, vUv);
          if (t.a < 0.01) discard;
          vec3 lin = pow(max(t.rgb, vec3(0.0)), vec3(2.2));
          vec3 col = lin * mix(vec3(0.95, 0.85, 0.90), vec3(1.18, 1.08, 1.0), uWarm);
          col = mix(col, lin * vec3(1.32, 1.16, 1.12) + vec3(0.04, 0.015, 0.012), uDawn);
          col *= mix(0.85, 1.0, uDim);
          gl_FragColor = vec4(col, t.a);
        }`,
    });
    const mG = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: tG }, uTime: shared.uTime, uDawn: shared.uDawn, uWarm: shared.uWarm, uDim: shared.uDim },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: vertExact,
      fragmentShader: `
        uniform sampler2D tMap; uniform float uDawn, uWarm, uDim, uTime; varying vec2 vUv;
        void main(){
          vec4 g = texture2D(tMap, vUv);
          float flick = 0.93 + 0.07 * sin(uTime * 3.1 + vUv.x * 5.0);
          float amp = (0.40 + 0.60 * uWarm) * flick * (1.0 - uDawn * 0.86) * mix(0.75, 1.0, uDim);
          // 乘回 alpha 还原真实径向光强，杜绝灯笼外圈硬边红环
          gl_FragColor = vec4(pow(max(g.rgb * g.a, vec3(0.0)), vec3(2.2)) * amp * 1.35, 1.0);
        }`,
    });
    addQuadMat(mB, u0, v0, u1, v1, order);
    addQuadMat(mG, u0, v0, u1, v1, order + 1);
  }

  // 右侧前景建筑框架（朱红柱子 + 挑出的金瓦覆雪飞檐）
  const rightFore = (() => {
    const [bC, b] = makeCanvas(800, 1100);
    const W = bC.width, H = bC.height;
    // 右侧近景大朱红柱（竖立在 u 靠右的位置）
    drawRedPillar(b, W * 0.76, H * 0.98, H * 0.86, W * 0.15);
    // 金属暗金柱箍（用渐变非纯黄块）
    const rg2 = b.createLinearGradient(W * 0.685, 0, W * 0.835, 0); rg2.addColorStop(0, '#4e3012'); rg2.addColorStop(0.45, '#c99c4c'); rg2.addColorStop(1, '#3e250e');
    b.fillStyle = rg2;
    b.fillRect(W * 0.685, H * 0.20, W * 0.15, 8);
    b.fillRect(W * 0.685, H * 0.12, W * 0.15, 8);
    // 从右上探出的覆雪金琉璃飞檐
    drawGoldRoofSnow(b, makeGlowStub(), W * 0.70, H * 0.16, W * 1.05, H * 0.14, W * 0.06, 0.62, 77);
    function makeGlowStub() { return { strokeStyle: null, lineWidth: 1, beginPath(){}, moveTo(){}, quadraticCurveTo(){}, stroke(){} }; }
    // 二次描绘把金边画到 glow 画布需要单独 canvas：此处简单返回 bC 即可
    return { bC };
  })();
  const [rfGC, rfg] = makeCanvas(800, 1100);
  // 给右前景檐口补发光金边（与屋顶同位置）
  rfg.strokeStyle = 'rgba(255, 192, 96, 0.75)'; rfg.lineWidth = 3;
  rfg.beginPath();
  rfg.moveTo(800 * 0.70 - 800 * 1.05 * 0.5 - 800 * 0.06, 1100 * 0.16 - 1100 * 0.14 * 0.12);
  rfg.quadraticCurveTo(800 * 0.70, 1100 * 0.16 + 1100 * 0.14 * 0.14, 800 * 0.70 + 800 * 1.05 * 0.5 + 800 * 0.06, 1100 * 0.16 - 1100 * 0.14 * 0.12);
  rfg.stroke();
  makeCanvasLayer(rightFore.bC, rfGC, 0.835, GROUND_Y - 0.004, 1.075, 0.72, -900, { warmBase: 0.40 });

  // 挂在右侧飞檐下的两只大红灯笼（严格按 512:700 画布比例映射不拉伸；挂绳顶端藏在飞檐实体里，流苏垂在宣纸右侧）
  const lanA = makePalaceLanternPair(101, true);
  const lanB = makePalaceLanternPair(102, true);
  addSwingLantern(lanA, 0.830, 0.2734, 0.990, 0.662, -905, 0.022, 1.1, 0.4);
  addSwingLantern(lanB, 0.920, 0.3927, 1.035, 0.672, -906, 0.026, 2.7, 1.3);

  // ============ 6) 右上水墨红梅（雪压虬枝、朱砂点花，尾帧随风落瓣寄春信） ============
  const plum = (() => {
    const [bC, b] = makeCanvas(1100, 560);
    const [gC, g] = makeCanvas(1100, 560);
    drawPlumBranch(b, g, 1100, 560, 2027);
    return { bC, gC };
  })();
  // 梅花画布 u ∈ [0.66, 1.03], v ∈ [0.64, 0.99]（梅花伸展于右上夜空，疏枝映天，不压右侧灯笼与信笺）
  const plumLayer = makeCanvasLayer(plum.bC, plum.gC, 0.66, 0.64, 1.03, 0.99, -840, { warmBase: 0.85 });

  // ============ 7) 三层景深飞雪（GPU 解析雪花，柔光 bokeh 不硬边，背景层在主体之后绘制绝不遮字） ============
  function makeSnowLayer(count, sizeMin, sizeMax, opacity, order, speedScale, seed, edgeOnly = false) {
    const pos = new Float32Array(count * 3);
    const info = new Float32Array(count * 4); // u0, v0(phase), size, speed
    const r = mulberry32(seed);
    for (let i = 0; i < count; i++) {
      info[i * 4] = edgeOnly ? (i % 2 === 0 ? r() * 0.12 : 0.88 + r() * 0.12) : r();
      info[i * 4 + 1] = r();
      info[i * 4 + 2] = sizeMin + r() * (sizeMax - sizeMin);
      info[i * 4 + 3] = (0.045 + r() * 0.045) * speedScale;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); // 全由 shader 计算
    geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uSnow: shared.uSnow, uWarm: shared.uWarm, uIron: shared.uIron, uDawn: shared.uDawn, uDim: shared.uDim, uResY: { value: 1080 } },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.NormalBlending,
      vertexShader: `
        attribute vec4 aInfo;
        uniform float uTime, uSnow, uResY;
        varying float vA;
        varying float vSeed;
        void main() {
          float u0 = aInfo.x, ph = aInfo.y, sz = aInfo.z, spd = aInfo.w;
          // 下落 + 正弦横向打旋（雪花随风飘舞，非直线下坠）
          float t = uTime * spd + ph;
          float y = 1.06 - fract(t) * 1.16;
          float x = fract(u0 + sin(uTime * 0.6 + ph * 31.0) * 0.024 + sin(uTime * 1.3 + ph * 17.0) * 0.010 + (1.0 - y) * 0.045);
          // 雪停时通过 uSnow 减少可见数量（把相位排序在 uSnow 之外的隐藏）
          vA = step(fract(ph * 7.31), uSnow) * smoothstep(-0.05, 0.06, y) * smoothstep(1.08, 0.98, y);
          vSeed = ph;
          gl_Position = vec4(x * 2.0 - 1.0, y * 2.0 - 1.0, 0.0, 1.0);
          gl_PointSize = sz * (uResY / 1080.0);
        }`,
      fragmentShader: `
        uniform float uWarm, uIron, uDawn, uDim, uTime;
        varying float vA;
        varying float vSeed;
        void main() {
          if (vA < 0.01) discard;
          vec2 q = (gl_PointCoord - 0.5) * 2.0;
          float r = length(q);
          // 柔和失焦雪团（中心饱满柔白、边缘奶油化开，绝不是硬圆饼）
          float body = exp(-r * r * 2.8);
          // 雪花颜色：映着红金灯火与天空火光的暖白雪
          vec3 snowCol = mix(vec3(1.05, 0.82, 0.82), vec3(1.25, 1.05, 0.85), clamp(uIron * 0.7 + uWarm * 0.3, 0.0, 1.0));
          snowCol = mix(snowCol, vec3(1.25, 1.12, 1.06), uDawn);
          float a = body * vA * ${opacity.toFixed(3)} * mix(0.85, 1.0, uDim);
          gl_FragColor = vec4(snowCol, a);
        }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = order;
    scene.add(pts); // 直接挂 scene（NDC 全屏绘制），不受相机摆动干扰
    return mat;
  }
  const snowFar = makeSnowLayer(620, 3.5, 8, 0.40, -980, 1.2, 11);     // 远景细雪（在红墙后）
  const snowMid = makeSnowLayer(360, 8, 16, 0.46, -820, 0.9, 12);      // 中景雪（清晰柔白小雪团）
  const snowBokeh = makeSnowLayer(14, 32, 56, 0.065, -780, 0.55, 13, true); // 只点缀在最左右边缘的极淡镜头景深雪斑

  // ============ 8) 火树银花打铁花粒子（两侧钢花火树向两侧天空扇形喷溅抛物线火星，深色夜空衬底，火星颗粒分明） ============
  const ironMat = (() => {
    const N = 2800;
    const info = new Float32Array(N * 4); // vx(UV/s), vy(UV/s), phaseOffset, emitterId
    const info2 = new Float32Array(N * 4); // originX(UV), originY(UV), life, size
    const r = mulberry32(1600);
    for (let i = 0; i < N; i++) {
      // 4 个发射点：左外、左内、右内、右外，从宫墙外广场两侧点燃！
      const e = i % 4;
      const ox = [0.05, 0.16, 0.84, 0.95][e];
      const oy = 0.228;
      // 向外偏两侧天空打扇形：左侧往左上方抛，右侧往右上方抛（中央留给主烟花，不糊中间！）
      const leftSide = e < 2;
      const ang = leftSide ? (Math.PI * (0.56 + r() * 0.36)) : (Math.PI * (0.08 + r() * 0.36));
      const spd = 0.34 + r() * 0.46;
      info[i * 4] = Math.cos(ang) * spd * 0.72; // 水平 UV/s（乘 0.72 抵消 16:9 拉伸感）
      info[i * 4 + 1] = Math.sin(ang) * spd * 1.12; // 竖直 UV/s
      info[i * 4 + 2] = r() * 10.0;
      info[i * 4 + 3] = e;
      info2[i * 4] = ox + (r() - 0.5) * 0.014;
      info2[i * 4 + 1] = oy;
      info2[i * 4 + 2] = 1.5 + r() * 1.3;
      info2[i * 4 + 3] = 3.0 + r() * 5.5;   // 火星点大小（小一些更璀璨分明，不大成圆饼）
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aVel', new THREE.BufferAttribute(info, 4));
    geo.setAttribute('aOrig', new THREE.BufferAttribute(info2, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uIron: shared.uIron, uDawn: shared.uDawn, uResY: { value: 1080 } },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec4 aVel, aOrig;
        uniform float uTime, uIron, uResY;
        varying float vAlpha, vHeat;
        void main() {
          float life = aOrig.z;
          float age = mod(uTime * 0.88 + aVel.z, life + 0.55);
          float t = age;
          float lifeRatio = clamp(t / life, 0.0, 1.0);
          vHeat = exp(-t * 1.7);
          // 抛物线：初速度 + 重力下坠（重力加速度约 0.58 UV/s^2）
          vec2 posUv = aOrig.xy + aVel.xy * t + vec2(0.0, -0.29) * t * t;
          float inAir = step(0.0, posUv.y) * step(posUv.y, 0.97) * step(0.0, posUv.x) * step(posUv.x, 1.0);
          float a = uIron * (1.0 - smoothstep(0.58, 1.0, lifeRatio)) * step(t, life) * inAir;
          if (a < 0.005) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0;
            vAlpha = 0.0;
            return;
          }
          vAlpha = a;
          gl_Position = vec4(posUv.x * 2.0 - 1.0, posUv.y * 2.0 - 1.0, 0.0, 1.0);
          gl_PointSize = aOrig.w * (0.75 + 0.45 * vHeat) * (uResY / 1080.0);
        }`,
      fragmentShader: `
        uniform float uTime, uDawn;
        varying float vAlpha, vHeat;
        void main() {
          float alpha = vAlpha;
          if (alpha < 0.01) discard;
          vec2 q = (gl_PointCoord - 0.5) * 2.0;
          q.y *= 1.45; // 沿下落方向微拉长成小火星丝，非圆饼
          float r2 = dot(q, q);
          if (r2 > 1.0) discard;
          float core = exp(-r2 * 5.0);
          // 铁花火星：高温白炽金芯 -> 金橙 -> 冷却朱红，外圈暗红余烬光
          vec3 hot = mix(vec3(1.25, 0.20, 0.03), vec3(2.4, 1.55, 0.62), smoothstep(0.15, 0.85, vHeat));
          hot += vec3(0.8, 0.55, 0.25) * exp(-r2 * 14.0) * vHeat;
          gl_FragColor = vec4(hot * core * 1.15 * alpha * (1.0 - uDawn), 1.0);
        }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = -800;
    scene.add(pts);
    return mat;
  })();

  // ============ 9) 尾帧「梅寄春信」：红梅飘落花瓣（胭脂梅花瓣随风旋落向信笺与雪地） ============
  const petalMat = (() => {
    const N = 26;
    const aP = new Float32Array(N * 4);
    const r = mulberry32(303);
    for (let i = 0; i < N; i++) {
      aP[i * 4] = 0.73 + r() * 0.24;   // 起始 x（右侧梅枝附近）
      aP[i * 4 + 1] = 0.72 + r() * 0.16; // 起始 y
      aP[i * 4 + 2] = i / N * 3.2 + r() * 0.3; // 延迟错开
      aP[i * 4 + 3] = 0.6 + r() * 0.8;  // 尺寸倍率
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aP', new THREE.BufferAttribute(aP, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uDawn: shared.uDawn, uResY: { value: 1080 } },
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `
        attribute vec4 aP; uniform float uTime, uDawn, uResY;
        varying float vA, vRot;
        void main() {
          float age = uTime - (19.6 + aP.z);
          if (age < 0.0 || uDawn < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
          float dur = 7.5;
          float f = age / dur;
          // 向左下方飘向信笺（从 x~0.8 飘到 x~0.52~0.68，y 从 0.8 飘落到雪地 0.12）
          float x = aP.x - f * (0.16 + 0.12 * fract(aP.x * 13.7)) + sin(age * 1.6 + aP.z * 5.0) * 0.018;
          float y = aP.y - f * (aP.y - 0.10) + sin(age * 2.2 + aP.z) * 0.012;
          vRot = age * (1.4 + fract(aP.z) * 1.5);
          vA = smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.82, 1.0, f)) * uDawn;
          gl_Position = vec4(x * 2.0 - 1.0, y * 2.0 - 1.0, 0.0, 1.0);
          gl_PointSize = 13.0 * aP.w * (uResY / 1080.0);
        }`,
      fragmentShader: `
        varying float vA, vRot;
        void main() {
          if (vA < 0.01) discard;
          vec2 q = (gl_PointCoord - 0.5) * 2.0;
          float c = cos(vRot), s = sin(vRot);
          q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
          // 梅花瓣椭圆小水滴形（一端略尖）
          q.y *= 1.65;
          float d = length(q);
          if (d > 0.86) discard;
          float a = (1.0 - smoothstep(0.55, 0.86, d)) * vA * 0.92;
          vec3 col = mix(vec3(0.85, 0.10, 0.16), vec3(0.96, 0.36, 0.42), clamp(q.y * 0.5 + 0.5, 0.0, 1.0));
          gl_FragColor = vec4(col, a);
        }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = 40; // 花瓣在主灯信笺之上飘过（极少量、轻盈小花瓣，呼应「梅寄春信」）
    scene.add(pts);
    return mat;
  })();

  // ============ 9.5) 尾帧主灯「灯火映雪」柔光托底（柔和暖粉晨雾，洗亮主灯身后的墙与雪，让平安牌与整条流苏清晰立体） ============
  {
    const glowMat = new THREE.ShaderMaterial({
      uniforms: { uDawn: shared.uDawn, uWarm: shared.uWarm },
      transparent: true, depthTest: true, depthWrite: false, blending: THREE.NormalBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uDawn, uWarm; varying vec2 vUv;
        void main(){
          vec2 d = vec2((vUv.x - 0.5) * 2.0, (vUv.y - 0.40) * 1.95);
          float r2 = dot(d, d);
          float mask = exp(-r2 * 2.8) * smoothstep(1.0, 0.30, r2);
          float a = mask * (0.14 + 0.34 * uDawn) * (0.6 + 0.4 * uWarm);
          vec3 col = mix(vec3(0.58, 0.22, 0.17), vec3(1.04, 0.85, 0.75), uDawn);
          gl_FragColor = vec4(col, a);
        }`,
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
    // 放在相机局部 z=-50（比主灯/木牌/流苏远得多），开 depthTest 后自动让开主体，只照亮远处背景
    const D = 50;
    const item = { mesh: q, u0: 0.12, v0: 0.06, u1: 0.48, v1: 0.78, D };
    placedQuads.push(item);
    placeQuadItem(item, camera.aspect || (16 / 9));
    q.frustumCulled = false; q.renderOrder = -20; // 在宫墙(-1030/-960)之后绘制，靠深度测试避开所有主体
    root.add(q);
  }

  function update(t, opts = {}) {
    if (Math.abs(camera.aspect - lastPlacedAspect) > 1e-6) {
      lastPlacedAspect = camera.aspect;
      layoutPlacedQuads(camera.aspect);
    }
    const wallJoinVis = camera.aspect < 1.45;
    if (wallJoinLayer.a.visible !== wallJoinVis) { wallJoinLayer.a.visible = wallJoinVis; wallJoinLayer.bMesh.visible = wallJoinVis; }
    shared.uTime.value = t;
    const resY = window.__NYL_EXPORT_H__ || window.innerHeight || 1080;
    snowFar.uniforms.uResY.value = resY;
    snowMid.uniforms.uResY.value = resY;
    snowBokeh.uniforms.uResY.value = resY;
    ironMat.uniforms.uResY.value = resY;
    petalMat.uniforms.uResY.value = resY;

    // 1) 灯火升温（2.2s -> 9.2s 宫墙与广场灯渐亮）
    const warm = smoothstep(2.2, 8.6, t);
    shared.uWarm.value = warm;

    // 2) 名字段轻微压暗背景护字
    const nameDim = t > 6.5 && t < 13.2 ? (1 - 0.16 * smoothstep(6.5, 7.6, t) * (1 - smoothstep(12.2, 13.2, t))) : 1;
    shared.uDim.value = nameDim;

    // 3) 火树银花高潮：13.25s 起喷发，14.1s 首波烟花与钟声共振，17.6~18.6s 最高潮后收势
    let iron = 0;
    if (t >= 13.25 && t <= 19.4) {
      iron = smoothstep(13.25, 14.2, t) * (1 - smoothstep(18.2, 19.4, t));
      // 在烟花爆发时刻额外脉冲增强
      const hits = [14.10, 15.35, 16.70, 17.74];
      let boost = 0;
      for (const h of hits) {
        if (t >= h - 0.05) boost += Math.exp(-(t - h) * 2.2) * 0.38;
      }
      iron = Math.min(1.25, iron + boost * iron);
    }
    shared.uIron.value = iron;

    // 4) 雪霁放晴晨光：18.8s -> 22.4s 雪停、云开、粉金霞光洒下
    const dawn = t >= 18.8 ? smoothstep(18.8, 22.4, t) : 0;
    shared.uDawn.value = dawn;

    // 5) 雪势：跨年时风雪稍大，19s 后迅速停雪
    let snow = 0.78 + 0.22 * iron;
    snow *= (1 - 0.88 * dawn);
    shared.uSnow.value = snow;

    // 6) 钟声音环亮度脉冲
    const pulseTimes = [13.35, 14.12, 17.74, 17.90];
    let pulse = 0;
    for (const pt of pulseTimes) {
      if (t >= pt) pulse += Math.exp(-(t - pt) * 3.2) * 0.9;
    }
    shared.uPulse.value = pulse;

    // 7) 烟花位置强度同步到天空/雪地映光
    let fwGlow = 0;
    const fwA = skyMat.uniforms.uFwA.value;
    if (opts.blooms) {
      for (let i = 0; i < 8; i++) {
        const b = opts.blooms[i];
        if (b && b[1] > 0.01) {
          fwA[i].set(Math.max(0, Math.min(1, b[0])), 0.60, Math.min(1.5, b[1]));
          fwGlow += b[1];
        } else {
          fwA[i].set(0.5, 0.5, 0);
        }
      }
    }
    shared.uFwGlow.value = Math.min(4.0, fwGlow) * 0.4;
  }

  return { root, skyQuad, update };
}
