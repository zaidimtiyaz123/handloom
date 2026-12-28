/**
 * Digital Handloom Design Network - Client-side Colour Engine
 * Runs entirely in the browser on an HTML5 Canvas.
 * Recolours the full saree drape (body, edges, border cloth, and bottom tassels)
 * while preserving the studio wall, foliage, wooden floor, mannequin neck,
 * and optional metallic gold zari embroidery.
 */

import { BorderConfig, BorderPattern, BorderSize, MetallicFinish } from '../types';

export interface RecolourOptions {
  targetHex: string;
  tolerance: number; // 10 - 100
  intensity: number; // 10 - 140 (saturation factor)
  brightness: number; // -50 to +50
  preserveGold: boolean;
  customMask?: Uint8Array | null;
  mode?: 'single' | 'body-border-pallu';
  borderHex?: string;
  palluHex?: string;
  borderConfig?: BorderConfig;
  skipFabricRecolour?: boolean;
}

export const DEFAULT_BORDER_CONFIG: BorderConfig = {
  size: 'original',
  pattern: 'temple-teeth',
  metallicFinish: 'gold-24k',
};

export const BORDER_SIZE_META: Record<BorderSize, { label: string; inches: string; heightRatio: number; description: string }> = {
  original: { label: 'Original', inches: 'As Woven', heightRatio: 0, description: 'Preserve untouched source saree border' },
  small: { label: 'Small', inches: '2 in', heightRatio: 0.072, description: 'Delicate 2-inch minimalist zari trim' },
  medium: { label: 'Medium', inches: '4 in', heightRatio: 0.132, description: 'Classic 4-inch traditional border' },
  large: { label: 'Large', inches: '8+ in', heightRatio: 0.215, description: 'Grand bridal Korvai border band' },
};

export const BORDER_PATTERN_META: Record<BorderPattern, { name: string; subtitle: string }> = {
  'temple-teeth': { name: 'Temple Teeth', subtitle: 'Mokkulu Gopuram' },
  'chikki-paras': { name: 'Chikki Paras', subtitle: 'Ilkal Diamond Grid' },
  'peacock': { name: 'Peacock', subtitle: 'Mayil Medallion' },
  'lotus': { name: 'Lotus', subtitle: 'Kamala Rosette' },
  'paisley': { name: 'Paisley', subtitle: 'Mavinakai Kalka' },
};

export const METALLIC_FINISH_META: Record<
  MetallicFinish,
  { name: string; hex: string; highlightRgb: [number, number, number]; midRgb: [number, number, number]; shadowRgb: [number, number, number] }
> = {
  'gold-24k': {
    name: '24K Gold',
    hex: '#E6B938',
    highlightRgb: [255, 236, 148],
    midRgb: [228, 180, 52],
    shadowRgb: [142, 98, 18],
  },
  'antique-gold': {
    name: 'Antique Gold',
    hex: '#C49A45',
    highlightRgb: [232, 206, 134],
    midRgb: [192, 148, 62],
    shadowRgb: [108, 76, 24],
  },
  silver: {
    name: 'Pure Silver',
    hex: '#D4D9E2',
    highlightRgb: [248, 250, 255],
    midRgb: [204, 210, 222],
    shadowRgb: [112, 118, 134],
  },
  copper: {
    name: 'Rose Copper',
    hex: '#C87854',
    highlightRgb: [246, 198, 170],
    midRgb: [198, 118, 82],
    shadowRgb: [116, 56, 36],
  },
};

export interface SegmentationMaskResult {
  mask: Uint8Array; // 1 for fabric, 0 for background/mannequin/zari
  width: number;
  height: number;
  goldCount: number;
  fabricCount: number;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let clean = hex.replace('#', '');
  if (clean.length === 3) {
    clean = clean.split('').map(c => c + c).join('');
  }
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;

  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }

  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

const originalImageDataCache = new Map<string, { img: HTMLImageElement; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; imageData: ImageData }>();

export async function loadOriginalImage(src: string): Promise<{ img: HTMLImageElement; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; imageData: ImageData }> {
  if (originalImageDataCache.has(src)) {
    return originalImageDataCache.get(src)!;
  }

  const img = new Image();
  if (src.startsWith('http://') || src.startsWith('https://')) {
    try {
      if (new URL(src).origin !== window.location.origin) {
        img.crossOrigin = 'anonymous';
      }
    } catch {
      // ignore invalid URL
    }
  }
  await new Promise<void>((resolve, reject) => {
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve();
      } else {
        reject(new Error('Image decoded with zero dimensions'));
      }
    };
    img.onerror = (e) => reject(new Error('Failed to load image: ' + String(e)));
    img.src = src;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not get canvas 2D context');

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

  const entry = { img, canvas, ctx, imageData };
  originalImageDataCache.set(src, entry);
  return entry;
}

/**
 * Compute fabric segmentation mask covering the FULL saree drape:
 * body, shoulder trim, outer selvedges, lower border cloth, and bottom tassels.
 * Excludes warm-beige studio wall, far-left foliage/stand, and dark neutral mannequin finial.
 */
export function generateFabricMask(imageData: ImageData, preserveGold = true, tolerance = 45): SegmentationMaskResult {
  const { width, height, data } = imageData;
  const mask = new Uint8Array(width * height);
  let goldCount = 0;
  let fabricCount = 0;

  // Estimate dominant fabric hue by sampling pixels in the central torso region
  // so this engine works on ANY saree colour (maroon, red, green, blue, purple, etc.)
  let sumSin = 0;
  let sumCos = 0;
  let sampleHits = 0;
  for (let y = Math.floor(height * 0.30); y < Math.floor(height * 0.72); y += 4) {
    for (let x = Math.floor(width * 0.30); x < Math.floor(width * 0.70); x += 4) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const [h, s, l] = rgbToHsl(r, g, b);
      if (s > 22 && l > 6 && l < 62 && !(h >= 24 && h <= 56 && r > 150 && g > 110)) {
        const rad = (h * Math.PI) / 180;
        sumSin += Math.sin(rad);
        sumCos += Math.cos(rad);
        sampleHits++;
      }
    }
  }
  const dominantHue = sampleHits > 15 ? ((Math.atan2(sumSin, sumCos) * 180) / Math.PI + 360) % 360 : 352;
  const isWarmMaroonSource = dominantHue >= 310 || dominantHue <= 28;
  const hueRange = Math.max(36, Math.min(95, 32 + tolerance * 0.75));

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    const pixelIndex = i / 4;

    if (a < 50) continue;

    const x = pixelIndex % width;
    const y = Math.floor(pixelIndex / width);
    const xRatio = x / width;
    const yRatio = y / height;

    const [h, s, l] = rgbToHsl(r, g, b);
    const gr = g / (r || 1);
    const br = b / (r || 1);

    // 1. Warm beige / cream / white studio wall background exclusion (including shaded beige wall tones)
    const isNeutralBrightWall =
      (r > 180 && g > 165 && b > 145 && s < 30 && Math.abs(r - g) < 34) ||
      (r > 165 && g > 145 && b > 125 && gr > 0.80 && br > 0.68 && l > 52) ||
      (r > 155 && g > 130 && b > 105 && gr > 0.78 && br > 0.62 && h >= 18 && h <= 46 && s < 38 && l > 48) ||
      (s < 14 && l > 44);
    if (isNeutralBrightWall) continue;

    // 2. Far-left studio plant & stand (never covers the saree body)
    const isFarLeftProp = xRatio < 0.14 && ((h >= 62 && h <= 165 && s > 12) || (s < 24 && l < 36));
    if (isFarLeftProp) continue;

    // 3. Mannequin top neck / stand pole (very top neutral gray/black only)
    const isTopNeck =
      yRatio < 0.13 && xRatio > 0.40 && xRatio < 0.60 && s < 16 && l < 30;
    if (isTopNeck) continue;

    // 4. Warm metallic gold zari detection (preserve shimmering bright gold motifs when requested)
    // Carefully tuned so maroon/copper edges and dark tassels are NOT mistaken for gold zari!
    const isGoldZari =
      r >= 145 &&
      g >= 102 &&
      gr >= 0.64 &&
      gr <= 0.96 &&
      br <= 0.66 &&
      h >= 20 &&
      h <= 56 &&
      l >= 36 &&
      l <= 82;

    if (isGoldZari) {
      goldCount++;
      if (preserveGold) {
        mask[pixelIndex] = 0;
        continue;
      }
    }

    // 5. Hue distance from dominant saree fabric colour
    let hueDiff = Math.abs(h - dominantHue);
    if (hueDiff > 180) hueDiff = 360 - hueDiff;

    // Include deep dark maroon/wine shadows & bottom tassels even at very low luminance (l >= 1.5)
    const isDarkMaroonTasselOrEdge =
      isWarmMaroonSource &&
      r > g + 4 &&
      r >= b + 2 &&
      l >= 1.5 &&
      l <= 45 &&
      xRatio > 0.13 &&
      xRatio < 0.90 &&
      yRatio > 0.08;

    // Include softer reddish/rose highlights & selvedge folds on the saree
    const isMaroonHighlight =
      isWarmMaroonSource &&
      r > 90 &&
      gr < 0.72 &&
      br < 0.68 &&
      l <= 72 &&
      xRatio > 0.14 &&
      xRatio < 0.90;

    // General fabric hue match (works for non-maroon AI-generated sarees too!)
    const isDominantHueMatch = hueDiff <= hueRange && s >= Math.max(8, 20 - tolerance * 0.2) && l >= 2 && l <= 84;

    if (isDarkMaroonTasselOrEdge || isMaroonHighlight || isDominantHueMatch) {
      mask[pixelIndex] = 1;
      fabricCount++;
    }
  }

  // Single-pass hole filling so tiny isolated dark folds/tassel gaps inside the saree drape recolour uniformly
  const filled = new Uint8Array(mask);
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const idx = y * width + x;
      if (filled[idx] === 1) continue;
      // Don't fill gold zari if preserving gold
      const pIdx = idx * 4;
      const r = data[pIdx];
      const g = data[pIdx + 1];
      const b = data[pIdx + 2];
      const [h, , l] = rgbToHsl(r, g, b);
      const gr = g / (r || 1);
      const br = b / (r || 1);
      const isProtectedGold = preserveGold && r >= 145 && g >= 102 && gr >= 0.64 && gr <= 0.96 && br <= 0.66 && h >= 20 && h <= 56 && l >= 36 && l <= 82;
      if (isProtectedGold) continue;

      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          if (mask[(y + dy) * width + (x + dx)] === 1) n++;
        }
      }
      if (n >= 5 && l < 55) {
        filled[idx] = 1;
        fabricCount++;
      }
    }
  }

  return { mask: filled, width, height, goldCount, fabricCount };
}

function renderBorderPatternBand(
  width: number,
  bandHeight: number,
  pattern: BorderPattern,
  finish: MetallicFinish
): Uint8ClampedArray {
  const bandCanvas = document.createElement('canvas');
  bandCanvas.width = width;
  bandCanvas.height = bandHeight;
  const ctx = bandCanvas.getContext('2d');
  if (!ctx) return new Uint8ClampedArray(width * bandHeight * 4);

  const meta = METALLIC_FINISH_META[finish] || METALLIC_FINISH_META['gold-24k'];
  const [hr, hg, hb] = meta.highlightRgb;
  const [mr, mg, mb] = meta.midRgb;
  const [sr, sg, sb] = meta.shadowRgb;

  const goldBright = `rgb(${hr},${hg},${hb})`;
  const goldMid = `rgb(${mr},${mg},${mb})`;
  const goldDark = `rgb(${sr},${sg},${sb})`;

  const unit = Math.max(22, Math.round(bandHeight * 0.72));
  const topGuardY = Math.round(bandHeight * 0.18);
  const bottomGuardY = Math.round(bandHeight * 0.88);
  const friezeTop = topGuardY + Math.max(4, Math.round(bandHeight * 0.08));
  const friezeBottom = bottomGuardY - Math.max(3, Math.round(bandHeight * 0.07));
  const friezeH = Math.max(10, friezeBottom - friezeTop);
  const midY = friezeTop + friezeH / 2;

  ctx.clearRect(0, 0, width, bandHeight);

  if (pattern === 'temple-teeth') {
    const toothW = Math.max(12, Math.round(bandHeight * 0.28));
    ctx.fillStyle = goldMid;
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = Math.max(1, bandHeight * 0.025);
    for (let x = -toothW; x < width + toothW; x += toothW) {
      ctx.beginPath();
      ctx.moveTo(x, topGuardY);
      ctx.lineTo(x + toothW * 0.25, topGuardY);
      ctx.lineTo(x + toothW * 0.25, topGuardY * 0.55);
      ctx.lineTo(x + toothW * 0.5, 2);
      ctx.lineTo(x + toothW * 0.75, topGuardY * 0.55);
      ctx.lineTo(x + toothW * 0.75, topGuardY);
      ctx.lineTo(x + toothW, topGuardY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    const beadStep = Math.max(8, Math.round(bandHeight * 0.14));
    ctx.fillStyle = goldBright;
    for (let x = 0; x < width; x += beadStep) {
      ctx.beginPath();
      ctx.arc(x + beadStep / 2, Math.max(3, topGuardY * 0.68), Math.max(1.5, beadStep * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = goldBright;
  ctx.fillRect(0, topGuardY, width, Math.max(2, bandHeight * 0.045));
  ctx.fillStyle = goldMid;
  ctx.fillRect(0, topGuardY + Math.max(3, bandHeight * 0.065), width, Math.max(1.5, bandHeight * 0.025));

  ctx.fillStyle = goldMid;
  ctx.fillRect(0, bottomGuardY - Math.max(3, bandHeight * 0.05), width, Math.max(1.5, bandHeight * 0.025));
  ctx.fillStyle = goldBright;
  ctx.fillRect(0, bottomGuardY, width, Math.max(2.5, bandHeight * 0.055));

  ctx.fillStyle = goldDark;
  ctx.fillRect(0, Math.min(bandHeight - 2, bottomGuardY + Math.max(3, bandHeight * 0.06)), width, Math.max(2, bandHeight * 0.04));

  const cols = Math.ceil(width / unit) + 2;
  for (let col = -1; col < cols; col++) {
    const cx = col * unit + unit / 2;
    if (pattern === 'temple-teeth') {
      const r = friezeH * 0.34;
      ctx.fillStyle = goldMid;
      ctx.beginPath();
      ctx.moveTo(cx, midY - r);
      ctx.lineTo(cx + r * 0.78, midY);
      ctx.lineTo(cx, midY + r);
      ctx.lineTo(cx - r * 0.78, midY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldBright;
      ctx.lineWidth = Math.max(1, friezeH * 0.06);
      ctx.stroke();
      ctx.fillStyle = goldBright;
      ctx.beginPath();
      ctx.arc(cx, midY, Math.max(1.5, r * 0.26), 0, Math.PI * 2);
      ctx.fill();
    } else if (pattern === 'chikki-paras') {
      const hw = unit * 0.44;
      const hh = friezeH * 0.44;
      ctx.strokeStyle = goldBright;
      ctx.lineWidth = Math.max(1.4, friezeH * 0.08);
      ctx.beginPath();
      ctx.moveTo(cx, midY - hh);
      ctx.lineTo(cx + hw, midY);
      ctx.lineTo(cx, midY + hh);
      ctx.lineTo(cx - hw, midY);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = goldMid;
      ctx.beginPath();
      ctx.moveTo(cx, midY - hh * 0.55);
      ctx.lineTo(cx + hw * 0.55, midY);
      ctx.lineTo(cx, midY + hh * 0.55);
      ctx.lineTo(cx - hw * 0.55, midY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = goldBright;
      ctx.fillRect(cx - hw * 0.14, midY - hh * 0.14, hw * 0.28, hh * 0.28);
    } else if (pattern === 'peacock') {
      const r = friezeH * 0.42;
      ctx.strokeStyle = goldDark;
      ctx.lineWidth = Math.max(1, friezeH * 0.05);
      ctx.beginPath();
      ctx.arc(cx, midY, r * 0.96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = goldMid;
      for (let f = -2; f <= 2; f++) {
        const angle = -Math.PI * 0.35 + f * 0.28;
        const fx = cx - r * 0.12 + Math.cos(angle) * r * 0.72;
        const fy = midY + r * 0.15 + Math.sin(angle) * r * 0.72;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.15, midY + r * 0.2);
        ctx.quadraticCurveTo((cx + fx) / 2, fy - r * 0.15, fx, fy);
        ctx.quadraticCurveTo((cx + fx) / 2, midY + r * 0.25, cx - r * 0.15, midY + r * 0.2);
        ctx.fill();
        ctx.fillStyle = goldBright;
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(1.2, r * 0.09), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = goldMid;
      }
      ctx.fillStyle = goldBright;
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.05, midY + r * 0.18, r * 0.28, r * 0.18, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldBright;
      ctx.lineWidth = Math.max(1.6, r * 0.13);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.22, midY + r * 0.1);
      ctx.quadraticCurveTo(cx + r * 0.42, midY - r * 0.15, cx + r * 0.26, midY - r * 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + r * 0.26, midY - r * 0.44, Math.max(1.5, r * 0.11), 0, Math.PI * 2);
      ctx.fill();
    } else if (pattern === 'lotus') {
      const r = friezeH * 0.42;
      ctx.fillStyle = goldBright;
      ctx.beginPath();
      ctx.moveTo(cx, midY - r * 0.85);
      ctx.quadraticCurveTo(cx + r * 0.25, midY - r * 0.2, cx, midY + r * 0.25);
      ctx.quadraticCurveTo(cx - r * 0.25, midY - r * 0.2, cx, midY - r * 0.85);
      ctx.fill();
      ctx.fillStyle = goldMid;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, midY + r * 0.25);
        ctx.quadraticCurveTo(cx + dir * r * 0.58, midY - r * 0.65, cx + dir * r * 0.62, midY - r * 0.12);
        ctx.quadraticCurveTo(cx + dir * r * 0.42, midY + r * 0.3, cx, midY + r * 0.25);
        ctx.fill();
      }
      ctx.fillStyle = goldBright;
      ctx.beginPath();
      ctx.ellipse(cx, midY + r * 0.45, r * 0.42, Math.max(1.8, r * 0.1), 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const r = friezeH * 0.42;
      const flip = col % 2 === 0 ? 1 : -1;
      ctx.fillStyle = goldMid;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, midY + flip * r * 0.35);
      ctx.bezierCurveTo(cx - r * 0.65, midY - flip * r * 0.65, cx + r * 0.45, midY - flip * r * 0.78, cx + r * 0.52, midY - flip * r * 0.08);
      ctx.bezierCurveTo(cx + r * 0.58, midY + flip * r * 0.62, cx - r * 0.1, midY + flip * r * 0.72, cx - r * 0.45, midY + flip * r * 0.35);
      ctx.fill();
      ctx.strokeStyle = goldBright;
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.stroke();
      ctx.fillStyle = goldBright;
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.08, midY + flip * r * 0.14, r * 0.22, r * 0.14, flip * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let x = 0; x < width; x += 3) {
    ctx.fillRect(x, topGuardY, 1, bottomGuardY - topGuardY);
  }

  return ctx.getImageData(0, 0, width, bandHeight).data;
}

function compositeWovenBorder(
  outData: Uint8ClampedArray,
  originalData: Uint8ClampedArray,
  envelopeMask: Uint8Array,
  width: number,
  height: number,
  borderConfig: BorderConfig,
  bodyHex: string
): void {
  if (!borderConfig || borderConfig.size === 'original') return;

  let minY = height;
  let maxY = 0;
  let count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (envelopeMask[y * width + x] > 0) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        count++;
      }
    }
  }
  if (count < 50 || maxY <= minY) {
    minY = Math.round(height * 0.14);
    maxY = Math.round(height * 0.96);
  }

  const drapeH = maxY - minY;
  const heightRatio = BORDER_SIZE_META[borderConfig.size]?.heightRatio || 0.132;
  const bandHeight = Math.max(24, Math.round(drapeH * heightRatio));
  const bandTop = Math.max(0, maxY - bandHeight);

  const bandPixels = renderBorderPatternBand(width, bandHeight, borderConfig.pattern, borderConfig.metallicFinish);
  const clothHex = borderConfig.contrastClothHex || bodyHex;
  const clothRgb = hexToRgb(clothHex);
  const [clothH, clothS, clothL] = rgbToHsl(clothRgb.r, clothRgb.g, clothRgb.b);
  const isContrastCloth = Boolean(borderConfig.contrastClothHex);
  const featherRows = Math.max(4, Math.round(bandHeight * 0.08));

  for (let y = bandTop; y < Math.min(height, bandTop + bandHeight); y++) {
    const localY = y - bandTop;
    const edgeFeather = localY < featherRows ? localY / featherRows : 1.0;

    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      let envAlpha = envelopeMask[idx];
      if (envAlpha === 0 && x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const neighbors =
          envelopeMask[idx - 1] + envelopeMask[idx + 1] + envelopeMask[idx - width] + envelopeMask[idx + width];
        if (neighbors >= 2) envAlpha = 0.5;
      }
      if (envAlpha <= 0) continue;

      const pIdx = idx * 4;
      const bIdx = (localY * width + x) * 4;
      const [, , origL] = rgbToHsl(originalData[pIdx], originalData[pIdx + 1], originalData[pIdx + 2]);
      const foldFactor = Math.max(0.35, Math.min(1.28, (origL + 6) / 38));

      const [bgR, bgG, bgB] = hslToRgb(
        clothH,
        Math.max(15, Math.min(95, clothS * 0.96)),
        Math.max(6, Math.min(82, clothL * (Math.max(8, origL) / 28)))
      );

      const groundAlpha = (isContrastCloth ? 0.94 : 0.80) * edgeFeather * (envAlpha === 1 ? 1 : envAlpha);
      const baseR = Math.round(outData[pIdx] * (1 - groundAlpha) + bgR * groundAlpha);
      const baseG = Math.round(outData[pIdx + 1] * (1 - groundAlpha) + bgG * groundAlpha);
      const baseB = Math.round(outData[pIdx + 2] * (1 - groundAlpha) + bgB * groundAlpha);

      const zariAlpha = (bandPixels[bIdx + 3] / 255) * (envAlpha === 1 ? 1 : envAlpha);
      if (zariAlpha > 0.01) {
        const zR = Math.min(255, Math.round(bandPixels[bIdx] * foldFactor));
        const zG = Math.min(255, Math.round(bandPixels[bIdx + 1] * foldFactor));
        const zB = Math.min(255, Math.round(bandPixels[bIdx + 2] * foldFactor));
        outData[pIdx] = Math.round(baseR * (1 - zariAlpha) + zR * zariAlpha);
        outData[pIdx + 1] = Math.round(baseG * (1 - zariAlpha) + zG * zariAlpha);
        outData[pIdx + 2] = Math.round(baseB * (1 - zariAlpha) + zB * zariAlpha);
      } else {
        outData[pIdx] = baseR;
        outData[pIdx + 1] = baseG;
        outData[pIdx + 2] = baseB;
      }
    }
  }
}

/**
 * Always performs real-time pixel recolouring on the loaded source saree image.
 * Never swaps to a mismatched pre-baked static image.
 */
export async function recolourSaree(
  originalSrc: string,
  options: RecolourOptions
): Promise<{ dataUrl: string; processingTimeMs: number }> {
  const startTime = performance.now();
  const hasBorderChange = Boolean(options.borderConfig && options.borderConfig.size !== 'original');

  const { canvas, imageData } = await loadOriginalImage(originalSrc);
  const width = canvas.width;
  const height = canvas.height;
  const originalData = imageData.data;

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = width;
  outputCanvas.height = height;
  const outCtx = outputCanvas.getContext('2d');
  if (!outCtx) throw new Error('Could not get output 2D context');

  const outputImageData = outCtx.createImageData(width, height);
  const outData = outputImageData.data;

  if (options.skipFabricRecolour) {
    outData.set(originalData);
  } else {
    let rawMask: Uint8Array;
    if (options.customMask && options.customMask.length === width * height) {
      rawMask = options.customMask;
    } else {
      rawMask = generateFabricMask(imageData, options.preserveGold, options.tolerance).mask;
    }

    // Soft 3x3 feathering to avoid harsh halo seams around edges & tassels
    const smoothMask = new Float32Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
          smoothMask[idx] = rawMask[idx];
          continue;
        }
        const sum =
          rawMask[idx - width - 1] + rawMask[idx - width] + rawMask[idx - width + 1] +
          rawMask[idx - 1] + rawMask[idx] * 2 + rawMask[idx + 1] +
          rawMask[idx + width - 1] + rawMask[idx + width] + rawMask[idx + width + 1];
        smoothMask[idx] = rawMask[idx] === 1 ? Math.max(0.85, sum / 10) : sum >= 4 ? 0.5 : 0;
      }
    }

    const targetRgb = hexToRgb(options.targetHex);
    const [targetH, targetS, targetL] = rgbToHsl(targetRgb.r, targetRgb.g, targetRgb.b);

    const borderRgb = options.borderHex ? hexToRgb(options.borderHex) : targetRgb;
    const [borderH, borderS, borderL] = rgbToHsl(borderRgb.r, borderRgb.g, borderRgb.b);

    const palluRgb = options.palluHex ? hexToRgb(options.palluHex) : targetRgb;
    const [palluH, palluS, palluL] = rgbToHsl(palluRgb.r, palluRgb.g, palluRgb.b);

    const intensityFactor = options.intensity / 100;
    const brightnessOffset = options.brightness;
    const isDarkTarget = targetL < 22;

    for (let i = 0; i < originalData.length; i += 4) {
      const pixelIndex = i / 4;
      const alpha = smoothMask[pixelIndex];
      const r = originalData[i];
      const g = originalData[i + 1];
      const b = originalData[i + 2];
      const a = originalData[i + 3];

      if (alpha > 0.01) {
        const [, origS, origL] = rgbToHsl(r, g, b);
        let hToUse = targetH;
        let sToUse = targetS;
        let lToUse = targetL;

        if (options.mode === 'body-border-pallu') {
          const y = Math.floor(pixelIndex / width);
          const x = pixelIndex % width;
          if (y > height * 0.80) {
            hToUse = borderH; sToUse = borderS; lToUse = borderL;
          } else if (x < width * 0.35 && y < height * 0.65) {
            hToUse = palluH; sToUse = palluS; lToUse = palluL;
          }
        }

        // Preserve silk fold depth cleanly while converting dark maroon edges/tassels all the way to the target hue
        const foldRatio = Math.max(0.28, Math.min(1.65, (origL + 4) / 26.0));
        let newL = Math.max(5, Math.min(92, lToUse * foldRatio + brightnessOffset));
        if (isDarkTarget) {
          newL = Math.max(4, Math.min(34, ((origL + 3) / 36.0) * 18 + brightnessOffset));
        }

        const newS = Math.max(8, Math.min(100, (sToUse || origS) * intensityFactor * (isDarkTarget ? 0.55 : 1.0)));
        const [recolR, recolG, recolB] = hslToRgb(hToUse, newS, newL);

        outData[i] = Math.round(r * (1 - alpha) + recolR * alpha);
        outData[i + 1] = Math.round(g * (1 - alpha) + recolG * alpha);
        outData[i + 2] = Math.round(b * (1 - alpha) + recolB * alpha);
        outData[i + 3] = a;
      } else {
        outData[i] = r;
        outData[i + 1] = g;
        outData[i + 2] = b;
        outData[i + 3] = a;
      }
    }
  }

  if (hasBorderChange && options.borderConfig) {
    const envSeg = generateFabricMask(imageData, false, Math.max(60, options.tolerance));
    compositeWovenBorder(outData, originalData, envSeg.mask, width, height, options.borderConfig, options.targetHex);
  }

  outCtx.putImageData(outputImageData, 0, 0);
  const dataUrl = outputCanvas.toDataURL('image/png');
  const processingTimeMs = Math.round(performance.now() - startTime);

  return { dataUrl, processingTimeMs };
}

/**
 * Convert any image URL/data-URL to genuine PNG or JPEG bytes and trigger browser download.
 */
export async function downloadImageAsFormat(
  sourceUrl: string,
  filename: string,
  format: 'png' | 'jpeg'
): Promise<{ success: boolean; filename: string; error?: string }> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not load image for export.'));
      img.src = sourceUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 538;
    canvas.height = img.naturalHeight || 648;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    if (format === 'jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, format === 'jpeg' ? 0.94 : undefined)
    );
    if (!blob || blob.size === 0) throw new Error('Failed to encode exported file.');

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { success: true, filename };
  } catch (err: unknown) {
    return {
      success: false,
      filename,
      error: err instanceof Error ? err.message : 'Download failed.',
    };
  }
}
