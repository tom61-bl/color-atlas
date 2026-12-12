/**
 * Deep Colorimetry Module for Color Atlas (色彩志)
 * Exact mathematical pipeline:
 *   sRGB (IEC 61966-2-1) <-> Linear sRGB <-> OKLab (Ottosson 2020) <-> OKLCH
 *   + sRGB Gamut Mapping (constant-L/h chroma bisection)
 *   + CIE 1976 L*, WCAG 2.1 Relative Luminance Contrast, and APCA-W3 Lc
 */
(function (root) {
  'use strict';

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function toHexByte(n) {
    return clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  }

  function rgbToHex(r, g, b) {
    return '#' + toHexByte(r) + toHexByte(g) + toHexByte(b);
  }

  function hexToRgb(hex) {
    const clean = String(hex).replace(/^#/, '').trim();
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16)
      ];
    }
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0
    ];
  }

  // IEC 61966-2-1 exact sRGB transfer functions (c in [0, 1])
  function srgbToLinear(c) {
    const abs = Math.abs(c);
    const lin = abs <= 0.04045 ? abs / 12.92 : Math.pow((abs + 0.055) / 1.055, 2.4);
    return c < 0 ? -lin : lin;
  }

  function linearToSrgb(lin) {
    const abs = Math.abs(lin);
    const c = abs <= 0.0031308 ? 12.92 * abs : 1.055 * Math.pow(abs, 1 / 2.4) - 0.055;
    return lin < 0 ? -c : c;
  }

  // HSL <-> sRGB (h in [0,360], s in [0,100], l in [0,100])
  function hslToRgb(h, s, l) {
    const hh = ((h % 360) + 360) % 360;
    const ss = clamp(s, 0, 100) / 100;
    const ll = clamp(l, 0, 100) / 100;
    const k = function (n) { return (n + hh / 30) % 12; };
    const a = ss * Math.min(ll, 1 - ll);
    const f = function (n) {
      return ll - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    };
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }

  function rgbToHsl(r, g, b) {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  // Björn Ottosson exact OKLab forward & inverse transforms
  function rgbToOklab(r, g, b) {
    const lr = srgbToLinear(r / 255);
    const lg = srgbToLinear(g / 255);
    const lb = srgbToLinear(b / 255);

    const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
    const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
    const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

    const l_ = Math.cbrt(l);
    const m_ = Math.cbrt(m);
    const s_ = Math.cbrt(s);

    return {
      L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
      a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
      b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
    };
  }

  function oklabToLinearRgb(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;

    return [
      +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ];
  }

  function isLinearInGamut(lr, lg, lb) {
    const eps = 1e-4;
    return lr >= -eps && lr <= 1 + eps &&
           lg >= -eps && lg <= 1 + eps &&
           lb >= -eps && lb <= 1 + eps;
  }

  function rgbToOklch(r, g, b) {
    const lab = rgbToOklab(r, g, b);
    const C = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
    let h = Math.atan2(lab.b, lab.a) * (180 / Math.PI);
    if (h < 0) h += 360;
    return { L: lab.L, C: C, h: C < 1e-5 ? 0 : h };
  }

  /**
   * Convert OKLCH (L in [0,1], C >= 0, h in [0,360]) to sRGB with
   * perceptual gamut mapping: preserves exact L and hue angle h by bisecting C
   * onto the sRGB boundary when requested C exceeds sRGB gamut.
   */
  function oklchToRgb(L, C, h) {
    const targetL = clamp(L, 0, 1);
    if (targetL <= 0) return { r: 0, g: 0, b: 0, hex: '#000000', actualC: 0, clipped: C > 0 };
    if (targetL >= 1) return { r: 255, g: 255, b: 255, hex: '#FFFFFF', actualC: 0, clipped: C > 0 };

    const rad = ((h % 360) * Math.PI) / 180;
    const cosH = Math.cos(rad);
    const sinH = Math.sin(rad);
    const reqC = Math.max(0, C);

    let lin = oklabToLinearRgb(targetL, reqC * cosH, reqC * sinH);
    let actualC = reqC;
    let clipped = false;

    if (!isLinearInGamut(lin[0], lin[1], lin[2])) {
      clipped = true;
      let lo = 0;
      let hi = reqC;
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) * 0.5;
        const test = oklabToLinearRgb(targetL, mid * cosH, mid * sinH);
        if (isLinearInGamut(test[0], test[1], test[2])) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      actualC = lo;
      lin = oklabToLinearRgb(targetL, actualC * cosH, actualC * sinH);
    }

    const r = clamp(Math.round(linearToSrgb(clamp(lin[0], 0, 1)) * 255), 0, 255);
    const g = clamp(Math.round(linearToSrgb(clamp(lin[1], 0, 1)) * 255), 0, 255);
    const b = clamp(Math.round(linearToSrgb(clamp(lin[2], 0, 1)) * 255), 0, 255);

    return {
      r: r,
      g: g,
      b: b,
      hex: rgbToHex(r, g, b),
      actualC: actualC,
      clipped: clipped
    };
  }

  // D65 Relative Luminance Y in [0, 1]
  function relativeLuminance(r, g, b) {
    return (
      0.2126 * srgbToLinear(r / 255) +
      0.7152 * srgbToLinear(g / 255) +
      0.0722 * srgbToLinear(b / 255)
    );
  }

  // CIE 1976 perceptual lightness L* in [0, 100]
  function cieLstar(r, g, b) {
    const y = relativeLuminance(r, g, b);
    return y <= 216 / 24389
      ? y * (24389 / 27)
      : 116 * Math.cbrt(y) - 16;
  }

  // WCAG 2.1 contrast ratio [1, 21]
  function wcagContrast(rgb1, rgb2) {
    const y1 = relativeLuminance(rgb1[0], rgb1[1], rgb1[2]);
    const y2 = relativeLuminance(rgb2[0], rgb2[1], rgb2[2]);
    const lighter = Math.max(y1, y2);
    const darker = Math.min(y1, y2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  // APCA-W3 (0.0.98G-4g) perceptual contrast Lc
  function apcaContrast(textRgb, bgRgb) {
    const yTxtRaw =
      0.2126729 * Math.pow(textRgb[0] / 255, 2.4) +
      0.7151522 * Math.pow(textRgb[1] / 255, 2.4) +
      0.0721750 * Math.pow(textRgb[2] / 255, 2.4);
    const yBgRaw =
      0.2126729 * Math.pow(bgRgb[0] / 255, 2.4) +
      0.7151522 * Math.pow(bgRgb[1] / 255, 2.4) +
      0.0721750 * Math.pow(bgRgb[2] / 255, 2.4);

    const blkThrs = 0.022;
    const blkClmp = 1.414;
    const yTxt = yTxtRaw > blkThrs ? yTxtRaw : yTxtRaw + Math.pow(blkThrs - yTxtRaw, blkClmp);
    const yBg = yBgRaw > blkThrs ? yBgRaw : yBgRaw + Math.pow(blkThrs - yBgRaw, blkClmp);

    if (Math.abs(yBg - yTxt) < 0.0005) return 0;

    let sapc = 0;
    if (yBg > yTxt) {
      sapc = (Math.pow(yBg, 0.56) - Math.pow(yTxt, 0.57)) * 1.14;
      return sapc < 0.1 ? 0 : (sapc - 0.027) * 100;
    } else {
      sapc = (Math.pow(yBg, 0.65) - Math.pow(yTxt, 0.62)) * 1.14;
      return sapc > -0.1 ? 0 : (sapc + 0.027) * 100;
    }
  }

  // Equivalent neutral sRGB grey matching exact relative luminance Y
  function luminanceToGrayHex(y) {
    const g = clamp(Math.round(linearToSrgb(clamp(y, 0, 1)) * 255), 0, 255);
    return rgbToHex(g, g, g);
  }

  function inspectColor(r, g, b, textRgb) {
    const fg = textRgb || [255, 255, 255];
    const oklch = rgbToOklch(r, g, b);
    const lum = relativeLuminance(r, g, b);
    return {
      r: r,
      g: g,
      b: b,
      hex: rgbToHex(r, g, b),
      hsl: rgbToHsl(r, g, b),
      oklch: oklch,
      cieL: cieLstar(r, g, b),
      luminance: lum,
      grayHex: luminanceToGrayHex(lum),
      wcag: wcagContrast(fg, [r, g, b]),
      apca: apcaContrast(fg, [r, g, b])
    };
  }

  const ColorMath = {
    clamp: clamp,
    rgbToHex: rgbToHex,
    hexToRgb: hexToRgb,
    srgbToLinear: srgbToLinear,
    linearToSrgb: linearToSrgb,
    hslToRgb: hslToRgb,
    rgbToHsl: rgbToHsl,
    rgbToOklab: rgbToOklab,
    oklabToLinearRgb: oklabToLinearRgb,
    rgbToOklch: rgbToOklch,
    oklchToRgb: oklchToRgb,
    relativeLuminance: relativeLuminance,
    cieLstar: cieLstar,
    wcagContrast: wcagContrast,
    apcaContrast: apcaContrast,
    luminanceToGrayHex: luminanceToGrayHex,
    inspectColor: inspectColor
  };

  root.ColorMath = ColorMath;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ColorMath;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
