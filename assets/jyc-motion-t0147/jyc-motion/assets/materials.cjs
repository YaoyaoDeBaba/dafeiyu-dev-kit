// Source-space coordinates. Crop, bands and protection rectangles are half-open.
// screen.mode = "alpha" uses a clean RGBA plate. For green, use row bands or screen.rgb.
function createMaterial(profile, W, H, make, ctx) {
  const {screen, key, spill, fire, colors, protected: zones = {}} = profile;
  const [left, top, right, bottom] = profile.crop || [0, 0, W, H];
  if (![left, top, right, bottom].every(Number.isInteger) ||
      left < 0 || top < 0 || right > W || bottom > H || right <= left || bottom <= top)
    throw new Error('Invalid material crop for ' + W + 'x' + H);
  const clean = screen.mode === 'alpha';
  if (!clean && (screen.mode !== 'green' || (!screen.rgb && !screen.bands?.length)))
    throw new Error('Expected alpha or green screen with rgb or sampling bands');
  const stats = {
    sources: 0, cuts: 0, paints: 0, under: 0, dustRemoved: 0, inkPreserved: 0,
    despilled: 0, warm: 0, locked: 0, ink: 0, skin: 0, gold: 0,
    blockedByPermit: 0, blockedByMaterial: 0
  };
  const cache = new WeakMap(), locks = new WeakMap();
  const sat = v => Math.max(0, Math.min(1, v));
  const smooth = v => { v = sat(v); return v ** 2 * (3 - 2 * v); };

  // One prepass per immutable donor. A zero halo keeps the 3x3 neighborhood
  // inside the image even when a new crop runs to the edge of the source.
  function keyImage(img) {
    if (cache.has(img)) return cache.get(img);
    if (img.width !== W || img.height !== H) throw new Error('Material source dimensions mismatch');
    stats.sources++;
    const p = img.data;
    if (clean) { cache.set(img, {data: p}); return cache.get(img); }
    const data = new Uint8ClampedArray(p.length);
    const flame = fire && new Uint8ClampedArray(p.length);
    const stride = W + 2, a = new Float32Array(stride * (H + 2)), bg = new Float32Array(H);
    for (let y = Math.max(0, top - 1); y < Math.min(H, bottom + 1); y++) {
      if (screen.rgb) bg[y] = screen.rgb[1];
      else {
        let sum = 0, n = 0;
        for (const [begin, end] of screen.bands) {
          if (begin < 0 || end > W || end <= begin) throw new Error('Invalid screen band');
          for (let x = begin; x < end; x++) sum += p[4 * (W * y + x) + 1];
          n += end - begin;
        }
        bg[y] = sum / n;
      }
      for (let x = Math.max(0, left - 1); x < Math.min(W, right + 1); x++) {
        const i = stride * (y + 1) + x + 1, k = 4 * (W * y + x);
        const r = p[k], g = p[k + 1], b = p[k + 2], d = g - Math.max(r, b);
        const dark = smooth((bg[y] - g - key.darkOffset) / Math.max(1, bg[y] - key.darkBase));
        const shadow = y > key.shadowBelow ? smooth((key.shadowHigh - d) / (key.shadowHigh - key.shadowLow)) : 1;
        a[i] = d <= key.greenLow ? 1 : Math.max(smooth((key.greenHigh - d) / (key.greenHigh - key.greenLow)), dark * shadow);
        if (fire && x > fire.afterX) {
          flame[k] = r; flame[k + 1] = g; flame[k + 2] = b;
          flame[k + 3] = 255 * sat(r > fire.redMin && g > fire.greenMin && d > fire.greenExcessMin
            ? (r - g + fire.redBias) / fire.redRange : (fire.greenBias - d) / fire.greenRange);
        }
      }
    }
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
      const i = stride * (y + 1) + x + 1, k = 4 * (W * y + x);
      const side = a[i - 1] + a[i + 1] + a[i - stride] + a[i + stride];
      let u = a[i];
      if (!u && !side) continue;
      const r = p[k], g = p[k + 1], b = p[k + 2], d = g - Math.max(r, b);
      if (u < 1 || side < key.fullSupport) {
        const corn = a[i - stride - 1] + a[i - stride + 1] + a[i + stride - 1] + a[i + stride + 1];
        if (side + corn < key.minSupport) { stats.dustRemoved++; continue; }
        if (d > key.greenLow || u < 1) u = key.centerWeight * u + (1 - key.centerWeight) * (2 * side + corn) / 12;
        if (u < key.minAlpha) continue;
      }
      // Supported near-black lines, including one-pixel tips, bypass despill.
      if (g <= key.inkGreenMax) {
        data[k] = r; data[k + 1] = g; data[k + 2] = b; data[k + 3] = 255;
        stats.inkPreserved++;
        continue;
      }
      if (u > key.solidAlpha) u = 1;
      if (d > key.greenLow)
        u = Math.min(u, 1 - Math.min(spill.maxAlphaLoss, (d - key.greenLow) / Math.max(1, bg[y] - spill.greenBase) * spill.strength));
      let R = r, G = g, B = b;
      if (d > key.greenLow || u < 1) {
        const m = Math.min(spill.maxMix, 1 - u), inv = 1 / (1 - m);
        const V = Math.max(0, Math.min(255, (g - m * bg[y]) * inv));
        const lim = Math.min(spill.chromaLimit, spill.chromaFloor + u * spill.chromaGain);
        R = Math.max(V - lim, Math.min(V + lim, (r - m * (screen.rgb?.[0] ?? bg[y] - screen.redDrop)) * inv));
        B = Math.max(V - lim, Math.min(V + lim, (b - m * (screen.rgb?.[2] ?? bg[y] - screen.blueDrop)) * inv));
        G = Math.min(V, Math.max(R, B) + spill.greenMargin);
        stats.despilled++;
      }
      data[k] = R; data[k + 1] = G; data[k + 2] = B; data[k + 3] = 255 * u;
    }
    cache.set(img, {data, flame});
    return cache.get(img);
  }

  // Classify the donor once, before any gradient can change its material.
  // Hue is in degrees (wrapped ranges allowed), saturation and lightness in [0,1].
  function matches(rule, p, k) {
    const r = p[k], g = p[k + 1], b = p[k + 2];
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 510;
    if (rule.l && (l < rule.l[0] || l > rule.l[1])) return false;
    const s = d ? d / (255 - Math.abs(hi + lo - 255)) : 0;
    if (rule.s && (s < rule.s[0] || s > rule.s[1])) return false;
    if (!rule.h) return true;
    const h = d ? (360 + 60 * (hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d)) % 360 : 0;
    const [a, z] = rule.h;
    return a <= z ? a <= h && h <= z : a <= h || h <= z;
  }
  function protection(layer, tag, p) {
    const {x, y, tile: {width: w, height: h}} = layer;
    const rules = [...(zones[layer.id] || []), ...(zones[tag] || [])];
    if (!rules.length) return null;
    const mask = new Uint8Array(w * h);
    for (const {rect = [x, y, x + w, y + h], materials} of rules) {
      const [l, t, r, b] = rect;
      for (let j = Math.max(t, y); j < Math.min(b, y + h); j++)
        for (let i = Math.max(l, x); i < Math.min(r, x + w); i++) {
          const n = (j - y) * w + i - x, k = (j * W + i) * 4;
          if (mask[n]) continue;
          if (materials) {
            if (!p[k + 3]) continue;
            const kind = materials.find(name => matches(colors[name], p, k));
            if (!kind) continue;
            stats[kind] = (stats[kind] || 0) + 1;
          }
          mask[n] = 1; stats.locked++;
        }
    }
    return mask;
  }

  function cut(desc, pixels, B, tag) {
    const [id, label, type, from, to, path] = desc;
    const keyed = keyImage(pixels), p = pixels.data, solid = profile.solidCoverage?.[id];
    const warm = !clean && profile.warmByTag?.[tag];
    const g = ctx(make(W, H));
    g.fill(new Path2D(path));
    const image = g.getImageData(0, 0, W, H), data = image.data;
    let x = W, y = H, r = -1, b = -1;
    for (let j = top; j < bottom; j++) for (let i = left; i < right; i++) {
      const k = 4 * (j * W + i);
      let cover = data[k + 3];
      if (!cover) continue;
      const u = keyed.flame && id === fire.part && i > fire.afterX ? keyed.flame : keyed.data;
      if (cover >= solid && u[k + 3] === 255) cover = 255;
      data[k + 3] = Math.round(cover * u[k + 3] / 255);
      if (warm && i >= warm.origin[0] && j >= warm.origin[1] && u[k + 3] < warm.alphaBelow && p[k + 1] > warm.greenAbove) {
        const red = p[k], green = p[k + 1], op = smooth((red - green + warm.redBias) / warm.redRange);
        const t = Math.min(1, (i - warm.origin[0]) / warm.fade[0]) * Math.min(1, (j - warm.origin[1]) / warm.fade[1]);
        const old = data[k + 3] / 255, add = cover * op / 255, a = (1 - t) * old + t * add;
        if (a <= warm.minAlpha) { data[k + 3] = 0; continue; }
        const s = (W * j + Math.max(warm.sampleMinX, i - warm.sampleLeft)) * 4;
        const hue = [Math.max(red, Math.min(warm.redCeiling, red + (1 - op) * warm.redGain)),
          Math.min(green, p[s + 1] + warm.greenGain), Math.min(p[k + 2], p[s + 2] + warm.blueGain)];
        for (let n = 0; n < 3; n++) data[k + n] = (u[k + n] * old * (1 - t) + hue[n] * add * t) / a;
        data[k + 3] = Math.round(255 * a);
        stats.warm++;
      } else {
        if (!data[k + 3]) continue;
        data[k] = u[k]; data[k + 1] = u[k + 1]; data[k + 2] = u[k + 2];
      }
      x = Math.min(x, i); y = Math.min(y, j); r = Math.max(r, i); b = Math.max(b, j);
    }
    if (r < x) throw new Error('Empty material cut ' + tag);
    const tile = make(r - x + 1, b - y + 1);
    ctx(tile).putImageData(image, -x, -y);
    const layer = {id, label, type, from, to, tile, x, y, B};
    locks.set(layer, {tag, mask: protection(layer, tag, p)});
    stats.cuts++;
    return layer;
  }

  function paint(layer, op, tag) {
    const lock = locks.get(layer);
    if (!lock || lock.tag !== tag) throw new Error('Unrecognized material layer ' + tag);
    if (!op.permit?.trim() || !op.path?.trim()) throw new Error('Missing writable path ' + tag);
    const {x, y, tile: {width: w, height: h}} = layer;
    const g = ctx(layer.tile), path = new Path2D(op.path);
    function raster(shape) {
      const m = ctx(make(w, h));
      m.translate(-x, -y); m.fill(shape);
      return m.getImageData(0, 0, w, h).data;
    }
    g.save();
    try {
      // Rasterize permission independently. Reject a pixel if even its fractional
      // coverage would be exceeded. Never double-multiply the approved path's AA.
      if (lock.mask || op.path !== op.permit) {
        const wanted = raster(path);
        const allowed = op.path === op.permit ? wanted : raster(new Path2D(op.permit));
        const writable = new Path2D();
        let denied = false;
        for (let j = 0; j < h; j++) {
          let begin = -1;
          for (let i = 0; i <= w; i++) {
            const n = j * w + i, k = 4 * n + 3;
            let ok = i < w && wanted[k] > 0;
            if (ok && wanted[k] > allowed[k]) { stats.blockedByPermit++; denied = true; ok = false; }
            if (ok && lock.mask?.[n]) { stats.blockedByMaterial++; denied = true; ok = false; }
            if (ok && begin < 0) begin = i;
            if (!ok && begin >= 0) { writable.rect(begin, j, i - begin, 1); begin = -1; }
          }
        }
        if (denied) g.clip(writable);
      }
      g.translate(-x, -y);
      g.globalCompositeOperation = op.under ? 'destination-over' : 'source-over';
      const gradient = g.createLinearGradient(...op.from, ...op.to);
      op.colors.forEach((color, i) => gradient.addColorStop(i / Math.max(1, op.colors.length - 1), color));
      g.fillStyle = op.colors.length === 1 ? op.colors[0] : gradient; g.fill(path);
      stats.paints++;
      if (op.under) stats.under++;
    } finally { g.restore(); }
  }

  function selfTest() {
    // A small synthetic source exercises the same cut and paint operations.
    // Separate factory instances leave the production counts untouched.
    const w = 11, h = 7, g = ctx(make(w, h)), src = g.createImageData(w, h);
    const index = (x, y) => 4 * (y * w + x);
    const put = (x, y, rgb) => src.data.set(rgb, index(x, y));
    function fill(rgb) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(x, y, rgb);
    }
    function pixel(layer, x, y) {
      g.clearRect(0, 0, w, h);
      g.drawImage(layer.tile, layer.x, layer.y);
      return Array.from(g.getImageData(x, y, 1, 1).data);
    }
    const matchesRGBA = (layer, x, y, rgba) => pixel(layer, x, y).every((v, i) => v === rgba[i]);
    const tag = '0:test', path = 'M0 0H11V7H0Z', desc = ['test', '', '', '', '', path];
    const base = {...profile, crop: [0, 0, w, h], fire: null, warmByTag: {}, protected: {}};
    const green = [77, 130, 60, 255], ink = [9, 15, 11, 255];
    const keyed = createMaterial({...base, screen: {mode: 'green', rgb: green}}, w, h, make, ctx);
    fill(green); put(1, 1, ink);
    for (let j = 2; j < 6; j++) put(5, j, ink);
    put(6, 4, [92, 100, 87, 255]);
    const line = keyed.cut(desc, src, {}, tag), edge = pixel(line, 6, 4);
    const checks = {
      spike: matchesRGBA(line, 5, 2, ink) && matchesRGBA(line, 5, 5, ink),
      singleton: pixel(line, 1, 1)[3] === 0 && keyed.stats.dustRemoved > 0,
      fringe: edge[3] > 0 && edge[3] < 255 && edge[1] <= Math.max(edge[0], edge[2]) + 3 && keyed.stats.despilled > 0
    };
    const cleanPlate = createMaterial({...base, screen: {mode: 'alpha'}, protected: {
      test: [{rect: [2, 2, 6, 3], materials: ['skin', 'gold', 'ink']}],
      [tag]: [{rect: [6, 2, 7, 3]}]
    }}, w, h, make, ctx);
    const gray = [113, 113, 113, 255], skin = [238, 174, 139, 255], gold = [224, 166, 49, 255];
    fill(gray); put(2, 2, skin); put(3, 2, gold); put(4, 2, ink); put(7, 2, [0, 0, 0, 0]);
    const layer = cleanPlate.cut(desc, src, {}, tag);
    const op = {path, permit: 'M1 0H10V7H1Z', colors: ['#ff0000', '#ff0000'], from: [0, 0], to: [w, 0]};
    cleanPlate.paint(layer, {...op, under: true}, tag);
    const red = [255, 0, 0, 255];
    checks.under = matchesRGBA(layer, 7, 2, red) && matchesRGBA(layer, 1, 2, gray);
    cleanPlate.paint(layer, op, tag);
    checks.permit = matchesRGBA(layer, 0, 2, gray) && matchesRGBA(layer, 10, 2, gray) && cleanPlate.stats.blockedByPermit > 0;
    checks.skin = matchesRGBA(layer, 2, 2, skin);
    checks.gold = matchesRGBA(layer, 3, 2, gold);
    checks.ink = matchesRGBA(layer, 4, 2, ink);
    checks.writable = matchesRGBA(layer, 5, 2, red);
    checks.protectedTag = matchesRGBA(layer, 6, 2, gray) && cleanPlate.stats.blockedByMaterial > 0;
    return {pass: Object.values(checks).every(Boolean), ...checks};
  }
  return {keyImage,cut, paint, stats, selfTest};
}

module.exports=createMaterial;
