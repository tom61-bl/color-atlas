(function () {
  'use strict';

  const CM = window.ColorMath;
  if (!CM) return;

  // ===== 60FPS RAF BATCHER =====
  function createRafBatcher(fn) {
    let rafId = 0;
    return function schedule() {
      if (rafId) return;
      rafId = window.requestAnimationFrame(function () {
        rafId = 0;
        fn();
      });
    };
  }

  function bestInk(rgb) {
    const white = [255, 255, 255];
    const dark = [20, 20, 22];
    return CM.wcagContrast(white, rgb) >= CM.wcagContrast(dark, rgb) ? '#FFFFFF' : '#141416';
  }

  function wcagGrade(ratio) {
    if (ratio >= 7) return 'AAA';
    if (ratio >= 4.5) return 'AA';
    if (ratio >= 3) return 'AA 大字';
    return 'FAIL';
  }

  function copyText(text, el, restore) {
    function show(ok) {
      el.textContent = ok ? '已复制' : '复制失败';
      window.setTimeout(function () {
        el.textContent = restore;
      }, 1400);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { show(true); }).catch(function () { show(false); });
    } else {
      show(false);
    }
  }

  // ===== 01 RGB MIXER =====
  const rSlider = document.getElementById('rSlider');
  const gSlider = document.getElementById('gSlider');
  const bSlider = document.getElementById('bSlider');
  const rgbPreview = document.getElementById('rgbPreview');
  const rgbHex = document.getElementById('rgbHex');
  const rgbLuma = document.getElementById('rgbLuma');

  function renderRGB() {
    const r = +rSlider.value, g = +gSlider.value, b = +bSlider.value;
    document.getElementById('rVal').textContent = r;
    document.getElementById('gVal').textContent = g;
    document.getElementById('bVal').textContent = b;
    const info = CM.inspectColor(r, g, b);
    rgbPreview.style.backgroundColor = info.hex;
    rgbHex.textContent = info.hex;
    rgbLuma.textContent = 'CIE L* ' + info.cieL.toFixed(1);
    const ink = bestInk([r, g, b]);
    const chipBg = ink === '#FFFFFF' ? 'rgba(20,20,22,0.48)' : 'rgba(255,255,255,0.72)';
    [rgbHex, rgbLuma].forEach(function (el) {
      el.style.color = ink;
      el.style.backgroundColor = chipBg;
    });
  }
  const scheduleRGB = createRafBatcher(renderRGB);
  [rSlider, gSlider, bSlider].forEach(function (s) { s.addEventListener('input', scheduleRGB); });
  renderRGB();

  // ===== 01 CMY SUBTRACTIVE =====
  const cSlider = document.getElementById('cSlider');
  const mSlider = document.getElementById('mSlider');
  const ySlider = document.getElementById('ySlider');
  const cmyPreview = document.getElementById('cmyPreview');
  const cmyHex = document.getElementById('cmyHex');
  const cmyLuma = document.getElementById('cmyLuma');

  function renderCMY() {
    const c = +cSlider.value, m = +mSlider.value, y = +ySlider.value;
    document.getElementById('cVal').textContent = c;
    document.getElementById('mVal').textContent = m;
    document.getElementById('yVal').textContent = y;
    const r = 255 - c, g = 255 - m, b = 255 - y;
    const info = CM.inspectColor(r, g, b);
    cmyPreview.style.backgroundColor = info.hex;
    cmyHex.textContent = info.hex;
    cmyLuma.textContent = 'CIE L* ' + info.cieL.toFixed(1);
    const ink = bestInk([r, g, b]);
    const chipBg = ink === '#FFFFFF' ? 'rgba(20,20,22,0.48)' : 'rgba(255,255,255,0.72)';
    [cmyHex, cmyLuma].forEach(function (el) {
      el.style.color = ink;
      el.style.backgroundColor = chipBg;
    });
  }
  const scheduleCMY = createRafBatcher(renderCMY);
  [cSlider, mSlider, ySlider].forEach(function (s) { s.addEventListener('input', scheduleCMY); });
  renderCMY();

  // ===== 02 HERO LAB: OKLCH VS HSL PERCEPTUAL CRASH =====
  const oklchSamples = [
    { name: '明黄', hslH: 55, oklchH: 95 },
    { name: '翠绿', hslH: 145, oklchH: 148 },
    { name: '正红', hslH: 0, oklchH: 27 },
    { name: '紫罗兰', hslH: 275, oklchH: 302 },
    { name: '钴蓝', hslH: 230, oklchH: 262 }
  ];

  let oklchMode = false;
  let xrayGray = false;

  const oklchGrid = document.getElementById('oklchGrid');
  const oklchModeBtn = document.getElementById('oklchModeBtn');
  const xrayGrayBtn = document.getElementById('xrayGrayBtn');
  const oklchLSlider = document.getElementById('oklchLSlider');
  const oklchCSlider = document.getElementById('oklchCSlider');
  const oklchLVal = document.getElementById('oklchLVal');
  const oklchCVal = document.getElementById('oklchCVal');
  const oklchSlidersWrap = document.getElementById('oklchSlidersWrap');
  const oklchStatusText = document.getElementById('oklchStatusText');
  const oklchDeltaBadge = document.getElementById('oklchDeltaBadge');
  const oklchDeltaNote = document.getElementById('oklchDeltaNote');

  // Build 5 persistent swatch cards once (update in-place at 60fps without rebuilding DOM)
  const oklchCards = oklchSamples.map(function (sample) {
    const card = document.createElement('div');
    card.className = 'oklch-card';
    card.setAttribute('role', 'listitem');
    card.innerHTML =
      '<div class="oklch-swatch">' +
        '<div class="oklch-swatch-head">' +
          '<span class="oklch-hue-name">' + sample.name + '</span>' +
          '<span class="oklch-wcag-pill">AA</span>' +
        '</div>' +
        '<div class="oklch-white-cta">白字按钮<small>立即提交</small></div>' +
      '</div>' +
      '<div class="oklch-metrics">' +
        '<div class="oklch-metric-row"><span>HEX</span><strong class="m-hex">#000000</strong></div>' +
        '<div class="oklch-metric-row"><span>感知 L*</span><strong class="m-ciel">50.0</strong></div>' +
        '<div class="oklch-lbar-wrap"><span class="oklch-lbar-fill"></span></div>' +
        '<div class="oklch-metric-row"><span>WCAG / Lc</span><strong class="m-contrast">4.5 / -60</strong></div>' +
        '<div class="oklch-metric-row"><span>等亮灰</span><strong class="m-gray"><i class="oklch-gray-chip"></i><span>#808080</span></strong></div>' +
      '</div>';
    oklchGrid.appendChild(card);
    return {
      swatch: card.querySelector('.oklch-swatch'),
      pill: card.querySelector('.oklch-wcag-pill'),
      hexEl: card.querySelector('.m-hex'),
      cielEl: card.querySelector('.m-ciel'),
      lbar: card.querySelector('.oklch-lbar-fill'),
      contrastEl: card.querySelector('.m-contrast'),
      grayChip: card.querySelector('.oklch-gray-chip'),
      grayText: card.querySelector('.m-gray span')
    };
  });

  function renderOklchLab() {
    const targetL = parseFloat(oklchLSlider.value);
    const targetC = parseFloat(oklchCSlider.value);
    oklchLVal.textContent = targetL.toFixed(2);
    oklchCVal.textContent = targetC.toFixed(3);
    oklchSlidersWrap.classList.toggle('is-hsl-hint', !oklchMode);

    let minL = 100;
    let maxL = 0;
    let passCount = 0;

    oklchSamples.forEach(function (sample, idx) {
      let r, g, b, clipped = false;
      if (!oklchMode) {
        const rgb = CM.hslToRgb(sample.hslH, 92, 50);
        r = rgb[0]; g = rgb[1]; b = rgb[2];
      } else {
        const mapped = CM.oklchToRgb(targetL, targetC, sample.oklchH);
        r = mapped.r; g = mapped.g; b = mapped.b; clipped = mapped.clipped;
      }

      const info = CM.inspectColor(r, g, b, [255, 255, 255]);
      if (info.cieL < minL) minL = info.cieL;
      if (info.cieL > maxL) maxL = info.cieL;
      if (info.wcag >= 4.5) passCount++;

      const ui = oklchCards[idx];
      ui.swatch.style.backgroundColor = xrayGray ? info.grayHex : info.hex;
      const grade = wcagGrade(info.wcag);
      ui.pill.textContent = grade + (clipped ? ' · 限域' : '');
      ui.pill.className = 'oklch-wcag-pill ' + (info.wcag >= 4.5 ? 'is-pass' : 'is-fail');
      ui.hexEl.textContent = info.hex;
      ui.cielEl.textContent = info.cieL.toFixed(1) + ' / 100';
      ui.lbar.style.width = Math.max(4, Math.min(100, info.cieL)) + '%';
      ui.lbar.style.backgroundColor = info.grayHex;
      ui.contrastEl.textContent = info.wcag.toFixed(1) + ':1 / Lc ' + Math.round(Math.abs(info.apca));
      ui.grayChip.style.backgroundColor = info.grayHex;
      ui.grayText.textContent = info.grayHex;
    });

    const delta = maxL - minL;
    oklchDeltaBadge.textContent = '明暗极差 ΔL* = ' + delta.toFixed(1);
    oklchDeltaBadge.className = 'delta-badge ' + (delta <= 6 ? 'is-pass' : 'is-fail');

    if (!oklchMode) {
      oklchStatusText.textContent = '当前处于 HSL 模式（全员 L = 50%）：黄底与绿底白字对比度跌破 2:1，仅 ' + passCount + '/5 达标 AA。';
      oklchDeltaNote.textContent = '点右侧「去色验真」可直接看到 5 块颜色的真实灰度断层。';
    } else {
      oklchStatusText.textContent = '已切到 OKLCH 恒定明度（L = ' + targetL.toFixed(2) + ', C = ' + targetC.toFixed(2) + '）：' + passCount + '/5 组白字达标 WCAG AA。';
      oklchDeltaNote.textContent = delta <= 6
        ? '五色感知亮度被精准拉平，白字可读性同步受控。拖动下方 L / C 滑块实时观察色域收敛。'
        : '极高彩度下部分色相触及 sRGB 边界，略降彩度 C 即可完全拉平。';
    }
  }

  const scheduleOklch = createRafBatcher(renderOklchLab);

  oklchModeBtn.addEventListener('click', function () {
    oklchMode = !oklchMode;
    oklchModeBtn.setAttribute('aria-pressed', oklchMode ? 'true' : 'false');
    oklchModeBtn.textContent = oklchMode ? '切回 HSL 50% 看翻车现场' : '一键切到 OKLCH 拉平感知亮度';
    scheduleOklch();
  });

  xrayGrayBtn.addEventListener('click', function () {
    xrayGray = !xrayGray;
    xrayGrayBtn.setAttribute('aria-pressed', xrayGray ? 'true' : 'false');
    xrayGrayBtn.textContent = xrayGray ? '还原彩色视图' : '去色验真';
    scheduleOklch();
  });

  [oklchLSlider, oklchCSlider].forEach(function (slider) {
    slider.addEventListener('input', function () {
      if (!oklchMode) {
        oklchMode = true;
        oklchModeBtn.setAttribute('aria-pressed', 'true');
        oklchModeBtn.textContent = '切回 HSL 50% 看翻车现场';
      }
      scheduleOklch();
    });
  });
  renderOklchLab();

  // ===== 02 SINGLE-COLOR HSL SANDBOX =====
  const hSlider = document.getElementById('hSlider');
  const sSlider = document.getElementById('sSlider');
  const lSlider = document.getElementById('lSlider');
  const hslPreview = document.getElementById('hslPreview');
  const hslSampleText = document.getElementById('hslSampleText');

  function renderHSL() {
    const h = +hSlider.value, s = +sSlider.value, l = +lSlider.value;
    document.getElementById('hVal').textContent = h + '°';
    document.getElementById('sVal').textContent = s + '%';
    document.getElementById('lVal').textContent = l + '%';
    const rgb = CM.hslToRgb(h, s, l);
    const info = CM.inspectColor(rgb[0], rgb[1], rgb[2], [255, 255, 255]);
    hslPreview.style.backgroundColor = info.hex;
    hslSampleText.textContent = 'Aa 白字对比度 ' + info.wcag.toFixed(1) + ':1 (' + wcagGrade(info.wcag) + ')';
    document.getElementById('hslHex').textContent = info.hex;
    document.getElementById('hslOklch').textContent =
      info.oklch.L.toFixed(2) + ' ' + info.oklch.C.toFixed(2) + ' ' + Math.round(info.oklch.h) + '°';
    document.getElementById('hslWcag').textContent =
      info.cieL.toFixed(1) + ' / ' + info.wcag.toFixed(1) + ':1';
  }
  const scheduleHSL = createRafBatcher(renderHSL);
  [hSlider, sSlider, lSlider].forEach(function (s) { s.addEventListener('input', scheduleHSL); });
  renderHSL();

  // ===== 03 COLOR WHEEL + HERO LAB 2: 配色一键上墙 =====
  const canvas = document.getElementById('colorWheel');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2, radius = W / 2 - 10;
  let baseHue = 210;
  let currentHarmony = 'complementary';
  let wallRoleOffset = 0;
  let wallDarkBase = false;
  let wallCustomPalette = null;
  let wallPaletteTitle = '色轮互补 60-30-10 方案';

  const wheelHueReadout = document.getElementById('wheelHueReadout');
  const harmonyResult = document.getElementById('harmonyResult');
  const wallLab = document.getElementById('wall-lab');
  const shareModal = document.getElementById('shareModal');

  const wallPresets = {
    cinnabar: { name: '故宫朱砂 · 宫墙配色', c60: '#F3EEE6', c30: '#243C54', c10: '#C83E2B' },
    song: { name: '宋瓷天青 · 雅器配色', c60: '#EBF0EE', c30: '#5A7B7C', c10: '#B87C4C' },
    bauhaus: { name: '包豪斯展 · 几何三原', c60: '#F4F2EA', c30: '#1C3F6E', c10: '#E04F2E' },
    matcha: { name: '京都宇治 · 抹茶纸墨', c60: '#F2F0E6', c30: '#3C5A43', c10: '#C98A32' }
  };

  // Pre-render wheel bitmap offscreen once for silky 60fps pointer dragging
  const wheelBuffer = document.createElement('canvas');
  wheelBuffer.width = W;
  wheelBuffer.height = H;
  (function buildWheelBuffer() {
    const bctx = wheelBuffer.getContext('2d');
    for (let angle = 0; angle < 360; angle++) {
      const start = (angle - 1) * Math.PI / 180;
      const end = (angle + 1) * Math.PI / 180;
      bctx.beginPath();
      bctx.moveTo(cx, cy);
      bctx.arc(cx, cy, radius, start, end);
      bctx.closePath();
      const rgb = CM.oklchToRgb(0.64, 0.16, angle);
      bctx.fillStyle = rgb.hex;
      bctx.fill();
    }
    bctx.beginPath();
    bctx.arc(cx, cy, radius * 0.36, 0, Math.PI * 2);
    bctx.fillStyle = '#f5f1e8';
    bctx.fill();
  })();

  function getHarmonyHues(hue) {
    switch (currentHarmony) {
      case 'complementary': return [hue, (hue + 180) % 360];
      case 'analogous': return [(hue + 330) % 360, hue, (hue + 30) % 360];
      case 'triadic': return [hue, (hue + 120) % 360, (hue + 240) % 360];
      case 'split': return [hue, (hue + 150) % 360, (hue + 210) % 360];
      case 'tetradic': return [hue, (hue + 90) % 360, (hue + 180) % 360, (hue + 270) % 360];
      default: return [hue, (hue + 180) % 360];
    }
  }

  function drawWheel() {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(wheelBuffer, 0, 0);
    const hues = getHarmonyHues(baseHue);
    hues.forEach(function (h, i) {
      const rad = h * Math.PI / 180;
      const ix = cx + Math.cos(rad) * radius * 0.68;
      const iy = cy + Math.sin(rad) * radius * 0.68;
      ctx.beginPath();
      ctx.arc(ix, iy, i === 0 ? 10 : 7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#141416';
      ctx.lineWidth = i === 0 ? 3 : 2;
      ctx.stroke();
    });
    wheelHueReadout.textContent = '基色 OKLCH ' + baseHue + '° · 点击或拖动色环';
  }

  function computeWallPalette() {
    let base3;
    if (wallCustomPalette) {
      base3 = [wallCustomPalette.c60, wallCustomPalette.c30, wallCustomPalette.c10];
    } else {
      const hues = getHarmonyHues(baseHue);
      const primaryH = hues[0];
      const accentH = hues[1] !== undefined ? hues[1] : (baseHue + 180) % 360;
      const c60 = wallDarkBase
        ? CM.oklchToRgb(0.20, 0.025, primaryH).hex
        : CM.oklchToRgb(0.95, 0.015, primaryH).hex;
      const c30 = wallDarkBase
        ? CM.oklchToRgb(0.36, 0.09, primaryH).hex
        : CM.oklchToRgb(0.46, 0.11, primaryH).hex;
      const c10 = wallDarkBase
        ? CM.oklchToRgb(0.72, 0.16, accentH).hex
        : CM.oklchToRgb(0.56, 0.17, accentH).hex;
      base3 = [c60, c30, c10];
    }

    const shift = wallRoleOffset % 3;
    const c60 = base3[shift];
    const c30 = base3[(shift + 1) % 3];
    const c10 = base3[(shift + 2) % 3];
    return { c60: c60, c30: c30, c10: c10 };
  }

  let currentWallState = null;

  function applyWallVariables() {
    const pal = computeWallPalette();
    const rgb60 = CM.hexToRgb(pal.c60);
    const rgb30 = CM.hexToRgb(pal.c30);
    const rgb10 = CM.hexToRgb(pal.c10);

    const ink60 = bestInk(rgb60);
    const ink30 = bestInk(rgb30);
    const ink10 = bestInk(rgb10);
    const ink60Soft = ink60 === '#FFFFFF' ? 'rgba(255,255,255,0.72)' : 'rgba(20,20,22,0.64)';

    const mainRatio = CM.wcagContrast(CM.hexToRgb(ink60), rgb60);
    const btnRatio = CM.wcagContrast(CM.hexToRgb(ink10), rgb10);
    const btnApca = Math.round(Math.abs(CM.apcaContrast(CM.hexToRgb(ink10), rgb10)));

    // Single CSS custom property batch on root for both wall & share card
    const targets = [wallLab, shareModal];
    targets.forEach(function (node) {
      node.style.setProperty('--wall-60', pal.c60);
      node.style.setProperty('--wall-30', pal.c30);
      node.style.setProperty('--wall-10', pal.c10);
      node.style.setProperty('--wall-ink', ink60);
      node.style.setProperty('--wall-ink-soft', ink60Soft);
      node.style.setProperty('--wall-on-30', ink30);
      node.style.setProperty('--wall-on-10', ink10);
    });

    const mainPill = document.getElementById('wallContrastMain');
    const btnPill = document.getElementById('wallContrastBtn');
    const hexPill = document.getElementById('wallHexSummary');
    const scoreEl = document.getElementById('appContrastScore');

    mainPill.textContent = '底色正文 WCAG ' + mainRatio.toFixed(1) + ':1 · ' + wcagGrade(mainRatio);
    mainPill.className = 'contrast-pill ' + (mainRatio >= 4.5 ? 'is-pass' : 'is-fail');

    btnPill.textContent = '点缀按钮 WCAG ' + btnRatio.toFixed(1) + ':1 / Lc ' + btnApca + ' · ' + wcagGrade(btnRatio);
    btnPill.className = 'contrast-pill ' + (btnRatio >= 4.5 ? 'is-pass' : 'is-fail');

    hexPill.textContent = pal.c60 + ' / ' + pal.c30 + ' / ' + pal.c10;
    const health = Math.min(99, Math.round((Math.min(mainRatio, 12) / 12) * 50 + (Math.min(btnRatio, 7) / 7) * 50));
    scoreEl.textContent = health + '%';

    currentWallState = {
      pal: pal,
      rgb60: rgb60,
      rgb30: rgb30,
      rgb10: rgb10,
      ink60: ink60,
      ink30: ink30,
      ink10: ink10,
      mainRatio: mainRatio,
      btnRatio: btnRatio,
      btnApca: btnApca
    };

    if (!shareModal.hidden) {
      populateShareCard();
    }
  }

  function renderHarmony() {
    const hues = getHarmonyHues(baseHue);
    harmonyResult.innerHTML = '';
    hues.forEach(function (h) {
      const hex = CM.oklchToRgb(0.62, 0.15, h).hex;
      const swatch = document.createElement('div');
      swatch.className = 'harmony-swatch';
      swatch.style.backgroundColor = hex;
      swatch.innerHTML = '<span class="hex">' + hex + '</span>';
      swatch.addEventListener('click', function () {
        copyText(hex, swatch.querySelector('.hex'), hex);
      });
      harmonyResult.appendChild(swatch);
    });
    applyWallVariables();
  }

  const scheduleWheelUpdate = createRafBatcher(function () {
    drawWheel();
    renderHarmony();
  });

  function updateHueFromPointer(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width) - cx;
    const y = (e.clientY - rect.top) * (H / rect.height) - cy;
    const dist = Math.sqrt(x * x + y * y);
    if (dist > radius * 0.28 && dist < radius * 1.15) {
      wallCustomPalette = null;
      wallRoleOffset = 0;
      wallPaletteTitle = '色轮 ' + Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360) + '° 配色方案';
      baseHue = Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360);
      scheduleWheelUpdate();
    }
  }

  let wheelDragging = false;
  canvas.addEventListener('pointerdown', function (e) {
    wheelDragging = true;
    if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
    updateHueFromPointer(e);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (wheelDragging) updateHueFromPointer(e);
  });
  window.addEventListener('pointerup', function () { wheelDragging = false; });

  document.querySelectorAll('.harmony-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.harmony-tab').forEach(function (t) { t.classList.remove('active'); });
      tab.classList.add('active');
      currentHarmony = tab.dataset.harmony;
      wallCustomPalette = null;
      wallRoleOffset = 0;
      wallPaletteTitle = tab.textContent + ' 60-30-10 方案';
      scheduleWheelUpdate();
    });
  });

  document.querySelectorAll('.preset-chip').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const preset = wallPresets[btn.dataset.preset];
      if (!preset) return;
      wallCustomPalette = { c60: preset.c60, c30: preset.c30, c10: preset.c10 };
      wallRoleOffset = 0;
      wallPaletteTitle = preset.name;
      applyWallVariables();
    });
  });

  document.getElementById('wallSwapBtn').addEventListener('click', function () {
    wallRoleOffset = (wallRoleOffset + 1) % 3;
    applyWallVariables();
  });

  const wallDarkBtn = document.getElementById('wallDarkBtn');
  wallDarkBtn.addEventListener('click', function () {
    wallDarkBase = !wallDarkBase;
    wallCustomPalette = null;
    wallRoleOffset = 0;
    wallDarkBtn.setAttribute('aria-pressed', wallDarkBase ? 'true' : 'false');
    wallDarkBtn.textContent = wallDarkBase ? '切浅色底' : '切深色底';
    applyWallVariables();
  });

  // ===== SHARE CARD MODAL =====
  function populateShareCard() {
    if (!currentWallState) return;
    const st = currentWallState;
    document.getElementById('shareCardName').textContent = wallPaletteTitle;
    const badge = document.getElementById('shareCardBadge');
    const allPass = st.mainRatio >= 4.5 && st.btnRatio >= 4.5;
    badge.textContent = allPass ? 'WCAG AA PASS' : '建议调高对比度';
    badge.style.backgroundColor = allPass ? '#dcfce7' : '#fde8e8';
    badge.style.color = allPass ? '#14532d' : '#991b1b';

    const roles = [
      { label: '60% 主底色', hex: st.pal.c60, rgb: st.rgb60, ink: st.ink60 },
      { label: '30% 辅层次', hex: st.pal.c30, rgb: st.rgb30, ink: st.ink30 },
      { label: '10% 点缀色', hex: st.pal.c10, rgb: st.rgb10, ink: st.ink10 }
    ];

    const swatchesEl = document.getElementById('shareSwatches');
    swatchesEl.innerHTML = '';
    roles.forEach(function (r) {
      const ok = CM.rgbToOklch(r.rgb[0], r.rgb[1], r.rgb[2]);
      const box = document.createElement('div');
      box.className = 'share-swatch-box';
      box.style.backgroundColor = r.hex;
      box.style.color = r.ink;
      box.innerHTML =
        '<span class="share-swatch-role">' + r.label + '</span>' +
        '<span class="share-swatch-code">' + r.hex + '<br>oklch(' + ok.L.toFixed(2) + ' ' + ok.C.toFixed(2) + ' ' + Math.round(ok.h) + ')</span>';
      swatchesEl.appendChild(box);
    });

    document.getElementById('shareMiniStats').innerHTML =
      '底色正文对比：<strong>' + st.mainRatio.toFixed(1) + ':1</strong> (' + wcagGrade(st.mainRatio) + ')<br>' +
      '点缀按钮对比：<strong>' + st.btnRatio.toFixed(1) + ':1</strong> (' + wcagGrade(st.btnRatio) + ')<br>' +
      'APCA 感知对比：<strong>Lc ' + st.btnApca + '</strong><br>' +
      '色度基准：sRGB ⇄ OKLCH';
  }

  function openShareCard() {
    populateShareCard();
    shareModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeShareCard() {
    shareModal.hidden = true;
    document.body.style.overflow = '';
  }

  document.getElementById('openShareCardBtn').addEventListener('click', openShareCard);
  document.getElementById('closeShareCardBtn').addEventListener('click', closeShareCard);
  document.getElementById('shareBackdrop').addEventListener('click', closeShareCard);
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !shareModal.hidden) closeShareCard();
  });

  const copyCssBtn = document.getElementById('copyCssVarsBtn');
  copyCssBtn.addEventListener('click', function () {
    if (!currentWallState) return;
    const p = currentWallState.pal;
    const css = ':root {\n  --color-bg-60: ' + p.c60 + ';\n  --color-sub-30: ' + p.c30 + ';\n  --color-accent-10: ' + p.c10 + ';\n}';
    copyText(css, copyCssBtn, '复制 CSS 变量');
  });

  drawWheel();
  renderHarmony();

  // ===== 04 EMOTION =====
  const emotions = [
    { name: '红色', en: 'RED', color: '#C83E2B',
      desc: '可见光里波长最长，直接刺激交感神经，让心率与警觉度抬升。火焰与血液的本色，天然带着紧迫感与生命力。',
      cn: '喜庆、吉庆、印泥、驱邪', west: '警报、危险、炽爱、停步' },
    { name: '橙色', en: 'ORANGE', color: '#E07A38',
      desc: '夹在红与黄之间，保住了暖意又收掉了攻击性。烤面包皮与熟柑橘的色相，最容易勾起食欲与交谈欲。',
      cn: '暖意、丰收、秋日、热闹', west: '友好、活力、提醒、亲民' },
    { name: '黄色', en: 'YELLOW', color: '#E5B83B',
      desc: '可见光里明度最高，雾天里百米外最先撞进眼帘。小面积能立刻提亮画面，铺满整屏会迅速引发视觉焦虑。',
      cn: '尊贵、明黄、皇权、光明', west: '乐观、警示、醒目、焦虑' },
    { name: '绿色', en: 'GREEN', color: '#2B7A69',
      desc: '人眼视锥细胞对中波绿光分辨率最高，长时间注视睫状肌最松弛。植物与水源的信号，天然代表安全与生长。',
      cn: '生机、春日、青翠、平和', west: '自然、健康、通过、金钱' },
    { name: '蓝色', en: 'BLUE', color: '#244B66',
      desc: '天空与深海的主调，能放缓心率与决策冲动。金融与科技品牌几乎扎堆用蓝，图的就是一秒建立冷静信任感。',
      cn: '沉静、深邃、理智、青花', west: '信任、克制、专业、忧郁' },
    { name: '紫色', en: 'PURPLE', color: '#69368F',
      desc: '古代地中海骨螺紫要上万只海螺才染出一件长袍，稀缺成本直接绑定了王权与神秘。冷暖交界让它自带疏离感。',
      cn: '紫气、尊贵、道家、祥瑞', west: '奢华、神秘、幻想、仪式' },
    { name: '黑色', en: 'BLACK', color: '#18181C',
      desc: '所有可见光被吸干后的状态。它像摄影棚的暗幕，把旁边任何一抹亮色都托得更锋利，自带重量与边界。',
      cn: '墨色、玄铁、庄重、克制', west: '优雅、正式、权威、哀悼' },
    { name: '白色', en: 'WHITE', color: '#F4F4F0',
      desc: '全光谱反射的留白。版面里最值钱的呼吸空间，拿掉装饰后让排版结构与重点色直接站出来。',
      cn: '留白、素净、瓷白、哀思', west: '纯洁、极简、医疗、婚礼' }
  ];

  const emotionGrid = document.getElementById('emotionGrid');
  emotions.forEach(function (em) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'emotion-card';
    card.style.backgroundColor = em.color;
    card.style.color = bestInk(CM.hexToRgb(em.color));
    card.innerHTML = '<span class="em-name">' + em.name + '</span><span class="em-en">' + em.en + '</span>';
    card.addEventListener('click', function () {
      document.getElementById('emDetailName').textContent = em.name + ' · ' + em.en;
      document.getElementById('emDetailDesc').textContent = em.desc;
      document.getElementById('emCn').textContent = em.cn;
      document.getElementById('emWest').textContent = em.west;
      document.body.style.backgroundColor = em.color === '#F4F4F0' ? '#f5f1e8' : 'color-mix(in srgb, ' + em.color + ' 10%, #f5f1e8)';
      document.documentElement.style.setProperty('--accent', em.color === '#F4F4F0' ? '#141416' : em.color);
    });
    emotionGrid.appendChild(card);
  });

  // ===== 05 TRADITIONAL COLORS =====
  const traditionalColors = [
    { name: '朱砂', pinyin: 'ZHŪ SHĀ', hex: '#E34224', meaning: '硫化汞矿物研粉，千年不褪。故宫红墙与印泥的正色。' },
    { name: '石青', pinyin: 'SHÍ QĪNG', hex: '#167D9E', meaning: '蓝铜矿磨制，敦煌飞天飘带常见的高覆盖矿物青。' },
    { name: '藤黄', pinyin: 'TÉNG HUÁNG', hex: '#F2AE1C', meaning: '海藤树树脂凝成，有毒却通透，国画透明黄主力。' },
    { name: '月白', pinyin: 'YUÈ BÁI', hex: '#D6E8EC', meaning: '清冷月色里渗出极淡的青蓝，宋代文人偏爱的衣色。' },
    { name: '黛蓝', pinyin: 'DÀI LÁN', hex: '#383E4A', meaning: '画眉青石研成的深青近墨，远山如黛写的就是它。' },
    { name: '胭脂', pinyin: 'YĀN ZHI', hex: '#9D2933', meaning: '红蓝花汁萃取，比朱砂沉着，比粉红更有骨相。' },
    { name: '藕荷', pinyin: 'ǑU HÉ', hex: '#DFC1CC', meaning: '鲜藕断面透出的灰粉淡紫，清代织锦高频雅色。' },
    { name: '秋香', pinyin: 'QIŪ XIĀNG', hex: '#C7A618', meaning: '秋桂落瓣时的黄绿调，《红楼梦》宝钗常穿的素雅色。' },
    { name: '蟹壳青', pinyin: 'XIÈ KÉ QĪNG', hex: '#4A5E5C', meaning: '青灰沉稳，明式家具与单色釉瓷器最耐看的冷灰底。' },
    { name: '鹅黄', pinyin: 'É HUÁNG', hex: '#F5E44C', meaning: '雏鹅绒毛与早春柳芽的嫩黄，高明度自带轻盈感。' },
    { name: '紫檀', pinyin: 'ZǏ TÁN', hex: '#4B2E2A', meaning: '紫檀心材氧化后的深紫褐，明清硬木家具的压舱色。' },
    { name: '苍绿', pinyin: 'CĀNG LǙ', hex: '#638A67', meaning: '老松针与石阶古苔的沉绿，压住浮躁的绝佳辅色。' },
    { name: '琥珀', pinyin: 'HǓ PÒ', hex: '#C26322', meaning: '松脂化石的暖橙金，透光时自带温润油质感。' },
    { name: '缃色', pinyin: 'XIĀNG SÈ', hex: '#E8BC3D', meaning: '浅黄蚕丝色，古人包书用缃绫，故称书卷为缃帙。' },
    { name: '玄青', pinyin: 'XUÁN QĪNG', hex: '#36364A', meaning: '天将亮未亮时的黑蓝，古代祭天礼服的至高深色。' },
    { name: '绾色', pinyin: 'WǍN SÈ', hex: '#A47B6F', meaning: '发髻丝带的浅绛灰粉，克制温柔的中式莫兰迪。' }
  ];

  const tradGrid = document.getElementById('traditionalGrid');
  traditionalColors.forEach(function (c) {
    const rgb = CM.hexToRgb(c.hex);
    const card = document.createElement('div');
    card.className = 'trad-card';
    card.innerHTML =
      '<div class="trad-swatch" style="background:' + c.hex + '" title="点击复制 HEX"></div>' +
      '<div class="trad-info">' +
        '<div class="trad-name">' + c.name + '</div>' +
        '<div class="trad-pinyin">' + c.pinyin + '</div>' +
        '<div class="trad-hex">' + c.hex + ' · ' + rgb.join(',') + '</div>' +
        '<div class="trad-meaning">' + c.meaning + '</div>' +
        '<button type="button" class="trad-wall-btn">送去上墙试色</button>' +
      '</div>';

    const hexEl = card.querySelector('.trad-hex');
    const restore = c.hex + ' · ' + rgb.join(',');
    card.querySelector('.trad-swatch').addEventListener('click', function () { copyText(c.hex, hexEl, restore); });
    hexEl.addEventListener('click', function () { copyText(c.hex, hexEl, restore); });
    card.querySelector('.trad-wall-btn').addEventListener('click', function () {
      const ok = CM.rgbToOklch(rgb[0], rgb[1], rgb[2]);
      const comp = CM.oklchToRgb(ok.L > 0.55 ? 0.42 : 0.62, 0.14, (ok.h + 180) % 360).hex;
      const paper = CM.oklchToRgb(0.95, 0.012, ok.h).hex;
      wallCustomPalette = { c60: paper, c30: c.hex, c10: comp };
      wallRoleOffset = 0;
      wallPaletteTitle = '传统色「' + c.name + '」60-30-10 方案';
      applyWallVariables();
      wallLab.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    tradGrid.appendChild(card);
  });

  // ===== 06 CASE STUDIES =====
  const cases = [
    {
      category: '油画 · Oil Painting',
      title: '星月夜',
      image: 'images/starry-night.jpg',
      artist: '文森特·梵高 · 1889',
      palette: ['#0D2B45', '#1B4F72', '#2E86C1', '#F4D03F', '#F39C12', '#E74C3C'],
      principles: ['互补色', '高饱和', '7:3 冷暖比'],
      analysis: '深蓝铺满七成以上夜空压住大局，高饱和亮黄只留给月亮与星团。大面积冷底配小面积暖焦，视线瞬间被旋涡吸走，旋转笔触把色块变成奔涌的能量。',
      source: '公有领域作品（1889）。本页使用教学用低清对照图，非美术馆官方扫描。'
    },
    {
      category: '油画 · Oil Painting',
      title: '睡莲',
      image: 'images/water-lilies.jpg',
      artist: '克劳德·莫奈 · 1906',
      palette: ['#8FA8B8', '#A8C0B0', '#C5D5C5', '#D4C5A9', '#B8A088', '#6B8E7F'],
      principles: ['邻近色', '低彩度', '柔边过渡'],
      analysis: '全画几乎找不到一根纯色管挤出来的颜料，蓝绿黄全部掺灰降饱和。色相在色轮上紧挨在一起，边界融进水雾，盯久了水面仿佛在轻轻晃动。',
      source: '公有领域作品（约 1906）。图片未附馆藏编号。'
    },
    {
      category: '油画 · Oil Painting',
      title: '戴珍珠耳环的少女',
      image: 'images/pearl-earring.jpg',
      artist: '约翰内斯·维米尔 · 1665',
      palette: ['#1A1A2E', '#2C3E50', '#8B4513', '#D4A574', '#F5DEB3', '#E8D5B7'],
      principles: ['克制色域', '明暗法', '单点高光'],
      analysis: '蓝头巾、黄外套、黑背景，全画只留三个主角色。蓝黄互补却双双压低彩度，侧光从米白滑落到深棕跨过五个灰阶，耳垂上那颗珍珠高光撑起整幅画的呼吸。',
      source: '公有领域作品（约 1665），原作藏于海牙莫瑞泰斯皇家美术馆。'
    },
    {
      category: '中国画 · Chinese Painting',
      title: '千里江山图',
      image: 'images/thousand-miles.jpg',
      artist: '王希孟 · 北宋 · 1113',
      palette: ['#1A3C5E', '#2E5E4E', '#4A8B7A', '#7AB8A0', '#C9A86C', '#8B4513'],
      principles: ['青绿主导', '赭石点睛', '随类赋彩'],
      analysis: '石青与石绿占去八成江山，矿物颜料的厚重冷调撑出辽阔气势；屋檐、栈桥与舟人点一笔赭石与泥金，极小面积的暖色立刻给冷峻山水注入烟火气。',
      source: '公有领域作品（北宋），画心藏于故宫博物院。本页非故宫官方图像。'
    },
    {
      category: '示意图 · Diagram',
      title: '几何色块',
      image: 'images/geometric-blocks.svg',
      artist: '色彩志原创示意',
      palette: ['#F5E6D3', '#E8B4B8', '#A8C0D0', '#7B9EB0', '#D4A574', '#2C3E50'],
      principles: ['低饱和', '色块分面', '结构优先'],
      analysis: '粉、蓝、黄三个色相隔得并不近，但同时调低彩度后冲突立刻消失。每个体块只铺一层平涂纯色，靠明暗差交代空间转折，颜色乖乖给建筑结构让路。',
      source: '本杂志原创矢量示意图，可按 CC BY-SA 4.0 署名复用。'
    },
    {
      category: '建筑色 · Architecture',
      title: '宫墙与琉璃',
      image: 'images/palace-colors.svg',
      artist: '色彩志原创示意',
      palette: ['#8B0000', '#C41E3A', '#D4A017', '#2C5F4E', '#1A3A5C', '#F5E6D3'],
      principles: ['中国传统色', '强冷暖对比', '远距识别'],
      analysis: '朱砂红墙与藤黄琉璃抢占近景视线，石青彩画与黛蓝高空把屋檐往远处推。红黄蓝三色在强烈日光下保持极高辨识度，百米开外轮廓依然利落。',
      source: '本杂志原创示意图，色值对应第五章传统色朱砂、藤黄、石青、黛蓝。'
    }
  ];

  const caseGrid = document.getElementById('caseGrid');
  cases.forEach(function (c) {
    const card = document.createElement('article');
    card.className = 'case-card';
    let paletteHtml = '';
    c.palette.forEach(function (hex) {
      paletteHtml += '<div class="case-swatch" style="background:' + hex + '" data-hex="' + hex + '">' +
        '<span class="hex-label">' + hex + '</span></div>';
    });
    let principlesHtml = '';
    c.principles.forEach(function (p) {
      principlesHtml += '<span class="case-principle">' + p + '</span>';
    });
    card.innerHTML =
      '<img class="case-image" src="' + c.image + '" alt="' + c.title + '" loading="lazy">' +
      '<div class="case-header">' +
        '<div class="case-category">' + c.category + '</div>' +
        '<div class="case-title">' + c.title + '</div>' +
        '<div class="case-artist">' + c.artist + '</div>' +
      '</div>' +
      '<div class="case-palette">' + paletteHtml + '</div>' +
      '<div class="case-principles">' + principlesHtml + '</div>' +
      '<div class="case-analysis">' + c.analysis + '</div>' +
      '<p class="case-source">' + c.source + '</p>';

    card.querySelectorAll('.case-swatch').forEach(function (sw) {
      sw.addEventListener('click', function () {
        const hex = sw.dataset.hex;
        copyText(hex, sw.querySelector('.hex-label'), hex);
      });
    });
    caseGrid.appendChild(card);
  });

  // ===== 07 ZINE ACTION ARCHIVE (LOCALSTORAGE) =====
  const ARCHIVE_KEY = 'color-atlas-action-archive-v1';
  const archiveTasks = [
    { id: 'oklch-btn', title: '用 OKLCH 核对一组多色状态标签或按钮', sub: '把明度 L 锁定在同一水平线，避免黄色过刺眼、蓝色发黑。' },
    { id: 'gray-xray', title: '把正在做的界面截图转成灰度检查层级', sub: '拿掉色相后如果重点看不清，说明明暗对比不够。' },
    { id: 'ratio-603010', title: '新页面先定 60% 底色、30% 辅色、10% 点缀色', sub: '让高饱和主色只占 10% 面积，视线立刻有落点。' },
    { id: 'contrast-aa', title: '核查正文与主按钮的 WCAG >= 4.5:1 / APCA Lc >= 60', sub: '浅色卡片上少用浅灰小字，可读性优先于装饰感。' },
    { id: 'trad-swap', title: '挑一个中国传统矿物色替换默认系统色', sub: '例如用蟹壳青做深灰底，或用朱砂替代刺眼的纯红 #FF0000。' },
    { id: 'share-card', title: '在第三章生成并保存一张 60-30-10 截图分享卡', sub: '把配好的 CSS 变量直接存进自己的组件库。' }
  ];

  const archiveListEl = document.getElementById('actionArchiveList');
  const archiveCountEl = document.getElementById('archiveCount');
  const archiveBarFillEl = document.getElementById('archiveBarFill');
  const archiveResetBtn = document.getElementById('archiveResetBtn');

  function loadArchiveState() {
    try {
      const raw = window.localStorage.getItem(ARCHIVE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveArchiveState(state) {
    try {
      window.localStorage.setItem(ARCHIVE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage quota / private mode errors
    }
  }

  if (archiveListEl) {
    let archiveState = loadArchiveState();

    function updateArchiveProgress() {
      const done = archiveTasks.filter(function (t) { return !!archiveState[t.id]; }).length;
      if (archiveCountEl) archiveCountEl.textContent = done + ' / ' + archiveTasks.length + ' 已归档';
      if (archiveBarFillEl) archiveBarFillEl.style.width = Math.round((done / archiveTasks.length) * 100) + '%';
    }

    function renderArchiveList() {
      archiveListEl.innerHTML = '';
      archiveTasks.forEach(function (task) {
        const checked = !!archiveState[task.id];
        const li = document.createElement('li');
        li.className = 'archive-item' + (checked ? ' is-done' : '');
        li.innerHTML =
          '<label class="archive-label">' +
            '<input type="checkbox" class="archive-checkbox"' + (checked ? ' checked' : '') + '>' +
            '<span class="archive-text">' +
              '<span class="archive-title">' + task.title + '</span>' +
              '<span class="archive-sub">' + task.sub + '</span>' +
            '</span>' +
          '</label>';
        const cb = li.querySelector('.archive-checkbox');
        cb.addEventListener('change', function () {
          archiveState[task.id] = cb.checked;
          li.classList.toggle('is-done', cb.checked);
          saveArchiveState(archiveState);
          updateArchiveProgress();
        });
        archiveListEl.appendChild(li);
      });
      updateArchiveProgress();
    }

    if (archiveResetBtn) {
      archiveResetBtn.addEventListener('click', function () {
        archiveState = {};
        saveArchiveState(archiveState);
        renderArchiveList();
      });
    }

    renderArchiveList();
  }

  // ===== SCROLL REVEAL & NAV =====
  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) entry.target.classList.add('visible');
    });
  }, { threshold: 0.08 });
  document.querySelectorAll('.reveal').forEach(function (el) { observer.observe(el); });

  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links a');
  const scheduleScrollSpy = createRafBatcher(function () {
    let current = '';
    sections.forEach(function (sec) {
      if (window.scrollY >= sec.offsetTop - 220) current = sec.id;
    });
    navLinks.forEach(function (link) {
      link.classList.toggle('active', link.dataset.nav === current);
    });
  });
  window.addEventListener('scroll', scheduleScrollSpy, { passive: true });

  const navToggle = document.getElementById('navToggle');
  const navLinksEl = document.getElementById('navLinks');
  if (navToggle && navLinksEl) {
    navToggle.addEventListener('click', function () {
      const open = navLinksEl.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.textContent = open ? '关闭' : '目录';
    });
    navLinksEl.addEventListener('click', function (event) {
      if (event.target.closest('a')) {
        navLinksEl.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.textContent = '目录';
      }
    });
  }
})();
