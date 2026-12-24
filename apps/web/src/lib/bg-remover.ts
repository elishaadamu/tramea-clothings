export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface DetectedBgResult {
  primary: RgbColor;
  primaryHex: string;
  palette: Array<{ color: RgbColor; hex: string; share: number }>;
  suggestedTolerance: number;
}

export interface RemoveBgOptions {
  targetColors: RgbColor[];
  tolerance: number;
  feather: number;
  erode: number;
  mode: "edge-flood" | "global";
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): RgbColor | null {
  const clean = hex.trim().replace(/^#/, "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

/**
 * Perceptual weighted RGB distance (0..~255 scale).
 * Separates warm skin tones from cool white/gray backdrops better than raw Euclidean RGB.
 */
export function colorDistance(a: RgbColor, b: RgbColor): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  const rMean = (a.r + b.r) / 2;
  const wR = 2 + rMean / 256;
  const wG = 4;
  const wB = 2 + (255 - rMean) / 256;
  return Math.sqrt(wR * dr * dr + wG * dg * dg + wB * db * db) / 3;
}

/**
 * Intelligently detects the dominant background color(s) by sampling the image perimeter
 * and weighting the corners higher, then computing a recommended removal tolerance.
 */
export function detectDominantBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number
): DetectedBgResult {
  const buckets = new Map<
    string,
    { weight: number; rSum: number; gSum: number; bSum: number; samples: RgbColor[] }
  >();
  let totalWeight = 0;

  const bandX = Math.max(2, Math.floor(width * 0.05));
  const bandY = Math.max(2, Math.floor(height * 0.05));
  const stepX = Math.max(1, Math.floor(width / 120));
  const stepY = Math.max(1, Math.floor(height / 120));

  const addSample = (x: number, y: number, weight: number) => {
    const idx = (y * width + x) * 4;
    const a = data[idx + 3] ?? 255;
    if (a < 30) return;
    const r = data[idx] ?? 255;
    const g = data[idx + 1] ?? 255;
    const b = data[idx + 2] ?? 255;
    const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
    let entry = buckets.get(key);
    if (!entry) {
      entry = { weight: 0, rSum: 0, gSum: 0, bSum: 0, samples: [] };
      buckets.set(key, entry);
    }
    entry.weight += weight;
    entry.rSum += r * weight;
    entry.gSum += g * weight;
    entry.bSum += b * weight;
    if (entry.samples.length < 40) entry.samples.push({ r, g, b });
    totalWeight += weight;
  };

  for (let y = 0; y < height; y += stepY) {
    const inTop = y < bandY;
    const inBottom = y >= height - bandY;
    for (let x = 0; x < width; x += stepX) {
      const inLeft = x < bandX;
      const inRight = x >= width - bandX;
      if (!inTop && !inBottom && !inLeft && !inRight) continue;
      const isCorner = (inTop || inBottom) && (inLeft || inRight);
      addSample(x, y, isCorner ? 3 : 1);
    }
  }

  if (totalWeight === 0 || buckets.size === 0) {
    const white = { r: 255, g: 255, b: 255 };
    return {
      primary: white,
      primaryHex: "#ffffff",
      palette: [{ color: white, hex: "#ffffff", share: 1 }],
      suggestedTolerance: 24,
    };
  }

  const ranked = Array.from(buckets.values())
    .sort((a, b) => b.weight - a.weight)
    .map((b) => {
      const color = {
        r: Math.round(b.rSum / b.weight),
        g: Math.round(b.gSum / b.weight),
        b: Math.round(b.bSum / b.weight),
      };
      return {
        color,
        hex: rgbToHex(color),
        share: b.weight / totalWeight,
        samples: b.samples,
      };
    });

  // Deduplicate nearby palette colors so the suggested swatches are meaningfully distinct
  const palette: Array<{ color: RgbColor; hex: string; share: number }> = [];
  for (const cand of ranked) {
    if (palette.length >= 4) break;
    if (palette.every((existing) => colorDistance(existing.color, cand.color) > 12)) {
      palette.push({ color: cand.color, hex: cand.hex, share: cand.share });
    }
  }

  const primary = palette[0]?.color ?? { r: 255, g: 255, b: 255 };

  // Estimate tolerance from how much edge pixels vary around the dominant color
  let closeSum = 0;
  let closeCount = 0;
  for (const entry of ranked.slice(0, 6)) {
    const dist = colorDistance(primary, entry.color);
    if (dist <= 40) {
      closeSum += dist * entry.share;
      closeCount += entry.share;
    }
  }
  const spread = closeCount > 0 ? closeSum / closeCount : 0;
  // Conservative tolerance prevents eating white/cream garments or skin highlights touching edges
  const suggestedTolerance = Math.round(Math.max(18, Math.min(34, 18 + spread * 0.9)));

  return {
    primary,
    primaryHex: rgbToHex(primary),
    palette,
    suggestedTolerance,
  };
}

/**
 * Pure pixel-buffer background remover.
 * Works identically in browser <canvas> and Node/Vitest unit tests.
 */
export function removeBackgroundPixels(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  options: RemoveBgOptions
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const targets = options.targetColors;
  if (targets.length === 0 || width <= 0 || height <= 0) return out;

  const tol = Math.max(1, options.tolerance);
  const feather = Math.max(0, options.feather);
  const hardCut = Math.max(0, tol - feather * 0.5);
  const softEnd = tol + feather * 0.5;
  const totalPixels = width * height;

  const minDistanceAt = (pIdx: number): number => {
    const i = pIdx * 4;
    const c = { r: src[i] ?? 0, g: src[i + 1] ?? 0, b: src[i + 2] ?? 0 };
    let best = Infinity;
    for (let t = 0; t < targets.length; t++) {
      const d = colorDistance(c, targets[t]!);
      if (d < best) best = d;
    }
    return best;
  };

  if (options.mode === "global") {
    for (let p = 0; p < totalPixels; p++) {
      const aIdx = p * 4 + 3;
      const origA = out[aIdx] ?? 255;
      if (origA === 0) continue;
      const dist = minDistanceAt(p);
      if (dist <= hardCut) {
        out[aIdx] = 0;
      } else if (feather > 0 && dist < softEnd) {
        const factor = (dist - hardCut) / Math.max(1, softEnd - hardCut);
        out[aIdx] = Math.round(origA * Math.max(0, Math.min(1, factor)));
      }
    }
  } else {
    // Smart Edge-Connected BFS Flood-Fill: preserves matching colors inside the subject
    const visited = new Uint8Array(totalPixels);
    const removed = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let head = 0;
    let tail = 0;

    const tryEnqueue = (x: number, y: number) => {
      const p = y * width + x;
      if (visited[p]) return;
      visited[p] = 1;
      const dist = minDistanceAt(p);
      if (dist <= softEnd) {
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < width; x++) {
      tryEnqueue(x, 0);
      if (height > 1) tryEnqueue(x, height - 1);
    }
    for (let y = 1; y < height - 1; y++) {
      tryEnqueue(0, y);
      if (width > 1) tryEnqueue(width - 1, y);
    }

    while (head < tail) {
      const p = queue[head++]!;
      const aIdx = p * 4 + 3;
      const origA = out[aIdx] ?? 255;
      const dist = minDistanceAt(p);

      if (dist <= hardCut) {
        out[aIdx] = 0;
        removed[p] = 1;
      } else if (feather > 0 && dist < softEnd) {
        const factor = (dist - hardCut) / Math.max(1, softEnd - hardCut);
        out[aIdx] = Math.round(origA * Math.max(0, Math.min(1, factor)));
        if (factor < 0.35) removed[p] = 1;
      } else if (dist <= tol) {
        out[aIdx] = 0;
        removed[p] = 1;
      }

      // Only continue flooding through confident background pixels so soft edges don't leak inside
      if (dist <= tol) {
        const x = p % width;
        const y = (p - x) / width;
        if (x > 0) tryEnqueue(x - 1, y);
        if (x + 1 < width) tryEnqueue(x + 1, y);
        if (y > 0) tryEnqueue(x, y - 1);
        if (y + 1 < height) tryEnqueue(x, y + 1);
      }
    }

    // Soften remaining 1px foreground edge neighbors touching removed background
    if (feather > 0) {
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const p = y * width + x;
          if (removed[p]) continue;
          const touchesBg =
            removed[p - 1] || removed[p + 1] || removed[p - width] || removed[p + width];
          if (!touchesBg) continue;
          const aIdx = p * 4 + 3;
          const origA = out[aIdx] ?? 255;
          if (origA === 0) continue;
          const dist = minDistanceAt(p);
          if (dist < softEnd + feather * 0.6) {
            const factor = (dist - hardCut) / Math.max(1, softEnd + feather * 0.6 - hardCut);
            out[aIdx] = Math.min(origA, Math.round(origA * Math.max(0.25, Math.min(1, factor))));
          }
        }
      }
    }
  }

  // Optional halo erosion (shrinks silhouette by 1..3 px to eliminate white/gray studio fringe)
  const erodePasses = Math.max(0, Math.min(3, Math.floor(options.erode)));
  if (erodePasses > 0) {
    let curAlpha = new Uint8Array(totalPixels);
    for (let p = 0; p < totalPixels; p++) curAlpha[p] = out[p * 4 + 3] ?? 255;
    let nextAlpha = new Uint8Array(totalPixels);

    for (let pass = 0; pass < erodePasses; pass++) {
      nextAlpha.set(curAlpha);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const p = y * width + x;
          let minA = curAlpha[p] ?? 255;
          if (minA === 0) continue;
          if (x > 0) minA = Math.min(minA, curAlpha[p - 1] ?? 255);
          if (x + 1 < width) minA = Math.min(minA, curAlpha[p + 1] ?? 255);
          if (y > 0) minA = Math.min(minA, curAlpha[p - width] ?? 255);
          if (y + 1 < height) minA = Math.min(minA, curAlpha[p + width] ?? 255);
          nextAlpha[p] = minA;
        }
      }
      const swap = curAlpha;
      curAlpha = nextAlpha;
      nextAlpha = swap;
    }

    for (let p = 0; p < totalPixels; p++) {
      out[p * 4 + 3] = curAlpha[p] ?? 255;
    }
  }

  return out;
}

/**
 * Applies a soft circular Restore or Erase brush stroke directly to the cutout buffer.
 * - "restore": brings back original RGBA pixels from `source`
 * - "erase": smoothly sets alpha toward 0
 */
export function applyBrushStroke(
  current: Uint8ClampedArray,
  source: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
  mode: "restore" | "erase"
): void {
  const r = Math.max(2, Math.round(radius));
  const rSq = r * r;
  const innerSq = (r * 0.65) * (r * 0.65);
  const minX = Math.max(0, Math.floor(cx - r));
  const maxX = Math.min(width - 1, Math.ceil(cx + r));
  const minY = Math.max(0, Math.floor(cy - r));
  const maxY = Math.min(height - 1, Math.ceil(cy + r));

  for (let y = minY; y <= maxY; y++) {
    const dy = y - cy;
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      const dSq = dx * dx + dy * dy;
      if (dSq > rSq) continue;
      const strength = dSq <= innerSq ? 1 : 1 - (dSq - innerSq) / Math.max(1, rSq - innerSq);
      const i = (y * width + x) * 4;
      if (mode === "restore") {
        current[i] = source[i] ?? 0;
        current[i + 1] = source[i + 1] ?? 0;
        current[i + 2] = source[i + 2] ?? 0;
        const srcA = source[i + 3] ?? 255;
        const curA = current[i + 3] ?? 0;
        current[i + 3] = Math.round(curA + (srcA - curA) * strength);
      } else {
        const curA = current[i + 3] ?? 255;
        current[i + 3] = Math.round(curA * (1 - strength));
      }
    }
  }
}
