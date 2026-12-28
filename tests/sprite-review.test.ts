import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const reviewUrl = pathToFileURL(path.join(project, 'assets', 'sprite-t0143', 'budget', 'review.mjs')).href;
const {multipleOfSix, checkCharacterGrid, reviewCard, position, reviewAttack} = await import(reviewUrl) as any;
const sample = JSON.parse(readFileSync(path.join(project, 'tests', 'fixtures', 't0186-attack-example.json'), 'utf8'));
function card(n = 24, cols = 6) {
  const map = Array.from({length: n}, (_, g) => ({output: g, row: Math.floor(g / cols), col: g % cols,
    source: g, rgba: g.toString(16).padStart(64, '0')}));
  return {meta: {frameCount: n, cols, rows: n / cols}, summary: {count: n}, map,
    plan: {selected: {count: n, source: map.map(t => t.source)}},
    verification: {frames: n, gridRGBA: n, clearBorder: n}, budget: 24, reason: '保持动作节奏'};
}
function error(code: string, fn: () => unknown) {
  assert.throws(fn, {code});
}

test('六倍数：合法正六倍数接收，非法值与非安全整数拒绝', () => {
  for (const n of [6, 12, 18, 24, 30, 36, 42, 48, 54, 60]) {
    assert.equal(multipleOfSix(n), true);
    assert.deepEqual(reviewCard(card(n)).review, []);
  }
  for (const n of [0, -6, 1, 5, 7, 11, 13, 23, 25, 29, 31, 35, 37, 47, 49, 12.5, '24', null, NaN, Infinity, 9007199254740996]) {
    assert.equal(multipleOfSix(n), false);
    error('FRAME_COUNT_6', () => reviewCard({...card(), meta: {cols: 6, frameCount: n, rows: 4}}));
  }
  error('FRAME_COUNT_6', () => reviewCard(card(25, 5)));
});

test('历史分片与旧拼图：还原后计数，禁止静默截断或留空', () => {
  assert.equal(checkCharacterGrid(12, 4, 3), 12);
  assert.equal(checkCharacterGrid(16 + 8, 6, 4), 24);
  error('SIX_COL_GRID', () => reviewCard(card(12, 4)));
  error('FRAME_COUNT_6', () => checkCharacterGrid(25, 6, 5));
  error('INCOMPLETE_GRID', () => checkCharacterGrid(30, 6, 4));
  error('INCOMPLETE_GRID', () => checkCharacterGrid(18, 6, 4));
});

test('工作台复核：预算、行列、来源一致、顺序、逐格哈希', () => {
  for (const [name, code, change] of [
    ['budget', 'BUDGET', (x: any) => { x.budget = 25; }],
    ['row count', 'SIX_COL_GRID', (x: any) => { x.meta.rows++; }],
    ['summary', 'COUNT_MISMATCH', (x: any) => { x.summary.count--; }],
    ['map', 'COUNT_MISMATCH', (x: any) => { x.map.pop(); }],
    ['plan count', 'COUNT_MISMATCH', (x: any) => { x.plan.selected.count++; }],
    ['plan sources', 'COUNT_MISMATCH', (x: any) => { x.plan.selected.source.pop(); }],
    ['verification', 'COUNT_MISMATCH', (x: any) => { x.verification.gridRGBA--; }],
    ['wrong row', 'GRID_ORDER', (x: any) => { x.map[8].row = 0; }],
    ['input repeat', 'SOURCE_ORDER', (x: any) => { x.map[3].source = x.plan.selected.source[3] = 2; }],
    ['hash absent', 'CELL_HASH', (x: any) => { delete x.map[1].rgba; }],
  ] as [string, string, (x: any) => void][]) {
    test(name, () => { const a = card(); change(a); error(code, () => reviewCard(a)); });
  }
  const c = card(30); c.reason = ' ';
  assert.deepEqual(reviewCard(c).review, ['BUDGET_REVIEW']);
  const d = card(); d.map[2]!.rgba = d.map[1]!.rgba;
  assert.deepEqual(reviewCard(d).repeats, [[1, 2]]);
  assert.deepEqual(reviewCard(d).review, ['REPEAT_REVIEW']);
});

test('三索引定位：一基格序号、零基 G/I/F，无可靠映射标原片帧未知', () => {
  const map = sample.frames.map((t: any) => ({source: t.i}));
  const origins: number[] = [];
  sample.frames.forEach((t: any) => { origins[t.i] = t.f; });
  assert.equal(position(map, 35, origins), '第 36 / 36 格 · G35 · 输入 I50 · 原片 F96');
  assert.equal(position(map, 0, origins), '第 1 / 36 格 · G0 · 输入 I0 · 原片 F0');
  assert.match(position(map, 35), /原片帧未知/);
  error('GRID_INDEX', () => position(map, 36));
});

test('攻击诊断：时间缺口、隔格回摆、锁定事件与阻断项', () => {
  const result = reviewAttack(sample);
  assert.deepEqual(result.gaps.map((x: any) => [x.g, x.deltaI, x.deltaF]),
    [[11, 1, 12], [14, 1, 9], [26, 1, 5], [28, 1, 6], [29, 2, 7], [31, 2, 12]]);
  assert.deepEqual(result.returns, [{g: 10, ratio: 0.535}, {g: 11, ratio: 0.343}]);
  assert.equal(result.allLocked, true);
  assert.equal(result.visualReviewRequired, true);
  for (const [name, code, change] of [
    ['source contact', 'SOURCE_CUT', (x: any) => { x.frames[9].edge = 'cut'; }],
    ['event loss', 'EVENT_LOSS', (x: any) => { x.required.push(24); }],
    ['source order', 'ATTACK_ORDER', (x: any) => { x.frames[18].pts = x.frames[17].pts; }],
    ['unknown', 'ORIGINAL_MAP', (x: any) => { delete x.frames[1].f; }],
    ['pose metric', 'POSE_DATA', (x: any) => { x.d2.pop(); }],
    ['invalid event label', 'EVENT_LIST', (x: any) => { x.required.push(x.required[0]); }],
    ['lock', 'LOCK_LOSS', (x: any) => { x.locked.push(51); }],
  ] as [string, string, (x: any) => void][]) {
    test(name, () => { const x = structuredClone(sample); change(x); error(code, () => reviewAttack(x)); });
  }
  const near = structuredClone(sample); near.frames[2].edge = 'near'; near.locked = [];
  const r = reviewAttack(near); assert.deepEqual(r.near, [2]); assert.equal(r.allLocked, false);
  const frames = Array.from({length: 6}, (_, i) => ({i, f: 10 * i, pts: i / 24, edge: 'clear'}));
  const x = {frames, required: [0, 30], d1: [2, 2, 2, 2, 2], d2: [3, 3, 3, 3]};
  const v = reviewAttack(x); assert.equal(v.gaps.length, 0); assert.equal(v.returns.length, 0); assert.equal(v.visualReviewRequired, true);
  frames[5]!.pts = 0.4; assert.equal(reviewAttack(x).gaps.length, 1);
});

test('工作台模板包含独立数量复核与三索引定位，且资源保持离线', () => {
  const html = readFileSync(path.join(project, 'assets', 'sprite-t0143', 'budget', 'workbench.html'), 'utf8');
  assert.match(html, /countReview/);
  assert.match(html, /positions/);
  assert.match(html, /原片帧未知/);
  assert.match(html, /REPEAT_REVIEW/);
  assert.match(html, /G'\+pad\(i\)|G'\+i/);
  assert.doesNotMatch(html, /fetch\(|<script[^>]*src=/);
});
