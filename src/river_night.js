// 「长河水乡 · 除夕灯火」水墨夜景背景模块 v2（纯原创程序化生成）
// 美学原则：深黛飞檐剪影衬于青黛暖霞夜空，窗火小、疏、精；水面如丝绸流光，无噪点、无发光雾饼。

const HORIZON = 0.236; // 远江天际线 UV 高度

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function softDot(ctx, x, y, r, a) {
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(255, 218, 150, ${a})`);
  gr.addColorStop(0.45, `rgba(255, 164, 80, ${a * 0.38})`);
  gr.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// 精致小灯笼（实体为主，glow 只给极小米粒光芯，绝不晕成大橙球）
function lantern(b, g, x, y, r) {
  const ry = r * 1.24;
  b.strokeStyle = 'rgba(80,60,45,0.7)'; b.lineWidth = Math.max(0.8, r * 0.1);
  b.beginPath(); b.moveTo(x, y - ry * 1.65); b.lineTo(x, y - ry); b.stroke();
  const gr = b.createLinearGradient(x, y - ry, x, y + ry);
  gr.addColorStop(0, '#7c221a'); gr.addColorStop(0.5, '#c93b22'); gr.addColorStop(1, '#7a2019');
  b.fillStyle = gr;
  b.beginPath(); b.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); b.fill();
  b.fillStyle = '#d8a85c';
  b.fillRect(x - r * 0.46, y - ry - r * 0.12, r * 0.92, r * 0.2);
  b.fillRect(x - r * 0.40, y + ry - r * 0.08, r * 0.80, r * 0.16);
  b.strokeStyle = 'rgba(200, 108, 52, 0.7)'; b.lineWidth = Math.max(0.8, r * 0.12);
  b.beginPath(); b.moveTo(x, y + ry + r * 0.08); b.lineTo(x, y + ry + r * 1.25); b.stroke();
  if (g) {
    // 灯芯一点暖光（半径极小），只晕开几像素
    b.fillStyle = 'rgba(255, 176, 92, 0.55)';
    b.beginPath(); b.ellipse(x, y, r * 0.52, ry * 0.55, 0, 0, Math.PI * 2); b.fill();
    softDot(g, x, y, r * 1.9, 0.62);
  }
}

// 中式飞檐屋顶：反宇曲线、翼角高翘、瓦垄肌理、正脊鸱吻、檐口一线柔光
function drawRoof(b, g, cx, yEave, w, h, lift, rnd) {
  const xL = cx - w * 0.5, xR = cx + w * 0.5;
  const ridgeW = w * 0.34;
  const rxL = cx - ridgeW * 0.5, rxR = cx + ridgeW * 0.5;
  const yRidge = yEave - h;

  b.beginPath();
  b.moveTo(rxL, yRidge);
  b.bezierCurveTo(rxL - (rxL - xL) * 0.18, yRidge + h * 0.72, xL + w * 0.20, yEave - lift * 0.45, xL, yEave - lift);
  b.quadraticCurveTo(cx, yEave + h * 0.07, xR, yEave - lift);
  b.bezierCurveTo(xR - w * 0.20, yEave - lift * 0.45, rxR + (xR - rxR) * 0.18, yRidge + h * 0.72, rxR, yRidge);
  b.closePath();
  // 深黛青墨色屋顶（在亮一点的夜空前呈清晰剪影），右侧略染一丝暖铜光
  const roofGr = b.createLinearGradient(xL, yRidge, xR, yEave);
  roofGr.addColorStop(0, '#0d1928');
  roofGr.addColorStop(0.55, '#142338');
  roofGr.addColorStop(1, '#23344b');
  b.fillStyle = roofGr; b.fill();

  b.save(); b.clip();
  // 瓦垄细线（深与浅交替，近看有肌理）
  const cols = Math.max(10, Math.round(w / 7));
  b.strokeStyle = 'rgba(5, 11, 20, 0.5)'; b.lineWidth = 1;
  for (let i = 1; i < cols; i++) {
    const t = i / cols;
    const bx = xL + (xR - xL) * t, tx = rxL + (rxR - rxL) * t;
    b.beginPath(); b.moveTo(tx, yRidge);
    b.quadraticCurveTo(tx + (bx - tx) * 0.35, yRidge + h * 0.75, bx, yEave - lift * 0.6); b.stroke();
  }
  // 屋面受天光微照的柔光
  const sheen = b.createLinearGradient(0, yRidge, 0, yEave);
  sheen.addColorStop(0, 'rgba(120, 140, 170, 0.10)'); sheen.addColorStop(1, 'rgba(120, 140, 170, 0)');
  b.fillStyle = sheen; b.fillRect(xL, yRidge, w, h + lift);
  b.restore();

  // 檐口一线暖金反光（柔美细边，像被远处灯火映亮的瓦当）
  b.strokeStyle = 'rgba(196, 152, 96, 0.48)';
  b.lineWidth = 1.4;
  b.beginPath(); b.moveTo(xL, yEave - lift); b.quadraticCurveTo(cx, yEave + h * 0.07, xR, yEave - lift); b.stroke();

  // 檐板下暖色反光带（檐下被灯火映亮的暖赭渐变，让屋檐有体积温度）
  b.save();
  const eaveGlow = b.createLinearGradient(0, yEave - lift * 0.3, 0, yEave + h * 0.30);
  eaveGlow.addColorStop(0, 'rgba(255, 158, 72, 0.20)');
  eaveGlow.addColorStop(1, 'rgba(255, 140, 60, 0)');
  b.fillStyle = eaveGlow;
  b.fillRect(xL + w * 0.04, yEave - lift * 0.3, w * 0.92, h * 0.36 + lift * 0.4);
  b.restore();
  // 檐板暗带 + 细密斗拱齿
  b.fillStyle = 'rgba(13, 21, 34, 0.90)';
  b.beginPath();
  b.moveTo(xL + w * 0.005, yEave - lift + 1.5);
  b.quadraticCurveTo(cx, yEave + h * 0.07 + 2, xR - w * 0.005, yEave - lift + 1.5);
  b.lineTo(xR * 0.97 + cx * 0.03, yEave + h * 0.16);
  b.lineTo(xL * 0.97 + cx * 0.03, yEave + h * 0.16);
  b.closePath(); b.fill();
  const dgN = Math.max(8, Math.round(w / 10));
  b.fillStyle = 'rgba(138, 110, 78, 0.38)';
  for (let i = 0; i <= dgN; i++) {
    const t = i / dgN;
    const dx = xL + w * 0.04 + w * 0.92 * t;
    const sag = Math.sin(Math.PI * t) * h * 0.07;
    const dy = yEave + sag - lift * Math.pow(Math.abs(t - 0.5) * 2, 3) + 4;
    b.fillRect(dx - 1, dy, 2.2, 4.5);
  }

  // 正脊与鸱吻
  b.strokeStyle = '#182940'; b.lineWidth = Math.max(2, h * 0.07); b.lineCap = 'round';
  b.beginPath(); b.moveTo(rxL - ridgeW * 0.03, yRidge); b.lineTo(rxR + ridgeW * 0.03, yRidge); b.stroke();
  b.strokeStyle = 'rgba(172, 136, 90, 0.42)'; b.lineWidth = 1;
  b.beginPath(); b.moveTo(rxL, yRidge - 1); b.lineTo(rxR, yRidge - 1); b.stroke();
  b.fillStyle = '#1e3149';
  for (const s of [-1, 1]) {
    const ox = s < 0 ? rxL : rxR;
    b.beginPath();
    b.moveTo(ox - s * 2, yRidge + 2);
    b.quadraticCurveTo(ox + s * ridgeW * 0.10, yRidge - h * 0.24, ox + s * ridgeW * 0.045, yRidge - h * 0.32);
    b.quadraticCurveTo(ox - s * ridgeW * 0.03, yRidge - h * 0.14, ox + s * 1, yRidge + 3);
    b.fill();
  }
}

// 屋身：柱网分明、窄长隔扇窗、亮灯稀疏克制（大部分窗暗，零星光亮）
function drawStory(b, g, cx, yBase, w, h, cols, rnd, opts = {}) {
  const x0 = cx - w * 0.5;
  b.fillStyle = '#0d1826'; b.fillRect(x0, yBase - h, w, h);
  const colW = w / cols;
  const litRatio = opts.litRatio !== undefined ? opts.litRatio : 0.34; // 只有约 1/3 窗亮灯，才真实！
  for (let i = 0; i < cols; i++) {
    // 窄长窗扇，四周留足深色墙面（光来自「小窗」，不是整面墙）
    const wx = x0 + i * colW + colW * 0.24;
    const ww = colW * 0.52;
    const wy = yBase - h * 0.78;
    const wh = h * 0.56;
    const isLit = rnd() < litRatio;

    if (isLit) {
      const br = 0.55 + rnd() * 0.45;
      const wg = b.createLinearGradient(wx, wy, wx, wy + wh);
      wg.addColorStop(0, `rgba(${205 + Math.round(br * 35)}, ${148 + Math.round(br * 32)}, ${74 + Math.round(br * 20)}, 0.96)`);
      wg.addColorStop(1, `rgba(${156 + Math.round(br * 35)}, ${98 + Math.round(br * 25)}, 42, 0.94)`);
      b.fillStyle = wg; b.fillRect(wx, wy, ww, wh);
      // 暖窗漫射光（只画在墙面 base 贴图上：照亮窗周墙面、柱子与额枋，被屋檐正常遮挡，不外溢到夜空）
      b.save();
      const haloR = Math.max(ww, wh) * 2.1;
      const wallGlow = b.createRadialGradient(wx + ww * 0.5, wy + wh * 0.5, ww * 0.2, wx + ww * 0.5, wy + wh * 0.5, haloR);
      wallGlow.addColorStop(0, `rgba(255, 168, 76, ${0.24 * br})`);
      wallGlow.addColorStop(0.55, `rgba(220, 120, 52, ${0.10 * br})`);
      wallGlow.addColorStop(1, 'rgba(180, 90, 40, 0)');
      b.fillStyle = wallGlow;
      b.fillRect(wx - haloR, wy - haloR, ww + haloR * 2, wh + haloR * 2);
      b.restore();
      // 窗棂细格（2x3 格，清晰不糊）
      b.strokeStyle = 'rgba(26, 22, 20, 0.85)'; b.lineWidth = 1.1;
      for (let k = 1; k < 2; k++) {
        const gx = wx + (ww * k) / 2;
        b.beginPath(); b.moveTo(gx, wy); b.lineTo(gx, wy + wh); b.stroke();
      }
      for (let k = 1; k < 3; k++) {
        const gy = wy + (wh * k) / 3;
        b.beginPath(); b.moveTo(wx, gy); b.lineTo(wx + ww, gy); b.stroke();
      }
      if (g && br > 0.72) {
        // 仅最亮的窗在中心给极小的核心光点，提供一点点柔辉
        softDot(g, wx + ww * 0.5, wy + wh * 0.45, Math.max(4.5, ww * 0.85), 0.34);
      }
    } else {
      b.fillStyle = '#091320'; b.fillRect(wx, wy, ww, wh);
      b.strokeStyle = 'rgba(52, 70, 94, 0.32)'; b.lineWidth = 1; b.strokeRect(wx, wy, ww, wh);
    }
  }
  // 暗朱漆立柱
  b.fillStyle = '#2f1f22';
  for (let i = 0; i <= cols; i++) {
    const px = x0 + i * colW - Math.max(1, colW * 0.04);
    b.fillRect(px, yBase - h * 0.88, Math.max(2, colW * 0.08), h * 0.88);
  }
  b.fillStyle = '#231d24'; b.fillRect(x0, yBase - h * 0.92, w, h * 0.05);
  // 台基栏杆
  b.fillStyle = '#132133'; b.fillRect(x0 - w * 0.03, yBase - h * 0.10, w * 1.06, h * 0.10);
  b.strokeStyle = 'rgba(136, 112, 82, 0.36)'; b.lineWidth = 1;
  b.beginPath(); b.moveTo(x0 - w * 0.03, yBase - h * 0.07); b.lineTo(x0 + w * 1.03, yBase - h * 0.07); b.stroke();
}

// 多层楼阁
function drawPavilion(b, g, cx, yGround, baseW, stories, storyH, rnd, opts = {}) {
  let y = yGround;
  b.fillStyle = '#0e1b2b';
  b.fillRect(cx - baseW * 0.55, y - storyH * 0.16, baseW * 1.10, storyH * 0.20);
  // 临水木桩
  b.fillStyle = '#0a1522';
  const stilts = Math.max(5, Math.round(baseW / 14));
  for (let i = 0; i <= stilts; i++) b.fillRect(cx - baseW * 0.50 + (baseW * i) / stilts, y - storyH * 0.03, 2.5, storyH * 0.32);

  for (let s = 0; s < stories; s++) {
    const shrink = Math.pow(opts.shrink || 0.82, s);
    const w = baseW * shrink;
    const h = storyH * Math.pow(0.9, s);
    const isTop = s === stories - 1;
    drawStory(b, g, cx, y, w * 0.78, h, Math.max(2, Math.round(w / 34)), rnd, { litRatio: opts.litRatio ?? 0.36 });
    // 檐下挂 2~4 盏小红灯笼（间距拉开，不连成串）
    const lCount = w > 150 ? 4 : (w > 95 ? 3 : 2);
    for (let k = 0; k < lCount; k++) {
      const t = (k + 0.5) / lCount;
      const lx = cx - w * 0.43 + w * 0.86 * t;
      lantern(b, g, lx, y - h + storyH * 0.13, Math.max(2.4, w * 0.0095));
    }
    drawRoof(b, g, cx, y - h, w * (isTop ? 1.22 : 1.28), h * (isTop ? 0.56 : 0.47), w * (isTop ? 0.09 : 0.065), rnd);
    y -= h + h * (isTop ? 0.42 : 0.25);
  }
  if (opts.spire) {
    b.fillStyle = '#d8aa5c';
    b.beginPath(); b.arc(cx, y + storyH * 0.15, 3, 0, Math.PI * 2); b.fill();
    if (g) softDot(g, cx, y + storyH * 0.15, 11, 0.45);
  }
}

// 临水小凉亭（深黛飞檐，四柱清晰，只挂一盏小灯）
function drawGazebo(b, g, cx, yBase, w) {
  const h = w * 0.72;
  b.fillStyle = '#101d2e'; b.fillRect(cx - w * 0.50, yBase - 5, w, 7);
  b.fillStyle = '#2d2022';
  for (const f of [-0.36, -0.13, 0.13, 0.36]) b.fillRect(cx + w * f - 1.3, yBase - h, 2.6, h);
  // 美人靠坐凳栏杆
  b.fillStyle = '#1a293d'; b.fillRect(cx - w * 0.42, yBase - h * 0.26, w * 0.84, 3);
  lantern(b, g, cx, yBase - h * 0.62, Math.max(2.6, w * 0.038));

  const yEave = yBase - h;
  b.beginPath();
  b.moveTo(cx, yEave - w * 0.38);
  b.quadraticCurveTo(cx - w * 0.20, yEave - w * 0.10, cx - w * 0.64, yEave - w * 0.10);
  b.quadraticCurveTo(cx, yEave + w * 0.04, cx + w * 0.64, yEave - w * 0.10);
  b.quadraticCurveTo(cx + w * 0.20, yEave - w * 0.10, cx, yEave - w * 0.38);
  b.fillStyle = '#132238'; b.fill();
  b.strokeStyle = 'rgba(186, 146, 96, 0.50)'; b.lineWidth = 1.4;
  b.beginPath(); b.moveTo(cx - w * 0.64, yEave - w * 0.10); b.quadraticCurveTo(cx, yEave + w * 0.04, cx + w * 0.64, yEave - w * 0.10); b.stroke();
  b.fillStyle = '#d4a55c'; b.beginPath(); b.arc(cx, yEave - w * 0.40, 2.6, 0, Math.PI * 2); b.fill();
  if (g) softDot(g, cx, yEave - w * 0.40, 9, 0.32);
}

// 七层玲珑宝塔：深色修长塔身 + 宽大飞檐层层展开 + 每层仅一扇小佛龛暖窗
function drawPagoda(b, g, cx, yBase, baseW, totalH) {
  const tiers = 7;
  let y = yBase;
  b.fillStyle = '#0e1b2c'; b.fillRect(cx - baseW * 0.54, y - totalH * 0.02, baseW * 1.08, totalH * 0.024);
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1);
    const w = baseW * Math.pow(0.86, i);
    const bh = (totalH * 0.74 / tiers) * (1 - k * 0.30);
    // 塔身（深色）
    b.fillStyle = '#101d2f';
    b.fillRect(cx - w * 0.31, y - bh, w * 0.62, bh);
    // 正中小佛龛窗（小而精的一盏暖灯）
    const nw = Math.max(4, w * 0.13), nh = Math.max(6, bh * 0.46);
    b.fillStyle = 'rgba(232, 166, 82, 0.88)';
    b.fillRect(cx - nw * 0.5, y - bh * 0.72, nw, nh);
    b.strokeStyle = '#1a1516'; b.lineWidth = 1;
    b.strokeRect(cx - nw * 0.5, y - bh * 0.72, nw, nh);
    b.beginPath(); b.moveTo(cx, y - bh * 0.72); b.lineTo(cx, y - bh * 0.72 + nh); b.stroke();
    if (g) softDot(g, cx, y - bh * 0.72 + nh * 0.5, nw * 1.5, 0.30);

    // 宽大的层檐（翼角高翘如飞鸟展翼）
    const yE = y - bh;
    b.beginPath();
    b.moveTo(cx, yE - bh * 0.58);
    b.quadraticCurveTo(cx - w * 0.24, yE - bh * 0.20, cx - w * 0.66, yE - bh * 0.18);
    b.quadraticCurveTo(cx, yE + bh * 0.10, cx + w * 0.66, yE - bh * 0.18);
    b.quadraticCurveTo(cx + w * 0.24, yE - bh * 0.20, cx, yE - bh * 0.58);
    b.fillStyle = '#122137'; b.fill();
    b.strokeStyle = 'rgba(188, 148, 98, 0.52)'; b.lineWidth = 1.4;
    b.beginPath(); b.moveTo(cx - w * 0.66, yE - bh * 0.18); b.quadraticCurveTo(cx, yE + bh * 0.10, cx + w * 0.66, yE - bh * 0.18); b.stroke();
    y -= bh * 1.05;
  }
  // 修长塔刹
  const topY = y - totalH * 0.15;
  b.strokeStyle = '#182940'; b.lineWidth = 2.6;
  b.beginPath(); b.moveTo(cx, y + 3); b.lineTo(cx, topY); b.stroke();
  b.strokeStyle = 'rgba(150, 124, 84, 0.6)'; b.lineWidth = 1.4;
  for (let r = 0; r < 6; r++) {
    const ry = y - (y - topY) * (0.15 + r * 0.13);
    const rw = baseW * 0.15 * (1 - r * 0.12);
    b.beginPath(); b.moveTo(cx - rw, ry); b.lineTo(cx + rw, ry); b.stroke();
  }
  // 塔顶宝珠仅一小点微光，不是大圆球
  b.fillStyle = '#f3d190'; b.beginPath(); b.arc(cx, topY, 2.6, 0, Math.PI * 2); b.fill();
  if (g) softDot(g, cx, topY, 12, 0.45);
}

// 远城错落屋顶带（含小城墙与箭楼）
function drawFarCity(b, g, W, H, xStartFrac, xEndFrac, rnd) {
  const x0 = W * xStartFrac, x1 = W * xEndFrac;
  const baseY = H * 0.88;
  let x = x0;
  while (x < x1) {
    const w = 32 + rnd() * 52;
    const h = 15 + rnd() * 24;
    const cx = x + w * 0.5;
    drawStory(b, g, cx, baseY, w * 0.82, h, Math.max(2, Math.round(w / 20)), rnd, { litRatio: 0.30 });
    drawRoof(b, g, cx, baseY - h, w, h * 0.58, w * 0.06, rnd);
    x += w * (0.85 + rnd() * 0.25);
  }
  const tx = x0 + (x1 - x0) * 0.45;
  drawPavilion(b, g, tx, baseY, 72, 2, 28, rnd, { shrink: 0.80, litRatio: 0.32 });
}

// 单孔石拱桥（线条圆润饱满，桥洞清晰，桥栏灯点细小精致）
function drawArchBridge(b, g, W, H) {
  const deckY = H * 0.34;
  const waterY = H * 0.94;
  const xL = W * 0.02, xR = W * 0.98;
  const cx = W * 0.5, spanHalf = W * 0.33;

  b.beginPath();
  b.moveTo(xL, waterY + 10);
  b.lineTo(xL, H * 0.56);
  b.quadraticCurveTo(cx, deckY - H * 0.06, xR, H * 0.56);
  b.lineTo(xR, waterY + 10);
  b.lineTo(cx + spanHalf, waterY + 10);
  b.bezierCurveTo(cx + spanHalf, deckY + H * 0.08, cx - spanHalf, deckY + H * 0.08, cx - spanHalf, waterY + 10);
  b.closePath();
  const bg = b.createLinearGradient(0, deckY - 20, 0, waterY);
  bg.addColorStop(0, '#2b4462'); bg.addColorStop(0.6, '#1f344e'); bg.addColorStop(1, '#14263c');
  b.fillStyle = bg; b.fill();

  b.save(); b.clip();
  b.strokeStyle = 'rgba(6, 12, 22, 0.45)'; b.lineWidth = 1;
  for (let y = deckY - 16; y < waterY + 10; y += 6) { b.beginPath(); b.moveTo(xL, y); b.lineTo(xR, y); b.stroke(); }
  b.restore();

  // 栏杆线（受光边清晰）
  b.strokeStyle = '#2f4664'; b.lineWidth = 2.8;
  b.beginPath(); b.moveTo(xL, H * 0.56 - 14); b.quadraticCurveTo(cx, deckY - H * 0.06 - 15, xR, H * 0.56 - 14); b.stroke();
  b.strokeStyle = 'rgba(206, 162, 108, 0.58)'; b.lineWidth = 1.2;
  b.beginPath(); b.moveTo(xL, H * 0.56 - 15); b.quadraticCurveTo(cx, deckY - H * 0.06 - 16, xR, H * 0.56 - 15); b.stroke();
  // 桥身下沿暖光轮廓（水面灯火映亮桥腹弧线）
  b.strokeStyle = 'rgba(190, 140, 82, 0.32)'; b.lineWidth = 1.4;
  b.beginPath(); b.moveTo(cx + spanHalf, waterY); b.bezierCurveTo(cx + spanHalf, deckY + H * 0.08, cx - spanHalf, deckY + H * 0.08, cx - spanHalf, waterY); b.stroke();

  const posts = 16;
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const px = xL + (xR - xL) * t;
    const py = (1 - t) * (1 - t) * (H * 0.56 - 2) + 2 * (1 - t) * t * (deckY - H * 0.06) + t * t * (H * 0.56 - 2);
    b.fillStyle = '#293f5c'; b.fillRect(px - 1.5, py - 14, 3, 14);
    if (i % 2 === 0) {
      b.fillStyle = '#ffd38a'; b.fillRect(px - 2, py - 21, 4, 5);
      if (g) softDot(g, px, py - 18.5, 11, 0.52);
    }
  }
  for (const px of [xL + 5, xR - 5]) lantern(b, g, px, H * 0.47, 4.6);
}

function drawBoatCanvas() {
  const W = 640, H = 320;
  const bC = makeCanvas(W, H), gC = makeCanvas(W, H);
  const b = bC.getContext('2d'), g = gC.getContext('2d');
  const waterY = H * 0.68;

  // 水中倒影（深色压暗，带波纹横向错位）
  for (let row = 0; row < 22; row++) {
    const yy = waterY + 6 + row * 3.2;
    const off = Math.sin(row * 1.7) * 4;
    b.fillStyle = `rgba(10, 18, 28, ${0.65 - row * 0.024})`;
    b.fillRect(W * 0.14 + off, yy, W * 0.70, 2.2);
  }

  // 船身（船头灯笼暖光淡淡照亮船舷）
  const hullGr = b.createLinearGradient(0, waterY - 26, W * 0.35, waterY);
  hullGr.addColorStop(0, '#4a2e1e'); hullGr.addColorStop(0.35, '#1b2533'); hullGr.addColorStop(1, '#0f1a28');
  b.beginPath();
  b.moveTo(W * 0.08, waterY - 26);
  b.quadraticCurveTo(W * 0.20, waterY + 12, W * 0.50, waterY + 10);
  b.quadraticCurveTo(W * 0.80, waterY + 12, W * 0.94, waterY - 34);
  b.quadraticCurveTo(W * 0.84, waterY - 4, W * 0.50, waterY - 4);
  b.quadraticCurveTo(W * 0.18, waterY - 4, W * 0.08, waterY - 26);
  b.fillStyle = hullGr; b.fill();
  b.strokeStyle = 'rgba(204, 154, 94, 0.58)'; b.lineWidth = 2.4; b.stroke();

  // 乌篷（被船头灯映出温润竹篾暖棕）
  const awGr = b.createLinearGradient(W * 0.32, waterY, W * 0.55, waterY - 46);
  awGr.addColorStop(0, '#3a2c22'); awGr.addColorStop(1, '#1b2a3d');
  b.beginPath();
  b.moveTo(W * 0.32, waterY - 4);
  b.quadraticCurveTo(W * 0.48, waterY - 52, W * 0.65, waterY - 4);
  b.closePath();
  b.fillStyle = awGr; b.fill();
  b.strokeStyle = 'rgba(136, 118, 90, 0.42)'; b.lineWidth = 1.4;
  for (let i = 1; i < 7; i++) {
    const t = i / 7, x = W * (0.32 + 0.33 * t), yTop = waterY - 4 - Math.sin(Math.PI * t) * 36;
    b.beginPath(); b.moveTo(x, waterY - 4); b.lineTo(x, yTop); b.stroke();
  }
  b.strokeStyle = 'rgba(190, 150, 98, 0.45)'; b.lineWidth = 1.6;
  b.beginPath(); b.moveTo(W * 0.32, waterY - 4); b.quadraticCurveTo(W * 0.48, waterY - 52, W * 0.65, waterY - 4); b.stroke();

  // 艄公与斜桨剪影
  b.fillStyle = '#0e1826';
  b.beginPath(); b.arc(W * 0.77, waterY - 40, 6, 0, Math.PI * 2); b.fill();
  b.beginPath(); b.ellipse(W * 0.78, waterY - 20, 6, 17, -0.08, 0, Math.PI * 2); b.fill();
  b.strokeStyle = '#18283c'; b.lineWidth = 2.6;
  b.beginPath(); b.moveTo(W * 0.76, waterY - 28); b.lineTo(W * 0.90, waterY + 20); b.stroke();

  // 船头小灯
  lantern(b, null, W * 0.17, waterY - 30, 7.0);
  b.strokeStyle = '#1c2c42'; b.lineWidth = 2;
  b.beginPath(); b.moveTo(W * 0.15, waterY - 4); b.lineTo(W * 0.17, waterY - 46); b.stroke();
  softDot(g, W * 0.17, waterY - 30, 20, 0.60);
  // 水中灯影细条
  softDot(g, W * 0.17, waterY + 22, 18, 0.25);
  return { bC, gC };
}

// 苍劲书法感红梅枝（粗干细枝、清晰五瓣梅花，适度柔焦不死黑）
function drawPlumCanvas() {
  const S = 1024;
  const c = makeCanvas(S, S);
  const b = c.getContext('2d');
  const rnd = mulberry32(202702);

  function drawFlower(cx, cy, r) {
    const rot = rnd() * Math.PI * 2;
    for (let p = 0; p < 5; p++) {
      const a = rot + (p * Math.PI * 2) / 5;
      const px = cx + Math.cos(a) * r * 0.62, py = cy + Math.sin(a) * r * 0.62;
      b.fillStyle = p % 2 === 0 ? 'rgba(206, 44, 50, 0.94)' : 'rgba(232, 74, 72, 0.94)';
      b.beginPath(); b.arc(px, py, r * 0.58, 0, Math.PI * 2); b.fill();
    }
    b.fillStyle = '#f6cd78';
    b.beginPath(); b.arc(cx, cy, r * 0.22, 0, Math.PI * 2); b.fill();
  }

  function branch(x0, y0, x1, y1, bend, w0, depth) {
    const mx = (x0 + x1) * 0.5 + bend, my = (y0 + y1) * 0.5 - bend * 0.35;
    b.lineCap = 'round';
    b.strokeStyle = '#231518'; b.lineWidth = w0;
    b.beginPath(); b.moveTo(x0, y0); b.quadraticCurveTo(mx, my, x1, y1); b.stroke();
    // 梅干皴擦高光（枯笔质感）
    b.strokeStyle = 'rgba(104, 72, 62, 0.45)'; b.lineWidth = Math.max(1.5, w0 * 0.22);
    b.beginPath(); b.moveTo(x0 - w0 * 0.22, y0); b.quadraticCurveTo(mx - w0 * 0.22, my, x1, y1); b.stroke();

    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push([(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1]);
    }
    for (let k = 0; k < (depth >= 1 ? 5 : 3); k++) {
      const p = pts[4 + Math.floor(rnd() * 12)];
      const ox = (rnd() - 0.5) * 34, oy = (rnd() - 0.5) * 34;
      if (rnd() < 0.80) drawFlower(p[0] + ox, p[1] + oy, 17 + rnd() * 10);
      else {
        b.fillStyle = '#c42a30'; b.beginPath(); b.arc(p[0] + ox, p[1] + oy, 6.5 + rnd() * 3, 0, Math.PI * 2); b.fill();
      }
    }

    if (depth > 0) {
      for (let k = 0; k < 2; k++) {
        const p = pts[4 + Math.floor(rnd() * 9)];
        const ang = Math.atan2(y1 - y0, x1 - x0) + (k === 0 ? -1 : 1) * (0.34 + rnd() * 0.44);
        const len = Math.hypot(x1 - x0, y1 - y0) * (0.38 + rnd() * 0.20);
        branch(p[0], p[1], p[0] + Math.cos(ang) * len, p[1] + Math.sin(ang) * len, (rnd() - 0.5) * 56, w0 * 0.54, depth - 1);
      }
    }
  }

  branch(S * 1.04, S * 0.94, S * 0.40, S * 0.44, 48, 36, 3);
  branch(S * 1.02, S * 0.86, S * 0.58, S * 0.26, -36, 22, 2);
  return c;
}

export function createRiverNight(THREE, scene, camera) {
  const root = new THREE.Group();
  root.name = 'RiverNightBg';
  scene.add(camera);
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
    uTime: { value: 0 }, uWarmth: { value: 0.7 }, uDim: { value: 0.85 }, uAspect: { value: 16 / 9 },
    uPeonyGlow: { value: 0 }, uLampGlow: { value: 0 }, uParallax: { value: new THREE.Vector2(0, 0) },
  };

  // ========== 1) 全屏天空 + 远山 + 丝绸质江面 Shader ==========
  const skyWaterMat = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uFwA: { value: Array.from({ length: 8 }, () => new THREE.Vector2(0.5, 0)) },
      uFwC: { value: Array.from({ length: 8 }, () => new THREE.Vector3(1.0, 0.6, 0.2)) },
    },
    depthTest: false, depthWrite: false, transparent: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uWarmth, uDim, uAspect, uPeonyGlow, uLampGlow;
      uniform vec2 uParallax;
      uniform vec2 uFwA[8];
      uniform vec3 uFwC[8];
      const float H = ${HORIZON.toFixed(4)};

      float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(7.1, 3.4); a *= 0.5; } return s; }
      float ridge(float x) {
        float n = 0.0, a = 0.5, sum = 0.0;
        for (int i = 0; i < 4; i++) { float v = vnoise(vec2(x, float(i) * 13.7 + 2.3)); n += a * (0.65 * (1.0 - abs(v * 2.0 - 1.0)) + 0.35 * v); sum += a; x = x * 2.17 + 7.3; a *= 0.5; }
        return clamp((n / sum - 0.36) / 0.38, 0.0, 1.0);
      }

      // 天空：明亮的青黛蓝夜天，衬托深色古建剪影；地平线一抹琥珀暖霞
      vec3 skyColor(vec2 uv) {
        vec3 colTop = vec3(0.0045, 0.0110, 0.027);
        vec3 colMid = vec3(0.013, 0.032, 0.068);
        vec3 colHor = vec3(0.030, 0.058, 0.105); // 远地平线较亮的青黛蓝（衬出深色屋顶轮廓）
        vec3 col = mix(colHor, colMid, smoothstep(H, 0.50, uv.y));
        col = mix(col, colTop, smoothstep(0.48, 1.0, uv.y));

        float sl = length((uv - vec2(0.20, 1.08)) * vec2(uAspect, 1.0));
        col += vec3(0.008, 0.016, 0.030) * exp(-sl * sl * 2.5);

        // 疏星（少而微）
        vec2 sg = floor(uv * vec2(160.0, 90.0));
        float sh = hash21(sg);
        if (sh > 0.995 && uv.y > 0.46) {
          vec2 gv = fract(uv * vec2(160.0, 90.0)) - 0.5;
          col += vec3(0.6, 0.72, 0.95) * exp(-dot(gv, gv) * 130.0) * 0.07 * (0.7 + 0.3 * sin(uTime + sh * 80.0));
        }

        // 地平线暖霞（集中在 H ~ H+0.15，给深色楼阁镶一道金边背景）
        float band = exp(-pow((uv.y - (H + 0.036)) / 0.095, 2.0));
        float cx = exp(-pow((uv.x - 0.50 - uParallax.x) / 0.40, 2.0));
        col += vec3(0.115, 0.056, 0.018) * band * (0.32 + 0.92 * cx) * uWarmth;

        // 柔云 + 被地平线暖霞映亮的「琥珀金云边」
        vec2 cp = vec2(uv.x * 2.8 - uTime * 0.005 + uParallax.x * 2.0, uv.y * 7.0 + 1.2);
        float cw = fbm(cp * 1.4);
        float c1 = fbm(cp + cw * 0.75);
        float cloudBand = smoothstep(H + 0.03, H + 0.15, uv.y) * (1.0 - smoothstep(0.60, 0.98, uv.y));
        float cm = smoothstep(0.54, 0.88, c1) * cloudBand;
        float cEdge = smoothstep(0.50, 0.64, c1) * (1.0 - smoothstep(0.66, 0.86, c1)) * cloudBand;
        vec3 cloudCol = mix(vec3(0.017, 0.035, 0.068), vec3(0.040, 0.038, 0.036), uWarmth * 0.35);
        col = mix(col, cloudCol, cm * 0.36);
        vec3 rimCol = mix(vec3(0.042, 0.052, 0.076), vec3(0.13, 0.072, 0.028), exp(-pow((uv.y - H - 0.08) / 0.16, 2.0))) * (0.40 + 0.65 * uWarmth);
        col += rimCol * cEdge * 0.36;

        // 中高空一缕极柔的流霞丝缕（非嵌套 fbm，轻薄通透）
        float veil = fbm(vec2(uv.x * 1.7 - uTime * 0.003 + 4.2, uv.y * 13.0 + vnoise(uv * 3.0) * 2.2));
        float veilBand = exp(-pow((uv.y - 0.76) / 0.14, 2.0));
        col += vec3(0.018, 0.026, 0.042) * smoothstep(0.56, 0.88, veil) * veilBand * (0.4 + 0.4 * uWarmth);

        // 远山三层（深黛蓝灰，比夜空略深，山顶柔焦融雾）
        float centerDip = 1.0 - 0.48 * exp(-pow((uv.x - 0.50) / 0.19, 2.0));
        float h1 = H + (0.018 + 0.095 * ridge((uv.x + uParallax.x * 0.5) * 3.5 + 11.3)) * centerDip;
        float m1 = 1.0 - smoothstep(h1 - 0.007, h1 + 0.007, uv.y);
        col = mix(col, vec3(0.018, 0.038, 0.074), m1 * 0.56);

        float h2 = H + (0.010 + 0.066 * ridge((uv.x + uParallax.x) * 5.1 + 27.6)) * centerDip;
        float m2 = 1.0 - smoothstep(h2 - 0.005, h2 + 0.005, uv.y);
        col = mix(col, vec3(0.011, 0.025, 0.050), m2 * 0.68);

        float h3 = H + (0.004 + 0.038 * ridge(uv.x * 7.4 + 43.2)) * centerDip;
        float m3 = 1.0 - smoothstep(h3 - 0.004, h3 + 0.004, uv.y);
        col = mix(col, vec3(0.007, 0.016, 0.033), m3 * 0.80);

        // 山前薄雾（青霭柔润）
        float mist = fbm(vec2(uv.x * 1.8 - uTime * 0.008, uv.y * 26.0 + 4.0));
        float mistBand = exp(-pow((uv.y - (H + 0.024)) / 0.026, 2.0));
        col = mix(col, mix(vec3(0.034, 0.062, 0.105), vec3(0.085, 0.062, 0.040), uWarmth * 0.45), smoothstep(0.32, 0.76, mist) * mistBand * 0.42);
        return col;
      }

      // 连续、柔顺的横向水波光丝（使用连续噪声，绝不用 floor 硬切颗粒）
      float silkBand(float x, float p, float center, float spread, float seed) {
        float lx = (x - center) / spread;
        float env = exp(-lx * lx * 1.6);
        // 两层不同频率的连续横向拉长噪声叠加，形成天然涟漪条纹
        float n1 = vnoise(vec2(x * 42.0 + seed, p * 135.0 - uTime * 1.6));
        float n2 = vnoise(vec2(x * 19.0 - uTime * 0.22 + seed * 3.0, p * 260.0 - uTime * 2.4));
        float stripe = smoothstep(0.56, 0.88, n1 * 0.62 + n2 * 0.38);
        return env * stripe;
      }

      // 轻量水下天空倒影（只算远山与霞光，省掉云层与薄雾 fbm 以保证实时帧率）
      vec3 reflSky(vec2 uv) {
        vec3 col = mix(vec3(0.022, 0.044, 0.082), vec3(0.013, 0.032, 0.068), smoothstep(H, H + 0.18, uv.y));
        float band = exp(-pow((uv.y - (H + 0.036)) / 0.095, 2.0));
        col += vec3(0.115, 0.056, 0.018) * band * (0.4 + 0.7 * exp(-pow((uv.x - 0.50) / 0.40, 2.0))) * uWarmth;
        float centerDip = 1.0 - 0.48 * exp(-pow((uv.x - 0.50) / 0.19, 2.0));
        float h1 = H + (0.018 + 0.095 * ridge(uv.x * 3.5 + 11.3)) * centerDip;
        col = mix(col, vec3(0.018, 0.038, 0.074), (1.0 - smoothstep(h1 - 0.007, h1 + 0.007, uv.y)) * 0.56);
        float h2 = H + (0.010 + 0.066 * ridge(uv.x * 5.1 + 27.6)) * centerDip;
        col = mix(col, vec3(0.011, 0.025, 0.050), (1.0 - smoothstep(h2 - 0.005, h2 + 0.005, uv.y)) * 0.68);
        return col;
      }

      void main() {
        vec2 uv = vUv;
        if (uv.y >= H) {
          vec3 col = skyColor(uv);
          col += (hash21(uv * vec2(1920.0, 1080.0)) - 0.5) * 0.0010;
          gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
          return;
        }

        float p = clamp((H - uv.y) / H, 0.0, 1.0);
        // 柔和连续的水波横向位移（低频、丝滑）
        float wob = sin(p * 38.0 - uTime * 1.2 + uv.x * 6.0) * 0.45
                  + (vnoise(vec2(uv.x * 12.0, p * 46.0 - uTime * 0.9)) - 0.5) * 1.4;

        vec3 deepW = mix(vec3(0.014, 0.030, 0.056), vec3(0.004, 0.011, 0.024), pow(p, 0.7));
        vec3 refl = reflSky(vec2(uv.x + wob * 0.0016, H + (H - uv.y) * 0.96 + wob * 0.0024));
        vec3 col = mix(deepW, refl * 0.55, 0.48);

        // 柔美的横向月光/天光水纹丝（连续噪声丝，不碎不噪）
        float silkN = vnoise(vec2(uv.x * 16.0 - uTime * 0.14, p * 190.0 - uTime * 1.4 + wob * 0.6));
        float silkS = smoothstep(0.66, 0.92, silkN) * exp(-p * 1.6);
        col += vec3(0.038, 0.062, 0.095) * silkS * (0.35 + 0.65 * uWarmth);

        // 两岸暖灯倒映：宽柔的暖琥珀光带 + 内部丝滑流光
        float wd = mix(0.36, 1.0, uDim);
        float nearFade = exp(-p * 1.45);
        float lL = silkBand(uv.x + wob * 0.003, p, 0.105, 0.085, 1.7) * 0.85 + silkBand(uv.x + wob * 0.003, p, 0.215, 0.055, 4.1) * 0.65;
        float lR = silkBand(uv.x + wob * 0.003, p, 0.900, 0.09, 8.3) * 0.95 + silkBand(uv.x + wob * 0.003, p, 0.775, 0.05, 12.6) * 0.60;
        col += vec3(1.0, 0.48, 0.16) * (lL + lR) * (0.075 + 0.11 * nearFade) * wd;
        // 远霞在水面铺出的温柔暖色水路
        float pathL = exp(-pow((uv.x - 0.50 + wob * 0.002) / 0.20, 2.0)) * silkBand(uv.x, p, 0.50, 0.34, 21.0);
        col += vec3(1.0, 0.56, 0.22) * pathL * 0.048 * uWarmth * nearFade;

        // 牡丹红金倒影（柔焦油画感，波光轻晃）
        if (uPeonyGlow > 0.001) {
          float px = uv.x + wob * 0.0055;
          float dx = (px - 0.50) / 0.135;
          float envX = exp(-dx * dx * 1.2);
          float envY = exp(-pow((p - 0.36) / 0.38, 2.0));
          float n = vnoise(vec2(px * 28.0, p * 150.0 - uTime * 1.5 + wob));
          vec3 pc = mix(vec3(0.78, 0.12, 0.09), vec3(1.0, 0.55, 0.18), smoothstep(0.43, 0.57, px));
          col += pc * envX * envY * (0.30 + 0.70 * smoothstep(0.35, 0.85, n)) * 0.13 * uPeonyGlow;
        }

        // 烟花倒影（柔和彩色流光，连续噪声不碎）
        for (int i = 0; i < 8; i++) {
          float inten = uFwA[i].y;
          if (inten > 0.002) {
            float fx = uFwA[i].x + wob * 0.005;
            float d = (uv.x - fx) / (0.05 + 0.04 * inten);
            float envX = exp(-d * d * 1.6);
            float envY = exp(-p * 2.4);
            float n = vnoise(vec2(uv.x * 30.0 + float(i), p * 140.0 - uTime * 2.2));
            col += uFwC[i] * envX * envY * (0.3 + 0.7 * smoothstep(0.35, 0.85, n)) * inten * 0.16;
          }
        }

        // 主灯红暖倒影
        if (uLampGlow > 0.001) {
          float lx = uv.x + wob * 0.004;
          float dx = (lx - 0.298) / 0.048;
          float envX = exp(-dx * dx * 1.5) * exp(-pow((p - 0.34) / 0.40, 2.0));
          float n = vnoise(vec2(lx * 36.0, p * 160.0 - uTime * 1.6));
          col += vec3(1.0, 0.22, 0.09) * envX * (0.35 + 0.65 * smoothstep(0.3, 0.85, n)) * 0.13 * uLampGlow;
        }

        col += (hash21(uv * vec2(1920.0, 1080.0)) - 0.5) * 0.0010;
        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      }`,
  });
  const skyWater = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyWaterMat);
  skyWater.frustumCulled = false; skyWater.renderOrder = -1000;
  scene.add(skyWater);

  // ========== 2) 建筑层（单张贴图含窗灯 + 极小核心微辉，绝不吞屋顶） ==========
  function makeBuildingLayer(bC, gC, u0, v0, u1, v1, order, mistAmt, baseOpacity = 1.0) {
    const D = 80;
    const tB = new THREE.CanvasTexture(bC); tB.colorSpace = THREE.NoColorSpace;
    tB.minFilter = THREE.LinearFilter; tB.magFilter = THREE.LinearFilter; tB.generateMipmaps = false;
    const tG = new THREE.CanvasTexture(gC); tG.colorSpace = THREE.NoColorSpace;
    tG.minFilter = THREE.LinearFilter; tG.magFilter = THREE.LinearFilter; tG.generateMipmaps = false;
    const uLayerMist = { value: mistAmt };

    const mBase = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: tB }, uTime: shared.uTime, uDim: shared.uDim, uWarmth: shared.uWarmth, uMist: uLayerMist, uOpacity: { value: baseOpacity }, uParallax: shared.uParallax },
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tMap; uniform float uTime, uDim, uWarmth, uMist, uOpacity; uniform vec2 uParallax; varying vec2 vUv;
        void main() {
          vec4 t = texture2D(tMap, vUv + uParallax * 0.55);
          if (t.a < 0.01) discard;
          vec3 lin = pow(max(t.rgb, vec3(0.0)), vec3(2.2));
          // 暗部建筑略加深，窗灯部分保持明亮（区分暗部与光源）
          float lum = dot(lin, vec3(0.299, 0.587, 0.114));
          float isLight = smoothstep(0.045, 0.22, lum); // 只有窗户灯火的亮度超过此阈值
          vec3 baseCol = lin * mix(0.86, 1.0, isLight);
          float lowFog = exp(-max(0.0, vUv.y) * 4.2) * 0.62;
          float fog = clamp(uMist * 0.50 + lowFog * uMist, 0.0, 0.88) * (1.0 - isLight * 0.55);
          vec3 fogCol = mix(vec3(0.028, 0.052, 0.092), vec3(0.058, 0.052, 0.048), uWarmth * 0.45);
          vec3 col = mix(baseCol, fogCol, fog);
          // 名字段降噪时，窗户亮度微降但不至于消失
          col *= mix(0.55, 1.0, uDim * (1.0 - isLight) + 1.0 * isLight);
          gl_FragColor = vec4(col, t.a * uOpacity);
        }`,
    });
    const mGlow = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: tG }, uTime: shared.uTime, uDim: shared.uDim, uMist: uLayerMist, uParallax: shared.uParallax },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tMap; uniform float uTime, uDim, uMist; uniform vec2 uParallax; varying vec2 vUv;
        void main() {
          vec4 t = texture2D(tMap, vUv + uParallax * 0.55);
          vec3 lin = pow(max(t.rgb, vec3(0.0)), vec3(2.2));
          float vis = mix(0.32, 1.0, uDim) * (1.0 - uMist * 0.6);
          // 面积极小的核心点，倍率温和，只带来细微星芒辉光
          gl_FragColor = vec4(lin * 1.35 * vis, 1.0);
        }`,
    });
    const meshB = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mBase);
    const meshG = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mGlow);
    for (const m of [meshB, meshG]) { m.frustumCulled = false; root.add(m); }
    meshB.renderOrder = order; meshG.renderOrder = order + 0.1;
    return {
      place(aspect) {
        placePlane(meshB, u0, v0, u1, v1, D, aspect);
        placePlane(meshG, u0, v0, u1, v1, D, aspect);
      },
    };
  }

  function pairCanvas(W, H, drawFn) {
    const bC = makeCanvas(W, H), gC = makeCanvas(W, H);
    drawFn(bC.getContext('2d'), gC.getContext('2d'), W, H, mulberry32(Math.round(W * 13 + H * 7)));
    return { bC, gC };
  }

  // 远城屋顶长卷（两侧远景，雾最浓、色最淡）
  const fc1 = pairCanvas(1200, 360, (b, g, W, H, r) => drawFarCity(b, g, W, H, 0.0, 0.93, r));
  const farCityLeft = makeBuildingLayer(fc1.bC, fc1.gC, -0.02, 0.224, 0.37, 0.316, -950, 0.90, 0.95);
  const fc2 = pairCanvas(1200, 360, (b, g, W, H, r) => drawFarCity(b, g, W, H, 0.07, 1.0, r));
  const farCityRight = makeBuildingLayer(fc2.bC, fc2.gC, 0.63, 0.224, 1.02, 0.316, -950, 0.90, 0.95);

  // 远后方玲珑宝塔（修长深色飞檐 + 每层一扇小佛龛灯）
  const pagC = pairCanvas(400, 980, (b, g, W, H) => drawPagoda(b, g, W * 0.5, H * 0.95, W * 0.36, H * 0.86));
  const pagoda = makeBuildingLayer(pagC.bC, pagC.gC, 0.842, 0.228, 0.932, 0.635, -930, 0.72, 0.95);

  // 单孔石拱桥（适当抬高拱券，桥洞衔月）
  const brC = pairCanvas(760, 300, (b, g, W, H) => drawArchBridge(b, g, W, H));
  const bridge = makeBuildingLayer(brC.bC, brC.gC, 0.106, 0.231, 0.286, 0.312, -910, 0.36, 1.0);

  // 左岸水榭群（代码窗下方）
  const lbC = pairCanvas(1100, 660, (b, g, W, H, r) => {
    const yG = H * 0.93;
    b.fillStyle = '#0c1828';
    b.beginPath(); b.moveTo(0, H); b.lineTo(0, yG - 16); b.quadraticCurveTo(W * 0.5, yG - 8, W * 0.88, yG + 6); b.lineTo(W * 0.92, H); b.closePath(); b.fill();
    drawPavilion(b, g, W * 0.20, yG - 8, W * 0.24, 2, H * 0.13, r, { shrink: 0.84, litRatio: 0.28 });
    drawPavilion(b, g, W * 0.46, yG - 6, W * 0.34, 2, H * 0.155, r, { shrink: 0.80, litRatio: 0.40 });
    drawPavilion(b, g, W * 0.08, yG - 12, W * 0.22, 3, H * 0.11, r, { shrink: 0.82, litRatio: 0.32 });
    drawGazebo(b, g, W * 0.81, yG + 2, W * 0.15);
    for (let i = 0; i < 4; i++) lantern(b, g, W * (0.62 + i * 0.045), yG - H * 0.045, 3.2);
  });
  const leftBank = makeBuildingLayer(lbC.bC, lbC.gC, -0.025, 0.228, 0.235, 0.528, -880, 0.30, 1.0);

  // 右岸主酒楼与临水连廊
  const rbC = pairCanvas(1200, 780, (b, g, W, H, r) => {
    const yG = H * 0.93;
    b.fillStyle = '#0c1828';
    b.beginPath(); b.moveTo(W * 0.06, yG + 6); b.quadraticCurveTo(W * 0.5, yG - 10, W, yG - 18); b.lineTo(W, H); b.lineTo(W * 0.04, H); b.closePath(); b.fill();
    drawPavilion(b, g, W * 0.25, yG - 2, W * 0.25, 2, H * 0.11, r, { shrink: 0.84, litRatio: 0.38 });
    const corX0 = W * 0.04, corX1 = W * 0.28, corY = yG + 4;
    b.fillStyle = '#15253a';
    b.beginPath(); b.moveTo(corX0, corY - H * 0.052); b.lineTo(corX1, corY - H * 0.062); b.lineTo(corX1 + 10, corY - H * 0.048); b.lineTo(corX0, corY - H * 0.036); b.closePath(); b.fill();
    b.fillStyle = '#221a1f';
    for (let x = corX0 + 10; x < corX1; x += 22) b.fillRect(x, corY - H * 0.046, 2.4, H * 0.05);
    for (let x = corX0 + 18; x < corX1 - 8; x += 32) lantern(b, g, x, corY - H * 0.034, 2.8);
    drawPavilion(b, g, W * 0.66, yG - 10, W * 0.46, 3, H * 0.135, r, { shrink: 0.82, litRatio: 0.38 });
    drawPavilion(b, g, W * 0.96, yG - 10, W * 0.24, 2, H * 0.125, r, { shrink: 0.82, litRatio: 0.30 });
  });
  const rightBank = makeBuildingLayer(rbC.bC, rbC.gC, 0.748, 0.228, 1.045, 0.548, -875, 0.28, 1.0);

  const layers = [farCityLeft, farCityRight, pagoda, bridge, leftBank, rightBank];

  // ========== 3) 稀疏精致的祈福河灯（小而亮的小方灯 + 细柔水影） ==========
  const LAMP_N = 20;
  const lampPos = new Float32Array(LAMP_N * 3), lampDat = new Float32Array(LAMP_N * 2);
  const rndL = mulberry32(9903);
  const lampBase = [];
  for (let i = 0; i < LAMP_N; i++) {
    const v = 0.055 + Math.pow(rndL(), 1.15) * 0.155;
    lampBase.push({ u: 0.07 + rndL() * 0.86, v, size: 0.52 + (1 - v / 0.236) * 0.52, ph: rndL() * 10, sp: (0.0015 + rndL() * 0.0014) });
  }
  const lampGeo = new THREE.BufferGeometry();
  lampGeo.setAttribute('position', new THREE.BufferAttribute(lampPos, 3));
  lampGeo.setAttribute('aDat', new THREE.BufferAttribute(lampDat, 2));
  const lampMat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uDim: shared.uDim, uScalePx: { value: 500 } },
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec2 aDat; uniform float uTime, uScalePx; varying float vAlpha;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        vAlpha = 0.82 + 0.18 * sin(uTime * 2.0 + aDat.y * 7.0);
        gl_PointSize = clamp(aDat.x * uScalePx * 0.042, 5.0, 34.0); }`,
    fragmentShader: `
      uniform float uDim; varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y;
        // 水上小灯体（p.y = +0.28 处的小方灯，3~5 像素核心）
        vec2 lp = (p - vec2(0.0, 0.28)) * vec2(1.0, 1.2);
        float box = smoothstep(0.28, 0.12, abs(lp.x)) * smoothstep(0.30, 0.12, abs(lp.y));
        float glow = exp(-dot(lp, lp) * 14.0) * 0.42;
        // 水下倒影细光丝
        float rx = p.x + sin(p.y * 9.0) * 0.08;
        float refl = exp(-rx * rx * 85.0) * smoothstep(0.05, -0.1, p.y) * smoothstep(-0.95, -0.3, p.y) * 0.28;
        float s = (box * 1.05 + glow + refl) * vAlpha * mix(0.42, 1.0, uDim);
        gl_FragColor = vec4(mix(vec3(1.0, 0.34, 0.08), vec3(1.0, 0.70, 0.32), box) * s, 1.0);
      }`,
  });
  const lampPoints = new THREE.Points(lampGeo, lampMat);
  lampPoints.frustumCulled = false; lampPoints.renderOrder = -860;
  root.add(lampPoints);

  // ========== 4) 乌篷船 ==========
  const boatArt = drawBoatCanvas();
  const tBB = new THREE.CanvasTexture(boatArt.bC); tBB.colorSpace = THREE.NoColorSpace;
  const tBG = new THREE.CanvasTexture(boatArt.gC); tBG.colorSpace = THREE.NoColorSpace;
  const boatMatB = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: tBB } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D tMap; varying vec2 vUv; void main(){ vec4 t=texture2D(tMap,vUv); if(t.a<0.01) discard; gl_FragColor=vec4(pow(max(t.rgb,vec3(0.0)),vec3(2.2)), t.a*0.95); }`,
  });
  const boatMatG = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: tBG }, uDim: shared.uDim }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D tMap; uniform float uDim; varying vec2 vUv; void main(){ vec4 t=texture2D(tMap,vUv); gl_FragColor=vec4(pow(max(t.rgb,vec3(0.0)),vec3(2.2))*1.35*mix(0.45,1.0,uDim), 1.0); }`,
  });
  const bmB = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), boatMatB); bmB.renderOrder = -855; bmB.frustumCulled = false;
  const bmG = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), boatMatG); bmG.renderOrder = -854.9; bmG.frustumCulled = false;
  root.add(bmB, bmG);

  // ========== 5) 右下角红梅枝（适度柔焦 2.5px 等效，保留枝干风骨与五瓣花形） ==========
  const plumTex = new THREE.CanvasTexture(drawPlumCanvas()); plumTex.colorSpace = THREE.NoColorSpace;
  plumTex.minFilter = THREE.LinearFilter; plumTex.magFilter = THREE.LinearFilter; plumTex.generateMipmaps = false;
  const plumMat = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: plumTex }, uAlpha: { value: 0.5 } },
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D tMap; uniform float uAlpha; varying vec2 vUv;
      vec4 tap(vec2 uv) { vec4 t = texture2D(tMap, uv); return vec4(pow(max(t.rgb, vec3(0.0)), vec3(2.2)), t.a); }
      void main() {
        float r = 0.0028;
        vec4 acc = tap(vUv) * 0.25; float wsum = 0.25;
        for (int i = 0; i < 12; i++) {
          float fi = float(i); float ang = fi * 2.3999632;
          float rad = sqrt((fi + 0.5) / 12.0) * r;
          acc += tap(vUv + vec2(cos(ang), sin(ang)) * rad); wsum += 1.0;
        }
        vec4 c = acc / wsum;
        if (c.a < 0.005) discard;
        gl_FragColor = vec4(c.rgb * 0.88, c.a * uAlpha);
      }`,
  });
  const plumMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), plumMat);
  plumMesh.frustumCulled = false; plumMesh.renderOrder = -830;
  root.add(plumMesh);

  let curAspect = 0;
  function layoutAll() {
    const aspect = camera.aspect || (16 / 9); curAspect = aspect; shared.uAspect.value = aspect;
    for (const l of layers) l.place(aspect);
    const halfH = 80 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)), halfW = halfH * aspect;
    const u0 = 0.815, v0 = -0.03, u1 = 1.045, v1 = 0.36;
    const w = (u1 - u0) * 2 * halfW, h = (v1 - v0) * 2 * halfH;
    plumMesh.geometry.dispose(); plumMesh.geometry = new THREE.PlaneGeometry(w, h);
    plumMesh.position.set(((u0 + u1) * 0.5 - 0.5) * 2 * halfW, ((v0 + v1) * 0.5 - 0.5) * 2 * halfH, -80);
  }
  layoutAll();

  const fwColors = {
    vermilionGold: new THREE.Vector3(1.0, 0.30, 0.10), goldWhite: new THREE.Vector3(1.0, 0.78, 0.38),
    blueGold: new THREE.Vector3(0.75, 0.72, 0.55), willow: new THREE.Vector3(1.0, 0.62, 0.22),
    grandChrys: new THREE.Vector3(1.0, 0.68, 0.24), violetGold: new THREE.Vector3(0.95, 0.48, 0.38),
  };

  function update(t, env) {
    shared.uTime.value = t;
    if (Math.abs((camera.aspect || 1.77) - curAspect) > 0.001) layoutAll();
    const { warmth, dim, peonyGlow, lampGlow, blooms, projScalePx } = env;
    shared.uWarmth.value = warmth; shared.uDim.value = dim;
    shared.uPeonyGlow.value = peonyGlow; shared.uLampGlow.value = lampGlow;
    lampMat.uniforms.uScalePx.value = projScalePx || 500;
    shared.uParallax.value.set(Math.sin(t * 0.08) * 0.0018 + t * 0.00018, Math.cos(t * 0.06) * 0.0005);

    const act = blooms || []; act.sort((a, b) => b[1] - a[1]);
    const ua = skyWaterMat.uniforms.uFwA.value, uc = skyWaterMat.uniforms.uFwC.value;
    for (let i = 0; i < 8; i++) {
      if (i < act.length) { ua[i].set(act[i][0], act[i][1]); uc[i].copy(fwColors[act[i][2]] || fwColors.goldWhite); }
      else ua[i].set(0.5, 0);
    }

    const D = 80;
    const halfH = D * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)), halfW = halfH * shared.uAspect.value;
    for (let i = 0; i < LAMP_N; i++) {
      const b = lampBase[i];
      const u = ((b.u + t * b.sp) % 0.90) + 0.05;
      const x = (u - 0.5) * 2 * halfW + shared.uParallax.value.x * 2 * halfW * 0.4;
      const y = (b.v + Math.sin(t * 1.3 + b.ph) * 0.0012 - 0.5) * 2 * halfH;
      lampPos[i * 3] = x; lampPos[i * 3 + 1] = y; lampPos[i * 3 + 2] = -D;
      lampDat[i * 2] = b.size; lampDat[i * 2 + 1] = b.ph;
    }
    lampGeo.attributes.position.needsUpdate = true; lampGeo.attributes.aDat.needsUpdate = true;

    // 乌篷船漂在江心（尾帧恰在信纸正下方的江面上，放大尺寸看清船篷与船舷）
    const bu = 0.475 + Math.sin(t * 0.055) * 0.020, bv = 0.112 + Math.sin(t * 0.9) * 0.0012;
    const bwU = 0.082, bhV = bwU * shared.uAspect.value * (320 / 640);
    bmB.position.set((bu - 0.5) * 2 * halfW, (bv - 0.5) * 2 * halfH, -D);
    bmB.scale.set(bwU * 2 * halfW, bhV * 2 * halfH, 1);
    bmG.position.copy(bmB.position); bmG.scale.copy(bmB.scale);
    boatMatB.uniforms.tMap.value = tBB;

    plumMat.uniforms.uAlpha.value = dim < 0.6 ? (0.18 + dim * 0.35) : (0.36 + dim * 0.25);
  }

  return { root, skyWater, update };
}
