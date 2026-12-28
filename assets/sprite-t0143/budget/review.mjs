// T-0186 | plugin-maintainer review only. Pure functions, no I/O or rendering.
// Call after the existing seal, dimensions, cell hash & alpha verification.
// Numbers supplied to this module are counts or zero-based IDs, never filenames.
function requireThat(ok, code) {
  if (!ok) throw Object.assign(new Error(code), {code})
}
const index = n => Number.isSafeInteger(n) && n >= 0
export const multipleOfSix = n => Number.isSafeInteger(n) && n >= 6 && n % 6 === 0

// Only opt in for a project character deliverable, before the old page uses
// min(selectedCount, capacity). Leave general-purpose sheets and page chunks alone.
export function checkCharacterGrid(selectedCount, cols, rows) {
  requireThat(multipleOfSix(selectedCount), 'FRAME_COUNT_6')
  requireThat(index(cols) && index(rows) && cols * rows === selectedCount, 'INCOMPLETE_GRID')
  return selectedCount
}

// Complete T0143 export only. Legacy pages are reconstructed before counting.
// Keep budget distinct from actual exposure count. Do not inspect input length as N.
export function reviewCard({meta, summary, plan, map, verification, budget, reason}) {
  const {frameCount:n, cols, rows} = meta
  requireThat(multipleOfSix(n), 'FRAME_COUNT_6')
  requireThat(cols === 6 && index(rows) && rows * cols === n, 'SIX_COL_GRID')
  requireThat(multipleOfSix(budget), 'BUDGET')
  const selection = plan?.selected
  requireThat(Array.isArray(map) && Array.isArray(selection?.source) &&
    [summary?.count, selection.count, selection.source.length, map.length,
      verification?.frames, verification?.gridRGBA, verification?.clearBorder].every(v => v === n), 'COUNT_MISMATCH')
  const seen = new Map(), repeats = []
  for (let g = 0; g < n; g++) {
    const row = map[g]
    requireThat(row?.output === g && row.col === g % 6 && row.row === Math.floor(g / 6), 'GRID_ORDER')
    requireThat(index(row.source) && row.source === selection.source[g] &&
      (!g || row.source > map[g-1].source), 'SOURCE_ORDER')
    requireThat(typeof row.rgba === 'string' && /^[a-f0-9]{64}$/i.test(row.rgba), 'CELL_HASH')
    const hash = row.rgba.toLowerCase()
    if (seen.has(hash)) repeats.push([seen.get(hash),g])
    else seen.set(hash,g)
  }
  const review = []
  if (n !== budget && !(typeof reason === 'string' && reason.trim())) review.push('BUDGET_REVIEW')
  // An exact repeat is a review item. A known padding frame is never allowed.
  if (repeats.length) review.push('REPEAT_REVIEW')
  return {n, rows, cols, budget, diff:n-budget, repeats, review, label:n+' 帧 = 6 × '+rows}
}

// originalByInput is indexed by input I, not by sprite G. If unavailable, do not
// present I as the original. Only use a proven direct/primary source mapping here.
export function position(map, g, originalByInput) {
  requireThat(Array.isArray(map) && index(g) && g < map.length && index(map[g]?.source), 'GRID_INDEX')
  const i = map[g].source, f = originalByInput?.[i]
  return '第 '+(g+1)+' / '+map.length+' 格 · G'+g+' · 输入 I'+i+' · '+(index(f)?'原片 F'+f:'原片帧未知')
}

// Diagnostic for single forward attacks. Never selects frames or approves a cut.
// pts = original source seconds. d1 and d2 use the same pose difference function
// on originals, comparing each output with the next and the one after it.
// These two review thresholds are illustrative, not production hard limits.
export function reviewAttack({frames, required, d1, d2, gapSeconds=5/24, returnRatio=0.60, locked=[]}) {
  requireThat(Array.isArray(frames) && multipleOfSix(frames.length), 'FRAME_COUNT_6')
  const n = frames.length
  requireThat(Array.isArray(required) && Array.from(required).every(index) && new Set(required).size === required.length, 'EVENT_LIST')
  requireThat(Array.isArray(locked) && Array.from(locked).every(index) && new Set(locked).size === locked.length, 'LOCK_LIST')
  requireThat(Number.isFinite(gapSeconds) && gapSeconds > 0 && Number.isFinite(returnRatio) && returnRatio > 0 && returnRatio < 1, 'REVIEW_CONFIG')
  requireThat([d1, d2].every((v,j) => Array.isArray(v) && v.length === n-1-j &&
    Array.from(v).every(t => Number.isFinite(t) && t >= 0)), 'POSE_DATA')
  const sorted = [...d1].sort((a,b)=>a-b)
  const median = sorted[Math.floor(sorted.length/2)]
  const gaps = [], returns = [], near = [], found = new Set(), inputs = new Set()
  for (let g=0; g<n; g++) {
    const item = frames[g], prev = frames[g-1]
    requireThat(index(item?.i) && index(item.f) && Number.isFinite(item.pts) &&
      ['clear','near','cut'].includes(item.edge), 'ORIGINAL_MAP')
    requireThat(item.edge !== 'cut', 'SOURCE_CUT')
    requireThat(!prev || (item.f > prev.f && item.pts > prev.pts && item.i > prev.i), 'ATTACK_ORDER')
    if (item.edge === 'near') near.push(g)
    found.add(item.f)
    inputs.add(item.i)
    if (prev && item.pts - prev.pts + 1e-6 >= gapSeconds) {
      gaps.push({g:g-1, from:prev.f, to:item.f, deltaI:item.i-prev.i, deltaF:item.f-prev.f,
        ms:+((item.pts-prev.pts)*1000).toFixed(3)})
    }
    if (g >= 2) {
      const m = Math.min(d1[g-2],d1[g-1])
      if (m > 0 && m >= median && d2[g-2] <= returnRatio*m) {
        returns.push({g:g-2, ratio:+(d2[g-2]/m).toFixed(3)})
      }
    }
  }
  requireThat(required.every(f => found.has(f)), 'EVENT_LOSS')
  requireThat(locked.every(i => inputs.has(i)), 'LOCK_LOSS')
  return {gaps, returns, near, allLocked:locked.length===n, visualReviewRequired:true}
}


