// src/sprite/match.ts
function intRect(rect, label) {
  const x = Math.round(Number(rect.x));
  const y = Math.round(Number(rect.y));
  const w = Math.round(Number(rect.w));
  const h = Math.round(Number(rect.h));
  if (![x, y, w, h].every((value) => Number.isFinite(value))) {
    throw new Error(`${label} \u5FC5\u987B\u662F\u56DB\u4E2A\u6709\u9650\u6570\u5B57\uFF08x,y,w,h\uFF09`);
  }
  if (w <= 0 || h <= 0) throw new Error(`${label} \u7684\u5BBD\u9AD8\u5FC5\u987B\u4E3A\u6B63\uFF08\u6536\u5230 ${w}x${h}\uFF09`);
  return { x, y, w, h };
}
function clampRect(rect, width, height) {
  const x0 = Math.max(0, Math.min(width, Math.round(rect.x)));
  const y0 = Math.max(0, Math.min(height, Math.round(rect.y)));
  const x1 = Math.max(0, Math.min(width, Math.round(rect.x + rect.w)));
  const y1 = Math.max(0, Math.min(height, Math.round(rect.y + rect.h)));
  if (x1 - x0 <= 0 || y1 - y0 <= 0) return void 0;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function clampNumber(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
function round4(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 1e4) / 1e4;
}
var grayCache = /* @__PURE__ */ new WeakMap();
function toGray(image) {
  const hit = grayCache.get(image);
  if (hit) return hit;
  const { width, height, rgba } = image;
  const data = new Float32Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    const alpha = rgba[p + 3] / 255;
    data[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) * alpha;
  }
  const gray = { width, height, data };
  grayCache.set(image, gray);
  return gray;
}
function cropGray(image, rect) {
  const box = intRect(rect, "rect");
  if (box.x < 0 || box.y < 0 || box.x + box.w > image.width || box.y + box.h > image.height) {
    throw new Error(
      `\u77E9\u5F62 ${box.x},${box.y} ${box.w}x${box.h} \u8D85\u51FA\u4E86\u56FE ${image.width}x${image.height}\uFF08\u50CF\u7D20\u5750\u6807\uFF0C\u5DE6\u4E0A\u539F\u70B9\uFF09`
    );
  }
  const data = new Float32Array(box.w * box.h);
  for (let y = 0; y < box.h; y++) {
    const from = (box.y + y) * image.width + box.x;
    data.set(image.data.subarray(from, from + box.w), y * box.w);
  }
  return { width: box.w, height: box.h, data };
}
function maskPoints(mask) {
  let count = 0;
  for (let i = 0; i < mask.data.length; i++) if (mask.data[i] === 1) count++;
  const xs = new Int32Array(count);
  const ys = new Int32Array(count);
  let at = 0;
  for (let y = 0; y < mask.height; y++) {
    const row = y * mask.width;
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[row + x] === 1) {
        xs[at] = x;
        ys[at] = y;
        at++;
      }
    }
  }
  return { xs, ys, count, area: count };
}
function resampleGray(image, scale) {
  if (!Number.isFinite(scale) || scale <= 0) throw new Error(`\u91CD\u91C7\u6837\u6BD4\u4F8B\u5FC5\u987B\u662F\u6B63\u6570\uFF08\u6536\u5230 ${scale}\uFF09`);
  if (Math.abs(scale - 1) < 1e-9) return image;
  const w = Math.max(1, Math.round(image.width * scale));
  const h = Math.max(1, Math.round(image.height * scale));
  const data = new Float32Array(w * h);
  const sx = image.width / w;
  const sy = image.height / h;
  for (let y = 0; y < h; y++) {
    const fy = clampNumber((y + 0.5) * sy - 0.5, 0, image.height - 1);
    const y0 = Math.floor(fy);
    const wy = fy - y0;
    const y1 = Math.min(image.height - 1, y0 + 1);
    for (let x = 0; x < w; x++) {
      const fx = clampNumber((x + 0.5) * sx - 0.5, 0, image.width - 1);
      const x0 = Math.floor(fx);
      const wx = fx - x0;
      const x1 = Math.min(image.width - 1, x0 + 1);
      const v00 = image.data[y0 * image.width + x0];
      const v01 = image.data[y0 * image.width + x1];
      const v10 = image.data[y1 * image.width + x0];
      const v11 = image.data[y1 * image.width + x1];
      data[y * w + x] = (v00 * (1 - wx) + v01 * wx) * (1 - wy) + (v10 * (1 - wx) + v11 * wx) * wy;
    }
  }
  return { width: w, height: h, data };
}
var downsampleCache = /* @__PURE__ */ new WeakMap();
function downsampleGray(image, factor) {
  const f = Math.max(1, Math.round(factor));
  if (f === 1) return image;
  let bucket = downsampleCache.get(image);
  if (!bucket) {
    bucket = /* @__PURE__ */ new Map();
    downsampleCache.set(image, bucket);
  }
  const hit = bucket.get(f);
  if (hit) return hit;
  const w = Math.max(1, Math.floor(image.width / f));
  const h = Math.max(1, Math.floor(image.height / f));
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const yStart = y * f;
    const yEnd = Math.min(image.height, yStart + f);
    for (let x = 0; x < w; x++) {
      const xStart = x * f;
      const xEnd = Math.min(image.width, xStart + f);
      let sum = 0;
      let n = 0;
      for (let yy = yStart; yy < yEnd; yy++) {
        const row = yy * image.width;
        for (let xx = xStart; xx < xEnd; xx++) {
          sum += image.data[row + xx];
          n++;
        }
      }
      data[y * w + x] = n > 0 ? sum / n : 0;
    }
  }
  const out = { width: w, height: h, data };
  bucket.set(f, out);
  return out;
}
var integralCache = /* @__PURE__ */ new WeakMap();
function integralOf(image) {
  const hit = integralCache.get(image);
  if (hit) return hit;
  const stride = image.width + 1;
  const sum = new Float64Array(stride * (image.height + 1));
  const sumSq = new Float64Array(stride * (image.height + 1));
  for (let y = 0; y < image.height; y++) {
    let rowSum = 0;
    let rowSumSq = 0;
    const src = y * image.width;
    const out = (y + 1) * stride;
    const prev = y * stride;
    for (let x = 0; x < image.width; x++) {
      const value = image.data[src + x];
      rowSum += value;
      rowSumSq += value * value;
      sum[out + x + 1] = sum[prev + x + 1] + rowSum;
      sumSq[out + x + 1] = sumSq[prev + x + 1] + rowSumSq;
    }
  }
  const built = { stride, sum, sumSq };
  integralCache.set(image, built);
  return built;
}
function rectSum(plane, stride, x, y, w, h) {
  return plane[(y + h) * stride + x + w] - plane[y * stride + x + w] - plane[(y + h) * stride + x] + plane[y * stride + x];
}
function templateStatsOf(template) {
  const n = template.width * template.height;
  if (n < 1) return void 0;
  let sumT = 0;
  let sumT2 = 0;
  for (let i = 0; i < n; i++) {
    const value = template.data[i];
    sumT += value;
    sumT2 += value * value;
  }
  const varT = sumT2 - sumT * sumT / n;
  if (!(varT > 1e-9)) return void 0;
  return { sumT, sumT2, n, varT };
}
function nccAtOffset(image, template, stats, x, y) {
  const tw = template.width;
  const th = template.height;
  if (x < 0 || y < 0 || x + tw > image.width || y + th > image.height) return void 0;
  const integral = integralOf(image);
  const stride = integral.stride;
  const sumG = rectSum(integral.sum, stride, x, y, tw, th);
  const sumG2 = rectSum(integral.sumSq, stride, x, y, tw, th);
  const varG = sumG2 - sumG * sumG / stats.n;
  if (!(varG > 1e-9)) return void 0;
  let cross = 0;
  for (let ty = 0; ty < th; ty++) {
    const gRow = (y + ty) * image.width + x;
    const tRow = ty * tw;
    for (let tx = 0; tx < tw; tx++) cross += template.data[tRow + tx] * image.data[gRow + tx];
  }
  return (cross - stats.sumT * sumG / stats.n) / Math.sqrt(stats.varT * varG);
}
function nccScoreAt(image, template, x, y) {
  const stats = templateStatsOf(template);
  if (!stats) return void 0;
  return nccAtOffset(image, template, stats, x, y);
}
function nccSearch(image, template, options = {}) {
  const tw = template.width;
  const th = template.height;
  if (tw < 1 || th < 1) return void 0;
  if (tw > image.width || th > image.height) return void 0;
  const step = Math.max(1, Math.round(options.step ?? 1));
  const wanted = options.rect ?? { x: 0, y: 0, w: image.width, h: image.height };
  const box = clampRect(wanted, image.width, image.height);
  if (!box) return void 0;
  const maxX = box.x + box.w - tw;
  const maxY = box.y + box.h - th;
  if (maxX < box.x || maxY < box.y) return void 0;
  const stats = templateStatsOf(template);
  if (!stats) return { x: box.x, y: box.y, score: 0 };
  let best;
  for (let y = box.y; y <= maxY; y += step) {
    for (let x = box.x; x <= maxX; x += step) {
      const score = nccAtOffset(image, template, stats, x, y);
      if (score === void 0) continue;
      if (!best || score > best.score) best = { x, y, score };
    }
  }
  return best;
}
function nccSearchTopK(image, template, options = {}) {
  const tw = template.width;
  const th = template.height;
  const k = Math.max(1, Math.round(options.k ?? 3));
  const minSep = Math.max(1, Math.round(options.minSep ?? Math.max(tw, th) / 2));
  if (tw < 1 || th < 1 || tw > image.width || th > image.height) return [];
  const step = Math.max(1, Math.round(options.step ?? 1));
  const box = clampRect(options.rect ?? { x: 0, y: 0, w: image.width, h: image.height }, image.width, image.height);
  if (!box) return [];
  const maxX = box.x + box.w - tw;
  const maxY = box.y + box.h - th;
  if (maxX < box.x || maxY < box.y) return [];
  const stats = templateStatsOf(template);
  if (!stats) return [];
  const hits = [];
  for (let y = box.y; y <= maxY; y += step) {
    for (let x = box.x; x <= maxX; x += step) {
      const score = nccAtOffset(image, template, stats, x, y);
      if (score === void 0) continue;
      hits.push({ x, y, score });
    }
  }
  hits.sort((a, b) => b.score - a.score);
  const picked = [];
  for (const hit of hits) {
    if (picked.length >= k) break;
    if (picked.some((one) => Math.abs(one.x - hit.x) < minSep && Math.abs(one.y - hit.y) < minSep)) continue;
    picked.push(hit);
  }
  return picked;
}
function nccCandidates(image, template, options = {}) {
  const step = Math.max(1, Math.round(options.step ?? 1));
  const k = Math.max(1, Math.round(options.k ?? 3));
  const rect = options.rect ? { rect: options.rect } : {};
  if (step <= 1) {
    const hit = nccSearch(image, template, rect);
    return hit ? [hit] : [];
  }
  const tops = nccSearchTopK(image, template, {
    ...rect,
    step,
    k,
    minSep: Math.max(2 * step, Math.max(template.width, template.height) / 2)
  });
  const radius = 2 * step;
  const out = [];
  for (const top of tops) {
    const hit = nccSearch(image, template, {
      rect: {
        x: top.x - radius,
        y: top.y - radius,
        w: template.width + 2 * radius,
        h: template.height + 2 * radius
      },
      step: 1
    });
    if (hit) out.push(hit);
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}
function matchTemplate(source, template, options = {}) {
  return matchGray(toGray(source), toGray(template), options);
}
function matchGray(source, template, options = {}) {
  const tw = template.width;
  const th = template.height;
  if (tw < 1 || th < 1) return { found: false, x: 0, y: 0, score: 0, space: "frame", reason: "\u6A21\u677F\u662F\u7A7A\u7684\uFF08\u5BBD\u6216\u9AD8 \u2264 0\uFF09" };
  const searchRect = options.searchRect ?? { x: 0, y: 0, w: source.width, h: source.height };
  const box = clampRect(searchRect, source.width, source.height);
  if (!box) {
    return { found: false, x: 0, y: 0, score: 0, space: "frame", reason: "\u641C\u7D22\u533A\u57DF\u4E0E\u5E27\u6CA1\u6709\u4EA4\u96C6" };
  }
  if (box.w < tw || box.h < th) {
    return {
      found: false,
      x: 0,
      y: 0,
      score: 0,
      space: "frame",
      reason: `\u641C\u7D22\u533A\u57DF ${box.w}x${box.h} \u6BD4\u6A21\u677F ${tw}x${th} \u8FD8\u5C0F\uFF08\u653E\u4E0D\u4E0B\u4EFB\u4F55\u4E00\u4E2A\u504F\u79FB\uFF09`
    };
  }
  if (!templateStatsOf(template)) {
    return {
      found: false,
      x: 0,
      y: 0,
      score: 0,
      space: "frame",
      reason: "\u6A21\u677F\u662F\u7EAF\u8272/\u51E0\u4E4E\u65E0\u53D8\u5316\uFF08\u65B9\u5DEE 0\uFF09\uFF0CNCC \u65E0\u5B9A\u4E49\uFF1A\u6362\u4E00\u5757\u6709\u7EB9\u7406\u7684\u533A\u57DF\uFF08\u7EBD\u6263\u3001\u5FBD\u7AE0\u3001\u773C\u775B\uFF09"
    };
  }
  const factors = pyramidFactors(tw, th);
  const budget = options.maxOpsPerLevel ?? 12e7;
  let candidates = [];
  let first = true;
  for (const factor of factors) {
    const image = downsampleGray(source, factor);
    const tpl = downsampleGray(template, factor);
    if (tpl.width < 1 || tpl.height < 1) continue;
    if (tpl.width > image.width || tpl.height > image.height) continue;
    const next = [];
    if (first) {
      const scaled = clampRect(
        { x: box.x / factor, y: box.y / factor, w: box.w / factor, h: box.h / factor },
        image.width,
        image.height
      );
      if (!scaled) continue;
      const offsets = Math.max(1, scaled.w - tpl.width + 1) * Math.max(1, scaled.h - tpl.height + 1);
      const ops = offsets * tpl.width * tpl.height;
      const step = ops > budget ? Math.min(8, Math.ceil(Math.sqrt(ops / budget))) : 1;
      const hits = nccCandidates(image, tpl, { rect: scaled, step, k: 3 });
      for (const hit of hits) next.push({ factor, x: hit.x, y: hit.y, score: hit.score, step });
      first = false;
    } else {
      for (const prev of candidates) {
        const centerX = Math.round(prev.x * prev.factor / factor);
        const centerY = Math.round(prev.y * prev.factor / factor);
        const radius = Math.max(2, Math.ceil(prev.step * prev.factor / factor) + 1);
        const window = {
          x: centerX - radius,
          y: centerY - radius,
          w: tpl.width + 2 * radius,
          h: tpl.height + 2 * radius
        };
        const hit = nccSearch(image, tpl, { rect: window, step: 1 });
        if (hit) next.push({ factor, x: hit.x, y: hit.y, score: hit.score, step: 1 });
      }
    }
    if (next.length === 0) {
      return {
        found: false,
        x: 0,
        y: 0,
        score: 0,
        space: "frame",
        reason: `\u91D1\u5B57\u5854 1/${factor} \u5C42\u6CA1\u80FD\u7B97\u51FA\u5019\u9009\uFF08\u6A21\u677F\u5728\u8BE5\u5C42 ${tpl.width}x${tpl.height}\uFF0C\u53EF\u80FD\u592A\u5C0F\uFF09`
      };
    }
    next.sort((a, b) => b.score - a.score);
    candidates = next.slice(0, 3);
  }
  const best = candidates[0];
  if (!best) {
    return { found: false, x: 0, y: 0, score: 0, space: "frame", reason: "\u6CA1\u6709\u53EF\u7528\u7684\u91D1\u5B57\u5854\u5C42\uFF08\u5E27\u592A\u5C0F\uFF09" };
  }
  const minScore = clampNumber(options.minScore ?? 0.85, -1, 1);
  const score = best.score;
  if (score >= minScore) {
    return { found: true, x: best.x, y: best.y, score: round4(score), space: "frame" };
  }
  return {
    found: false,
    x: best.x,
    y: best.y,
    score: round4(score),
    space: "frame",
    reason: `\u6700\u9AD8\u5206 ${round4(score)} \u4F4E\u4E8E\u9608\u503C ${minScore}\uFF08\u4F4D\u7F6E\u4ECD\u56DE\u4F20\uFF0C\u53EF\u636E\u6B64\u5224\u65AD"\u5DEE\u591A\u5C11"\uFF09`
  };
}
function pyramidFactors(templateWidth, templateHeight) {
  const minDim = Math.min(templateWidth, templateHeight);
  if (minDim >= 32) return [4, 2, 1];
  if (minDim >= 16) return [2, 1];
  return [1];
}
function scaleGrid(range = {}, defaults = { min: 0.85, max: 1.15, step: 0.01 }, cap = 31) {
  const lo0 = clampNumber(Number(range.min ?? defaults.min), 0.1, 4);
  const hi0 = clampNumber(Number(range.max ?? defaults.max), 0.1, 4);
  const step0 = clampNumber(Number(range.step ?? defaults.step), 1e-3, 1);
  const lo = Math.min(lo0, hi0);
  const hi = Math.max(lo0, hi0);
  const natural = Math.floor((hi - lo) / step0 + 1e-9) + 1;
  const count = Math.max(1, Math.min(cap, natural));
  const step = count === 1 ? 0 : (hi - lo) / (count - 1);
  const out = [];
  for (let i = 0; i < count; i++) out.push(round4(lo + i * step));
  if (out.length === 0) out.push(round4(lo));
  return out;
}
function choosePeak(curve) {
  if (curve.length === 0) return void 0;
  let top = -Infinity;
  for (const one of curve) if (one.score > top) top = one.score;
  let first = -1;
  let last = -1;
  for (let i = 0; i < curve.length; i++) {
    if (curve[i].score >= top - 1e-9) {
      if (first < 0) first = i;
      last = i;
    }
  }
  const middle = curve[Math.floor((first + last) / 2)];
  return middle?.scale;
}
function parabolaOffset(before, mid, after) {
  const denominator = before - 2 * mid + after;
  if (!(Math.abs(denominator) > 1e-9)) return 0;
  return clampNumber(0.5 * (before - after) / denominator, -0.5, 0.5);
}
function refineScaleParabola(curve) {
  if (curve.length < 3) return void 0;
  let peak = 0;
  for (let i = 1; i < curve.length; i++) if (curve[i].score > curve[peak].score) peak = i;
  if (peak === 0 || peak === curve.length - 1) return void 0;
  const prev = curve[peak - 1];
  const mid = curve[peak];
  const next = curve[peak + 1];
  const step = mid.scale - prev.scale;
  if (!(Math.abs(step) > 1e-9)) return void 0;
  const delta = parabolaOffset(prev.score, mid.score, next.score);
  return mid.scale + delta * step;
}
function coarseFactorOf(frameWidth, frameHeight, minTemplateDim) {
  const small = Math.min(frameWidth, frameHeight);
  if (minTemplateDim >= 40 && small >= 128) return 4;
  if (minTemplateDim >= 12 && small >= 48) return 2;
  return 1;
}
function fitFeatureFrame(reference, frame, options) {
  const specs = options.templates;
  if (!Array.isArray(specs) || specs.length === 0) throw new Error("\u81F3\u5C11\u8981\u7ED9 1 \u4E2A\u7279\u5F81\u6A21\u677F\uFF08templates\uFF09");
  if (specs.length > 8) throw new Error(`\u7279\u5F81\u6A21\u677F\u6700\u591A 8 \u4E2A\uFF08\u6536\u5230 ${specs.length} \u4E2A\uFF09\uFF0C2 \u4E2A\u6700\u7A33`);
  const refGray = toGray(reference);
  const frameGray = toGray(frame);
  const templates = specs.map((spec, index) => {
    const rect = intRect(spec.rect, `templates[${index}].rect`);
    const gray = cropGray(refGray, rect);
    return {
      gray,
      origin: { x: rect.x, y: rect.y },
      weight: Math.max(1e-4, Number(spec.weight ?? 1))
    };
  });
  const minDim = Math.min(...templates.map((one) => Math.min(one.gray.width, one.gray.height)));
  const grid = scaleGrid(options.scale);
  const span = grid[grid.length - 1] - grid[0];
  const userStep = grid.length > 1 ? grid[1] - grid[0] : 0.01;
  const coarseStep = Math.max(0.02, span / 9, userStep);
  const evaluate = (scales, factor, radius, seeds) => {
    const image = downsampleGray(frameGray, factor);
    const results = [];
    for (const scale of scales) {
      let weighted = 0;
      let weightSum = 0;
      const positions = [];
      const scores = [];
      let usable = true;
      for (let i = 0; i < templates.length; i++) {
        const one = templates[i];
        const tpl = resampleGray(one.gray, scale / factor);
        if (tpl.width < 2 || tpl.height < 2 || tpl.width > image.width || tpl.height > image.height) {
          usable = false;
          break;
        }
        if (!templateStatsOf(tpl)) {
          usable = false;
          break;
        }
        let rect;
        if (seeds) {
          const seed = seeds[i];
          const centerX = Math.round(seed.x / factor);
          const centerY = Math.round(seed.y / factor);
          rect = {
            x: centerX - radius,
            y: centerY - radius,
            w: tpl.width + 2 * radius,
            h: tpl.height + 2 * radius
          };
        } else {
          rect = { x: 0, y: 0, w: image.width, h: image.height };
        }
        const offsets = Math.max(1, Math.min(rect.w, image.width) - tpl.width + 1) * Math.max(1, Math.min(rect.h, image.height) - tpl.height + 1);
        const ops = offsets * tpl.width * tpl.height;
        if (!seeds && ops > 12e7) {
          throw new Error(
            `\u7279\u5F81\u6A21\u677F\u592A\u5927\uFF08\u7F29\u653E\u540E ${tpl.width}x${tpl.height}\uFF09\uFF1A\u7C97\u641C\u8981\u7B97 ${Math.round(ops / 1e6)}M \u6B21\u4E58\u52A0\uFF0C\u8BF7\u628A\u6A21\u677F\u88C1\u5230 16~64px \u89C1\u65B9\uFF08\u9009\u7EBD\u6263/\u773C\u775B\u8FD9\u7C7B\u5C0F\u800C\u7A33\u7684\u7279\u5F81\uFF0C\u522B\u6846\u6574\u9897\u5934\uFF09`
          );
        }
        const hit = nccSearch(image, tpl, { rect, step: 1 });
        if (!hit || hit.score < -0.99) {
          usable = false;
          break;
        }
        weighted += hit.score * one.weight;
        weightSum += one.weight;
        positions.push({ x: hit.x * factor, y: hit.y * factor });
        scores.push(hit.score);
      }
      if (!usable || weightSum <= 0) continue;
      results.push({ scale, score: weighted / weightSum, positions, scores, curve: [] });
    }
    if (results.length === 0) return void 0;
    const curve = results.map((one) => ({ scale: one.scale, score: one.score }));
    const chosen = choosePeak(curve);
    const winner = results.find((one) => one.scale === chosen) ?? results[0];
    winner.curve = curve;
    return winner;
  };
  const factor0 = coarseFactorOf(frame.width, frame.height, minDim);
  const midFactor = factor0 > 2 ? 2 : factor0;
  const skip = Math.max(1, Math.round(coarseStep / Math.max(userStep, 1e-6)));
  const coarseScales = grid.filter((_value, index) => index % skip === 0);
  let current;
  if (options.seed) {
    const seed = options.seed;
    const wanted = grid.filter((value) => Math.abs(value - seed.scale) <= coarseStep + 1e-9);
    const seeds = templates.map((_one, index) => seed.positions[index] ?? { x: 0, y: 0 });
    current = evaluate(wanted.length > 0 ? wanted : [seed.scale], midFactor, 10, seeds);
    if (current && current.score < 0.6) current = void 0;
  }
  if (!current) {
    current = evaluate(coarseScales.length > 0 ? coarseScales : grid, factor0, 0, void 0);
  }
  if (!current) {
    throw new Error(
      `\u5C3A\u5EA6 ${grid[0]}~${grid[grid.length - 1]} \u5168\u90FD\u4E0D\u884C\uFF1A\u6A21\u677F\u7F29\u653E\u540E\u653E\u4E0D\u8FDB ${frame.width}x${frame.height} \u7684\u5E27`
    );
  }
  const fineScales = grid.filter((value) => Math.abs(value - current.scale) <= coarseStep + 1e-9);
  const refined = evaluate(fineScales.length > 0 ? fineScales : [current.scale], midFactor, 10, current.positions);
  if (refined) current = refined;
  const lastScales = grid.filter(
    (value) => Math.abs(value - current.scale) <= Math.max(3 * Math.max(userStep, 5e-3), coarseStep) + 1e-9
  );
  const finalStage = evaluate(lastScales.length > 0 ? lastScales : [current.scale], 1, 2, current.positions);
  let atFullRes = finalStage !== void 0;
  if (finalStage) current = finalStage;
  const peak = refineScaleParabola(current.curve);
  if (peak !== void 0 && Math.abs(peak - current.scale) > 1e-6) {
    const polished = evaluate([round4(peak)], 1, 2, current.positions);
    if (polished && polished.score >= current.score - 0.02) {
      current = polished;
      atFullRes = true;
    }
  }
  const refinedPositions = current.positions.map((position, index) => {
    if (!atFullRes) return position;
    const tpl = resampleGray(templates[index].gray, current.scale);
    const base = { x: Math.round(position.x), y: Math.round(position.y) };
    const center = nccScoreAt(frameGray, tpl, base.x, base.y);
    if (center === void 0) return position;
    const axis = (dx2, dy2) => nccScoreAt(frameGray, tpl, base.x + dx2, base.y + dy2) ?? center;
    return {
      x: base.x + parabolaOffset(axis(-1, 0), center, axis(1, 0)),
      y: base.y + parabolaOffset(axis(0, -1), center, axis(0, 1))
    };
  });
  const translations = refinedPositions.map((position, index) => {
    const origin = templates[index].origin;
    return { x: position.x - origin.x * current.scale, y: position.y - origin.y * current.scale };
  });
  let sumWeight = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < translations.length; i++) {
    const weight = templates[i].weight;
    dx += translations[i].x * weight;
    dy += translations[i].y * weight;
    sumWeight += weight;
  }
  if (sumWeight > 0) {
    dx /= sumWeight;
    dy /= sumWeight;
  }
  let residual = 0;
  for (let i = 1; i < translations.length; i++) {
    residual = Math.max(
      residual,
      Math.hypot(translations[i].x - translations[0].x, translations[i].y - translations[0].y)
    );
  }
  return {
    scale: round4(current.scale),
    dx: round4(dx),
    dy: round4(dy),
    score: round4(current.score),
    residualPx: round4(residual),
    perTemplate: current.positions.map((position, index) => ({
      score: round4(current.scores[index] ?? 0),
      x: Math.round(position.x),
      y: Math.round(position.y)
    }))
  };
}
var maskCache = /* @__PURE__ */ new WeakMap();
function maskFromAlpha(image, options = {}) {
  const threshold = clampNumber(Number(options.threshold ?? 32), 0, 255);
  const mode = options.mode ?? "body-core";
  const key = `${mode}:${threshold}`;
  let bucket = maskCache.get(image);
  if (!bucket) {
    bucket = /* @__PURE__ */ new Map();
    maskCache.set(image, bucket);
  }
  const hit = bucket.get(key);
  if (hit) return hit;
  const data = new Uint8Array(image.width * image.height);
  for (let i = 0, p = 3; i < data.length; i++, p += 4) {
    data[i] = image.rgba[p] > threshold ? 1 : 0;
  }
  let mask = { width: image.width, height: image.height, data };
  if (mode === "body-core") mask = erodeMask(largestComponent(mask), 1);
  bucket.set(key, mask);
  return mask;
}
function largestComponent(mask) {
  const { width, height, data } = mask;
  const out = new Uint8Array(width * height);
  const visited = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let bestCount = 0;
  let bestSeed = -1;
  for (let start = 0; start < data.length; start++) {
    if (data[start] !== 1 || visited[start] === 1) continue;
    let top2 = 0;
    let count = 0;
    stack[top2++] = start;
    visited[start] = 1;
    while (top2 > 0) {
      const index = stack[--top2];
      count++;
      const x = index % width;
      const y = (index - x) / width;
      if (x > 0) {
        const left = index - 1;
        if (data[left] === 1 && visited[left] === 0) {
          visited[left] = 1;
          stack[top2++] = left;
        }
      }
      if (x + 1 < width) {
        const right = index + 1;
        if (data[right] === 1 && visited[right] === 0) {
          visited[right] = 1;
          stack[top2++] = right;
        }
      }
      if (y > 0) {
        const up = index - width;
        if (data[up] === 1 && visited[up] === 0) {
          visited[up] = 1;
          stack[top2++] = up;
        }
      }
      if (y + 1 < height) {
        const down = index + width;
        if (data[down] === 1 && visited[down] === 0) {
          visited[down] = 1;
          stack[top2++] = down;
        }
      }
    }
    if (count > bestCount) {
      bestCount = count;
      bestSeed = start;
    }
  }
  if (bestSeed < 0) return { width, height, data: out };
  let top = 0;
  stack[top++] = bestSeed;
  out[bestSeed] = 1;
  while (top > 0) {
    const index = stack[--top];
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0 && data[index - 1] === 1 && out[index - 1] === 0) {
      out[index - 1] = 1;
      stack[top++] = index - 1;
    }
    if (x + 1 < width && data[index + 1] === 1 && out[index + 1] === 0) {
      out[index + 1] = 1;
      stack[top++] = index + 1;
    }
    if (y > 0 && data[index - width] === 1 && out[index - width] === 0) {
      out[index - width] = 1;
      stack[top++] = index - width;
    }
    if (y + 1 < height && data[index + width] === 1 && out[index + width] === 0) {
      out[index + width] = 1;
      stack[top++] = index + width;
    }
  }
  return { width, height, data: out };
}
function erodeMask(mask, iterations = 1) {
  let current = mask;
  for (let round = 0; round < Math.max(0, Math.round(iterations)); round++) {
    const { width, height, data } = current;
    const out = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        if (data[index] !== 1) continue;
        if (x === 0 || y === 0 || x + 1 === width || y + 1 === height) continue;
        if (data[index - 1] === 1 && data[index + 1] === 1 && data[index - width] === 1 && data[index + width] === 1) {
          out[index] = 1;
        }
      }
    }
    current = { width, height, data: out };
  }
  return current;
}
function resampleMask(mask, scale) {
  if (!Number.isFinite(scale) || scale <= 0) throw new Error(`\u91CD\u91C7\u6837\u6BD4\u4F8B\u5FC5\u987B\u662F\u6B63\u6570\uFF08\u6536\u5230 ${scale}\uFF09`);
  if (Math.abs(scale - 1) < 1e-9) return mask;
  const w = Math.max(1, Math.round(mask.width * scale));
  const h = Math.max(1, Math.round(mask.height * scale));
  const data = new Uint8Array(w * h);
  const sx = mask.width / w;
  const sy = mask.height / h;
  if (scale > 1) {
    for (let y = 0; y < h; y++) {
      const yy = clampNumber(Math.round((y + 0.5) * sy - 0.5), 0, mask.height - 1);
      for (let x = 0; x < w; x++) {
        const xx = clampNumber(Math.round((x + 0.5) * sx - 0.5), 0, mask.width - 1);
        data[y * w + x] = mask.data[yy * mask.width + xx];
      }
    }
    return { width: w, height: h, data };
  }
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * sy);
    const y1 = Math.max(y0 + 1, Math.min(mask.height, Math.floor((y + 1) * sy)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * sx);
      const x1 = Math.max(x0 + 1, Math.min(mask.width, Math.floor((x + 1) * sx)));
      let on = 0;
      let total = 0;
      for (let yy = y0; yy < y1; yy++) {
        const row = yy * mask.width;
        for (let xx = x0; xx < x1; xx++) {
          total++;
          if (mask.data[row + xx] === 1) on++;
        }
      }
      data[y * w + x] = total > 0 && on * 2 >= total ? 1 : 0;
    }
  }
  return { width: w, height: h, data };
}
function downsampleMask(mask, factor) {
  const f = Math.max(1, Math.round(factor));
  return f === 1 ? mask : resampleMask(mask, 1 / f);
}
function maskStats(points) {
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < points.count; i++) {
    sx += points.xs[i];
    sy += points.ys[i];
  }
  const area = points.count;
  return { cx: area > 0 ? sx / area : 0, cy: area > 0 ? sy / area : 0, area };
}
function sparsifyPoints(points, stride) {
  const step = Math.max(1, Math.round(stride));
  if (step === 1 || points.count === 0) return points;
  const count = Math.floor(points.count / step);
  if (count === 0) return points;
  const xs = new Int32Array(count);
  const ys = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    xs[i] = points.xs[i * step];
    ys[i] = points.ys[i * step];
  }
  return { xs, ys, count, area: points.area };
}
function pointsCapped(points, target) {
  if (points.count <= target) return points;
  return sparsifyPoints(points, Math.ceil(points.count / target));
}
function iouAt(target, points, offsetX, offsetY, targetArea) {
  let inter = 0;
  for (let i = 0; i < points.count; i++) {
    const x = points.xs[i] + offsetX;
    const y = points.ys[i] + offsetY;
    if (x < 0 || y < 0 || x >= target.width || y >= target.height) continue;
    if (target.data[y * target.width + x] === 1) inter++;
  }
  const scale = points.count > 0 ? points.area / points.count : 1;
  const intersect = inter * scale;
  const union = points.area + targetArea - intersect;
  return union > 0 ? intersect / union : 0;
}
function bestOffsetAround(target, points, targetArea, center, radius) {
  let best = {
    iou: iouAt(target, points, center.x, center.y, targetArea),
    offset: center
  };
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;
      const iou = iouAt(target, points, center.x + dx, center.y + dy, targetArea);
      if (iou > best.iou) best = { iou, offset: { x: center.x + dx, y: center.y + dy } };
    }
  }
  return best;
}
function fitSilhouetteFrame(reference, frame, options = {}) {
  const mode = options.mask === "raw" ? "raw" : "body-core";
  const threshold = options.alphaThreshold;
  const refMask = maskFromAlpha(reference, { ...threshold === void 0 ? {} : { threshold }, mode });
  const frameMask = maskFromAlpha(frame, { ...threshold === void 0 ? {} : { threshold }, mode });
  const refPointsFull = maskPoints(refMask);
  const framePointsFull = maskPoints(frameMask);
  if (refPointsFull.area === 0) {
    return { iou: 0, scale: 1, dx: 0, dy: 0, reason: "\u53C2\u8003\u5E27\u7684\u526A\u5F71\u662F\u7A7A\u7684\uFF08alpha \u9608\u503C\u4EE5\u4E0A\u7684\u50CF\u7D20\u4E3A 0\uFF09" };
  }
  if (framePointsFull.area === 0) {
    return { iou: 0, scale: 1, dx: 0, dy: 0, reason: "\u76EE\u6807\u5E27\u7684\u526A\u5F71\u662F\u7A7A\u7684\uFF08\u6CA1\u62A0\u56FE\uFF1F\uFF09" };
  }
  const grid = scaleGrid(options.scale, { min: 0.85, max: 1.15, step: 0.05 }, 9);
  const factor = Math.min(4, Math.max(1, Math.floor(Math.min(frame.width, frame.height) / 64)));
  const refSmall = downsampleMask(refMask, factor);
  const frameSmall = downsampleMask(frameMask, factor);
  const frameSmallPoints = maskPoints(frameSmall);
  const frameSmallStats = maskStats(frameSmallPoints);
  let best;
  for (const scale of grid) {
    const scaled = resampleMask(refSmall, scale);
    const full = maskPoints(scaled);
    if (full.area === 0) continue;
    const points = pointsCapped(full, 4e3);
    const stats = maskStats(full);
    const center = {
      x: Math.round(frameSmallStats.cx - stats.cx),
      y: Math.round(frameSmallStats.cy - stats.cy)
    };
    const hit = bestOffsetAround(frameSmall, points, frameSmallPoints.area, center, 8);
    if (!best || hit.iou > best.iou) best = { iou: hit.iou, scale, offset: hit.offset };
  }
  if (!best) {
    return { iou: 0, scale: 1, dx: 0, dy: 0, reason: "\u5C3A\u5EA6\u7F51\u683C\u91CC\u6CA1\u6709\u4E00\u6863\u80FD\u7B97\u51FA\u526A\u5F71\uFF08\u53C2\u8003\u5E27\u7684\u63A9\u819C\u662F\u7A7A\u7684\uFF1F\uFF09" };
  }
  if (best.iou < 0.5) {
    const coarse = downsampleMask(refMask, 8);
    const target = downsampleMask(frameMask, 8);
    const targetPoints = maskPoints(target);
    const scaled = resampleMask(coarse, best.scale);
    const points = pointsCapped(maskPoints(scaled), 4e3);
    if (points.area > 0 && scaled.width <= target.width && scaled.height <= target.height) {
      let sweep2;
      for (let y = 0; y + scaled.height <= target.height; y += 2) {
        for (let x = 0; x + scaled.width <= target.width; x += 2) {
          const iou = iouAt(target, points, x, y, targetPoints.area);
          if (!sweep2 || iou > sweep2.iou) sweep2 = { iou, offset: { x: x * 2, y: y * 2 } };
        }
      }
      if (sweep2) best = { iou: sweep2.iou, scale: best.scale, offset: sweep2.offset };
    }
  }
  const gridStep = grid.length > 1 ? grid[1] - grid[0] : 0.05;
  const probe = (scale, center, radius) => {
    if (!(scale > 0.1) || scale > 4) return void 0;
    const scaled = resampleMask(refMask, scale);
    const full = maskPoints(scaled);
    if (full.area === 0) return void 0;
    const hit = bestOffsetAround(frameMask, pointsCapped(full, 3e4), framePointsFull.area, center, radius);
    return { iou: hit.iou, offset: hit.offset, full };
  };
  const centerFull = { x: best.offset.x * factor, y: best.offset.y * factor };
  const sweep = [];
  for (let k = -2; k <= 2; k++) {
    const found = probe(round4(best.scale + k * gridStep / 2), centerFull, 3);
    if (found) sweep.push({ scale: round4(best.scale + k * gridStep / 2), ...found });
  }
  if (sweep.length === 0) {
    const fallback = probe(best.scale, centerFull, 4);
    if (!fallback) {
      return { iou: 0, scale: 1, dx: 0, dy: 0, reason: "\u539F\u5206\u8FA8\u7387\u4E0A\u7B97\u4E0D\u51FA\u526A\u5F71\uFF08\u53C2\u8003\u5E27\u7684\u63A9\u819C\u662F\u7A7A\u7684\uFF1F\uFF09" };
    }
    sweep.push({ scale: best.scale, ...fallback });
  }
  sweep.sort((a, b) => b.iou - a.iou);
  let winner = sweep[0];
  const peak = refineScaleParabola(sweep.map((one) => ({ scale: one.scale, score: one.iou })));
  if (peak !== void 0 && Math.abs(peak - winner.scale) > 1e-6) {
    const polished = probe(round4(peak), winner.offset, 2);
    if (polished && polished.iou >= winner.iou - 5e-3) {
      winner = { scale: round4(peak), ...polished };
    }
  }
  const exact = iouAt(frameMask, winner.full, winner.offset.x, winner.offset.y, framePointsFull.area);
  return {
    iou: round4(exact),
    scale: round4(winner.scale),
    dx: winner.offset.x,
    dy: winner.offset.y
  };
}
function featureConfidence(score, residualPx) {
  if (score >= 0.9 && residualPx < 2) return { confidence: "high" };
  if (score >= 0.9) {
    return {
      confidence: "medium",
      reason: `\u4E24\u4E2A\u6A21\u677F\u5404\u81EA\u53CD\u63A8\u7684\u5E73\u79FB\u5DEE ${round4(residualPx)}px \u2265 2px\uFF1A\u7279\u5F81\u53EF\u80FD\u88AB\u906E\u6321/\u5F62\u53D8\uFF0C\u951A\u70B9\u8981\u62FF\u8BED\u4E49\u70B9\u590D\u6838`
    };
  }
  if (score >= 0.8) {
    return {
      confidence: "medium",
      reason: `\u5206\u503C ${round4(score)} \u843D\u5728 0.80~0.90\uFF1A\u4E0E\u8BED\u4E49\u70B9\u4EA4\u53C9\u9A8C\u8BC1\uFF0C\u5DEE >3px \u4EE5\u8BED\u4E49\u70B9\u4E3A\u51C6`
    };
  }
  return { confidence: "low", reason: `\u5206\u503C ${round4(score)} < 0.80\uFF1A\u7279\u5F81\u6CA1\u5BF9\u4E0A\uFF0C\u522B\u7528\u8FD9\u4E2A\u7ED3\u679C` };
}
function silhouetteConfidence(iou) {
  if (iou >= 0.9) return { confidence: "high", anchorSource: "silhouette" };
  if (iou >= 0.75) {
    return {
      confidence: "medium",
      anchorSource: "semantic-required",
      reason: `IoU ${round4(iou)} \u5728 0.75~0.90\uFF1A\u53EA\u91C7\u7528 scale\uFF0C\u951A\u70B9\u5FC5\u987B\u8D70\u8BED\u4E49\u70B9\uFF08transferredAnchor \u4EC5\u4F9B\u53C2\u8003\uFF09`
    };
  }
  return {
    confidence: "low",
    anchorSource: null,
    reason: `IoU ${round4(iou)} < 0.75\uFF1A\u8FD9\u6BB5\u52A8\u753B\u91CC\u6CA1\u6709\u59FF\u52BF\u63A5\u8FD1\u7684\u5E27\uFF0C\u526A\u5F71\u53EA\u4F5C\u53C2\u8003\uFF0C\u951A\u70B9\u5168\u7A0B\u8D70\u8BED\u4E49\u70B9`
  };
}
function transferAnchor(input) {
  const refX = clampNumber(input.anchorX, 0, 1) * input.refWidth;
  const refY = (1 - clampNumber(input.anchorY, 0, 1)) * input.refHeight;
  const targetX = refX * input.scale + input.dx;
  const targetY = refY * input.scale + input.dy;
  const anchorX = input.width > 0 ? targetX / input.width : 0;
  const anchorY = input.height > 0 ? 1 - targetY / input.height : 0;
  return {
    anchorX: round4(anchorX),
    anchorY: round4(anchorY),
    anchorYTopDown: round4(1 - anchorY)
  };
}

// src/sprite/loop.ts
var lumaCache = /* @__PURE__ */ new WeakMap();
function lumaOf(image) {
  const hit = lumaCache.get(image);
  if (hit) return hit;
  const { width, height, rgba } = image;
  const data = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    const alpha = rgba[p + 3];
    if (alpha === 0) {
      data[i] = 0;
      continue;
    }
    const luma = Math.round((299 * rgba[p] + 587 * rgba[p + 1] + 114 * rgba[p + 2]) / 1e3);
    data[i] = alpha === 255 ? luma : Math.round(luma * alpha / 255);
  }
  lumaCache.set(image, data);
  return data;
}
function frameDiff(a, b, mask, width, height) {
  const w = Math.floor(Number(width ?? a.width));
  const h = Math.floor(Number(height ?? a.height));
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    throw new Error(`\u6BD4\u8F83\u533A\u57DF\u5FC5\u987B\u662F\u6B63\u6570\u5C3A\u5BF8\uFF08\u6536\u5230 ${String(width)}x${String(height)}\uFF09`);
  }
  if (a.width < w || a.height < h) throw new Error(`\u5E27 a \u662F ${a.width}x${a.height}\uFF0C\u88C5\u4E0D\u4E0B ${w}x${h} \u7684\u6BD4\u8F83\u533A\u57DF`);
  if (b.width < w || b.height < h) throw new Error(`\u5E27 b \u662F ${b.width}x${b.height}\uFF0C\u88C5\u4E0D\u4E0B ${w}x${h} \u7684\u6BD4\u8F83\u533A\u57DF`);
  if (mask.width < w || mask.height < h) {
    throw new Error(`\u63A9\u819C\u662F ${mask.width}x${mask.height}\uFF0C\u6BD4\u6BD4\u8F83\u533A\u57DF ${w}x${h} \u5C0F\uFF08\u63A9\u819C\u8981\u8DDF\u5E27\u540C\u5C3A\u5BF8\uFF09`);
  }
  const la = lumaOf(a);
  const lb = lumaOf(b);
  if (la.length < a.width * a.height || lb.length < b.width * b.height) {
    throw new Error("\u4EAE\u5EA6\u56FE\u5C3A\u5BF8\u4E0E\u50CF\u7D20\u56FE\u5BF9\u4E0D\u4E0A");
  }
  const rowSum = new Int32Array(h);
  let covered = 0;
  for (let y = 0; y < h; y++) {
    const maskRow = y * mask.width;
    const rowA = y * a.width;
    const rowB = y * b.width;
    let sum = 0;
    for (let x = 0; x < w; x++) {
      if (mask.data[maskRow + x] !== 1) continue;
      sum += Math.abs(la[rowA + x] - lb[rowB + x]);
      covered++;
    }
    rowSum[y] = sum;
  }
  if (covered === 0) {
    throw new Error('\u63A9\u819C\u91CC\u4E00\u4E2A\u524D\u666F\u50CF\u7D20\u90FD\u6CA1\u6709\uFF1A\u5148\u7528 bodyCoreMask \u9020\u4E00\u5F20\uFF0C\u6216\u6362 mask:"none"\uFF08\u6574\u5E45\uFF09');
  }
  let total = 0;
  for (let y = 0; y < h; y++) total += rowSum[y];
  return round4(total / covered);
}
function autocorrelation(frames, mask, opts = {}) {
  const n = frames.length;
  if (n < 4) throw new Error(`\u81EA\u76F8\u5173\u81F3\u5C11\u8981 4 \u5E27\uFF08\u6536\u5230 ${n} \u5E27\uFF09\uFF1A\u5E27\u592A\u5C11\u91CF\u4E0D\u51FA\u5468\u671F`);
  const lo = Math.max(1, Math.floor(Number(opts.lo ?? 1)));
  const hi = Math.min(n - 1, Math.floor(Number(opts.hi ?? Math.max(2, Math.floor(n / 2)))));
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) throw new Error(`\u626B\u63CF\u533A\u95F4\u4E0D\u662F\u6570\u5B57\uFF1Alo=${String(opts.lo)} hi=${String(opts.hi)}`);
  if (lo > hi) throw new Error(`\u626B\u63CF\u533A\u95F4\u662F\u7A7A\u7684\uFF1Alo=${lo} > hi=${hi}\uFF08\u5E27\u6570 ${n}\uFF09`);
  const out = [];
  for (let L = lo; L <= hi; L++) {
    let sum = 0;
    let pairs = 0;
    for (let i = 0; i + L < n; i++) {
      sum += frameDiff(frames[i], frames[i + L], mask);
      pairs++;
    }
    out.push({ L, score: pairs > 0 ? round4(sum / pairs) : Number.POSITIVE_INFINITY });
  }
  return out;
}
function pickPeriod(curve, opts = {}) {
  if (!Array.isArray(curve) || curve.length === 0) {
    throw new Error("\u66F2\u7EBF\u662F\u7A7A\u7684\uFF1A\u6CA1\u6709\u5019\u9009\u5468\u671F\u5C31\u6CA1\u6CD5\u6311\uFF08\u5148\u8DD1 autocorrelation\uFF09");
  }
  for (const point of curve) {
    if (!Number.isFinite(point?.L) || !Number.isFinite(point?.score)) {
      throw new Error(`\u81EA\u76F8\u5173\u8868\u91CC\u6709\u975E\u6570\u5B57\u9879\uFF1A${JSON.stringify(point)}`);
    }
  }
  const points = [...curve].sort((a, b) => a.L - b.L);
  const dominanceRatio = Number(opts.dominanceRatio ?? 0.85);
  const sharpnessThreshold = Number(opts.sharpnessThreshold ?? 0.1);
  const refineRadius = Math.max(1, Math.round(Number(opts.refineRadius ?? 1)));
  const tieTolerance = Math.max(0, Number(opts.tieTolerance ?? 0.02));
  let best = points[0];
  for (const point of points) if (point.score < best.score) best = point;
  let chosen = best;
  for (const point of points) {
    if (point.L >= chosen.L) continue;
    if (best.L % point.L !== 0) continue;
    if (point.score <= best.score * (1 + tieTolerance)) chosen = point;
  }
  const neighbors = points.filter(
    (point) => point.L !== chosen.L && Math.abs(point.L - chosen.L) <= refineRadius
  );
  if (neighbors.length === 0) {
    return {
      L: chosen.L,
      score: round4(chosen.score),
      sharpness: 0,
      confidence: "low",
      reason: `\u66F2\u7EBF\u53EA\u6709 L=${chosen.L} \u4E00\u4E2A\u5019\u9009\uFF0C\u6CA1\u6CD5\u5224\u65AD\u5468\u671F\u6E05\u6670\u5EA6\uFF08\u626B\u63CF\u533A\u95F4\u592A\u7A84\uFF09`
    };
  }
  const neighborMin = Math.min(...neighbors.map((point) => point.score));
  const sharpness = neighborMin > 0 ? (neighborMin - chosen.score) / neighborMin : 0;
  const dominance = neighborMin > 0 ? chosen.score / neighborMin : chosen.score > 0 ? 1 : 0;
  const dominantOk = dominance < dominanceRatio;
  const sharpOk = sharpness > sharpnessThreshold;
  const confidence = dominantOk && sharpOk ? "high" : dominantOk || sharpOk ? "medium" : "low";
  if (confidence !== "low") {
    return { L: chosen.L, score: round4(chosen.score), sharpness: round4(sharpness), confidence };
  }
  return {
    L: chosen.L,
    score: round4(chosen.score),
    sharpness: round4(sharpness),
    confidence,
    reason: `\u66F2\u7EBF\u5E73\u7F13\uFF1A\u6700\u4F18 L=${chosen.L} \u5206\u6570 ${round4(chosen.score)}\uFF0C\u90BB\u5C45\u6700\u4F4E ${round4(neighborMin)}\uFF0C\u53EA\u5DEE ${(sharpness * 100).toFixed(1)}%\uFF08\u8981 <${dominanceRatio}\xD7 \u90BB\u5C45\u4E14\u9510\u5EA6 >${(sharpnessThreshold * 100).toFixed(0)}% \u624D\u7B97\u6E05\u6670\uFF09\u2192 \u52A8\u4F5C\u672C\u8EAB\u4E0D\u4E25\u683C\u5468\u671F\uFF0C\u5EFA\u8BAE\u6309\u4E00\u6B21\u6027\u52A8\u4F5C\u5904\u7406`
  };
}
function closureOf(firstLastDiff, adjacentDiff, tolerance = 0.5) {
  const firstLast = Number(firstLastDiff);
  const adjacent = Number(adjacentDiff);
  if (!Number.isFinite(firstLast) || !Number.isFinite(adjacent)) {
    throw new Error(`\u95ED\u5408\u5EA6\u9700\u8981\u4E24\u4E2A\u6709\u9650\u6570\uFF08\u6536\u5230 ${String(firstLastDiff)} / ${String(adjacentDiff)}\uFF09`);
  }
  const ok = adjacent > 0 ? Math.abs(firstLast - adjacent) / adjacent < tolerance : firstLast <= 0;
  return { firstLastDiff: round4(firstLast), adjacentDiff: round4(adjacent), ok };
}

// sprite-t0143-core.js
var htmlSHA256 = "ae975fff45be8eb16f9b8b80422d1c8bb7b24eb40f78c7a7f615751ef8dc69b5";
function keyModule() {
  const window = {};
  (function(root) {
    "use strict";
    function clamp01(x) {
      return x < 0 ? 0 : x > 1 ? 1 : x;
    }
    function clampI(x, a, b) {
      return x < a ? a : x > b ? b : x;
    }
    function ch(r, g, b, idx) {
      return idx === 0 ? r : idx === 1 ? g : b;
    }
    function roundInt(x) {
      var f = Math.floor(x), d = x - f;
      if (d > 0.5) return f + 1;
      if (d < 0.5) return f;
      return f % 2 === 0 ? f : f + 1;
    }
    function smoothstep(e0, e1, x) {
      var t = clamp01(Math.fround(Math.fround(x - e0) / Math.fround(e1 - e0)));
      var p = Math.fround(t * t);
      var q = Math.fround(3 - Math.fround(2 * t));
      return Math.fround(p * q);
    }
    function smoothstepRev(e0, e1, x) {
      var den = Math.fround(e1 - e0);
      if (Math.abs(den) < 1e-6) return x < e0 ? 1 : 0;
      var t = clamp01(Math.fround(Math.fround(x - e0) / den));
      var p = Math.fround(t * t);
      var q = Math.fround(3 - Math.fround(2 * t));
      return Math.fround(p * q);
    }
    function rgbToHsv(r, g, b) {
      var max = Math.max(r, Math.max(g, b)), min = Math.min(r, Math.min(g, b));
      var d = max - min, h = 0;
      if (d > 1e-6) {
        if (max === r) h = 60 * ((g - b) / d % 6);
        else if (max === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
      }
      if (h < 0) h += 360;
      var s = max < 1e-6 ? 0 : d / max;
      return [h, s, max];
    }
    function boxBlur1D(src, w, h, r, horizontal, dst) {
      var win = r * 2 + 1;
      if (win <= 1) {
        dst.set(src);
        return;
      }
      var x, y;
      if (horizontal) {
        for (y = 0; y < h; y++) {
          var row = y * w, acc = 0;
          for (x = -r; x <= r; x++) acc = Math.fround(acc + src[row + clampI(x, 0, w - 1)]);
          for (x = 0; x < w; x++) {
            dst[row + x] = acc / win;
            acc = Math.fround(acc + src[row + clampI(x + r + 1, 0, w - 1)] - src[row + clampI(x - r, 0, w - 1)]);
          }
        }
      } else {
        for (x = 0; x < w; x++) {
          var acc2 = 0;
          for (y = -r; y <= r; y++) acc2 = Math.fround(acc2 + src[clampI(y, 0, h - 1) * w + x]);
          for (y = 0; y < h; y++) {
            dst[y * w + x] = acc2 / win;
            acc2 = Math.fround(acc2 + src[clampI(y + r + 1, 0, h - 1) * w + x] - src[clampI(y - r, 0, h - 1) * w + x]);
          }
        }
      }
    }
    function featherAlpha(alpha, w, h, radius) {
      if (radius < 1) return;
      var r = Math.max(1, roundInt(radius));
      var tmp = new Float32Array(w * h);
      boxBlur1D(alpha, w, h, r, true, tmp);
      boxBlur1D(tmp, w, h, r, false, alpha);
      boxBlur1D(alpha, w, h, r, true, tmp);
      boxBlur1D(tmp, w, h, r, false, alpha);
      boxBlur1D(alpha, w, h, r, true, tmp);
      boxBlur1D(tmp, w, h, r, false, alpha);
    }
    function applyChromaKey(px, w, h, p) {
      var n = w * h;
      var kr = p.color.r / 255, kg = p.color.g / 255, kb = p.color.b / 255;
      var hsv = rgbToHsv(kr, kg, kb);
      var kh = hsv[0], ks = hsv[1], kv = hsv[2];
      var lowSat = ks < 0.15;
      var I = p.intensity / 100;
      var T = 0.04 + I * 0.5;
      var tLo = T * 0.4, tHi = Math.max(tLo + 1e-4, T);
      var alpha = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var o = i * 4;
        var r = px[o] / 255, g = px[o + 1] / 255, b = px[o + 2] / 255;
        var hv = rgbToHsv(r, g, b);
        var dh = Math.abs(hv[0] - kh);
        if (dh > 180) dh = 360 - dh;
        dh /= 180;
        var ds = Math.abs(hv[1] - ks), dv = Math.abs(hv[2] - kv);
        var chroma = lowSat ? dv : Math.sqrt(dh * dh + 0.6 * ds * ds + 0.25 * dv * dv);
        alpha[i] = smoothstep(tLo, tHi, chroma);
      }
      if (p.feather > 0) {
        var radius = p.feather / 100 * Math.max(0.5, Math.min(w, h) * 0.02);
        featherAlpha(alpha, w, h, radius);
      }
      var C = p.cleanup / 100;
      var e = C * 0.5, e1 = e + 0.15;
      var mIdx = 0;
      if (kg > kr) mIdx = 1;
      if (kb > (mIdx === 1 ? kg : kr)) mIdx = 2;
      var spill = C;
      var out = new Uint8ClampedArray(n * 4);
      for (var j = 0; j < n; j++) {
        var a = alpha[j];
        if (e > 0) a = smoothstep(e, e1, a);
        a = clamp01(a);
        var q = j * 4;
        var rr = px[q] / 255, gg = px[q + 1] / 255, bb = px[q + 2] / 255;
        if (a > 0.5 && spill > 0) {
          if (mIdx === 0) {
            var avg0 = (gg + bb) / 2;
            if (rr > avg0) rr -= (rr - avg0) * spill;
          } else if (mIdx === 1) {
            var avg1 = (rr + bb) / 2;
            if (gg > avg1) gg -= (gg - avg1) * spill;
          } else {
            var avg2 = (rr + gg) / 2;
            if (bb > avg2) bb -= (bb - avg2) * spill;
          }
        }
        out[q] = roundInt(clamp01(rr) * 255);
        out[q + 1] = roundInt(clamp01(gg) * 255);
        out[q + 2] = roundInt(clamp01(bb) * 255);
        out[q + 3] = roundInt(a * 255);
      }
      return out;
    }
    function despill(c, lr, lg, lb, sp, keepRatio) {
      if (sp <= 0) return;
      var cr = c[0], cg = c[1], cb = c[2];
      var lC = 0.299 * cr + 0.587 * cg + 0.114 * cb;
      var lB = 0.299 * lr + 0.587 * lg + 0.114 * lb;
      var bcr = lr - lB, bcg = lg - lB, bcb = lb - lB;
      var den = bcr * bcr + bcg * bcg + bcb * bcb;
      if (den <= 1e-4) return;
      var ccr = cr - lC, ccg = cg - lC, ccb = cb - lC;
      var k = (ccr * bcr + ccg * bcg + ccb * bcb) / den;
      if (k <= 0) return;
      var kC = clamp01(k * sp * (1 - keepRatio));
      c[0] = cr - Math.max(0, bcr) * kC;
      c[1] = cg - Math.max(0, bcg) * kC;
      c[2] = cb - Math.max(0, bcb) * kC;
    }
    function mainChannel(br, bg, bb) {
      var m = 0, mv = br;
      if (bg > mv) {
        m = 1;
        mv = bg;
      }
      if (bb > mv) {
        m = 2;
        mv = bb;
      }
      return m;
    }
    function applyAdvanced(px, w, h, p) {
      var n = w * h;
      var br = p.color.r / 255, bg = p.color.g / 255, bb = p.color.b / 255;
      var m = mainChannel(br, bg, bb);
      var o1 = m === 0 ? 1 : 0;
      var o2 = m === 2 ? 1 : 2;
      var I = clamp01(p.advIntensity / 100);
      var S = clamp01(p.advSoftness / 100);
      var rKill = 1 - 0.02 - 0.83 * I;
      var rKeep = rKill * (1 - S);
      var sp = clamp01(p.advDespill / 100);
      var keepRatio = p.advDespillAggr ? 0 : 0.45;
      var field = p.plate && p.plate.length === n * 4 ? p.plate : null;
      var alpha = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var o = i * 4;
        var cr = px[o] / 255, cg = px[o + 1] / 255, cb = px[o + 2] / 255;
        var lr, lg, lb;
        if (field) {
          var fo = i * 4;
          lr = field[fo] / 255;
          lg = field[fo + 1] / 255;
          lb = field[fo + 2] / 255;
        } else {
          lr = br;
          lg = bg;
          lb = bb;
        }
        var lm = ch(lr, lg, lb, m);
        var lo = Math.max(ch(lr, lg, lb, o1), ch(lr, lg, lb, o2));
        var gBl = lm - lo;
        var ratio;
        if (gBl > 0.02) {
          var gC = ch(cr, cg, cb, m) - Math.max(ch(cr, cg, cb, o1), ch(cr, cg, cb, o2));
          ratio = clamp01(gC / gBl);
        } else {
          var vB = Math.max(lr, Math.max(lg, lb));
          var vNorm = Math.max(vB, 1 - vB);
          var v = Math.max(cr, Math.max(cg, cb));
          ratio = clamp01(1 - Math.abs(v - vB) / vNorm);
        }
        alpha[i] = smoothstepRev(rKill, rKeep, ratio);
      }
      if (p.advFeather > 0) {
        var radius = p.advFeather / 100 * Math.max(0.5, Math.min(w, h) * 0.02);
        featherAlpha(alpha, w, h, radius);
      }
      var out = new Uint8ClampedArray(n * 4);
      for (var j = 0; j < n; j++) {
        var q = j * 4;
        var a = clamp01(alpha[j]);
        if (a <= 5e-4) {
          out[q] = 0;
          out[q + 1] = 0;
          out[q + 2] = 0;
          out[q + 3] = 0;
          continue;
        }
        var c2 = [px[q] / 255, px[q + 1] / 255, px[q + 2] / 255];
        var b2 = field ? [field[q] / 255, field[q + 1] / 255, field[q + 2] / 255] : [br, bg, bb];
        despill(c2, b2[0], b2[1], b2[2], sp, keepRatio);
        var fr, fg, fb;
        if (a >= 0.9995) {
          fr = c2[0];
          fg = c2[1];
          fb = c2[2];
        } else {
          var inv = 1 - a;
          fr = (c2[0] - inv * b2[0]) / a;
          fg = (c2[1] - inv * b2[1]) / a;
          fb = (c2[2] - inv * b2[2]) / a;
          var mx = Math.max(fr, Math.max(fg, fb));
          if (mx > 1) {
            fr /= mx;
            fg /= mx;
            fb /= mx;
          }
          fr = clamp01(fr);
          fg = clamp01(fg);
          fb = clamp01(fb);
        }
        out[q] = roundInt(clamp01(fr) * 255);
        out[q + 1] = roundInt(clamp01(fg) * 255);
        out[q + 2] = roundInt(clamp01(fb) * 255);
        out[q + 3] = roundInt(a * 255);
      }
      return out;
    }
    function applyTwoStep(px, w, h, p) {
      var n = w * h;
      var br = p.color.r / 255, bg = p.color.g / 255, bb = p.color.b / 255;
      var m = mainChannel(br, bg, bb);
      var o1 = m === 0 ? 1 : 0;
      var o2 = m === 2 ? 1 : 2;
      var I = clamp01(p.advIntensity / 100);
      var S = clamp01(p.advSoftness / 100);
      var rKill = 1 - 0.02 - 0.83 * I;
      var rKeep = rKill * (1 - S);
      var strength = Math.min(Math.max(p.greenToAlpha / 100, 0), 3);
      var sp = clamp01(p.advDespill / 100);
      var keepRatio = p.advDespillAggr ? 0 : 0.45;
      var field = p.plate && p.plate.length === n * 4 ? p.plate : null;
      var alpha = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var o = i * 4;
        var cr = px[o] / 255, cg = px[o + 1] / 255, cb = px[o + 2] / 255;
        var lr, lg, lb;
        if (field) {
          lr = field[o] / 255;
          lg = field[o + 1] / 255;
          lb = field[o + 2] / 255;
        } else {
          lr = br;
          lg = bg;
          lb = bb;
        }
        var gBl = ch(lr, lg, lb, m) - Math.max(ch(lr, lg, lb, o1), ch(lr, lg, lb, o2));
        var ratio;
        if (gBl > 0.02) {
          var gCl = ch(cr, cg, cb, m) - Math.max(ch(cr, cg, cb, o1), ch(cr, cg, cb, o2));
          ratio = clamp01(gCl / gBl);
        } else {
          var vB = Math.max(lr, Math.max(lg, lb));
          var vNorm = Math.max(vB, 1 - vB);
          var v = Math.max(cr, Math.max(cg, cb));
          ratio = clamp01(1 - Math.abs(v - vB) / Math.max(vNorm, 1e-3));
        }
        alpha[i] = smoothstepRev(rKill, rKeep, ratio);
      }
      var out = new Uint8ClampedArray(n * 4);
      for (var j = 0; j < n; j++) {
        var q = j * 4;
        var cr2 = px[q] / 255, cg2 = px[q + 1] / 255, cb2 = px[q + 2] / 255;
        var lr2, lg2, lb2;
        if (field) {
          lr2 = field[q] / 255;
          lg2 = field[q + 1] / 255;
          lb2 = field[q + 2] / 255;
        } else {
          lr2 = br;
          lg2 = bg;
          lb2 = bb;
        }
        var gBl2 = ch(lr2, lg2, lb2, m) - Math.max(ch(lr2, lg2, lb2, o1), ch(lr2, lg2, lb2, o2));
        var gC2 = ch(cr2, cg2, cb2, m) - Math.max(ch(cr2, cg2, cb2, o1), ch(cr2, cg2, cb2, o2));
        var lC0 = 0.299 * cr2 + 0.587 * cg2 + 0.114 * cb2;
        var lB0 = 0.299 * lr2 + 0.587 * lg2 + 0.114 * lb2;
        var kc0 = cr2 - lC0, kc1 = cg2 - lC0, kc2 = cb2 - lC0;
        var kb0 = lr2 - lB0, kb1 = lg2 - lB0, kb2 = lb2 - lB0;
        var kden = kb0 * kb0 + kb1 * kb1 + kb2 * kb2;
        var k = kden > 1e-4 ? clamp01((kc0 * kb0 + kc1 * kb1 + kc2 * kb2) / kden) : gBl2 > 0.02 ? clamp01(gC2 / gBl2) : 0;
        var kA = clamp01(k * strength);
        var kC = clamp01(k * Math.min(strength, 1));
        var desat = clamp01((strength - 1) * k);
        var nr = cr2, ng = cg2, nb = cb2;
        if (kA > 5e-4 || kC > 5e-4 || desat > 5e-4) {
          alpha[j] = clamp01(alpha[j] * (1 - kA));
          var lC = 0.299 * cr2 + 0.587 * cg2 + 0.114 * cb2;
          var lB = 0.299 * lr2 + 0.587 * lg2 + 0.114 * lb2;
          nr = lC + (cr2 - lC - kC * (lr2 - lB));
          ng = lC + (cg2 - lC - kC * (lg2 - lB));
          nb = lC + (cb2 - lC - kC * (lb2 - lB));
          if (desat > 5e-4) {
            var keepChroma = 1 - desat;
            nr = lC + (nr - lC) * keepChroma;
            ng = lC + (ng - lC) * keepChroma;
            nb = lC + (nb - lC) * keepChroma;
          }
          var mx = Math.max(nr, Math.max(ng, nb));
          if (mx > 1) {
            var s1 = 1 / mx;
            nr *= s1;
            ng *= s1;
            nb *= s1;
          }
          var mn = Math.min(nr, Math.min(ng, nb));
          if (mn < 0) {
            var s2 = 1 - mn;
            nr = (nr - mn) / s2;
            ng = (ng - mn) / s2;
            nb = (nb - mn) / s2;
          }
        }
        var dd = [nr, ng, nb];
        despill(dd, lr2, lg2, lb2, sp, keepRatio);
        out[q] = clampI(roundInt(dd[0] * 255), 0, 255);
        out[q + 1] = clampI(roundInt(dd[1] * 255), 0, 255);
        out[q + 2] = clampI(roundInt(dd[2] * 255), 0, 255);
        out[q + 3] = 255;
      }
      if (p.advFeather > 0) {
        var radius = p.advFeather / 100 * Math.max(0.5, Math.min(w, h) * 0.02);
        featherAlpha(alpha, w, h, radius);
      }
      for (var t = 0; t < n; t++) {
        var a = clamp01(alpha[t]);
        var oq = t * 4;
        if (a <= 5e-4) {
          out[oq] = 0;
          out[oq + 1] = 0;
          out[oq + 2] = 0;
          out[oq + 3] = 0;
          continue;
        }
        out[oq + 3] = roundInt(a * 255);
      }
      return out;
    }
    function buildAutoPlate(frames, w, h, color) {
      var n = w * h;
      var bcR = color.r / 255, bcG = color.g / 255, bcB = color.b / 255;
      var m = mainChannel(bcR, bcG, bcB);
      var o1 = m === 0 ? 1 : 0;
      var o2 = m === 2 ? 1 : 2;
      var gGlobal = ch(bcR, bcG, bcB, m) - Math.max(ch(bcR, bcG, bcB, o1), ch(bcR, bcG, bcB, o2));
      var best = new Uint8ClampedArray(n * 4);
      var bestG = new Float32Array(n);
      var sumM = new Float32Array(n);
      var sqM = new Float32Array(n);
      var masked = new Uint8Array(n);
      var pr = new Float32Array(n), pg = new Float32Array(n), pb = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        bestG[i] = -1;
        sumM[i] = 0;
        sqM[i] = 0;
        masked[i] = 0;
      }
      var used = 0;
      for (var f = 0; f < frames.length; f++) {
        var fr = frames[f];
        if (!fr || fr.length !== n * 4) continue;
        used++;
        for (var p = 0; p < n; p++) {
          var o = p * 4;
          var cr = fr[o] / 255, cg = fr[o + 1] / 255, cb = fr[o + 2] / 255;
          var cm = ch(cr, cg, cb, m);
          var g = cm - Math.max(ch(cr, cg, cb, o1), ch(cr, cg, cb, o2));
          if (g > bestG[p]) {
            bestG[p] = g;
            best[o] = fr[o];
            best[o + 1] = fr[o + 1];
            best[o + 2] = fr[o + 2];
            best[o + 3] = 255;
          }
          sumM[p] = Math.fround(sumM[p] + cm);
          sqM[p] = Math.fround(sqM[p] + Math.fround(cm * cm));
        }
      }
      if (used === 0) return null;
      var floor = gGlobal * 0.3;
      var known = 0;
      for (var q = 0; q < n; q++) {
        var mean = Math.fround(sumM[q] / used);
        var varr = Math.max(0, Math.fround(Math.fround(sqM[q] / used) - Math.fround(mean * mean)));
        var sd = Math.fround(Math.sqrt(varr));
        if (bestG[q] < floor || sd > 0.02) {
          masked[q] = 1;
          var qo = q * 4;
          best[qo] = color.r;
          best[qo + 1] = color.g;
          best[qo + 2] = color.b;
          best[qo + 3] = 255;
        } else known++;
      }
      var repaired = 0;
      var nBad = n - known;
      if (nBad > 0 && known > 0) {
        var ar = 0, ag = 0, ab = 0;
        for (var r1 = 0; r1 < n; r1++) {
          if (masked[r1]) continue;
          ar += best[r1 * 4];
          ag += best[r1 * 4 + 1];
          ab += best[r1 * 4 + 2];
        }
        var initR = ar / known / 255, initG = ag / known / 255, initB = ab / known / 255;
        for (var r2 = 0; r2 < n; r2++) {
          if (masked[r2]) {
            pr[r2] = initR;
            pg[r2] = initG;
            pb[r2] = initB;
          } else {
            pr[r2] = best[r2 * 4] / 255;
            pg[r2] = best[r2 * 4 + 1] / 255;
            pb[r2] = best[r2 * 4 + 2] / 255;
          }
        }
        for (var it = 0; it < 300; it++) {
          var maxd = 0;
          for (var y = 0; y < h; y++) {
            var row = y * w;
            var up = (y > 0 ? y - 1 : y) * w;
            var dn = (y < h - 1 ? y + 1 : y) * w;
            for (var x = 0; x < w; x++) {
              var idx = row + x;
              if (masked[idx] === 0) continue;
              var lf = x > 0 ? x - 1 : x;
              var rt = x < w - 1 ? x + 1 : x;
              var s1 = pr[up + lf];
              s1 = Math.fround(s1 + pr[up + x]);
              s1 = Math.fround(s1 + pr[up + rt]);
              s1 = Math.fround(s1 + pr[row + lf]);
              s1 = Math.fround(s1 + pr[row + rt]);
              s1 = Math.fround(s1 + pr[dn + lf]);
              s1 = Math.fround(s1 + pr[dn + x]);
              s1 = Math.fround(s1 + pr[dn + rt]);
              var nr = Math.fround(s1 * 0.125);
              var s2 = pg[up + lf];
              s2 = Math.fround(s2 + pg[up + x]);
              s2 = Math.fround(s2 + pg[up + rt]);
              s2 = Math.fround(s2 + pg[row + lf]);
              s2 = Math.fround(s2 + pg[row + rt]);
              s2 = Math.fround(s2 + pg[dn + lf]);
              s2 = Math.fround(s2 + pg[dn + x]);
              s2 = Math.fround(s2 + pg[dn + rt]);
              var ng = Math.fround(s2 * 0.125);
              var s3 = pb[up + lf];
              s3 = Math.fround(s3 + pb[up + x]);
              s3 = Math.fround(s3 + pb[up + rt]);
              s3 = Math.fround(s3 + pb[row + lf]);
              s3 = Math.fround(s3 + pb[row + rt]);
              s3 = Math.fround(s3 + pb[dn + lf]);
              s3 = Math.fround(s3 + pb[dn + x]);
              s3 = Math.fround(s3 + pb[dn + rt]);
              var nb = Math.fround(s3 * 0.125);
              var d = Math.fround(Math.fround(Math.abs(Math.fround(nr - pr[idx])) + Math.abs(Math.fround(ng - pg[idx]))) + Math.abs(Math.fround(nb - pb[idx])));
              pr[idx] = nr;
              pg[idx] = ng;
              pb[idx] = nb;
              if (d > maxd) maxd = d;
            }
          }
          if (maxd < 3e-3) break;
        }
        for (var r3 = 0; r3 < n; r3++) {
          if (masked[r3] === 0) continue;
          var ro = r3 * 4;
          best[ro] = clampI(roundInt(pr[r3] * 255), 0, 255);
          best[ro + 1] = clampI(roundInt(pg[r3] * 255), 0, 255);
          best[ro + 2] = clampI(roundInt(pb[r3] * 255), 0, 255);
          best[ro + 3] = 255;
        }
        repaired = nBad;
      }
      var smooth = new Uint8ClampedArray(n * 4);
      for (var pass = 0; pass < 2; pass++) {
        var src = pass === 0 ? best : smooth;
        var dst = pass === 0 ? smooth : best;
        for (var sy = 0; sy < h; sy++) {
          var y0 = Math.max(0, sy - 1), y1 = Math.min(h - 1, sy + 1);
          for (var sx = 0; sx < w; sx++) {
            var x0 = Math.max(0, sx - 1), x1 = Math.min(w - 1, sx + 1);
            var sr = 0, sg2 = 0, sb = 0, cnt = 0;
            for (var yy = y0; yy <= y1; yy++) {
              var row2 = yy * w;
              for (var xx = x0; xx <= x1; xx++) {
                var so = (row2 + xx) * 4;
                sr += src[so];
                sg2 += src[so + 1];
                sb += src[so + 2];
                cnt++;
              }
            }
            var do2 = (sy * w + sx) * 4;
            dst[do2] = sr / cnt | 0;
            dst[do2 + 1] = sg2 / cnt | 0;
            dst[do2 + 2] = sb / cnt | 0;
            dst[do2 + 3] = 255;
          }
        }
      }
      return { plate: best, known, repaired };
    }
    function effectivePixels(rgba, w, h, p) {
      if (!p || !p.enabled) return rgba;
      if (p.mode === "classic") {
        return applyChromaKey(rgba, w, h, {
          color: p.color,
          intensity: p.intensity,
          feather: p.classicFeather,
          cleanup: p.cleanup
        });
      }
      if (p.greenToAlpha > 0.01) return applyTwoStep(rgba, w, h, p);
      return applyAdvanced(rgba, w, h, p);
    }
    root.SheetKey = {
      effectivePixels,
      applyChromaKey,
      applyAdvanced,
      applyTwoStep,
      buildAutoPlate,
      featherAlpha
    };
  })(typeof window !== "undefined" ? window : globalThis);
  return window.SheetKey;
}
function spriteWatermarkDetect() {
  "use strict";
  const WM = {
    /* —— 严格判据（= 旧实现里散落的字面量，动它等于改老行为）—— */
    BLOCK_SIZE: 16,
    BLOCK_MIN_PIXELS: 8,
    DILATE: 2,
    BODY_OVERLAP_MAX: 0.4,
    /* —— 置信度公式：三项加权，权重和为 1 —— */
    STABILITY_WEIGHT: 0.5,
    CONTRAST_WEIGHT: 0.3,
    SIZE_WEIGHT: 0.2,
    /* 尺寸子分的两项权重（和为 1） */
    SIZE_AREA_WEIGHT: 0.6,
    SIZE_FLAT_WEIGHT: 0.4,
    CONTRAST_SATURATION: 32,
    MAX_BADGE_AREA_RATIO: 0.1,
    ASPECT_FULL_SCORE: 3,
    HIGH_CONFIDENCE: 0.8,
    /* —— 四角兜底 —— */
    CORNER_SEARCH_PX: 120,
    CORNER_MIN_PX: 40,
    CORNER_CONTRAST: 8,
    CORNER_MIN_PIXELS: 60,
    CORNER_MIN_WIDTH: 12,
    CORNER_MIN_HEIGHT: 8,
    CORNER_MAX_SIZE: 120,
    CORNER_BODY_OVERLAP_MAX: 0.3,
    CORNER_CONFIDENCE_CAP: 0.6,
    /* —— 噪声地板 —— */
    NOISE_PIXELS: 16
  };
  const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  const round3 = (v) => Math.round(v * 1e3) / 1e3;
  const median = (arr) => {
    const s = arr.slice().sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
  };
  function stableMask(imgs, thr, tol) {
    const total = imgs[0].width * imgs[0].height;
    const ref = imgs[0].data;
    const stable = new Uint8Array(total);
    for (let p = 0, q = 0; p < total; p++, q += 4) {
      let ok = true;
      for (let k = 0; k < imgs.length; k++) {
        const d = imgs[k].data;
        if (d[q + 3] <= thr) {
          ok = false;
          break;
        }
        if (k > 0 && (Math.abs(d[q] - ref[q]) > tol || Math.abs(d[q + 1] - ref[q + 1]) > tol || Math.abs(d[q + 2] - ref[q + 2]) > tol)) {
          ok = false;
          break;
        }
      }
      if (ok) stable[p] = 1;
    }
    return stable;
  }
  function stabilityOfRect(imgs, rect, thr, tol) {
    const w = imgs[0].width;
    const ref = imgs[0].data;
    const area = Math.max(1, rect.w * rect.h);
    let conf = 1;
    for (let k = 0; k < imgs.length; k++) {
      const d = imgs[k].data;
      let good = 0;
      for (let y = rect.y; y < rect.y + rect.h; y++) {
        for (let x = rect.x; x < rect.x + rect.w; x++) {
          const q = (y * w + x) * 4;
          if (d[q + 3] <= thr) continue;
          if (Math.abs(d[q] - ref[q]) > tol || Math.abs(d[q + 1] - ref[q + 1]) > tol || Math.abs(d[q + 2] - ref[q + 2]) > tol)
            continue;
          good++;
        }
      }
      conf = Math.min(conf, good / area);
    }
    return conf;
  }
  function regionComponents(ctx, bounds, P) {
    const w = ctx.w;
    const x0 = bounds.x0;
    const y0 = bounds.y0;
    const rw = bounds.x1 - x0 + 1;
    const rh = bounds.y1 - y0 + 1;
    const BLK = P.blockSize;
    const bw = Math.ceil(rw / BLK);
    const bh = Math.ceil(rh / BLK);
    const blkR = new Int16Array(bw * bh);
    const blkG = new Int16Array(bw * bh);
    const blkB = new Int16Array(bw * bh);
    const hasBlk = new Uint8Array(bw * bh);
    const ref = ctx.imgs[0].data;
    for (let by = 0; by < bh; by++) {
      for (let bx = 0; bx < bw; bx++) {
        const rs = [];
        const gs = [];
        const bs = [];
        const xEnd = Math.min(rw, (bx + 1) * BLK);
        const yEnd = Math.min(rh, (by + 1) * BLK);
        for (let y = by * BLK; y < yEnd; y++) {
          for (let x = bx * BLK; x < xEnd; x++) {
            const gp = (y0 + y) * w + (x0 + x);
            if (!ctx.stable[gp]) continue;
            const q = gp * 4;
            rs.push(ref[q]);
            gs.push(ref[q + 1]);
            bs.push(ref[q + 2]);
          }
        }
        if (rs.length < P.blockMinPixels) continue;
        const bi = by * bw + bx;
        blkR[bi] = median(rs);
        blkG[bi] = median(gs);
        blkB[bi] = median(bs);
        hasBlk[bi] = 1;
      }
    }
    const cand = new Uint8Array(rw * rh);
    const dev = new Float32Array(rw * rh);
    let candTotal = 0;
    for (let y = 0; y < rh; y++) {
      const byRow = y / BLK | 0;
      for (let x = 0; x < rw; x++) {
        const gp = (y0 + y) * w + (x0 + x);
        if (!ctx.stable[gp]) continue;
        const bi = byRow * bw + (x / BLK | 0);
        if (!hasBlk[bi]) continue;
        const q = gp * 4;
        const dmax = Math.max(
          Math.abs(ref[q] - blkR[bi]),
          Math.abs(ref[q + 1] - blkG[bi]),
          Math.abs(ref[q + 2] - blkB[bi])
        );
        if (dmax >= P.contrast) {
          const li = y * rw + x;
          cand[li] = 1;
          dev[li] = dmax;
          candTotal++;
        }
      }
    }
    const DIL = P.dilate;
    const dil = new Uint8Array(rw * rh);
    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        if (!cand[y * rw + x]) continue;
        const yA = Math.max(0, y - DIL);
        const yB = Math.min(rh - 1, y + DIL);
        const xA = Math.max(0, x - DIL);
        const xB = Math.min(rw - 1, x + DIL);
        for (let yy = yA; yy <= yB; yy++) for (let xx = xA; xx <= xB; xx++) dil[yy * rw + xx] = 1;
      }
    }
    const seen = new Uint8Array(rw * rh);
    const stack = new Int32Array(rw * rh);
    const comps = [];
    for (let p = 0; p < rw * rh; p++) {
      if (!dil[p] || seen[p]) continue;
      let sp = 0;
      stack[sp++] = p;
      seen[p] = 1;
      let lx0 = -1;
      let ly0 = -1;
      let lx1 = -1;
      let ly1 = -1;
      let candPixels = 0;
      let devSum = 0;
      while (sp > 0) {
        const q = stack[--sp];
        const lx = q % rw;
        const ly = (q - lx) / rw;
        if (cand[q]) {
          candPixels++;
          devSum += dev[q];
          if (lx0 < 0 || lx < lx0) lx0 = lx;
          if (lx > lx1) lx1 = lx;
          if (ly0 < 0 || ly < ly0) ly0 = ly;
          if (ly > ly1) ly1 = ly;
        }
        for (let dy = -1; dy <= 1; dy++) {
          const yy = ly + dy;
          if (yy < 0 || yy >= rh) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = lx + dx;
            if (xx < 0 || xx >= rw) continue;
            const r2 = yy * rw + xx;
            if (!dil[r2] || seen[r2]) continue;
            seen[r2] = 1;
            stack[sp++] = r2;
          }
        }
      }
      if (candPixels <= 0) continue;
      comps.push({
        x: x0 + lx0,
        y: y0 + ly0,
        w: lx1 - lx0 + 1,
        h: ly1 - ly0 + 1,
        candPixels,
        meanDev: devSum / candPixels
      });
    }
    return { comps, candTotal };
  }
  function cornerOf(rect, w, h) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    return (cy < h / 2 ? "t" : "b") + (cx < w / 2 ? "l" : "r");
  }
  function overlapRatio(rect, body) {
    if (!body) return 0;
    const ox = Math.max(0, Math.min(rect.x + rect.w, body.x1) - Math.max(rect.x, body.x0));
    const oy = Math.max(0, Math.min(rect.y + rect.h, body.y1) - Math.max(rect.y, body.y0));
    return ox * oy / Math.max(1, rect.w * rect.h);
  }
  function contrastScore(meanDev, threshold) {
    return clamp01((meanDev - threshold) / WM.CONTRAST_SATURATION);
  }
  function sizeScore(rect, frameW, frameH) {
    const areaRatio = rect.w * rect.h / Math.max(1, frameW * frameH);
    const notTooBig = clamp01(1 - areaRatio / WM.MAX_BADGE_AREA_RATIO);
    const flat = clamp01((rect.w / Math.max(1, rect.h) - 1) / (WM.ASPECT_FULL_SCORE - 1));
    return clamp01(WM.SIZE_AREA_WEIGHT * notTooBig + WM.SIZE_FLAT_WEIGHT * flat);
  }
  function compositeConfidence(stability, contrast, size) {
    return clamp01(WM.STABILITY_WEIGHT * stability + WM.CONTRAST_WEIGHT * contrast + WM.SIZE_WEIGHT * size);
  }
  function makeCandidate(rect, corner, source, confidence, scores, reasons) {
    return {
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      corner,
      confidence: round3(confidence),
      candidatePixels: rect.candPixels,
      source,
      tier: confidence >= WM.HIGH_CONFIDENCE ? "high" : "low",
      selected: false,
      scores: {
        stability: round3(scores.stability),
        contrast: round3(scores.contrast),
        size: round3(scores.size)
      },
      reasons
    };
  }
  function sortCandidates(list) {
    return list.sort((a, b) => b.confidence - a.confidence || b.candidatePixels - a.candidatePixels);
  }
  function strictPass(ctx, body, P) {
    const w = ctx.w;
    const h = ctx.h;
    const found = regionComponents(
      ctx,
      { x0: 0, y0: 0, x1: w - 1, y1: h - 1 },
      { blockSize: P.blockSize, blockMinPixels: P.blockMinPixels, dilate: P.dilate, contrast: P.contrast }
    );
    const winners = {};
    const rejected = [];
    let compCount = 0;
    let droppedNoise = 0;
    for (const comp of found.comps) {
      compCount++;
      const corner = cornerOf(comp, w, h);
      if (comp.candPixels < WM.NOISE_PIXELS) {
        droppedNoise++;
        continue;
      }
      let reason = "";
      if (comp.candPixels < P.minPixels) {
        reason = "\u5019\u9009\u50CF\u7D20 " + comp.candPixels + " < minPixels " + P.minPixels + "\uFF08\u592A\u5C0F\uFF0C\u591A\u534A\u662F\u566A\u58F0\uFF09";
      } else if (comp.w < P.minWidth || comp.h < P.minHeight) {
        reason = "\u5C3A\u5BF8 " + comp.w + "\xD7" + comp.h + " \u5C0F\u4E8E min " + P.minWidth + "\xD7" + P.minHeight;
      } else if (comp.w / comp.h < 1) {
        reason = "\u5BBD\u9AD8\u6BD4 " + round3(comp.w / comp.h) + " < 1\uFF1A\u7EC6\u957F\u7AD6\u6761\u66F4\u50CF\u80CC\u666F\u8FB9\u7F18/\u4E3B\u4F53\u8F6E\u5ED3\uFF0C\u4E0D\u50CF\u89D2\u6807";
      } else {
        const ov = overlapRatio(comp, body);
        if (ov > P.bodyOverlapMax) {
          reason = "\u4E0E\u4E3B\u4F53 bbox \u91CD\u53E0 " + Math.round(ov * 100) + "% > " + Math.round(P.bodyOverlapMax * 100) + "%\uFF08\u662F\u89D2\u8272\u7684\u4E00\u90E8\u5206\uFF0C\u4E0D\u662F\u89D2\u6807\uFF09";
        }
      }
      if (reason) {
        rejected.push({ comp, corner, reason });
        continue;
      }
      const cur = winners[corner];
      if (!cur) {
        winners[corner] = comp;
      } else if (comp.candPixels > cur.candPixels) {
        rejected.push({
          comp: cur,
          corner,
          reason: "\u540C\u89D2\uFF08" + corner + "\uFF09\u5DF2\u6709\u66F4\u5927\u7684\u5757\uFF08" + comp.candPixels + " > " + cur.candPixels + " \u50CF\u7D20\uFF09"
        });
        winners[corner] = comp;
      } else {
        rejected.push({
          comp,
          corner,
          reason: "\u540C\u89D2\uFF08" + corner + "\uFF09\u5DF2\u6709\u66F4\u5927\u7684\u5757\uFF08" + cur.candPixels + " >= " + comp.candPixels + " \u50CF\u7D20\uFF09"
        });
      }
    }
    const winnersList = [];
    for (const key of Object.keys(winners)) {
      const comp = winners[key];
      const stability = stabilityOfRect(ctx.imgs, comp, ctx.thr, ctx.tol);
      const cand = makeCandidate(
        comp,
        key,
        "strict",
        stability,
        {
          stability,
          contrast: contrastScore(comp.meanDev, P.contrast),
          size: sizeScore(comp, w, h)
        },
        [
          "\u8DE8\u5E27\u7A33\u5B9A " + Math.round(stability * 100) + "%\uFF08" + ctx.imgs.length + " \u5E27\u53D6\u6700\u5C0F\u503C\uFF09",
          "\u4E0E\u90BB\u57DF\u5757\u4E2D\u4F4D\u8272\u7684\u5E73\u5747\u5DEE " + round3(comp.meanDev) + " \u2265 contrast " + P.contrast,
          "\u5C3A\u5BF8 " + comp.w + "\xD7" + comp.h + "\uFF0C\u5360\u5E27\u9762\u79EF " + round3(comp.w * comp.h * 100 / (w * h)) + "%",
          body ? "\u4E0E\u4E3B\u4F53 bbox \u91CD\u53E0 " + Math.round(overlapRatio(comp, body) * 100) + "%\uFF08<= " + Math.round(P.bodyOverlapMax * 100) + "%\uFF09" : "\u6CA1\u6709\u62A0\u56FE\u7ED3\u679C\uFF0C\u672A\u505A\u4E3B\u4F53\u6392\u9664"
        ]
      );
      winnersList.push(cand);
    }
    sortCandidates(winnersList);
    const picked = winnersList.slice(0, P.maxRects);
    for (const cand of picked) cand.selected = true;
    for (let i = P.maxRects; i < winnersList.length; i++) {
      winnersList[i].rejectedReason = "\u6309\u7F6E\u4FE1\u5EA6\u6392\u8FDB\u5019\u9009\u4F46\u8D85\u51FA maxRects=" + P.maxRects + "\uFF0C\u672A\u81EA\u52A8\u9009\u4E2D\uFF08\u53EF\u663E\u5F0F\u7ED9 maskRect\uFF09";
    }
    const extras = [];
    for (const row of rejected) {
      const stability = stabilityOfRect(ctx.imgs, row.comp, ctx.thr, ctx.tol);
      const cand = makeCandidate(
        row.comp,
        row.corner,
        "strict",
        stability,
        {
          stability,
          contrast: contrastScore(row.comp.meanDev, P.contrast),
          size: sizeScore(row.comp, w, h)
        },
        ["\u4E0E\u90BB\u57DF\u5757\u4E2D\u4F4D\u8272\u7684\u5E73\u5747\u5DEE " + round3(row.comp.meanDev) + "\uFF08>= contrast " + P.contrast + "\uFF09"]
      );
      cand.rejectedReason = row.reason;
      extras.push(cand);
    }
    return {
      candidates: winnersList.concat(extras),
      picked,
      high: picked.filter((c) => c.confidence >= WM.HIGH_CONFIDENCE),
      compCount,
      candTotal: found.candTotal,
      droppedNoise
    };
  }
  function cornerPass(ctx, body) {
    const w = ctx.w;
    const h = ctx.h;
    const side = Math.min(WM.CORNER_SEARCH_PX, w, h);
    const warnings = [];
    if (side < WM.CORNER_MIN_PX) {
      warnings.push(
        "\u56DB\u89D2\u515C\u5E95\u8DF3\u8FC7\uFF1A\u5E27\u53EA\u6709 " + w + "\xD7" + h + "\uFF0C\u89D2\u90E8\u65B9\u6846\u4E0D\u8DB3 " + WM.CORNER_MIN_PX + "px\uFF08\u65E0\u53EF\u626B\u533A\u57DF\uFF09"
      );
      return { candidates: [], selected: null, warnings, compCount: 0, candTotal: 0, droppedNoise: 0 };
    }
    const corners = [
      { id: "tl", x0: 0, y0: 0 },
      { id: "tr", x0: w - side, y0: 0 },
      { id: "bl", x0: 0, y0: h - side },
      { id: "br", x0: w - side, y0: h - side }
    ];
    const candidates = [];
    const eligible = [];
    const bodyRejected = [];
    let compCount = 0;
    let candTotal = 0;
    let droppedNoise = 0;
    for (const cn of corners) {
      const found = regionComponents(
        ctx,
        { x0: cn.x0, y0: cn.y0, x1: cn.x0 + side - 1, y1: cn.y0 + side - 1 },
        {
          blockSize: WM.BLOCK_SIZE,
          blockMinPixels: WM.BLOCK_MIN_PIXELS,
          dilate: WM.DILATE,
          contrast: WM.CORNER_CONTRAST
        }
      );
      compCount += found.comps.length;
      candTotal += found.candTotal;
      for (const comp of found.comps) {
        if (comp.candPixels < WM.NOISE_PIXELS) {
          droppedNoise++;
          continue;
        }
        const stability = stabilityOfRect(ctx.imgs, comp, ctx.thr, ctx.tol);
        const contrast = contrastScore(comp.meanDev, WM.CORNER_CONTRAST);
        const size = sizeScore(comp, w, h);
        const raw = compositeConfidence(stability, contrast, size);
        const confidence = Math.min(raw, WM.CORNER_CONFIDENCE_CAP);
        const cand = makeCandidate(
          comp,
          cn.id,
          "corner",
          confidence,
          { stability, contrast, size },
          [
            "\u8DE8\u5E27\u7A33\u5B9A " + Math.round(stability * 100) + "%\uFF08" + ctx.imgs.length + " \u5E27\u53D6\u6700\u5C0F\u503C\uFF09",
            "\u4E0E\u90BB\u57DF\u5757\u4E2D\u4F4D\u8272\u7684\u5E73\u5747\u5DEE " + round3(comp.meanDev) + " >= \u515C\u5E95\u9608\u503C " + WM.CORNER_CONTRAST,
            "\u5C3A\u5BF8 " + comp.w + "\xD7" + comp.h + "\uFF08\u89D2\u90E8\u65B9\u6846 " + side + "px\uFF09",
            "\u7EFC\u5408\u5206 " + round3(raw) + "\uFF0C\u5C01\u9876 " + WM.CORNER_CONFIDENCE_CAP
          ]
        );
        let reason = "";
        if (comp.candPixels < WM.CORNER_MIN_PIXELS) {
          reason = "\u5019\u9009\u50CF\u7D20 " + comp.candPixels + " < " + WM.CORNER_MIN_PIXELS + "\uFF08\u515C\u5E95\u4E0B\u9650\uFF09";
        } else if (comp.w < WM.CORNER_MIN_WIDTH || comp.h < WM.CORNER_MIN_HEIGHT) {
          reason = "\u5C3A\u5BF8 " + comp.w + "\xD7" + comp.h + " \u5C0F\u4E8E\u515C\u5E95\u4E0B\u9650 " + WM.CORNER_MIN_WIDTH + "\xD7" + WM.CORNER_MIN_HEIGHT;
        } else if (comp.w > WM.CORNER_MAX_SIZE || comp.h > WM.CORNER_MAX_SIZE) {
          reason = "\u5C3A\u5BF8 " + comp.w + "\xD7" + comp.h + " \u8D85\u51FA\u89D2\u90E8\u65B9\u6846 " + WM.CORNER_MAX_SIZE + "px\uFF08\u4E0D\u662F\u89D2\u6807\uFF09";
        } else {
          const ov = overlapRatio(comp, body);
          if (ov > WM.CORNER_BODY_OVERLAP_MAX) {
            reason = "\u4E0E\u4E3B\u4F53 bbox \u91CD\u53E0 " + Math.round(ov * 100) + "% > " + Math.round(WM.CORNER_BODY_OVERLAP_MAX * 100) + "%\uFF08\u4F1A\u5403\u6389\u89D2\u8272\uFF0C\u653E\u5F03\uFF09";
            bodyRejected.push({ corner: cn.id, ratio: ov });
          }
        }
        if (reason) cand.rejectedReason = reason;
        else eligible.push(cand);
        candidates.push(cand);
      }
    }
    sortCandidates(eligible);
    const best = eligible.length ? eligible[0] : null;
    if (best) {
      best.selected = true;
      for (let i = 1; i < eligible.length; i++) {
        eligible[i].rejectedReason = "\u56DB\u89D2\u515C\u5E95\u672C\u6B21\u53EA\u9009\u4E2D\u7F6E\u4FE1\u5EA6\u6700\u9AD8\u7684\u4E00\u5757\uFF08" + best.corner + "\uFF0C" + best.confidence + "\uFF09";
      }
      warnings.push(
        "\u4F4E\u7F6E\u4FE1\u5EA6\u515C\u5E95\uFF08\u56DB\u89D2\u626B\u63CF\u547D\u4E2D " + best.corner + "\uFF0Cconfidence " + best.confidence + " < " + WM.HIGH_CONFIDENCE + "\uFF09\uFF1A\u8BF7\u4EBA\u5DE5\u786E\u8BA4 maskRect \u662F\u5426\u5403\u6389\u4E86\u89D2\u8272"
      );
    } else if (bodyRejected.length) {
      warnings.push(
        "\u56DB\u89D2\u515C\u5E95\u653E\u5F03\uFF1A" + bodyRejected[0].corner + " \u7684\u5019\u9009\u4E0E\u4E3B\u4F53 bbox \u91CD\u53E0 " + Math.round(bodyRejected[0].ratio * 100) + "% > " + Math.round(WM.CORNER_BODY_OVERLAP_MAX * 100) + "%\uFF08\u5403\u89D2\u8272\u6BD4\u7559\u6C34\u5370\u66F4\u96BE\u4FEE\uFF0C\u9700\u8981\u65F6\u8BF7\u663E\u5F0F\u7ED9 maskRect\uFF09"
      );
    } else {
      warnings.push(
        "\u56DB\u89D2\u515C\u5E95\u672A\u547D\u4E2D\uFF1A\u56DB\u89D2 " + WM.CORNER_MIN_PX + "~" + WM.CORNER_SEARCH_PX + "px \u65B9\u6846\u5185\u6CA1\u6709\u300C\u8DE8\u5E27\u7A33\u5B9A + \u4E0E\u90BB\u57DF\u6709\u5BF9\u6BD4\u300D\u7684\u5757\uFF08\u9700\u8981\u65F6\u8BF7\u663E\u5F0F\u7ED9 maskRect\uFF09"
      );
    }
    return {
      candidates,
      selected: best,
      warnings,
      compCount,
      candTotal,
      droppedNoise
    };
  }
  function detect(imgs, body, params) {
    const p = params || {};
    if (!imgs || !imgs.length) return { ok: false, error: "\u6CA1\u6709\u5E27" };
    const w = imgs[0].width;
    const h = imgs[0].height;
    for (let k = 1; k < imgs.length; k++) {
      if (imgs[k].width !== w || imgs[k].height !== h) {
        return {
          ok: false,
          error: "\u91C7\u6837\u5E27\u5C3A\u5BF8\u4E0D\u4E00\u81F4\uFF08" + w + "\xD7" + h + " vs " + imgs[k].width + "\xD7" + imgs[k].height + "\uFF09"
        };
      }
    }
    const ctx = { w, h, imgs, thr: p.alphaThreshold | 0, tol: Math.max(0, Math.round(p.colorTolerance || 0)) };
    ctx.stable = stableMask(imgs, ctx.thr, ctx.tol);
    const mode = p.mode === "corner" ? "corner" : "auto";
    let strict = { candidates: [], picked: [], high: [], compCount: 0, candTotal: 0, droppedNoise: 0 };
    if (mode === "auto") {
      strict = strictPass(ctx, body, {
        blockSize: WM.BLOCK_SIZE,
        blockMinPixels: WM.BLOCK_MIN_PIXELS,
        dilate: WM.DILATE,
        contrast: p.contrast,
        minPixels: p.minPixels,
        minWidth: p.minWidth,
        minHeight: p.minHeight,
        maxRects: p.maxRects,
        bodyOverlapMax: WM.BODY_OVERLAP_MAX
      });
    }
    const corner = mode === "corner" || strict.high.length === 0 ? cornerPass(ctx, body) : { candidates: [], selected: null, warnings: [], compCount: 0, candTotal: 0, droppedNoise: 0 };
    const all = sortCandidates(strict.candidates.concat(corner.candidates));
    const selected = all.filter((c) => c.selected);
    let path = "none";
    if (selected.length) {
      if (selected[0].source === "strict") path = "strict";
      else path = mode === "corner" ? "corner" : "corner-fallback";
    }
    return {
      ok: true,
      mode,
      path,
      rects: all,
      selectedCount: selected.length,
      highConfidence: strict.high.length,
      components: strict.compCount + corner.compCount,
      candidatePixels: strict.candTotal + corner.candTotal,
      droppedNoise: strict.droppedNoise + corner.droppedNoise,
      warnings: corner.warnings,
      note: selected.length ? "" : "\u672A\u547D\u4E2D\uFF1A\u6CA1\u6709\u627E\u5230\u300C\u8DE8\u5E27\u989C\u8272\u7A33\u5B9A + \u76F8\u5BF9\u5C40\u90E8\u80CC\u666F\u6709\u5BF9\u6BD4 + \u5C3A\u5BF8\u50CF\u4E2A\u89D2\u6807 + \u4E0D\u5728\u4E3B\u4F53 bbox \u5185\u300D\u7684\u89D2\u843D\u8FDE\u901A\u5757"
    };
  }
  return {
    constants: WM,
    detect,
    stableMask,
    stabilityOfRect,
    regionComponents,
    contrastScore,
    sizeScore,
    compositeConfidence,
    overlapRatio
  };
}
export {
  autocorrelation,
  closureOf,
  featureConfidence,
  fitFeatureFrame,
  fitSilhouetteFrame,
  htmlSHA256,
  keyModule,
  matchTemplate,
  pickPeriod,
  silhouetteConfidence,
  transferAnchor,
  spriteWatermarkDetect as watermarkModule
};
