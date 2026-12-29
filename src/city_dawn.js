// 「万家灯火 · 守岁到破晓」背景叙事模块 v2（纯原创程序化生成）
// 叙事：宝蓝紫子夜（金月与零星守岁灯）→ 牡丹绽放时万家灯火沿屋顶灯海一层层点亮 → 钟楼声波金环与千盏天灯升空 → 新岁破晓金粉朝霞、丁达尔圣光与山腰晨雾
// 构图纪律：楼阁临水而建（水岸线 v=0.222），左翼低于代码窗底 v=0.54，中央山谷 v>0.30 完全净空给牡丹、名字与宣纸。

const WATER_LINE = 0.222; // 水岸/楼阁基座线屏幕 UV 高度

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function smoothstep(e0, e1, x) { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }

// 极小柔光点（严格限制半径，不连片不糊屋顶）
function softGlow(ctx, x, y, r, a, r0 = 255, g0 = 170, b0 = 80) {
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${r0}, ${g0}, ${b0}, ${a})`);
  gr.addColorStop(0.5, `rgba(${r0}, ${Math.round(g0 * 0.72)}, ${Math.round(b0 * 0.6)}, ${a * 0.28})`);
  gr.addColorStop(1, `rgba(${r0}, ${g0}, ${b0}, 0)`);
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// 锐利金线灯带（只勾檐口细边，绝不画成发光水管）
function goldTraceLine(g, drawPath, strength = 1.0) {
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = `rgba(255, 178, 80, ${0.30 * strength})`; g.lineWidth = 3.2; drawPath(g);
  g.strokeStyle = `rgba(255, 228, 158, ${0.96 * strength})`; g.lineWidth = 1.35; drawPath(g);
  g.restore();
}

// 红灯笼：朱红透亮、金箍分明、光晕收敛不粘连
function festivalLantern(b, g, x, y, r) {
  const ry = r * 1.24;
  b.strokeStyle = 'rgba(28, 18, 24, 0.9)'; b.lineWidth = Math.max(0.8, r * 0.09);
  b.beginPath(); b.moveTo(x, y - ry * 1.7); b.lineTo(x, y - ry); b.stroke();
  b.fillStyle = '#4a181d';
  b.beginPath(); b.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); b.fill();

  const gr = g.createRadialGradient(x - r * 0.15, y - ry * 0.1, r * 0.05, x, y, r * 1.12);
  gr.addColorStop(0, '#ffe0a0');
  gr.addColorStop(0.28, '#ff5a28');
  gr.addColorStop(0.72, '#e32219');
  gr.addColorStop(1, '#a81514');
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f5c96e';
  g.fillRect(x - r * 0.44, y - ry - r * 0.10, r * 0.88, r * 0.20);
  g.fillRect(x - r * 0.38, y + ry - r * 0.10, r * 0.76, r * 0.18);
  g.strokeStyle = 'rgba(230, 58, 32, 0.9)'; g.lineWidth = Math.max(0.8, r * 0.13);
  g.beginPath(); g.moveTo(x, y + ry + r * 0.06); g.lineTo(x, y + ry + r * 1.2); g.stroke();
  softGlow(g, x, y, r * 1.42, 0.24, 255, 64, 26);
}

// 深靛琉璃瓦金边飞檐（完整露出屋面瓦垄，不被光雾淹没）
function drawFestRoof(b, g, cx, yEave, w, h, lift, hasLanterns = true) {
  const xL = cx - w * 0.5, xR = cx + w * 0.5;
  const ridgeW = w * 0.36;
  const rxL = cx - ridgeW * 0.5, rxR = cx + ridgeW * 0.5;
  const yRidge = yEave - h;
  const eavePath = (ctx) => { ctx.beginPath(); ctx.moveTo(xL, yEave - lift); ctx.quadraticCurveTo(cx, yEave + h * 0.06, xR, yEave - lift); };

  b.beginPath();
  b.moveTo(rxL, yRidge);
  b.bezierCurveTo(rxL - (rxL - xL) * 0.15, yRidge + h * 0.72, xL + w * 0.19, yEave - lift * 0.45, xL, yEave - lift);
  b.quadraticCurveTo(cx, yEave + h * 0.06, xR, yEave - lift);
  b.bezierCurveTo(xR - w * 0.19, yEave - lift * 0.45, rxR + (xR - rxR) * 0.15, yRidge + h * 0.72, rxR, yRidge);
  b.closePath();
  const roofGr = b.createLinearGradient(xL, yRidge, xR, yEave);
  roofGr.addColorStop(0, '#162038');
  roofGr.addColorStop(0.55, '#223152');
  roofGr.addColorStop(1, '#384468');
  b.fillStyle = roofGr; b.fill();

  b.save(); b.clip();
  const cols = Math.max(12, Math.round(w / 7));
  b.strokeStyle = 'rgba(8, 13, 28, 0.52)'; b.lineWidth = 1.1;
  for (let i = 1; i < cols; i++) {
    const t = i / cols;
    const bx = xL + (xR - xL) * t, tx = rxL + (rxR - rxL) * t;
    b.beginPath(); b.moveTo(tx, yRidge); b.quadraticCurveTo(tx + (bx - tx) * 0.32, yRidge + h * 0.75, bx, yEave - lift * 0.5); b.stroke();
  }
  b.strokeStyle = 'rgba(140, 160, 215, 0.22)'; b.lineWidth = 0.9;
  for (let i = 0; i < cols; i++) {
    const t = (i + 0.5) / cols;
    const bx = xL + (xR - xL) * t, tx = rxL + (rxR - rxL) * t;
    b.beginPath(); b.moveTo(tx, yRidge); b.lineTo(bx, yEave - lift * 0.5); b.stroke();
  }
  // 屋面底部被檐下灯火映暖的一线柔和反光（贴合屋面内，不外溢）
  const warmRoof = b.createLinearGradient(0, yEave - h * 0.25, 0, yEave + h * 0.06);
  warmRoof.addColorStop(0, 'rgba(255, 140, 60, 0)');
  warmRoof.addColorStop(1, 'rgba(255, 140, 60, 0.14)');
  b.fillStyle = warmRoof; b.fillRect(xL, yRidge, w, h + lift + 8);
  b.restore();

  // 正脊与鸱吻
  b.strokeStyle = '#192544'; b.lineWidth = Math.max(2, h * 0.08); b.lineCap = 'round';
  b.beginPath(); b.moveTo(rxL - ridgeW * 0.03, yRidge); b.lineTo(rxR + ridgeW * 0.03, yRidge); b.stroke();
  b.fillStyle = '#243150';
  for (const s of [-1, 1]) {
    const ox = s < 0 ? rxL : rxR;
    b.beginPath();
    b.moveTo(ox - s * 2, yRidge + 2);
    b.quadraticCurveTo(ox + s * ridgeW * 0.11, yRidge - h * 0.26, ox + s * ridgeW * 0.05, yRidge - h * 0.32);
    b.quadraticCurveTo(ox - s * ridgeW * 0.03, yRidge - h * 0.14, ox + s * 1, yRidge + 3);
    b.fill();
  }

  // 檐口锐利金线（base 细暗线 + glow 细亮线）
  b.strokeStyle = 'rgba(160, 118, 66, 0.55)'; b.lineWidth = 1.2; eavePath(b); b.stroke();
  goldTraceLine(g, eavePath, 0.92);
  goldTraceLine(g, (ctx) => { ctx.beginPath(); ctx.moveTo(rxL, yRidge - 1); ctx.lineTo(rxR, yRidge - 1); }, 0.40);

  // 檐下朱金彩画梁枋带（窄而清晰）
  const beamH = Math.max(4.5, h * 0.18);
  b.fillStyle = '#431e22';
  b.beginPath();
  b.moveTo(xL + w * 0.012, yEave - lift + 1.5); b.quadraticCurveTo(cx, yEave + h * 0.06 + 2, xR - w * 0.012, yEave - lift + 1.5);
  b.lineTo(xR - w * 0.03, yEave + beamH - lift * 0.45); b.lineTo(xL + w * 0.03, yEave + beamH - lift * 0.45);
  b.closePath(); b.fill();
  g.strokeStyle = 'rgba(255, 188, 92, 0.48)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(xL + w * 0.04, yEave + beamH * 0.48 - lift * 0.8); g.quadraticCurveTo(cx, yEave + h * 0.06 + beamH * 0.62, xR - w * 0.04, yEave + beamH * 0.48 - lift * 0.8); g.stroke();

  // 檐下成排小红灯笼（间距充足，颗粒分明）
  if (hasLanterns && w > 95) {
    const nL = Math.max(3, Math.floor(w / 46));
    const lr = Math.max(2.8, Math.min(6.4, w * 0.0125));
    for (let i = 0; i < nL; i++) {
      const t = (i + 0.5) / nL;
      const lx = xL + w * 0.10 + w * 0.80 * t;
      const sag = Math.sin(Math.PI * t) * h * 0.06 - lift * Math.pow(Math.abs(t - 0.5) * 2, 3);
      const ly = yEave + sag + beamH + lr * 1.55;
      festivalLantern(b, g, lx, ly, lr);
    }
  }
}

// 朱漆柱廊与暖窗（白暖金/琥珀金/朱红三色温层次）
function drawFestStory(b, g, cx, yBase, w, h, cols, rnd, litBias = 0.86) {
  const x0 = cx - w * 0.5;
  const wallGr = b.createLinearGradient(x0, yBase - h, x0 + w, yBase);
  wallGr.addColorStop(0, '#2a1c2a'); wallGr.addColorStop(0.5, '#3b242d'); wallGr.addColorStop(1, '#261928');
  b.fillStyle = wallGr; b.fillRect(x0, yBase - h, w, h);

  const colW = w / cols;
  const winPalette = ['#ffe3a0', '#ffd074', '#fff0c8', '#ffc25e', '#ffe8b5', '#ffbe52'];
  for (let i = 0; i < cols; i++) {
    const wx = x0 + i * colW + colW * 0.20;
    const ww = colW * 0.60;
    const wy = yBase - h * 0.83;
    const wh = h * 0.63;
    const isLit = rnd() < litBias;
    const wc = winPalette[Math.floor(rnd() * winPalette.length)];

    b.fillStyle = '#4d2422'; b.fillRect(wx - 1.8, wy - 1.8, ww + 3.6, wh + 3.6);
    b.fillStyle = '#211a2b'; b.fillRect(wx, wy, ww, wh);
    if (i % 5 === 2) { // 开场约 18% 守岁灯常亮
      b.fillStyle = 'rgba(235, 168, 92, 0.72)'; b.fillRect(wx, wy, ww, wh);
    }

    // 朱漆柱（两侧高光细边，立体感）
    const px = x0 + i * colW;
    b.fillStyle = '#6b2322'; b.fillRect(px - colW * 0.075, yBase - h, colW * 0.15, h);
    b.fillStyle = 'rgba(190, 72, 48, 0.50)'; b.fillRect(px - colW * 0.045, yBase - h, colW * 0.035, h);

    if (isLit) {
      g.fillStyle = wc; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#000000';
      const bw = Math.max(1, ww * 0.06);
      g.fillRect(wx + ww * 0.5 - bw * 0.5, wy, bw, wh);
      for (let r = 1; r < 3; r++) g.fillRect(wx, wy + (wh * r) / 3 - bw * 0.5, ww, bw);
      softGlow(g, wx + ww * 0.5, wy + wh * 0.55, Math.max(ww, wh) * 0.85, 0.10, 255, 152, 68);
    }
  }
  b.fillStyle = '#6b2322'; b.fillRect(x0 + w - colW * 0.075, yBase - h, colW * 0.15, h);
  b.fillStyle = '#1c1829'; b.fillRect(x0 - w * 0.02, yBase - h * 0.035, w * 1.04, h * 0.05);
}

function drawFestPavilion(b, g, cx, yBase, w, stories, storyH, rnd, opts = {}) {
  let cw = w, yb = yBase;
  const shrink = opts.shrink || 0.81;
  for (let s = 0; s < stories; s++) {
    const sh = storyH * (1 - s * 0.055);
    const cols = Math.max(3, Math.round(cw / (opts.bayW || 50)));
    drawFestStory(b, g, cx, yb, cw, sh, cols, rnd, opts.litBias !== undefined ? opts.litBias : 0.86);
    drawFestRoof(b, g, cx, yb - sh, cw * 1.27, sh * 0.74, sh * 0.16, true);
    yb -= sh + sh * 0.56; // 层间距充足，让每层深靛瓦顶完整露出来
    cw *= shrink;
  }
}

function drawFestGazebo(b, g, cx, yBase, w, rnd) {
  drawFestStory(b, g, cx, yBase, w * 0.70, w * 0.40, 4, rnd, 0.9);
  drawFestRoof(b, g, cx, yBase - w * 0.40, w, w * 0.50, w * 0.13, true);
}

// 在一张画布内按「由远及近（yBase 由小到大）」摆放真楼阁群，形成洪崖洞式层叠山城（每栋都是完整楼阁，绝不压成扁线）
// xNorm ∈ [0,1]：左翼 xNorm=0 为高坡、1 为靠江心谷底；右翼用方向参数翻转。
// 先画一座实心紫黛「山体/台地」（所有楼阁的屋基全部落在山体表面或扎进山体里，彻底根除悬空飞船感）
function drawMountainTown(b, g, W, H, seed, side /* 'L' | 'R' */, peakFrac) {
  const rnd = mulberry32(seed);
  // 山脊线函数：sParam=0 是高山端（屏幕外缘），sParam=1 是靠江心一端（降到水岸）
  const crestY = (uNorm) => {
    const sParam = side === 'L' ? uNorm : (1 - uNorm);
    const fall = Math.pow(sParam, 1.35); // 0 高山 -> 1 水岸
    const wave = (Math.sin(uNorm * 12.0 + seed) * 0.03 + Math.sin(uNorm * 27.0) * 0.018) * Math.sin(Math.PI * uNorm);
    const yFrac = peakFrac + (0.93 - peakFrac) * fall + wave;
    return Math.max(0.12, Math.min(0.94, yFrac)) * H; // 画布 y 越小越高
  };

  // 1) 山体实体填充（紫黛岩崖，与夜空分离，楼有所依）
  b.save();
  b.beginPath();
  b.moveTo(0, H);
  b.lineTo(0, crestY(0));
  const steps = 80;
  for (let i = 1; i <= steps; i++) { const u = i / steps; b.lineTo(u * W, crestY(u)); }
  b.lineTo(W, H); b.closePath();
  const mg = b.createLinearGradient(0, peakFrac * H, 0, H);
  mg.addColorStop(0, '#23203b'); mg.addColorStop(0.5, '#282036'); mg.addColorStop(1, '#22192a');
  b.fillStyle = mg; b.fill();
  b.clip();
  // 山石皴擦与台地阴影层（让山体有水墨体积而非一块平色板）
  for (let i = 0; i < 90; i++) {
    const rx = rnd() * W, ry = rnd() * H;
    b.fillStyle = rnd() < 0.5 ? 'rgba(14, 12, 26, 0.25)' : 'rgba(64, 52, 82, 0.18)';
    b.beginPath(); b.ellipse(rx, ry, 30 + rnd() * 90, 8 + rnd() * 20, (rnd() - 0.5) * 0.4, 0, Math.PI * 2); b.fill();
  }
  b.restore();

  // 山脊一线淡淡的月色/霞光轮廓
  b.strokeStyle = 'rgba(128, 112, 165, 0.28)'; b.lineWidth = 1.5;
  b.beginPath(); b.moveTo(0, crestY(0)); for (let i = 1; i <= steps; i++) { const u = i / steps; b.lineTo(u * W, crestY(u)); } b.stroke();

  // 2) 沿山势分 7 排镶嵌楼阁：每排楼底落在山脊线稍下方（下排楼基贴近山体/水岸），近排后画挡住远排下部
  const rows = 7;
  for (let row = 0; row < rows; row++) {
    const f = row / (rows - 1); // 0 山脊最高最远排 -> 1 山脚水岸最近排
    // 屋基基准线：从山脊线内侧（往下嵌一点）逐渐过渡到底部水岸线 H*0.965
    const baseSpan = 0.965 * H;
    let x = -20 + (row % 2) * 22 + rnd() * 15;
    while (x < W + 20) {
      const uN = Math.max(0, Math.min(1, x / W));
      const cy = crestY(uN);
      // 每栋楼的屋基贴着山脊线下方（随排号靠近山脚而略低），且绝不超出画布底部
      const rowOffset = (0.965 * H - cy) * (f / (rows - 1)) * 0.86;
      const yBase = Math.min(H * 0.965, cy + (H * 0.035) + rowOffset);
      // 楼尺寸随排号靠近山脚而增大（近大远小），靠江心处自然较小
      const sParam = side === 'L' ? uN : (1 - uN);
      const scale = (0.42 + 0.58 * f) * (1 - 0.38 * sParam);
      const w = (110 + rnd() * 70) * scale * (W / 1200);
      const sh = w * (0.25 + rnd() * 0.05);
      const stories = sParam > 0.78 ? (rnd() < 0.5 ? 1 : 2) : (f < 0.3 ? 1 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 2));
      drawFestPavilion(b, g, x, yBase, w, stories, sh, rnd, {
        bayW: Math.max(24, 44 * (W / 1200)), litBias: 0.80, shrink: 0.82,
      });
      x += w * (0.72 + rnd() * 0.22); // 楼间紧凑重叠不留大空隙
    }
  }
  // 山脚与水岸之间补一道石砌驳岸台基（实心，把整片山城牢牢锁在水岸上）
  b.fillStyle = '#191526'; b.fillRect(0, H * 0.955, W, H * 0.05);
  b.strokeStyle = 'rgba(214, 156, 86, 0.45)'; b.lineWidth = 1.4;
  b.beginPath(); b.moveTo(0, H * 0.956); b.lineTo(W, H * 0.956); b.stroke();
}

// 山谷远方城郭地平线（所有屋基严格落在水岸线 H*0.96，屋顶与墙身清晰连成一片城郭）
function drawDistantTown(b, g, W, H, seed) {
  const rnd = mulberry32(seed);
  const rows = 3;
  for (let row = 0; row < rows; row++) {
    const f = row / (rows - 1); // 0 远排略高 -> 2 近排贴水岸
    let x = -12 + (row % 2) * 15;
    while (x < W + 12) {
      const bw = (38 + rnd() * 26) * (0.85 + 0.15 * f);
      const bh = (30 + rnd() * 24) * (0.80 + 0.20 * f);
      const cx = x + bw * 0.5;
      const dip = 1 - 0.30 * Math.exp(-Math.pow((cx / W - 0.5) / 0.20, 2));
      // 屋基从画布 H*0.88（远排）到 H*0.965（近排水岸），差异很小，城郭全部贴岸而立
      const yb = H * (0.875 + 0.09 * f) + (rnd() - 0.5) * H * 0.03;
      const rise = (1 - dip) * H * 0.18 * (1 - f * 0.5);
      b.fillStyle = '#231d33';
      b.fillRect(cx - bw * 0.46, yb - bh - rise, bw * 0.92, bh + rise + 6);
      const cols = Math.max(2, Math.round(bw / 11));
      for (let c = 0; c < cols; c++) {
        if (rnd() < 0.62) {
          const wx = cx - bw * 0.36 + c * (bw * 0.72 / cols);
          g.fillStyle = rnd() < 0.6 ? '#ffc86e' : '#ffab4c';
          g.fillRect(wx, yb - rise - bh * 0.72, Math.max(1.6, (bw * 0.72 / cols) * 0.48), Math.max(2, bh * 0.34));
        }
      }
      drawFestRoof(b, g, cx, yb - rise - bh, bw * 1.18, bh * 0.50, bh * 0.13, false);
      x += bw * (0.88 + rnd() * 0.18);
    }
  }
}

// 安静的紫黛山林/树林剪影带（不画密集窗户，只在林间藏零星几点暖光，作为红灯笼长街背后的深色衬底）
function drawMountainWood(b, g, W, H, seed, side, peakFrac) {
  const rnd = mulberry32(seed);
  for (let layer = 0; layer < 2; layer++) {
    const pk = peakFrac + layer * 0.08;
    const crestY = (uNorm) => {
      const sParam = side === 'L' ? uNorm : (1 - uNorm);
      const fall = Math.pow(sParam, 1.30);
      const wave = (Math.sin(uNorm * 11 + seed + layer * 3) * 0.035 + Math.sin(uNorm * 29) * 0.016) * Math.sin(Math.PI * uNorm);
      return Math.max(0.08, Math.min(0.90, pk + (0.95 - pk) * fall + wave)) * H;
    };
    b.fillStyle = layer === 0 ? '#221f3a' : '#1a162b';
    b.beginPath();
    b.moveTo(0, H); b.lineTo(0, crestY(0));
    for (let i = 1; i <= 60; i++) { const u = i / 60; b.lineTo(u * W, crestY(u)); }
    // 树冠毛边感：用小幅随机抖动模拟树梢轮廓
    b.lineTo(W, H); b.closePath(); b.fill();
    // 林间零星守岁灯火（数量少、颗粒分明、绝不连成一片）
    for (let i = 0; i < 55; i++) {
      const u = rnd();
      const cy = crestY(u);
      const yy = cy + rnd() * (H * 0.94 - cy);
      const xx = u * W;
      softGlow(g, xx, yy, 5.0 + rnd() * 3.5, 0.55, 255, rnd() < 0.6 ? 185 : 140, 70);
    }
  }
}

export function createCityDawn(THREE, scene, camera) {
  if (!camera.parent) scene.add(camera);
  const root = new THREE.Group();
  root.name = 'CityDawnRoot';
  camera.add(root);

  function placePlane(mesh, u0, v0, u1, v1, D, aspect) {
    const halfH = D * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const halfW = halfH * aspect;
    const w = (u1 - u0) * 2 * halfW, h = (v1 - v0) * 2 * halfH;
    mesh.geometry.dispose();
    mesh.geometry = new THREE.PlaneGeometry(w, h);
    mesh.position.set(((u0 + u1) * 0.5 - 0.5) * 2 * halfW, ((v0 + v1) * 0.5 - 0.5) * 2 * halfH, -D);
  }

  const shared = {
    uTime: { value: 0 }, uAspect: { value: 16 / 9 }, uDawn: { value: 0 },
    uWaveFront: { value: 0.08 }, uPulse: { value: 0 }, uDim: { value: 1.0 }, uFwGlow: { value: 0 },
  };

  // ============ 1) 全屏天空 + 丝滑灯影长河（v < WATER_LINE） + 破晓晨雾 ============
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uFwA: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0.5, 0.7, 0)) } },
    depthTest: false, depthWrite: false, transparent: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uAspect, uDawn, uWaveFront, uPulse, uDim, uFwGlow;
      uniform vec3 uFwA[8];
      const float H = ${WATER_LINE.toFixed(4)};

      float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(5.2, 1.3); a *= 0.5; } return s; }
      float ridge(float x) {
        float n = 0.0, a = 0.5, sum = 0.0;
        for (int i = 0; i < 4; i++) { float v = vnoise(vec2(x, float(i) * 11.3 + 2.7)); n += a * (0.65 * (1.0 - abs(v * 2.0 - 1.0)) + 0.35 * v); sum += a; x = x * 2.13 + 5.1; a *= 0.5; }
        return clamp((n / sum - 0.34) / 0.40, 0.0, 1.0);
      }

      // 夜空配色（含远山剪影与云，供天空和水面倒影共用）
      vec3 skyPalette(vec2 uv, bool fullDetail) {
        float h = max(0.0, (uv.y - H) / (1.0 - H));
        vec3 cTopN = vec3(0.006, 0.009, 0.034);
        vec3 cMidN = vec3(0.022, 0.030, 0.090);
        vec3 cHorN = vec3(0.085, 0.036, 0.074);
        vec3 night = mix(cHorN, cMidN, smoothstep(0.0, 0.36, h));
        night = mix(night, cTopN, smoothstep(0.28, 0.98, h));

        float cityGlow = exp(-pow((uv.y - H - 0.04) / 0.085, 2.0));
        float citySpread = 0.35 + 0.65 * (1.0 - smoothstep(0.25, 0.55, abs(uv.x - 0.5)));
        night += vec3(0.17, 0.068, 0.024) * cityGlow * citySpread * (0.25 + 0.85 * smoothstep(0.1, 1.2, uWaveFront));

        // 破晓金粉朝霞
        vec3 cTopD = vec3(0.082, 0.066, 0.170);
        vec3 cMidD = vec3(0.35, 0.13, 0.20);
        vec3 cHorD = vec3(0.95, 0.41, 0.15);
        vec3 dawn = mix(cHorD, cMidD, smoothstep(0.0, 0.34, h));
        dawn = mix(dawn, cTopD, smoothstep(0.30, 1.0, h));

        if (fullDetail) {
          vec2 cp = vec2(uv.x * 3.0 - uTime * 0.0055, uv.y * 8.5 + 1.7);
          float c1 = fbm(cp + fbm(cp * 1.3) * 0.65);
          float cloudBand = smoothstep(0.03, 0.22, h) * (1.0 - smoothstep(0.65, 1.05, h));
          float cm = smoothstep(0.46, 0.85, c1) * cloudBand;
          float cEdge = smoothstep(0.43, 0.57, c1) * (1.0 - smoothstep(0.59, 0.82, c1)) * cloudBand;
          vec3 cloudNight = mix(vec3(0.028, 0.030, 0.070), vec3(0.072, 0.040, 0.048), exp(-h * 3.0));
          night = mix(night, cloudNight, cm * 0.40);
          night += vec3(0.10, 0.048, 0.026) * cEdge * (0.35 + 0.55 * smoothstep(0.2, 1.1, uWaveFront)) * (1.0 - h * 0.5);

          vec3 cloudDawnCol = mix(vec3(0.95, 0.44, 0.22), vec3(0.58, 0.24, 0.34), smoothstep(0.05, 0.7, h));
          dawn = mix(dawn, cloudDawnCol, cm * 0.48);
          dawn += vec3(1.05, 0.62, 0.28) * cEdge * 0.80 * (1.0 - h * 0.35);

          // 破晓太阳与宽阔柔和的丁达尔圣光（7~9 道宽光束，斜向右下）
          vec2 sunPos = vec2(0.31, 0.855);
          vec2 toP = (uv - sunPos) * vec2(uAspect, 1.0);
          float sd = length(toP);
          float sunHalo = exp(-sd * sd / 0.018) * 0.75 + exp(-sd * sd / 0.0018) * 1.15;
          float ang = atan(toP.y, toP.x);
          float rays = vnoise(vec2(ang * 14.0, 1.5)) * 0.65 + vnoise(vec2(ang * 27.0, 8.2)) * 0.35;
          rays = pow(rays, 2.2);
          float downward = 1.0 - smoothstep(-0.38, 0.08, toP.y);
          float rayLight = rays * exp(-sd * 1.35) * downward * smoothstep(0.02, 0.2, sd);
          dawn += vec3(1.12, 0.74, 0.36) * (sunHalo * 0.85 + rayLight * 0.70) * (0.92 + 0.08 * sin(uTime * 0.6));
        }

        vec3 col = mix(night, dawn, uDawn);

        if (fullDetail) {
          // 月亮在 12.8~14.8s（跨年高潮）自然西沉隐去，破晓已隐
          float moonVis = (1.0 - uDawn) * (1.0 - smoothstep(12.8, 14.8, uTime));
          if (moonVis > 0.01) {
            vec2 mp = vec2(0.762, 0.865);
            float md = length((uv - mp) * vec2(uAspect, 1.0));
            float moonR = 0.0165;
            float disc = 1.0 - smoothstep(moonR - 0.0018, moonR + 0.0018, md);
            float mTex = fbm(uv * 44.0);
            vec3 moonCol = mix(vec3(0.98, 0.84, 0.58), vec3(0.85, 0.70, 0.50), smoothstep(0.32, 0.72, mTex));
            float halo = exp(-md * md / 0.0042) * 0.16 + exp(-md * md / 0.0006) * 0.22;
            col = mix(col, moonCol, disc * 0.85 * moonVis);
            col += vec3(0.85, 0.62, 0.32) * halo * moonVis * (1.0 - disc * 0.6);
            // 稀疏柔和星点
            vec2 sp = floor(uv * vec2(uAspect * 210.0, 210.0));
            float sh = hash21(sp);
            if (sh > 0.996) {
              vec2 f = fract(uv * vec2(uAspect * 210.0, 210.0)) - 0.5;
              col += vec3(0.7, 0.68, 0.82) * exp(-dot(f, f) * 20.0) * smoothstep(0.5, 0.9, h) * moonVis * 0.5;
            }
          }
        }

        // 三层紫黛远山（中央山谷压低）
        float dip = 1.0 - 0.55 * exp(-pow((uv.x - 0.50) / 0.18, 2.0));
        float mh1 = H + (0.022 + 0.12 * ridge(uv.x * 3.1 + 3.7)) * dip;
        float mh2 = H + (0.014 + 0.085 * ridge(uv.x * 4.7 + 19.2)) * dip;
        float mh3 = H + (0.008 + 0.052 * ridge(uv.x * 6.4 + 41.5)) * dip;
        vec3 mCol1 = mix(vec3(0.022, 0.026, 0.064), vec3(0.26, 0.10, 0.17), uDawn);
        vec3 mCol2 = mix(vec3(0.015, 0.018, 0.046), vec3(0.18, 0.070, 0.12), uDawn);
        vec3 mCol3 = mix(vec3(0.010, 0.012, 0.032), vec3(0.11, 0.042, 0.075), uDawn);
        col = mix(col, mCol1, (1.0 - smoothstep(mh1 - 0.006, mh1 + 0.006, uv.y)) * 0.80);
        col = mix(col, mCol2, (1.0 - smoothstep(mh2 - 0.004, mh2 + 0.004, uv.y)) * 0.86);
        col = mix(col, mCol3, (1.0 - smoothstep(mh3 - 0.003, mh3 + 0.003, uv.y)) * 0.90);
        return col;
      }

      vec3 bellRings(vec2 uv) {
        vec2 origin = vec2(0.50, 0.268);
        vec3 acc = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          float rt = i == 0 ? 13.35 : (i == 1 ? 14.12 : (i == 2 ? 17.74 : 17.90));
          float age = uTime - rt;
          if (age > 0.0 && age < 4.2) {
            float r = 0.04 + age * 0.34;
            vec2 d = (uv - origin) * vec2(uAspect, 1.0);
            float dist = length(d);
            float thick = 0.0042 + age * 0.002;
            float ring = exp(-pow((dist - r) / thick, 2.0));
            float ring2 = exp(-pow((dist - r * 0.87) / (thick * 1.5), 2.0)) * 0.42;
            float fade = exp(-age * 1.12) * smoothstep(0.0, 0.08, age);
            float dirBoost = 0.50 + 0.50 * smoothstep(origin.y - 0.15, origin.y + 0.35, uv.y);
            acc += vec3(1.0, 0.70, 0.30) * (ring + ring2) * fade * dirBoost * 0.58;
          }
        }
        return acc;
      }

      void main() {
        vec2 uv = vUv;
        vec3 col;
        if (uv.y >= H) {
          col = skyPalette(uv, true);
          col += vec3(0.045, 0.025, 0.010) * uFwGlow * (1.0 - (uv.y - H) * 0.6);
          for (int i = 0; i < 8; i++) {
            vec3 f = uFwA[i];
            if (f.z > 0.001) {
              vec2 d = (uv - f.xy) * vec2(uAspect, 1.0);
              col += vec3(1.0, 0.56, 0.22) * exp(-dot(d, d) / 0.028) * f.z * 0.08;
            }
          }
          // 万家灯火映在夜空里的「不夜城暖色天光」（horizon urban glow，随点亮波次从地平线向夜空漫起）
          float litSky = smoothstep(0.20, 1.25, uWaveFront);
          float horizBand = exp(-pow(max(0.0, uv.y - H) / (0.075 + 0.04 * litSky), 1.7));
          float citySpread = 0.55 + 0.45 * cos((uv.x - 0.5) * 4.2);
          vec3 glowTint = mix(vec3(0.62, 0.20, 0.11), vec3(0.85, 0.30, 0.12), clamp(uFwGlow * 0.4, 0.0, 1.0));
          col += glowTint * horizBand * citySpread * (0.14 + 0.55 * litSky + uPulse * 0.16) * (1.0 - uDawn * 0.85);

          col += bellRings(uv);

          // 破晓时从山谷升起的「金粉晨雾」（缭绕在楼阁腰间 v∈[0.21,0.30]，信纸后方自动压淡护字）
          if (uDawn > 0.005) {
            float mistN = fbm(vec2(uv.x * 3.6 - uTime * 0.022, uv.y * 16.0 + uTime * 0.01));
            float mistBand = exp(-pow((uv.y - 0.245) / 0.042, 2.0));
            float paperZone = exp(-pow((uv.x - 0.625) / 0.19, 2.0) - pow((uv.y - 0.48) / 0.22, 2.0));
            float mistA = smoothstep(0.30, 0.82, mistN) * mistBand * uDawn * (1.0 - paperZone * 0.85) * 0.58;
            col = mix(col, vec3(0.72, 0.34, 0.32), mistA);
          }

          // 信纸后方晨光对比保护
          float pz = exp(-pow((uv.x - 0.625) / 0.185, 2.0) - pow((uv.y - 0.49) / 0.23, 2.0));
          col = mix(col, col * 0.52 + vec3(0.032, 0.011, 0.026), pz * uDawn * 0.72);
          col *= uDim;
        } else {
          // ---------- 丝滑映灯长河（倒映万家灯火与霞光，彻底告别硬条纹） ----------
          float p = (H - uv.y) / H; // 0 水岸线 -> 1 屏底
          float wob = vnoise(vec2(uv.x * 9.0, p * 32.0 - uTime * 0.9)) * 0.6 + vnoise(vec2(uv.x * 21.0, p * 65.0 - uTime * 1.5)) * 0.4 - 0.5;
          vec3 refl = skyPalette(vec2(uv.x + wob * 0.0022, H + (H - uv.y) * 1.08 + wob * 0.002), false);
          vec3 deepW = mix(vec3(0.016, 0.026, 0.058), vec3(0.006, 0.010, 0.026), pow(p, 0.7));
          vec3 deepD = mix(vec3(0.22, 0.08, 0.12), vec3(0.07, 0.026, 0.05), pow(p, 0.7));
          col = mix(deepW, deepD, uDawn);

          // 天空与远霞倒影
          col = mix(col, refl, 0.62);

          // 万家灯火映在水里的「金色光路」（多道连续波光，像丝绸抖动，不是硬线）
          float litAmt = smoothstep(0.12, 1.2, uWaveFront);
          // 用横向拉伸、纵向柔和的连续噪声模拟丝滑波光
          float silk1 = vnoise(vec2(uv.x * 26.0 + wob * 4.0, p * 78.0 - uTime * 1.6));
          float silk2 = vnoise(vec2(uv.x * 52.0 - wob * 5.0, p * 130.0 - uTime * 2.1));
          float silkBand = smoothstep(0.56, 0.90, silk1 * 0.6 + silk2 * 0.4);
          // 左右楼阁下方各有一条暖金灯影走廊 + 中央长街灯河倒影
          float shoreGlow = 0.0;
          shoreGlow += exp(-pow((uv.x - 0.12) / 0.15, 2.0)) * 0.85;
          shoreGlow += exp(-pow((uv.x - 0.88) / 0.15, 2.0)) * 0.95;
          shoreGlow += exp(-pow((uv.x - 0.50) / 0.13, 2.0)) * 0.65;
          shoreGlow *= exp(-p * 1.35);
          vec3 lampGold = mix(vec3(1.0, 0.46, 0.14), vec3(1.0, 0.58, 0.32), uDawn);
          col += lampGold * shoreGlow * (0.25 + 0.75 * litAmt) * (0.22 + 0.95 * silkBand) * mix(1.0, 0.42, uDawn);
          // 朱红灯笼红光斑映水（星星点点的红）
          float redBand = smoothstep(0.74, 0.95, vnoise(vec2(uv.x * 44.0 + wob * 3.0, p * 96.0 + uTime * 1.2)));
          col += vec3(0.95, 0.16, 0.08) * redBand * shoreGlow * litAmt * 0.42 * (1.0 - uDawn * 0.7);

          // 主灯红影（u≈0.298）与牡丹/烟花柔光倒影
          float lampRefl = exp(-pow((uv.x - 0.298 + wob * 0.003) / 0.022, 2.0)) * smoothstep(19.8, 21.6, uTime) * exp(-p * 1.1);
          col += vec3(0.95, 0.20, 0.08) * lampRefl * (0.28 + 0.85 * silkBand) * 1.2;
          col += vec3(0.9, 0.28, 0.12) * exp(-pow((uv.x - 0.5) / 0.17, 2.0)) * exp(-p * 2.4) * (0.4 + 0.6 * silkBand) * uFwGlow * 0.16;
          // 烟花金雨倒影
          for (int i = 0; i < 8; i++) {
            vec3 f = uFwA[i];
            if (f.z > 0.001) {
              float dx = (uv.x - f.x + wob * 0.008) * uAspect;
              float colW = 0.045 / (0.6 + f.z);
              col += vec3(1.0, 0.58, 0.20) * exp(-dx * dx / (colW * colW)) * exp(-p * 0.85) * f.z * (0.12 + 0.42 * silkBand) * 0.55;
            }
          }
          // 两岸十里红灯笼长街在水中的「透视灯路倒影」（沿左下->消失点、右下->消失点两条斜线映出红金波光）
          {
            vec2 pUv = uv;
            // 倒影线：水面上方长街点 (x, yStreet) 映到水下关于 WATER_LINE 对称的位置 y = 2*WATER_LINE - yStreet（并向镜头方向拉长）
            float vx1 = uv.x - mix(0.468, -0.07, clamp((H - uv.y) / 0.245, 0.0, 1.4));
            float vx2 = uv.x - mix(0.532, 1.07, clamp((H - uv.y) / 0.245, 0.0, 1.4));
            float wobR = wob * 0.014;
            float lTrack = exp(-pow((vx1 + wobR) / 0.022, 2.0));
            float rTrack = exp(-pow((vx2 + wobR) / 0.022, 2.0));
            float depthFade = exp(-max(0.0, H - uv.y) * 5.2);
            float progRefl = clamp((H - uv.y) / 0.245, 0.0, 1.0);
            float wRefl = smoothstep(progRefl * 0.85 - 0.1, progRefl * 0.85 + 0.1, uWaveFront);
            col += vec3(1.0, 0.22, 0.06) * (lTrack + rTrack) * (0.10 + 0.34 * wRefl) * depthFade * (0.45 + 0.85 * silkBand) * (1.0 - uDawn * 0.88);

            // 临江栈桥灯带本体（只画在水面 v < H 区域，严格水岸线裁剪，绝不碰信封/名字/宣纸）
            float segH1, segH2;
            vec2 a1 = vec2(-0.07, -0.012), b1 = vec2(0.468, H);
            vec2 a2 = vec2(1.07, -0.012), b2 = vec2(0.532, H);
            vec2 pa1 = uv - a1, ba1 = b1 - a1; segH1 = clamp(dot(pa1, ba1) / dot(ba1, ba1), 0.0, 1.0);
            vec2 pa2 = uv - a2, ba2 = b2 - a2; segH2 = clamp(dot(pa2, ba2) / dot(ba2, ba2), 0.0, 1.0);
            float dd1 = length(pa1 - ba1 * segH1);
            float dd2 = length(pa2 - ba2 * segH2);
            float wk1 = smoothstep(segH1 * 0.88 - 0.06, segH1 * 0.88 + 0.06, uWaveFront);
            float wk2 = smoothstep(segH2 * 0.88 - 0.06, segH2 * 0.88 + 0.06, uWaveFront);
            float ln1 = exp(-pow(dd1 / (0.0007 + 0.0020 * (1.0 - segH1)), 2.0)) * (1.0 - segH1 * 0.85);
            float ln2 = exp(-pow(dd2 / (0.0007 + 0.0020 * (1.0 - segH2)), 2.0)) * (1.0 - segH2 * 0.85);
            col += vec3(1.0, 0.30, 0.08) * (ln1 * (0.16 + 0.85 * wk1) + ln2 * (0.16 + 0.85 * wk2)) * (1.0 - uDawn * 0.94) * (1.0 + uPulse * 0.3);
          }
          col *= mix(1.0, uDim, 0.5);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const skyDawn = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
  skyDawn.frustumCulled = false; skyDawn.renderOrder = -1200;
  scene.add(skyDawn);

  // ============ 2) 楼阁层（锐利金边 + 朱漆柱 + 满窗暖火 + 颗粒分明红灯笼） ============
  const layers = [];
  function makeFestLayer(bC, gC, u0, v0, u1, v1, order, dawnTint = 0.3, warmBase = 0.5) {
    const D = 80;
    const tB = new THREE.CanvasTexture(bC); tB.colorSpace = THREE.NoColorSpace;
    tB.minFilter = THREE.LinearFilter; tB.magFilter = THREE.LinearFilter; tB.generateMipmaps = false;
    const tG = new THREE.CanvasTexture(gC); tG.colorSpace = THREE.NoColorSpace;
    tG.minFilter = THREE.LinearFilter; tG.magFilter = THREE.LinearFilter; tG.generateMipmaps = false;

    const mB = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: tB }, uDawn: shared.uDawn, uDim: shared.uDim, uWaveFront: shared.uWaveFront, uAspect: shared.uAspect, uDawnTint: { value: dawnTint } },
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; varying vec2 vScreen; void main(){ vUv = uv; vec4 cp = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vScreen = cp.xy / cp.w * 0.5 + 0.5; gl_Position = cp; }`,
      fragmentShader: `
        uniform sampler2D tMap; uniform float uDawn, uDim, uWaveFront, uAspect, uDawnTint; varying vec2 vUv; varying vec2 vScreen;
        void main() {
          vec4 t = texture2D(tMap, vUv);
          if (t.a < 0.01) discard;
          vec3 lin = pow(max(t.rgb, vec3(0.0)), vec3(2.2));
          float d = length((vScreen - vec2(0.5, 0.24)) * vec2(uAspect * 0.85, 1.0));
          float wave = smoothstep(d - 0.16, d + 0.06, uWaveFront);
          // 未点亮时建筑本体也保留柔和紫蓝月光轮廓（看得见屋身墙柱与瓦面，不是飘着的窗框）
          vec3 litCol = lin * mix(vec3(1.55, 1.42, 1.60), vec3(1.30, 1.10, 0.98), wave);
          // 破晓：屋顶被朝霞染成暖紫粉，底部融进玫瑰晨雾
          float rim = smoothstep(0.15, 0.85, vUv.y);
          vec3 dawnCol = lin * mix(vec3(1.5, 0.9, 0.9), vec3(1.25, 0.85, 1.1), rim) + vec3(0.11, 0.042, 0.045) * (1.0 - vUv.y);
          vec3 col = mix(litCol, dawnCol, uDawn * (0.55 + uDawnTint * 0.45));
          col *= mix(0.55, 1.0, uDim);
          gl_FragColor = vec4(col, t.a);
        }`,
    });
    const mG = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: tG }, uDawn: shared.uDawn, uDim: shared.uDim, uPulse: shared.uPulse, uWaveFront: shared.uWaveFront, uAspect: shared.uAspect, uWarmBase: { value: warmBase } },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; varying vec2 vScreen; void main(){ vUv = uv; vec4 cp = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vScreen = cp.xy / cp.w * 0.5 + 0.5; gl_Position = cp; }`,
      fragmentShader: `
        uniform sampler2D tMap; uniform float uDawn, uDim, uPulse, uWaveFront, uAspect, uWarmBase; varying vec2 vUv; varying vec2 vScreen;
        void main() {
          vec3 g = texture2D(tMap, vUv).rgb;
          float d = length((vScreen - vec2(0.5, 0.24)) * vec2(uAspect * 0.85, 1.0));
          float wave = smoothstep(d - 0.16, d + 0.06, uWaveFront);
          vec3 lin = pow(max(g, vec3(0.0)), vec3(2.2));
          float amp = uWarmBase + (1.0 - uWarmBase) * wave;
          amp *= (1.0 + uPulse * 0.35);
          amp *= mix(1.0, 0.16, uDawn); // 破晓灯火温柔退去
          amp *= mix(0.58, 1.0, uDim);
          gl_FragColor = vec4(lin * amp * 1.05, 1.0);
        }`,
    });
    const mBMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mB);
    const mGMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mG);
    mBMesh.frustumCulled = false; mGMesh.frustumCulled = false;
    mBMesh.renderOrder = order; mGMesh.renderOrder = order + 0.1;
    root.add(mBMesh, mGMesh);
    const item = { place(aspect) { placePlane(mBMesh, u0, v0, u1, v1, D, aspect); placePlane(mGMesh, u0, v0, u1, v1, D, aspect); } };
    item.place(16 / 9);
    layers.push(item);
    return item;
  }

  function pairCanvas(W, H, drawFn) {
    const bC = makeCanvas(W, H), gC = makeCanvas(W, H);
    drawFn(bC.getContext('2d'), gC.getContext('2d'), W, H, mulberry32(Math.round(W * 17 + H * 31 + (W * H) % 997)));
    return { bC, gC };
  }

  // 两侧远中景：只做「安静的紫黛山林剪影」（不堆小窗户马赛克，把亮度交给红灯笼长街！）
  const lWood = pairCanvas(1300, 420, (b, g, W, H, r) => drawMountainWood(b, g, W, H, 501, 'L', 0.18));
  makeFestLayer(lWood.bC, lWood.gC, -0.04, WATER_LINE - 0.003, 0.42, 0.305, -1055, 0.35, 0.08);

  const rWood = pairCanvas(1300, 460, (b, g, W, H, r) => drawMountainWood(b, g, W, H, 601, 'R', 0.16));
  makeFestLayer(rWood.bC, rWood.gC, 0.58, WATER_LINE - 0.003, 1.04, 0.312, -1050, 0.35, 0.08);

  // 每侧 3 栋中景楼阁（稀疏错落、清晰大体块、檐下挂红灯笼串，不做密集碎楼）
  const lMid = pairCanvas(1200, 540, (b, g, W, H, r) => {
    drawFestPavilion(b, g, W * 0.13, H * 0.95, W * 0.28, 2, H * 0.16, r, { bayW: 58, litBias: 0.65 });
    drawFestPavilion(b, g, W * 0.48, H * 0.96, W * 0.34, 3, H * 0.135, r, { bayW: 56, litBias: 0.65 });
    drawFestGazebo(b, g, W * 0.82, H * 0.95, W * 0.22, r);
  });
  makeFestLayer(lMid.bC, lMid.gC, -0.03, WATER_LINE - 0.003, 0.235, 0.372, -980, 0.25, 0.14);

  const rMid = pairCanvas(1200, 560, (b, g, W, H, r) => {
    drawFestGazebo(b, g, W * 0.16, H * 0.95, W * 0.22, r);
    drawFestPavilion(b, g, W * 0.50, H * 0.96, W * 0.34, 3, H * 0.135, r, { bayW: 56, litBias: 0.65 });
    drawFestPavilion(b, g, W * 0.86, H * 0.95, W * 0.28, 2, H * 0.16, r, { bayW: 58, litBias: 0.65 });
  });
  makeFestLayer(rMid.bC, rMid.gC, 0.765, WATER_LINE - 0.003, 1.03, 0.380, -975, 0.25, 0.14);

  // 近景主楼阁（体量最大最清晰，坐落水岸最前，形成前景框景层次）
  const lMain = pairCanvas(1200, 740, (b, g, W, H, r) => {
    drawFestPavilion(b, g, W * 0.17, H * 0.95, W * 0.27, 2, H * 0.135, r, { bayW: 48, litBias: 0.72 });
    drawFestPavilion(b, g, W * 0.52, H * 0.96, W * 0.38, 3, H * 0.125, r, { bayW: 48, litBias: 0.72 });
    drawFestGazebo(b, g, W * 0.86, H * 0.93, W * 0.19, r);
  });
  makeFestLayer(lMain.bC, lMain.gC, -0.035, WATER_LINE - 0.004, 0.232, 0.495, -880, 0.18, 0.24);

  const rMain = pairCanvas(1300, 1040, (b, g, W, H, r) => {
    drawFestPavilion(b, g, W * 0.69, H * 0.97, W * 0.29, 5, H * 0.076, r, { bayW: 36, shrink: 0.80, litBias: 0.72 });
    drawFestPavilion(b, g, W * 0.24, H * 0.97, W * 0.34, 3, H * 0.088, r, { bayW: 44, litBias: 0.72 });
    drawFestGazebo(b, g, W * 0.92, H * 0.95, W * 0.18, r);
  });
  makeFestLayer(rMain.bC, rMain.gC, 0.758, WATER_LINE - 0.004, 1.055, 0.618, -870, 0.18, 0.24);

  // ============ 2.5) 两岸十里红灯笼长街（严格一点透视：从左下/右下前景直线收束到江心消失点，不碰天空文字） ============
  // 左岸：P0=(u0,v0) 近处前景 -> VP=(uVP,vVP) 远方消失点
  const ST_L = { u0: -0.07, v0: -0.02, uVP: 0.468, vVP: WATER_LINE - 0.001 };
  const ST_R = { u0: 1.07, v0: -0.02, uVP: 0.532, vVP: WATER_LINE - 0.001 };

  const streetLanterns = (() => {
    const N_SIDE = 110;
    const N = N_SIDE * 2;
    const pos = new Float32Array(N * 3);
    const attr = new Float32Array(N * 3); // [f(1近->0远), pxSize, seed]
    const D = 80;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * D;
    const halfW = halfH * camera.aspect;
    const r = mulberry32(7788);
    for (let side = 0; side < 2; side++) {
      const st = side === 0 ? ST_L : ST_R;
      for (let i = 0; i < N_SIDE; i++) {
        const idx = side * N_SIDE + i;
        // 线性透视参数 f ∈ (0, 1]：三维等间距点投到屏幕上自然近疏远密（近处间距大，远处密集成线）
        const t = i / (N_SIDE - 1); // 0..1
        const f = 1.0 / (1.0 + t * 14.0); // f 从 1.0 按双曲线衰减到 0.067（标准透视 1/z 衰减）
        const uUv = st.uVP + f * (st.u0 - st.uVP);
        const vUv = st.vVP + f * (st.v0 - st.vVP) + 0.006 * f; // 灯笼挂在栈道栏杆上方一点点
        pos[idx * 3] = (uUv * 2 - 1) * halfW;
        pos[idx * 3 + 1] = (vUv * 2 - 1) * halfH;
        pos[idx * 3 + 2] = -D;
        attr[idx * 3] = f;
        // 近处灯笼大（36px），随 f 线性缩小到远处 2.5px
        attr[idx * 3 + 1] = (4.0 + 42.0 * f) * (0.93 + r() * 0.14);
        attr[idx * 3 + 2] = r();
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aAttr', new THREE.BufferAttribute(attr, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uDawn: shared.uDawn, uDim: shared.uDim, uPulse: shared.uPulse, uWaveFront: shared.uWaveFront, uResY: { value: 1080 } },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.NormalBlending,
      vertexShader: `
        attribute vec3 aAttr; uniform float uResY;
        varying vec3 vAttr;
        void main() {
          vAttr = aAttr;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = max(2.0, aAttr.y * (uResY / 1080.0));
        }`,
      fragmentShader: `
        uniform float uTime, uDawn, uDim, uPulse, uWaveFront;
        varying vec3 vAttr;
        float bodyMask(float r) { return 1.0 - smoothstep(0.68, 0.77, r); }
        void main() {
          float f = vAttr.x, rndS = vAttr.z;
          // 椭圆红灯笼（近大远小，近处能看清灯笼圆弧与上下金口）
          vec2 q = (gl_PointCoord - vec2(0.5, 0.50)) * 2.0;
          q.y *= 1.08;
          float r = length(q);
          // 灯笼外柔光晕范围略大于灯身
          if (r > 1.0) discard;

          // 接力点亮：近处（f 接近 1）先亮，顺着长街一路燃向远方消失点（f->0）
          float prog = 1.0 - f; // 0 近 -> ~0.93 远
          float wave = smoothstep(prog * 0.92 - 0.05, prog * 0.92 + 0.05, uWaveFront);
          float flicker = 0.92 + 0.08 * sin(uTime * (3.0 + rndS * 2.5) + rndS * 40.0);
          float lit = (0.22 + 0.78 * wave) * flicker * (1.0 + uPulse * 0.40);

          float halo = exp(-pow(max(0.0, r - 0.70) / 0.28, 2.0)) * 0.42 * lit * (1.0 - uDawn * 0.88) * (1.0 - bodyMask(r));
          vec3 haloCol = vec3(1.0, 0.22, 0.05) * halo;

          // 饱满灯笼球体（占点精灵大部分面积，近处是一颗颗红灯笼而不是小珠子）
          float body = 1.0 - smoothstep(0.68, 0.77, r);
          float rib = 0.93 + 0.07 * cos(atan(q.y, q.x) * 12.0);
          vec3 litBody = mix(vec3(2.2, 0.88, 0.22), vec3(1.05, 0.14, 0.05), smoothstep(0.0, 0.72, r)) * rib;
          vec3 unlitBody = vec3(0.22, 0.032, 0.038);
          vec3 dawnBody = mix(vec3(0.50, 0.06, 0.045), vec3(0.30, 0.035, 0.04), smoothstep(0.0, 0.72, r));

          vec3 nightBody = mix(litBody * lit, unlitBody, clamp(1.0 - wave, 0.0, 0.85));
          vec3 bodyCol = mix(nightBody, dawnBody, uDawn);
          // 上下金色灯口箍与细流苏
          float cap = (1.0 - smoothstep(0.12, 0.17, abs(q.x))) * smoothstep(0.58, 0.63, abs(q.y)) * (1.0 - smoothstep(0.70, 0.75, abs(q.y)));
          bodyCol = mix(bodyCol, vec3(0.65, 0.42, 0.14) * (0.45 + 0.55 * lit), cap * 0.8);
          float tassel = (1.0 - smoothstep(0.04, 0.08, abs(q.x))) * step(q.y, -0.74) * step(-0.98, q.y);
          bodyCol = mix(bodyCol, vec3(0.65, 0.08, 0.04) * (0.5 + 0.6 * lit), tassel * 0.85);

          float alpha = max(halo * 1.5, body) * mix(0.94, 0.36, uDawn) * mix(0.65, 1.0, uDim);
          if (alpha < 0.01) discard;
          vec3 col = (haloCol + bodyCol * body) / max(alpha, 0.001);
          gl_FragColor = vec4(col, alpha);
        }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = -960;
    root.add(pts);
    return { mat };
  })();

  // 中央远处城郭地平线（有层叠瓦顶与小窗，最高不超过 v=0.272，远离牡丹底与下句诗）
  const farBand = pairCanvas(1500, 210, (b, g, W, H) => drawDistantTown(b, g, W, H, 303));
  makeFestLayer(farBand.bC, farBand.gC, 0.16, WATER_LINE - 0.002, 0.84, 0.272, -1060, 0.35, 0.36);

  const bellTower = pairCanvas(360, 290, (b, g, W, H, r) => {
    const cx = W * 0.5, yBase = H * 0.96;
    b.fillStyle = '#2a2134'; b.fillRect(cx - W * 0.32, yBase - H * 0.25, W * 0.64, H * 0.25);
    b.beginPath();
    b.arc(cx, yBase - H * 0.09, W * 0.075, Math.PI, 0);
    b.lineTo(cx + W * 0.075, yBase); b.lineTo(cx - W * 0.075, yBase); b.closePath();
    b.fillStyle = '#1c1628'; b.fill();
    g.fillStyle = '#ffb85c';
    g.beginPath(); g.arc(cx, yBase - H * 0.085, W * 0.062, Math.PI, 0);
    g.lineTo(cx + W * 0.062, yBase); g.lineTo(cx - W * 0.062, yBase); g.closePath(); g.fill();
    drawFestPavilion(b, g, cx, yBase - H * 0.25, W * 0.54, 2, H * 0.145, r, { bayW: 26 });
  });
  makeFestLayer(bellTower.bC, bellTower.gC, 0.456, WATER_LINE - 0.002, 0.544, 0.291, -1052, 0.35, 0.50);

  // ============ 3) 水面扁平小纸船灯（48 盏，宽大于高的琥珀灯影） ============
  const FLOAT_N = 48;
  const fPos = new Float32Array(FLOAT_N * 3), fDat = new Float32Array(FLOAT_N * 3);
  const rf = mulberry32(8801);
  const fBase = [];
  for (let i = 0; i < FLOAT_N; i++) {
    const v = 0.025 + Math.pow(rf(), 1.25) * (WATER_LINE - 0.04);
    fBase.push({ u: 0.04 + rf() * 0.92, v, sz: 0.55 + (1 - v / WATER_LINE) * 0.7, ph: rf() * 10 });
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fGeo.setAttribute('aDat', new THREE.BufferAttribute(fDat, 3));
  const fMat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uWaveFront: shared.uWaveFront, uDawn: shared.uDawn, uDim: shared.uDim, uScalePx: { value: 400 } },
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aDat; uniform float uTime, uScalePx;
      varying float vA;
      void main() {
        vec3 lp = position;
        vec4 mv = modelViewMatrix * vec4(lp, 1.0);
        gl_PointSize = aDat.x * (uScalePx / -mv.z);
        gl_Position = projectionMatrix * mv;
        vA = aDat.y;
      }`,
    fragmentShader: `
      varying float vA; uniform float uWaveFront, uDawn, uDim;
      void main() {
        vec2 p = (gl_PointCoord - vec2(0.5, 0.34)) * 2.0;
        // 扁平小纸船灯（宽约为高的 2 倍，暖琥珀色）
        float bowl = exp(-(p.x * p.x * 2.2 + p.y * p.y * 9.5));
        vec2 rp = (gl_PointCoord - vec2(0.5, 0.68)) * 2.0;
        float refl = exp(-(rp.x * rp.x * 4.0 + rp.y * rp.y * 3.5)) * 0.32;
        vec3 col = (vec3(1.0, 0.48, 0.14) * bowl * 0.95 + vec3(1.0, 0.38, 0.10) * refl) * vA * mix(1.0, 0.22, uDawn) * mix(0.6, 1.0, uDim);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const floatLamps = new THREE.Points(fGeo, fMat);
  floatLamps.frustumCulled = false; floatLamps.renderOrder = -835;
  root.add(floatLamps);

  // ============ 4) 千盏许愿天灯升空（900 盏，名字放飞后从满城灯海涌向天际） ============
  const SKY_LAMP_N = 900;
  const lPos = new Float32Array(SKY_LAMP_N * 3), lDat = new Float32Array(SKY_LAMP_N * 3);
  const rl = mulberry32(202707);
  for (let i = 0; i < SKY_LAMP_N; i++) {
    const su = rl();
    const side = Math.abs(su - 0.5);
    const svMax = side < 0.16 ? 0.285 : Math.min(0.44, 0.285 + (side - 0.16) * 0.9);
    const sv0 = 0.22 + rl() * (svMax - 0.22);
    lPos[i * 3] = su; lPos[i * 3 + 1] = sv0; lPos[i * 3 + 2] = rl();
    const rB = rl();
    const bt = rB < 0.18 ? (11.8 + rl() * 1.4) : (13.2 + Math.pow(rl(), 0.85) * 4.6);
    lDat[i * 3] = bt; lDat[i * 3 + 1] = 0.10 + rl() * 0.095; lDat[i * 3 + 2] = 6.5 + rl() * 8.0;
  }
  const skyLampGeo = new THREE.BufferGeometry();
  skyLampGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
  skyLampGeo.setAttribute('aLamp', new THREE.BufferAttribute(lDat, 3));
  const skyLampMat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uDawn: shared.uDawn, uDim: shared.uDim, uDpr: { value: 1 }, uAspect: shared.uAspect },
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aLamp;
      uniform float uTime, uDawn, uDim, uDpr, uAspect;
      varying float vAlpha;
      void main() {
        float age = uTime - aLamp.x;
        float life = 9.5;
        float alive = step(0.0, age) * step(age, life);
        float a = clamp(age / life, 0.0, 1.0);
        float D = 72.0;
        float halfH = D * tan(radians(18.0));
        float halfW = halfH * uAspect;
        float su = position.x + sin(uTime * 0.55 + position.z * 25.0) * 0.006 + (position.z - 0.5) * a * 0.08;
        float sv = position.y + a * (0.68 + position.z * 0.22);
        vec3 localPos = vec3((su - 0.5) * 2.0 * halfW, (sv - 0.5) * 2.0 * halfH, -D);
        vec4 mv = modelViewMatrix * vec4(localPos, 1.0);
        gl_PointSize = max(1.0, aLamp.z * (1.0 - a * 0.66) * uDpr);
        gl_Position = projectionMatrix * mv;
        vAlpha = alive * smoothstep(0.0, 0.05, a) * (1.0 - smoothstep(0.62, 1.0, a)) * (1.0 - uDawn * 0.90) * uDim;
      }`,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.004) discard;
        vec2 p = vec2((gl_PointCoord.x - 0.5) * 2.0, (gl_PointCoord.y - 0.5) * 2.0);
        float body = length(vec2(p.x * 1.25, (p.y + 0.05) * 0.95));
        float lantern = (1.0 - smoothstep(0.30, 0.42, body)) * (1.0 - smoothstep(-0.35, 0.62, p.y));
        float flame = exp(-dot(p - vec2(0.0, 0.22), p - vec2(0.0, 0.22)) * 26.0);
        float halo = exp(-dot(p, p) * 3.2) * 0.50;
        vec3 c = vec3(1.0, 0.36, 0.10) * lantern * 0.80 + vec3(1.0, 0.80, 0.42) * flame * 1.35 + vec3(1.0, 0.44, 0.14) * halo;
        gl_FragColor = vec4(c * vAlpha, 1.0);
      }`,
  });
  const skyLamps = new THREE.Points(skyLampGeo, skyLampMat);
  skyLamps.frustumCulled = false; skyLamps.renderOrder = -840;
  root.add(skyLamps);

  let lastAspect = 0;
  function update(t, opts = {}) {
    const aspect = camera.aspect || 16 / 9;
    if (Math.abs(aspect - lastAspect) > 1e-4) {
      lastAspect = aspect;
      shared.uAspect.value = aspect;
      for (const l of layers) l.place(aspect);
    }
    shared.uTime.value = t;
    streetLanterns.mat.uniforms.uResY.value = window.innerHeight || 1080;

    // 点亮波前（子夜 → 牡丹点亮近岸灯海 → 名字锁定后两侧山坡全亮）
    let wf = 0.22;
    if (t < 2.0) wf = 0.18 + smoothstep(0.0, 2.0, t) * 0.12;
    else if (t < 6.4) wf = 0.30 + smoothstep(2.0, 6.4, t) * 0.45;
    else if (t < 8.6) wf = 0.75 + smoothstep(6.4, 8.6, t) * 0.08;
    else if (t < 13.0) wf = 0.83 + smoothstep(8.6, 13.0, t) * 0.70;
    else wf = 1.53;
    shared.uWaveFront.value = wf;

    let pulse = 0;
    for (const rt of [13.35, 14.12, 17.74, 17.90]) { const a = t - rt; if (a > -0.08 && a < 3.0) pulse += Math.exp(-Math.pow(a / 0.55, 2.0)); }
    shared.uPulse.value = pulse;
    shared.uDim.value = 1.0 - 0.22 * smoothstep(6.76, 7.8, t) * (1.0 - smoothstep(12.8, 13.5, t));
    shared.uDawn.value = t >= 18.6 ? smoothstep(18.6, 21.8, t) : 0;

    // 更新水面河灯世界坐标（精确按 aspect 映射）
    const uScalePx = (camera.projectionMatrix.elements[5] || 3.0777) * 540.0;
    const D = 76, halfH = D * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)), halfW = halfH * aspect;
    const posArr = fGeo.attributes.position.array, datArr = fGeo.attributes.aDat.array;
    for (let i = 0; i < FLOAT_N; i++) {
      const b = fBase[i];
      const u = ((b.u + Math.sin(t * 0.22 + b.ph) * 0.006) % 0.96) + 0.02;
      const v = b.v + Math.sin(t * 1.3 + b.ph) * 0.0009;
      posArr[i * 3] = (u - 0.5) * 2 * halfW;
      posArr[i * 3 + 1] = (v - 0.5) * 2 * halfH;
      posArr[i * 3 + 2] = -D;
      datArr[i * 3] = (17.0 + 14.0 * (1 - b.v / WATER_LINE)) * b.sz * (D / uScalePx);
      datArr[i * 3 + 1] = (0.55 + 0.45 * Math.sin(t * 2.1 + b.ph * 3.0)) * 0.85;
    }
    fMat.uniforms.uScalePx.value = uScalePx;
    fGeo.attributes.position.needsUpdate = true;
    fGeo.attributes.aDat.needsUpdate = true;

    let fw = 0;
    const fwArr = skyMat.uniforms.uFwA.value, blooms = opts.blooms || [];
    for (let i = 0; i < 8; i++) {
      if (i < blooms.length) { const [u, it] = blooms[i]; fwArr[i].set(u, 0.72, it); fw += it; } else fwArr[i].z = 0;
    }
    shared.uFwGlow.value = Math.min(fw, 4.0) * 0.45;
  }

  return { root, skyDawn, update };
}
