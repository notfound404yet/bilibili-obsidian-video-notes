'use strict';

const assert = require('node:assert/strict');
const C = require('../assets/study-notes-enhanced/main.js');
const P = C.__pure;
const { AnnotationStore } = C.__internals;

let assertions = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  assertions++;
}
function eq(actual, expected, msg) {
  assert.deepStrictEqual(actual, expected, msg);
  assertions++;
}
function close(actual, expected, msg) {
  assert.ok(Math.abs(actual - expected) < 1e-6, (msg || '') + ' expected ' + expected + ' got ' + actual);
  assertions++;
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class MockVault {
  constructor() {
    this.files = new Map();
    this.folders = new Set();
    this.createCalls = [];
    this.modifyCalls = [];
    this.modifyTexts = [];
    this.createFolderCalls = [];
    this.modifyDelay = 0;
    this.active = 0;
    this.maxActive = 0;
  }
  getAbstractFileByPath(p) {
    if (this.folders.has(p)) return { path: p, children: [] };
    return this.files.get(p) || null;
  }
  async createFolder(p) {
    this.createFolderCalls.push(p);
    this.folders.add(p);
  }
  async create(p, text) {
    this.createCalls.push(p);
    if (this.files.has(p)) throw new Error('already exists');
    const f = { path: p, text: text };
    this.files.set(p, f);
    return f;
  }
  async modify(file, text) {
    this.active++;
    if (this.active > this.maxActive) this.maxActive = this.active;
    try {
      this.modifyCalls.push(file.path);
      if (this.modifyDelay > 0) await new Promise((r) => setTimeout(r, this.modifyDelay));
      file.text = text;
      this.modifyTexts.push({ path: file.path, text: text });
      this.files.set(file.path, file);
    } finally {
      this.active--;
    }
  }
  async cachedRead(file) {
    return file.text;
  }
}

class RaceVault extends MockVault {
  async create(p, text) {
    this.createCalls.push(p);
    this.files.set(p, { path: p, text: '' });
    throw new Error('file already exists');
  }
}

function fakeImg(attrs, embedAttrs) {
  const obj = {
    getAttribute: function (k) {
      return attrs && Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
    },
    closest: function (sel) {
      if (!embedAttrs) return null;
      return {
        getAttribute: function (k) {
          return Object.prototype.hasOwnProperty.call(embedAttrs, k) ? embedAttrs[k] : null;
        }
      };
    }
  };
  return obj;
}

async function run() {
  /* ---------- 模块导出与常量 ---------- */
  ok(typeof C === 'function', 'plugin export is a class/function');
  eq(Object.keys(P).length, 113, 'PURE export key count');
  ok(typeof P.isAcceptedImagePath === 'function');
  ok(typeof P.isInEditorContext === 'function');
  ok(typeof P.imageLinkCandidates === 'function');
  ok(typeof P.isHandwritingRenderContext === 'function');
  ok(typeof P.resolveImagePathDetailed === 'function');
  ok(typeof P.isCourseNotePath === 'function');
  ok(typeof P.lessonFromOpenPath === 'function');
  ok(typeof P.expandOpenHighlightKeys === 'function');
  eq(P.KNOWLEDGE_GRAPH_PATH, '知识地图/knowledge_graph.json');
  ok(typeof C.__internals.AnnotationStore === 'function');
  ok(typeof C.__internals.HandwritingComponent === 'function');
  ok(typeof C.__internals.GraphRenderer === 'function');
  ok(typeof C.__internals.GraphHighlighter === 'function');
  ok(typeof C.__internals.HwSettingTab === 'function');
  ok(typeof C.__internals.ensureAnnotationFolder === 'function');
  ok(typeof C.__internals.rectExitPoint === 'function');
  ok(typeof C.__internals.findScrollableContainer === 'function');
  ok(typeof P.shouldProcessHandwriting === 'function');
  ok(typeof P.collectHandwritingImages === 'function');
  ok(typeof P.isHandwritingImageEligible === 'function');
  ok(typeof P.collectOpenMarkdownPaths === 'function');
  ok(typeof P.detectGraphRenderer === 'function');
  ok(typeof P.planGraphHighlight === 'function');
  eq(P.GRAPH_HIGHLIGHT_COLOR, '#f59e0b');
  eq(P.GRAPH_DEFAULT_FILL, { a: 1, rgb: 0x999999 });

  eq(P.LOGICAL_WIDTH, 2000);
  eq(P.DEFAULT_EXTRA_HEIGHT, 0);
  eq(P.MAX_EXTRA_HEIGHT, 6000);
  eq(P.MIN_EXTRA_HEIGHT, 0);
  eq(P.ANNOTATION_VERSION, 1);
  eq(P.ANNOTATION_FOLDER, '手写批注');
  eq(P.PEN_WIDTH, 8);
  eq(P.PEN_WIDTH_MIN, 2);
  eq(P.PEN_WIDTH_MAX, 24);
  eq(P.WIDTH_FACTOR_MIN, 0.2);
  eq(P.WIDTH_FACTOR_MAX, 2.5);
  eq(P.STROKE_TAPER, [0.45, 0.78]);
  eq(P.ERASE_TOLERANCE, 22);
  eq(P.SAVE_DEBOUNCE_MS, 400);
  eq(P.TOOL_SWIPE_THRESHOLD, 24);
  eq(P.TOOL_SWIPE_RATIO, 1.4);
  eq(P.TOOL_SWIPE_COOLDOWN_MS, 300);
  eq(P.DEFAULT_IMAGE_HEIGHT, 1125);
  eq(P.GRAPH_MIN_SCALE, 0.25);
  eq(P.GRAPH_MAX_SCALE, 4);

  /* ---------- 0.5.0 笔滑动切换工具：PURE 纯函数 ---------- */
  eq(P.isToolSwipePointer('pen'), true);
  eq([P.isToolSwipePointer('touch'), P.isToolSwipePointer('mouse'), P.isToolSwipePointer(undefined), P.isToolSwipePointer(null)], [false, false, false, false]);
  eq(P.resolveToolSwipe(24, 0), 'toggle');
  eq(P.resolveToolSwipe(-24, 0), 'toggle');
  eq(P.resolveToolSwipe(160, 12), 'toggle');
  eq(P.resolveToolSwipe(-160, 12), 'toggle');
  eq(P.resolveToolSwipe(24, 17), 'toggle');
  eq(P.resolveToolSwipe(-24, -17), 'toggle');
  eq(P.resolveToolSwipe(0, 24), null);
  eq(P.resolveToolSwipe(23.9, 0), null);
  eq(P.resolveToolSwipe(-23.9, 0), null);
  eq(P.resolveToolSwipe(0, 80), null);
  eq(P.resolveToolSwipe(10, -100), null);
  eq(P.resolveToolSwipe(30, -30), null);
  eq(P.resolveToolSwipe(40, 30), null);
  eq(P.resolveToolSwipe(42, 30), 'toggle');
  eq(P.resolveToolSwipe(-42, -30), 'toggle');
  eq(P.resolveToolSwipe(24, -17), 'toggle');
  eq(P.resolveToolSwipe(24, 18), null);
  eq([P.resolveToolSwipe(NaN, 0), P.resolveToolSwipe(100, Infinity), P.resolveToolSwipe(undefined, 0), P.resolveToolSwipe('x', 0)], [null, null, null, null]);
  eq(P.toolSwipeCooldownActive(1000, 800), true);
  eq(P.toolSwipeCooldownActive(800, 800), true);
  eq(P.toolSwipeCooldownActive(1099, 800), true);
  eq(P.toolSwipeCooldownActive(1100, 800), false);
  eq(P.toolSwipeCooldownActive(9000, 800), false);
  eq(P.toolSwipeCooldownActive(799, 800), false);
  eq([P.toolSwipeCooldownActive(1000, NaN), P.toolSwipeCooldownActive(NaN, 800), P.toolSwipeCooldownActive(1000, undefined)], [false, false, false]);

  /* ---------- 0.6.0 手指点击反复切换 / 单击·双击 / 清空按钮设置：PURE 纯函数 ---------- */
  eq(P.TOOL_TOUCH_DOUBLE_DELAY_MS, 290);
  eq(P.TOUCH_CLICK_RECORD_MS, 1000);
  eq(P.HW_SETTINGS_DEFAULTS, { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 });
  const HW_DEF = { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 };
  eq(P.normalizeHwSettings(null), HW_DEF);
  eq(P.normalizeHwSettings(undefined), HW_DEF);
  eq(P.normalizeHwSettings('x'), HW_DEF);
  eq(P.normalizeHwSettings({}), HW_DEF);
  eq(P.normalizeHwSettings({ fingerClickToggle: 'no', touchTrigger: 'weird', showClearButton: 1 }), HW_DEF);
  eq(P.normalizeHwSettings({ fingerClickToggle: false, touchTrigger: 'double', showClearButton: true }), { fingerClickToggle: false, touchTrigger: 'double', showClearButton: true, defaultPenWidth: 8 });
  eq(P.normalizeHwSettings({ fingerClickToggle: 0, touchTrigger: 'DOUBLE', showClearButton: 'true' }), HW_DEF);
  eq(P.isToolTouchPointer('touch'), true);
  eq([P.isToolTouchPointer('pen'), P.isToolTouchPointer('mouse'), P.isToolTouchPointer(undefined), P.isToolTouchPointer(null), P.isToolTouchPointer('')], [false, false, false, false, false]);
  eq(P.toolToggleNext('pen'), 'erase');
  eq(P.toolToggleNext('erase'), 'pen');
  eq(P.toolToggleNext('x'), 'erase');
  eq(P.toolToggleNext(undefined), 'erase');
  eq([P.toolTouchWindowOpen({ at: 1000 }, 1000), P.toolTouchWindowOpen({ at: 1000 }, 1100), P.toolTouchWindowOpen({ at: 1000 }, 1289)], [true, true, true]);
  eq([P.toolTouchWindowOpen({ at: 1000 }, 1290), P.toolTouchWindowOpen({ at: 1000 }, 999), P.toolTouchWindowOpen({ at: 1000 }, 5000)], [false, false, false]);
  eq([P.toolTouchWindowOpen(null, 1000), P.toolTouchWindowOpen({}, 1000), P.toolTouchWindowOpen({ at: NaN }, 1000), P.toolTouchWindowOpen({ at: 1000 }, NaN), P.toolTouchWindowOpen('x', 1000)], [false, false, false, false, false]);
  eq(P.planToolButtonClick({ settings: HW_DEF, touch: false, target: 'erase', pending: null, now: 1000 }), { action: 'select', target: 'erase', pending: null });
  eq(P.planToolButtonClick({ settings: HW_DEF, touch: true, target: 'weird', pending: null, now: 1000 }), { action: 'toggle', target: 'pen', pending: null });
  eq(P.planToolButtonClick({ settings: HW_DEF, touch: true, target: 'erase', pending: null, now: 1000 }), { action: 'toggle', target: 'erase', pending: null });
  eq(P.planToolButtonClick({ settings: { fingerClickToggle: false, touchTrigger: 'double' }, touch: true, target: 'erase', pending: { target: 'pen', at: 990 }, now: 1000 }), { action: 'select', target: 'erase', pending: null });
  eq(P.planToolButtonClick({ settings: { fingerClickToggle: true, touchTrigger: 'double' }, touch: true, target: 'erase', pending: null, now: 1000 }), { action: 'pending', target: 'erase', pending: { target: 'erase', at: 1000 } });
  eq(P.planToolButtonClick({ settings: { fingerClickToggle: true, touchTrigger: 'double' }, touch: true, target: 'erase', pending: { target: 'pen', at: 1000 }, now: 1100 }), { action: 'toggle', target: 'erase', pending: null });
  eq(P.planToolButtonClick({ settings: { fingerClickToggle: true, touchTrigger: 'double' }, touch: true, target: 'erase', pending: { target: 'pen', at: 1000 }, now: 1290 }), { action: 'pending', target: 'erase', pending: { target: 'erase', at: 1290 } });
  eq(P.planToolButtonClick({ settings: { fingerClickToggle: true, touchTrigger: 'double' }, touch: true, target: 'pen', pending: null, now: NaN }), { action: 'pending', target: 'pen', pending: { target: 'pen', at: 0 } });
  const hwDefs = P.hwSettingDefinitions(null);
  eq(hwDefs.length, 4);
  eq(hwDefs.map((d) => d.key), ['fingerClickToggle', 'touchTrigger', 'showClearButton', 'defaultPenWidth']);
  eq(hwDefs.map((d) => d.type), ['toggle', 'dropdown', 'toggle', 'slider']);
  eq(hwDefs.map((d) => d.value), [true, 'single', false, 8]);
  eq(hwDefs[1].options, [{ value: 'single', label: '单击' }, { value: 'double', label: '双击' }]);
  ok(hwDefs[0].name.indexOf('手指点击反复切换') >= 0 && hwDefs[1].name.indexOf('手指触发方式') >= 0 && hwDefs[2].name.indexOf('显示清空按钮') >= 0 && hwDefs[3].name.indexOf('默认笔尖粗细') >= 0, 'setting names');
  eq([hwDefs[0].desc.length > 10, hwDefs[1].desc.length > 10, hwDefs[2].desc.length > 10, hwDefs[3].desc.length > 10], [true, true, true, true]);
  eq([hwDefs[3].min, hwDefs[3].max, hwDefs[3].step], [2, 24, 1]);
  eq(P.hwSettingDefinitions({ fingerClickToggle: false, touchTrigger: 'double', showClearButton: true }).map((d) => d.value), [false, 'double', true, 8]);
  eq(P.hwSettingDefinitions({ defaultPenWidth: 14 }).map((d) => d.value), [true, 'single', false, 14]);
  eq(P.hwSettingDefinitions({ defaultPenWidth: 99 })[3].value, 24);
  eq(P.hwSettingDefinitions({ defaultPenWidth: 1 })[3].value, 2);
  eq(P.hwSettingDefinitions({ defaultPenWidth: 'bad' })[3].value, 8);

  /* ---------- 0.7.0 默认笔尖粗细设置：PURE 纯函数 ---------- */
  eq(P.normalizeHwSettings({ defaultPenWidth: 2 }).defaultPenWidth, 2);
  eq(P.normalizeHwSettings({ defaultPenWidth: 24 }).defaultPenWidth, 24);
  eq(P.normalizeHwSettings({ defaultPenWidth: 14 }).defaultPenWidth, 14);
  eq(P.normalizeHwSettings({ defaultPenWidth: '12' }).defaultPenWidth, 12);
  eq(P.normalizeHwSettings({ defaultPenWidth: '14.4' }).defaultPenWidth, 14);
  eq(P.normalizeHwSettings({ defaultPenWidth: 8.6 }).defaultPenWidth, 9);
  eq(P.normalizeHwSettings({ defaultPenWidth: 1 }).defaultPenWidth, 2);
  eq(P.normalizeHwSettings({ defaultPenWidth: 0 }).defaultPenWidth, 2);
  eq(P.normalizeHwSettings({ defaultPenWidth: -5 }).defaultPenWidth, 2);
  eq(P.normalizeHwSettings({ defaultPenWidth: 25 }).defaultPenWidth, 24);
  eq(P.normalizeHwSettings({ defaultPenWidth: 99 }).defaultPenWidth, 24);
  eq(P.normalizeHwSettings({ defaultPenWidth: 'abc' }).defaultPenWidth, 8);
  eq(P.normalizeHwSettings({ defaultPenWidth: NaN }).defaultPenWidth, 8);
  eq(P.normalizeHwSettings({ defaultPenWidth: Infinity }).defaultPenWidth, 8);
  eq(P.normalizeHwSettings({ defaultPenWidth: -Infinity }).defaultPenWidth, 8);
  eq(P.normalizeHwSettings({ defaultPenWidth: undefined }).defaultPenWidth, 8);
  eq(P.normalizeHwSettings({ defaultPenWidth: null }).defaultPenWidth, 8);
  eq(P.normalizeHwSettings({ defaultPenWidth: '' }).defaultPenWidth, 8);
  eq(P.normalizeHwSettings({ defaultPenWidth: true }).defaultPenWidth, 8);
  eq(P.normalizeHwSettings({ defaultPenWidth: {} }).defaultPenWidth, 8);
  eq(P.normalizeHwSettings({ defaultPenWidth: [] }).defaultPenWidth, 2);
  eq(P.normalizeHwSettings({ defaultPenWidth: 20, fingerClickToggle: false, touchTrigger: 'double', showClearButton: true }), { fingerClickToggle: false, touchTrigger: 'double', showClearButton: true, defaultPenWidth: 20 });
  eq(P.normalizeHwSettings({ defaultPenWidth: 20 }), { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 20 });
  eq(P.sanitizePenWidth(undefined, 14), 14);
  eq([P.PEN_WIDTH, P.PEN_WIDTH_MIN, P.PEN_WIDTH_MAX], [8, 2, 24]);

  /* ---------- 0.6.1 手指 pointerup 点击：PURE 纯函数 ---------- */
  eq([P.TOUCH_TAP_SLOP, P.TOUCH_CLICK_GUARD_MS], [12, 600]);
  const tapRec = { startX: 100, startY: 100 };
  eq([P.isToolTouchTap(tapRec, 100, 100), P.isToolTouchTap(tapRec, 112, 100), P.isToolTouchTap(tapRec, 100, 88), P.isToolTouchTap(tapRec, 108.4, 108.4)], [true, true, true, true]);
  eq([P.isToolTouchTap(tapRec, 112.1, 100), P.isToolTouchTap(tapRec, 100, 112.1), P.isToolTouchTap(tapRec, 109, 109), P.isToolTouchTap(tapRec, 300, 100)], [false, false, false, false]);
  eq([P.isToolTouchTap(null, 100, 100), P.isToolTouchTap({}, 100, 100), P.isToolTouchTap({ startX: NaN, startY: 0 }, 0, 0), P.isToolTouchTap(tapRec, NaN, 100), P.isToolTouchTap(tapRec, undefined, 100)], [false, false, false, false, false]);
  const btnA = { id: 'a' };
  const btnB = { id: 'b' };
  eq([P.toolTouchClickGuardActive({ button: btnA, at: 1000 }, 1000, btnA), P.toolTouchClickGuardActive({ button: btnA, at: 1000 }, 1500, btnA), P.toolTouchClickGuardActive({ button: btnA, at: 1000 }, 1600, btnA)], [true, true, true]);
  eq([P.toolTouchClickGuardActive({ button: btnA, at: 1000 }, 1601, btnA), P.toolTouchClickGuardActive({ button: btnA, at: 1000 }, 999, btnA)], [false, false]);
  eq([P.toolTouchClickGuardActive({ button: btnA, at: 1000 }, 1050, btnB), P.toolTouchClickGuardActive({ button: btnA, at: 1000 }, 1050, null)], [false, false]);
  eq([P.toolTouchClickGuardActive(null, 1000, btnA), P.toolTouchClickGuardActive({}, 1000, btnA), P.toolTouchClickGuardActive({ button: btnA, at: NaN }, 1000, btnA), P.toolTouchClickGuardActive({ button: btnA, at: 1000 }, NaN, btnA)], [false, false, false, false]);

  /* ---------- 几何与高度 ---------- */
  eq(P.clampExtraHeight(-5), 0);
  eq(P.clampExtraHeight(0), 0);
  eq(P.clampExtraHeight(99999), 6000);
  eq(P.clampExtraHeight(600.4), 600);
  eq(P.clampExtraHeight(600.6), 601);
  eq(P.clampExtraHeight(NaN), 0);
  eq(P.clampExtraHeight(Infinity), 0);
  eq(P.clampExtraHeight(undefined), 0);
  eq(P.clampExtraHeight('700'), 700);

  eq(P.computeImageHeight(1920, 1080), 1125);
  eq(P.computeImageHeight(0, 0), 1125);
  eq(P.computeImageHeight(-1, 100), 1125);
  eq(P.computeImageHeight(1080, 1920), 3555.56);
  eq(P.computeImageHeight(1920, 1080, 1000), 562.5);

  eq(P.resizeExtraHeight(600, 100, 700), 886);
  eq(P.resizeExtraHeight(600, -100, 700), 314);
  eq(P.resizeExtraHeight(200, -1000, 700), 0);
  eq(P.resizeExtraHeight(600, 100, 0), 600);
  eq(P.resizeExtraHeight(600, 100, -5), 600);
  eq(P.resizeExtraHeight(NaN, 100, 700), 286);
  eq(P.resizeExtraHeight(600, NaN, 700), 600);
  eq(P.resizeExtraHeight(600, 100000, 700), 6000);

  const rect = { left: 100, top: 50, width: 1000, height: 500 };
  eq(P.clientToLogical(350, 300, rect, 1725), { x: 500, y: 862.5 });
  eq(P.clientToLogical(350, 300, rect, 1125), { x: 500, y: 562.5 });
  eq(P.clientToLogical(5000, -500, rect, 1125), { x: 2000, y: 0 });
  eq(P.clientToLogical(100, 100, { left: 0, top: 0, width: 700, height: 500 }, 1000), { x: 285.71, y: 200 });
  eq(P.clientToLogical(100, 100, null, 1000), { x: 0, y: 0 });
  eq(P.clientToLogical(100, 100, { left: 0, top: 0, width: 0, height: 500 }, 1000), { x: 0, y: 0 });
  eq(P.clientToLogical(100, 100, rect, 0), { x: 0, y: 0 });

  /* ---------- applyExtraHeight ---------- */
  const baseAnn = {
    version: 1,
    image: 'notes_assets/p01_a.jpg',
    imageHeight: 1125,
    extraHeight: 600,
    penWidth: 8,
    strokes: [{ color: 'black', width: 8, points: [[10, 20], [30, 40]] }]
  };
  const baseSnapshot = JSON.parse(JSON.stringify(baseAnn));
  const grown = P.applyExtraHeight(baseAnn, 1500);
  eq(grown.extraHeight, 1500);
  eq(grown.imageHeight, 1125);
  eq(grown.image, 'notes_assets/p01_a.jpg');
  eq(grown.penWidth, 8);
  eq(grown.strokes, baseAnn.strokes);
  ok(grown !== baseAnn);
  ok(grown.strokes !== baseAnn.strokes);
  ok(grown.strokes[0] !== baseAnn.strokes[0]);
  ok(grown.strokes[0].points !== baseAnn.strokes[0].points);
  eq(baseAnn, baseSnapshot, 'input annotation not mutated');
  eq(P.applyExtraHeight(baseAnn, -10).extraHeight, 0);
  eq(P.applyExtraHeight(baseAnn, 99999).extraHeight, 6000);
  eq(P.applyExtraHeight(baseAnn, 300.6).extraHeight, 301);
  const appliedEmpty = P.applyExtraHeight({}, 1000);
  eq(appliedEmpty.imageHeight, 1125);
  eq(appliedEmpty.extraHeight, 1000);
  eq(appliedEmpty.penWidth, 8);
  eq(appliedEmpty.strokes, []);

  /* ---------- 序列化 / 解析 ---------- */
  const text = P.serializeAnnotation(baseAnn);
  ok(text.endsWith('\n'), 'serialized text ends with newline');
  eq(text.split('\n')[1], '  "version": 1,');
  ok(text.includes('\n  "image": "notes_assets/p01_a.jpg",'));
  const parsedText = JSON.parse(text);
  eq(Object.keys(parsedText), ['version', 'image', 'imageHeight', 'extraHeight', 'penWidth', 'strokes']);
  eq(parsedText.strokes, baseAnn.strokes);
  eq(P.parseAnnotation(text), baseAnn);
  eq(P.serializeAnnotation(P.parseAnnotation(text)), text, 'serialize(parse(text)) stable');

  const dirty = P.parseAnnotation(JSON.stringify({
    image: 'notes_assets/x.jpg',
    imageHeight: 100,
    strokes: [
      { color: 'red', width: 12, points: [[0, 0]] },
      { color: '#ABCDEF', width: 100, points: [[2000, 40000], [3000, 50000]] },
      { color: 'nope', width: -5, points: [[-10, 10]] },
      { color: 'black', width: 8, points: [] },
      { color: 'black', width: 8, points: [['bad', 1]] },
      { color: 'blue', width: 9, points: [{ x: 5, y: 6 }] }
    ]
  }));
  eq(dirty.version, 1);
  eq(dirty.extraHeight, 0);
  eq(dirty.penWidth, 8);
  eq(dirty.strokes, [
    { color: 'red', width: 12, points: [[0, 0]] },
    { color: '#abcdef', width: 40, points: [[2000, 40000], [2000, 40000]] },
    { color: 'black', width: 8, points: [[0, 10]] },
    { color: 'blue', width: 9, points: [[5, 6]] }
  ]);

  eq(P.parseAnnotation(null), null);
  eq(P.parseAnnotation(''), null);
  eq(P.parseAnnotation(123), null);
  eq(P.parseAnnotation('not json'), null);
  eq(P.parseAnnotation('[]'), null);
  eq(P.parseAnnotation('null'), null);
  eq(P.parseAnnotation('{}'), null);
  eq(P.parseAnnotation(JSON.stringify({ image: '', imageHeight: 100 })), null);
  eq(P.parseAnnotation(JSON.stringify({ image: 'a.jpg', imageHeight: 0 })), null);
  eq(P.parseAnnotation(JSON.stringify({ image: 'a.jpg', imageHeight: -1 })), null);
  eq(P.parseAnnotation(JSON.stringify({ image: 'a.jpg', imageHeight: null })), null);
  eq(P.parseAnnotation(JSON.stringify({ image: 'a.jpg' })), null);
  eq(P.parseAnnotation(JSON.stringify({ image: 'a.jpg', imageHeight: 100, strokes: 'x' })), null);
  eq(P.parseAnnotation(JSON.stringify({ image: 'a.jpg', imageHeight: 100, strokes: null })).strokes, []);
  eq(P.parseAnnotation(JSON.stringify({ image: 'a.jpg', imageHeight: '1080' })).imageHeight, 1080);

  const mk = (extra) => JSON.stringify({ image: 'a.jpg', imageHeight: 100, extraHeight: extra });
  eq(P.parseAnnotation(mk(null)).extraHeight, 0);
  eq(P.parseAnnotation(mk(null), { extraHeight: 900 }).extraHeight, 900);
  eq(P.parseAnnotation(mk(null), { extraHeight: 99999 }).extraHeight, 6000);
  eq(P.parseAnnotation(mk('abc')).extraHeight, 0);
  eq(P.parseAnnotation(mk(-50)).extraHeight, 0);
  eq(P.parseAnnotation(mk(700.6)).extraHeight, 701);
  eq(P.parseAnnotation(mk(99999)).extraHeight, 6000);
  eq(P.parseAnnotation(JSON.stringify({ image: 'a.jpg', imageHeight: 100, extraHeight: 500 }), { extraHeight: 900 }).extraHeight, 500);

  const badSer = JSON.parse(P.serializeAnnotation({ image: 'a.jpg', imageHeight: 0, extraHeight: -3, strokes: 'bad' }));
  eq(badSer.version, 1);
  eq(badSer.imageHeight, 1125);
  eq(badSer.extraHeight, 0);
  eq(badSer.strokes, []);
  const nullSer = JSON.parse(P.serializeAnnotation(null));
  eq(nullSer, { version: 1, image: '', imageHeight: 1125, extraHeight: 0, penWidth: 8, strokes: [] });

  /* ---------- 批注路径与图片路径解析 ---------- */
  eq(P.annotationPathForImage('notes_assets/p01_a.jpg'), '手写批注/notes_assets__p01_a.json');
  eq(P.annotationPathForImage('notes_assets\\p01_a.PNG'), '手写批注/notes_assets__p01_a.json');
  eq(P.annotationPathForImage('/notes_assets/p01_a.jpg'), '手写批注/notes_assets__p01_a.json');
  eq(P.annotationPathForImage('notes_assets/a?x=1'), '手写批注/notes_assets__a.json');
  eq(P.annotationPathForImage(''), '手写批注/image.json');

  eq(P.resolveImagePathFromImg(fakeImg({ src: 'app://local/notes_assets/p01_a.jpg' })), 'notes_assets/p01_a.jpg');
  eq(
    P.resolveImagePathFromImg(fakeImg(
      { src: 'app://local/very/long/path/notes_assets/ignored.jpg' },
      { src: 'app://local/vault/notes_assets/p01_a.jpg?123', alt: 'p01_a.jpg' }
    )),
    'notes_assets/p01_a.jpg'
  );
  eq(
    P.resolveImagePathFromImg(fakeImg({}, { src: 'app://local/notes_assets/p01%20a.jpg?t=1' })),
    'notes_assets/p01 a.jpg'
  );
  eq(P.resolveImagePathFromImg(fakeImg({ alt: 'notes_assets/p02.jpg' })), 'notes_assets/p02.jpg');
  eq(P.resolveImagePathFromImg(fakeImg({ 'data-src': 'notes_assets/p03.png' })), 'notes_assets/p03.png');
  eq(P.resolveImagePathFromImg(fakeImg({ src: 'app://local/notes_assets/p04.webp?t=9#x' })), 'notes_assets/p04.webp');
  eq(P.resolveImagePathFromImg(fakeImg({ src: 'https://example.com/y.jpg', alt: 'assets/p.jpg' })), null);
  eq(P.resolveImagePathFromImg(fakeImg({ src: 'notes_assets/a/b.jpg' })), null);
  eq(P.resolveImagePathFromImg(fakeImg({ src: 'notes_assets/a.txt' })), null);
  eq(P.resolveImagePathFromImg(fakeImg({ src: 'notes_assets/a.jpg' }, {})), 'notes_assets/a.jpg');
  eq(P.resolveImagePathFromImg(fakeImg({}, { src: 'not-valid', alt: 'notes_assets/from-alt.jpg' })), 'notes_assets/from-alt.jpg');
  eq(P.resolveImagePathFromImg(null), null);
  eq(P.resolveImagePathFromImg({}), null);

  /* ---------- 命中测试 ---------- */
  const dot = { color: 'black', width: 8, points: [[100, 100]] };
  ok(P.strokeHitTest(dot, { x: 120, y: 100 }, 22));
  ok(!P.strokeHitTest(dot, { x: 130, y: 100 }, 22));
  ok(P.strokeHitTest(dot, { x: 100, y: 100 }, undefined));
  const seg = { color: 'black', width: 8, points: [[0, 0], [100, 0]] };
  ok(P.strokeHitTest(seg, { x: 50, y: 20 }, 22));
  ok(P.strokeHitTest(seg, { x: 50, y: 26 }, 22));
  ok(!P.strokeHitTest(seg, { x: 50, y: 27 }, 22));
  ok(P.strokeHitTest(seg, { x: 0, y: -20 }, 22));
  ok(!P.strokeHitTest(seg, { x: 130, y: 0 }, 22));
  ok(!P.strokeHitTest({ color: 'black', width: 8, points: [] }, { x: 0, y: 0 }, 22));
  ok(!P.strokeHitTest(null, { x: 0, y: 0 }, 22));
  ok(!P.strokeHitTest(seg, null, 22));

  const strokes = [dot, seg];
  eq(P.findStrokeIndexAt(strokes, { x: 100, y: 100 }, 22), 0);
  const topA = { color: 'black', width: 8, points: [[100, 100]] };
  const topB = { color: 'black', width: 8, points: [[0, 100], [200, 100]] };
  eq(P.findStrokeIndexAt([topA, topB], { x: 100, y: 105 }, 22), 1);
  eq(P.findStrokeIndexAt([topB, topA], { x: 100, y: 105 }, 22), 1);
  eq(P.findStrokeIndexAt([dot, { color: 'black', width: 8, points: [[500, 500]] }], { x: 500, y: 500 }, 22), 1);
  eq(P.findStrokeIndexAt([dot, { color: 'black', width: 8, points: [[500, 500]] }], { x: 100, y: 100 }, 22), 0);
  eq(P.findStrokeIndexAt(strokes, { x: 50, y: 200 }, 22), -1);
  eq(P.findStrokeIndexAt([], { x: 0, y: 0 }, 22), -1);
  eq(P.findStrokeIndexAt(null, { x: 0, y: 0 }, 22), -1);

  /* ---------- 课时识别与选项解析 ---------- */
  eq(P.normalizeLesson('P1'), 'P01');
  eq(P.normalizeLesson('p 16'), 'P16');
  eq(P.normalizeLesson('P16 6-1'), 'P16');
  eq(P.normalizeLesson('P05:'), 'P05');
  eq(P.normalizeLesson('P00'), null);
  eq(P.normalizeLesson('P100'), null);
  eq(P.normalizeLesson('abc'), null);
  eq(P.normalizeLesson(null), null);

  eq(P.lessonFromSourcePath('课程笔记/P16 6-1 概述.md'), 'P16');
  eq(P.lessonFromSourcePath('课程笔记/P01 导学课【必看！】.md'), 'P01');
  eq(P.lessonFromSourcePath('sub/课程笔记/P2 x.md'), 'P02');
  eq(P.lessonFromSourcePath('00 课程总览.md'), null);
  eq(P.lessonFromSourcePath('课程笔记/其他.md'), null);
  eq(P.lessonFromSourcePath(null), null);

  ok(P.isOverviewPath('00 课程总览.md'));
  ok(P.isOverviewPath('过程控制/00 课程总览.md'));
  ok(!P.isOverviewPath('课程笔记/P01 x.md'));
  ok(!P.isOverviewPath(null));

  eq(P.parseCodeBlockOptions('lesson: P1\nneighbors: true\nheight: 600\nkeyOnly: true\n# comment\n// x: y\n'), {
    lesson: 'P01',
    neighbors: true,
    height: 600,
    keyOnly: true
  });
  eq(P.parseCodeBlockOptions('lesson: "P3"\nneighbors: OFF\nkeyonly: 1'), { lesson: 'P03', neighbors: false, keyOnly: true });
  eq(P.parseCodeBlockOptions('lesson: P05\r\nkeyOnly: yes\r\nneighbors: no'), { lesson: 'P05', keyOnly: true, neighbors: false });
  eq(P.parseCodeBlockOptions('height: 100'), { height: 240 });
  eq(P.parseCodeBlockOptions('height: 5000'), { height: 1200 });
  eq(P.parseCodeBlockOptions('height: 600.4'), { height: 600 });
  eq(P.parseCodeBlockOptions('height: abc'), {});
  eq(P.parseCodeBlockOptions('lesson: bad'), {});
  eq(P.parseCodeBlockOptions(''), {});
  eq(P.parseCodeBlockOptions(null), {});
  eq(P.parseCodeBlockOptions('unknown: 1\nnocolon'), {});

  /* ---------- 图谱模式 ---------- */
  eq(P.resolveGraphMode('课程笔记/P05 x.md', {}), { mode: 'lesson', lesson: 'P05', keyOnly: false, neighbors: false });
  eq(P.resolveGraphMode('课程笔记/P05 x.md', { neighbors: true }), { mode: 'lesson', lesson: 'P05', keyOnly: false, neighbors: true });
  eq(P.resolveGraphMode('课程笔记/P05 x.md', { lesson: 'P3' }), { mode: 'lesson', lesson: 'P03', keyOnly: false, neighbors: false });
  eq(P.resolveGraphMode('课程笔记/P05 x.md', { keyOnly: true }), { mode: 'overview', lesson: null, keyOnly: true, neighbors: false });
  eq(P.resolveGraphMode('课程笔记/P05 x.md', { keyOnly: false }), { mode: 'lesson', lesson: 'P05', keyOnly: false, neighbors: false });
  eq(P.resolveGraphMode('课程笔记/P05 x.md', { lesson: 'zzz' }), { mode: 'overview', lesson: null, keyOnly: true, neighbors: false });
  eq(P.resolveGraphMode('00 课程总览.md', { lesson: 'P05' }), { mode: 'overview', lesson: null, keyOnly: true, neighbors: false });
  eq(P.resolveGraphMode('随便.md', {}), { mode: 'overview', lesson: null, keyOnly: true, neighbors: false });
  eq(P.resolveGraphMode('课程笔记/P05 x.md', null), { mode: 'lesson', lesson: 'P05', keyOnly: false, neighbors: false });

  /* ---------- 知识点节点判定 ---------- */
  ok(P.isKnowledgePointNode({ id: 'p01-s1', kp_id: 'KP001', file: '知识点/KP001 xx.md' }));
  ok(P.isKnowledgePointNode({ id: 'p01-s1', kp_id: 'KP001', file: '知识点\\KP001 xx.md' }));
  ok(!P.isKnowledgePointNode(null));
  ok(!P.isKnowledgePointNode({}));
  ok(!P.isKnowledgePointNode({ id: '', kp_id: 'KP001', file: '知识点/a.md' }));
  ok(!P.isKnowledgePointNode({ id: 3, kp_id: 'KP001', file: '知识点/a.md' }));
  ok(!P.isKnowledgePointNode({ id: 'a', kp_id: 'X1', file: '知识点/a.md' }));
  ok(!P.isKnowledgePointNode({ id: 'a', kp_id: 'KP', file: '知识点/a.md' }));
  ok(!P.isKnowledgePointNode({ id: 'a', kp_id: 'KP001', file: 'notes/a.md' }));
  ok(!P.isKnowledgePointNode({ id: 'a', kp_id: 'KP001', file: '知识点/a.txt' }));
  ok(P.isKnowledgePointNode({ id: 'a', kp_id: 'KP001', file: '知识点/子目录/a.md' }), 'any .md below 知识点/ is accepted');

  /* ---------- filterGraph ---------- */
  const fgNodes = [
    { id: 'a', kp_id: 'KP001', file: '知识点/KP001 a.md', lesson: 'P01', key: true, overview: { x: 10, y: 20, width: 120, height: 60 }, x: 1, y: 2, width: 320, height: 140 },
    { id: 'b', kp_id: 'KP002', file: '知识点/KP002 b.md', lesson: 'P01', key: false, x: 10, y: 20, width: 320, height: 140 },
    { id: 'c', kp_id: 'KP003', file: '知识点/KP003 c.md', lesson: 'P02', key: true, overview: { x: 500, y: 600 } },
    { id: 'd', kp_id: 'KP004', file: '知识点/KP004 d.md', lesson: 'P03', key: false },
    { id: 'e', kp_id: 'KP005', file: '知识点/KP005 e.md', lesson: 'P04', key: false },
    { id: 'bad1', kp_id: 'BAD', file: '知识点/x.md', lesson: 'P01', key: true },
    { id: 'bad2', kp_id: 'KP006', file: 'notes/x.md', lesson: 'P01', key: true },
    { id: 'bad3', kp_id: 'KP007', file: '知识点/x.txt', lesson: 'P01', key: true }
  ];
  const fgEdges = [
    { source: 'a', target: 'b', type: 'prerequisite' },
    { source: 'b', target: 'c', type: 'related' },
    { source: 'a', target: 'c', type: 'follows' },
    { source: 'a', target: 'bad1', type: 'related' },
    { source: 'a', target: 'zzz', type: 'related' },
    { source: 'c', target: 'd', type: 'related' },
    { source: 'd', target: 'e', type: 'follows' }
  ];
  const fgNodesBefore = JSON.stringify(fgNodes);
  const fgEdgesBefore = JSON.stringify(fgEdges);
  const ids = (r) => r.nodes.map((n) => n.id);

  const rLesson = P.filterGraph(fgNodes, fgEdges, { lesson: 'P01' });
  eq(ids(rLesson), ['a', 'b']);
  eq(rLesson.edges.map((e) => e.source + '>' + e.target), ['a>b']);
  eq(ids(P.filterGraph(fgNodes, fgEdges, { lesson: 'p1' })), ['a', 'b'], 'lesson is normalized');

  const rNeighbors = P.filterGraph(fgNodes, fgEdges, { lesson: 'P01', neighbors: true });
  eq(ids(rNeighbors), ['a', 'b', 'c']);
  eq(rNeighbors.edges.map((e) => e.source + '>' + e.target), ['a>b', 'b>c', 'a>c']);

  const rNeighbors3 = P.filterGraph(fgNodes, fgEdges, { lesson: 'P03', neighbors: true });
  eq(ids(rNeighbors3), ['c', 'd', 'e']);
  eq(rNeighbors3.edges.map((e) => e.source + '>' + e.target), ['c>d', 'd>e']);

  const rKeyOnly = P.filterGraph(fgNodes, fgEdges, { keyOnly: true });
  eq(ids(rKeyOnly), ['a', 'c']);
  eq(rKeyOnly.edges.map((e) => e.source + '>' + e.target), ['a>c']);

  const rAll = P.filterGraph(fgNodes, fgEdges, {});
  eq(ids(rAll), ['a', 'b', 'c', 'd', 'e']);
  eq(rAll.edges.map((e) => e.source + '>' + e.target), ['a>b', 'b>c', 'a>c', 'c>d', 'd>e']);

  eq(ids(P.filterGraph(fgNodes, fgEdges, null)), ['a', 'b', 'c', 'd', 'e']);
  eq(P.filterGraph(null, null, null), { nodes: [], edges: [] });

  const fallbackNodes = [
    { id: 'a', kp_id: 'KP001', file: '知识点/a.md', lesson: 'P01', overview: { x: 1, y: 2 } },
    { id: 'b', kp_id: 'KP002', file: '知识点/b.md', lesson: 'P01' },
    { id: 'c', kp_id: 'KP003', file: '知识点/c.md', lesson: 'P02', key: false, overview: { x: 5, y: 6 } }
  ];
  const rFallback = P.filterGraph(fallbackNodes, [{ source: 'a', target: 'c', type: 'related' }], { keyOnly: true });
  eq(ids(rFallback), ['a', 'c']);
  eq(rFallback.edges.length, 1);

  eq(JSON.stringify(fgNodes), fgNodesBefore, 'filterGraph does not mutate nodes');
  eq(JSON.stringify(fgEdges), fgEdgesBefore, 'filterGraph does not mutate edges');

  /* ---------- resolvePositions ---------- */
  const posNodes = [
    { id: 'a', kp_id: 'KP001', overview: { x: 100, y: 200, width: 150, height: 80 }, x: 1, y: 2, width: 10, height: 10 },
    { id: 'b', kp_id: 'KP002', overview: { x: 300, y: 400 }, x: 5, y: 6 }
  ];
  eq(P.resolvePositions(posNodes, 'overview'), [
    { id: 'a', x: 100, y: 200, width: 150, height: 80 },
    { id: 'b', x: 300, y: 400, width: 300, height: 100 }
  ]);
  eq(P.resolvePositions(posNodes, 'lesson'), [
    { id: 'a', x: 1, y: 2, width: 10, height: 10 },
    { id: 'b', x: 5, y: 6, width: 320, height: 140 }
  ]);
  eq(P.resolvePositions([{ id: 'n', kp_id: 'KP001', overview: { y: 5 }, x: 7, y: 8 }], 'overview'), [
    { id: 'n', x: 7, y: 8, width: 320, height: 140 }
  ]);

  const missingNodes = [
    { id: 'm2', kp_id: 'KP010' },
    { id: 'm1', kp_id: 'KP002' },
    { id: 'm3', kp_id: 'KP020' },
    { id: 'm4', kp_id: 'KP030' },
    { id: 'm5', kp_id: 'KP040' }
  ];
  const p1 = P.resolvePositions(missingNodes, 'lesson');
  const p2 = P.resolvePositions(missingNodes, 'lesson');
  eq(p1, p2, 'grid layout deterministic');
  eq(p1, [
    { id: 'm1', x: 40, y: 40, width: 300, height: 100 },
    { id: 'm2', x: 420, y: 40, width: 300, height: 100 },
    { id: 'm3', x: 800, y: 40, width: 300, height: 100 },
    { id: 'm4', x: 1180, y: 40, width: 300, height: 100 },
    { id: 'm5', x: 40, y: 220, width: 300, height: 100 }
  ]);
  for (let i = 0; i < p1.length; i++) {
    for (let j = i + 1; j < p1.length; j++) {
      const A = p1[i];
      const B = p1[j];
      const overlap = A.x < B.x + B.width && B.x < A.x + A.width && A.y < B.y + B.height && B.y < A.y + A.height;
      ok(!overlap, 'grid nodes do not overlap: ' + A.id + '/' + B.id);
    }
  }

  const existing = [
    { id: 'a', kp_id: 'KP001', x: 0, y: 0, width: 300, height: 100 },
    { id: 'm', kp_id: 'KP002' }
  ];
  eq(P.resolvePositions(existing, 'lesson'), [
    { id: 'a', x: 0, y: 0, width: 300, height: 100 },
    { id: 'm', x: 40, y: 180, width: 300, height: 100 }
  ]);
  eq(P.resolvePositions([], 'lesson'), []);
  eq(P.resolvePositions(null, 'lesson'), []);

  /* ---------- 边样式与标签宽度 ---------- */
  eq(P.edgeWidth('prerequisite'), 3);
  eq(P.edgeWidth('application'), 3);
  eq(P.edgeWidth('follows'), 2);
  eq(P.edgeWidth('confusable'), 2);
  eq(P.edgeWidth('related'), 1);
  eq(P.edgeWidth('unknown'), 1);
  eq(P.edgeWidth(undefined), 1);

  eq(P.edgeLabel('prerequisite'), '前置');
  eq(P.edgeLabel('follows'), '顺承');
  eq(P.edgeLabel('related'), '关联');
  eq(P.edgeLabel('confusable'), '易混淆');
  eq(P.edgeLabel('application'), '应用');
  eq(P.edgeLabel('unknown'), 'unknown');
  eq(P.edgeLabel(undefined), '');

  eq(P.edgeColor('prerequisite'), '#2563eb');
  eq(P.edgeColor('follows'), '#64748b');
  eq(P.edgeColor('related'), '#16a34a');
  eq(P.edgeColor('confusable'), '#dc2626');
  eq(P.edgeColor('application'), '#7c3aed');
  eq(P.edgeColor('unknown'), '#64748b');

  ok(P.isDirectedEdge('prerequisite'));
  ok(P.isDirectedEdge('follows'));
  ok(P.isDirectedEdge('application'));
  ok(!P.isDirectedEdge('related'));
  ok(!P.isDirectedEdge('confusable'));
  ok(!P.isDirectedEdge('unknown'));

  eq(P.chapterColor(1), { fill: '#eff6ff', stroke: '#3b82f6' });
  eq(P.chapterColor(7), { fill: '#fefce8', stroke: '#ca8a04' });
  eq(P.chapterColor(99), { fill: '#f8fafc', stroke: '#64748b' });
  eq(P.chapterColor('2'), { fill: '#ecfeff', stroke: '#0891b2' });

  close(P.textDisplayWidth('AB'), 1.1);
  eq(P.textDisplayWidth('中'), 1);
  close(P.textDisplayWidth('A中'), 1.55);
  eq(P.textDisplayWidth(''), 0);

  /* ---------- wrapLabel ---------- */
  eq(P.wrapLabel('', 300, 100), []);
  eq(P.wrapLabel('   ', 300, 100), []);
  eq(P.wrapLabel(null, 300, 100), []);
  eq(P.wrapLabel('  a   b  ', 300, 100), ['a b']);
  eq(P.wrapLabel('过程控制系统', 300, 100, 15), ['过程控制系统']);
  eq(P.wrapLabel('一二三', 30, 100, 15), ['一二', '三']);
  eq(P.wrapLabel('abcdefghijklmnopqrst', 150, 100, 15), ['abcdefghijklmnopqr', 'st']);

  const TXT23 = '过程控制系统的分析与设计方法与应用实例研究讨论';
  eq(Array.from(TXT23).length, 23);
  eq(P.wrapLabel(TXT23, 300, 100, 15), ['过程控制系统的分析与设计方法与应用实例研', '究讨论']);
  eq(P.wrapLabel(TXT23, 300, 100, 20), ['过程控制系统的分析与设计方法与', '应用实例研究讨论']);

  const CH30 = '一二三四五六七八九十甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉';
  eq(Array.from(CH30).length, 30);
  const trunc1 = P.wrapLabel(CH30, 150, 60, 15);
  eq(trunc1, ['一二三四五六七八九…']);
  const trunc3 = P.wrapLabel(CH30 + '戌', 150, 100, 15);
  eq(trunc3, ['一二三四五六七八九十', '甲乙丙丁戊己庚辛壬癸', '子丑寅卯辰巳午未申…']);
  ok(trunc3.length <= 3 && trunc3[trunc3.length - 1].endsWith('…'));

  const samples = [
    [TXT23, 300, 100, 15],
    [TXT23, 300, 100, 20],
    [CH30 + '戌', 150, 100, 15],
    [CH30, 150, 60, 15],
    ['abcdefghijklmnopqrst', 150, 100, 15],
    ['过程控制 control system 设计与分析', 180, 90, 14]
  ];
  for (const s of samples) {
    const lines = P.wrapLabel(s[0], s[1], s[2], s[3]);
    ok(lines.length <= 3, 'max 3 lines');
    for (const line of lines) {
      ok(P.textDisplayWidth(line) * s[3] <= s[1] + 1e-9, 'line fits width: ' + line);
    }
  }

  /* ---------- AnnotationStore ---------- */
  const vault = new MockVault();
  const store = new AnnotationStore({ vault });
  const img = 'notes_assets/p01_a.jpg';
  const annPath = '手写批注/notes_assets__p01_a.json';

  eq(await store.load(img), null, 'missing annotation loads as null');

  const statuses = [];
  const firstSnap = {
    version: 1,
    image: 'wrong.jpg',
    imageHeight: 1125,
    extraHeight: 600,
    strokes: [{ color: 'black', width: 8, points: [[10, 20], [30, 40]] }]
  };
  store.scheduleSave(img, () => firstSnap, (s) => statuses.push(s));
  eq(statuses, ['saving']);
  eq(store.getCached(img).extraHeight, 600);
  await store.flush(img);
  eq(statuses, ['saving', 'saved']);
  eq(vault.createFolderCalls, ['手写批注']);
  eq(vault.createCalls, [annPath]);
  eq(vault.modifyCalls, []);
  const file1 = vault.files.get(annPath);
  ok(!!file1, 'annotation file created');
  eq(file1.text, P.serializeAnnotation({
    version: 1,
    image: img,
    imageHeight: 1125,
    extraHeight: 600,
    strokes: [{ color: 'black', width: 8, points: [[10, 20], [30, 40]] }]
  }));
  eq(JSON.parse(file1.text).image, img, 'image path forced on write');
  eq(store.getCached(img).image, img, 'cache updated with image path');

  const secondSnap = P.applyExtraHeight(firstSnap, 900);
  secondSnap.strokes.push({ color: 'red', width: 6, points: [[1, 2], [3, 4]] });
  const statuses2 = [];
  store.scheduleSave(img, () => secondSnap, (s) => statuses2.push(s));
  await store.flush(img);
  eq(statuses2, ['saving', 'saved']);
  eq(vault.createCalls.length, 1, 'second save does not create again');
  eq(vault.createFolderCalls.length, 1, 'folder created once');
  eq(vault.modifyCalls, [annPath]);
  const parsed2 = JSON.parse(vault.files.get(annPath).text);
  eq(parsed2.extraHeight, 900);
  eq(parsed2.strokes.length, 2);
  eq(parsed2.strokes[1], { color: 'red', width: 6, points: [[1, 2], [3, 4]] });

  const sameStoreAgain = await store.load(img);
  const sameStoreAgain2 = await store.load(img);
  ok(sameStoreAgain === sameStoreAgain2, 'cache hit returns same object');
  eq(sameStoreAgain.extraHeight, 900);

  const store2 = new AnnotationStore({ vault });
  const loaded = await store2.load(img);
  eq(loaded, parsed2, 'fresh store loads persisted annotation');
  eq(loaded.image, img);
  eq(loaded.extraHeight, 900);
  eq(loaded.strokes.length, 2);

  const badPath = '手写批注/notes_assets__bad.jpg.json';
  vault.files.set(badPath, { path: badPath, text: '{oops' });
  eq(await store2.load('notes_assets/bad.jpg'), null, 'corrupted JSON loads as null');

  const img2 = 'notes_assets/p02_b.jpg';
  const path2 = '手写批注/notes_assets__p02_b.json';
  const snaps = [610, 620, 630].map((h) => ({ version: 1, image: img2, imageHeight: 1125, extraHeight: h, strokes: [] }));
  const statusesRapid = [];
  store.scheduleSave(img2, () => snaps[0], (s) => statusesRapid.push(s));
  store.scheduleSave(img2, () => snaps[1], (s) => statusesRapid.push(s));
  store.scheduleSave(img2, () => snaps[2], (s) => statusesRapid.push(s));
  eq(store.getCached(img2).extraHeight, 630);
  eq(statusesRapid, ['saving', 'saving', 'saving']);
  await store.flushAll();
  const file2 = vault.files.get(path2);
  ok(!!file2, 'rapid saves wrote file');
  eq(JSON.parse(file2.text).extraHeight, 630);
  eq(vault.createCalls.filter((p) => p === path2).length, 1);
  eq(vault.createFolderCalls.length, 1);
  eq(statusesRapid[statusesRapid.length - 1], 'saved');

  const img3 = 'notes_assets/p03_c.jpg';
  const path3 = '手写批注/notes_assets__p03_c.json';
  vault.files.set(path3, {
    path: path3,
    text: P.serializeAnnotation({ image: img3, imageHeight: 1125, extraHeight: 0, strokes: [] })
  });
  vault.modifyDelay = 40;
  vault.active = 0;
  vault.maxActive = 0;
  vault.modifyCalls.length = 0;
  vault.modifyTexts.length = 0;
  const snapA = { version: 1, image: img3, imageHeight: 1125, extraHeight: 100, strokes: [] };
  const snapB = { version: 1, image: img3, imageHeight: 1125, extraHeight: 200, strokes: [{ color: 'blue', width: 8, points: [[5, 5]] }] };
  store.scheduleSave(img3, () => snapA);
  const pA = store.flush(img3);
  store.scheduleSave(img3, () => snapB);
  const pB = store.flush(img3);
  await Promise.all([pA, pB]);
  vault.modifyDelay = 0;
  eq(vault.maxActive, 1, 'writes are serialized');
  eq(vault.modifyCalls.length, 2);
  eq(vault.modifyTexts.map((x) => JSON.parse(x.text).extraHeight), [100, 200]);
  eq(JSON.parse(vault.files.get(path3).text).extraHeight, 200);
  eq(JSON.parse(vault.files.get(path3).text).strokes.length, 1);

  const imgErr = 'notes_assets/p04_err.jpg';
  const pathErr = '手写批注/notes_assets__p04_err.json';
  vault.folders.add(pathErr);
  const statusesErr = [];
  store.scheduleSave(imgErr, () => ({ version: 1, image: imgErr, imageHeight: 1125, extraHeight: 5, strokes: [] }), (s) => statusesErr.push(s));
  await store.flush(imgErr);
  eq(statusesErr, ['saving', 'error']);
  eq(await store.flush('手写批注/none.json'), undefined, 'flush with nothing pending resolves');

  const raceVault = new RaceVault();
  const raceStore = new AnnotationStore({ vault: raceVault });
  const imgRace = 'notes_assets/p06_race.jpg';
  const statusesRace = [];
  raceStore.scheduleSave(imgRace, () => ({ version: 1, image: imgRace, imageHeight: 1125, extraHeight: 321, strokes: [] }), (s) => statusesRace.push(s));
  await raceStore.flush(imgRace);
  eq(statusesRace, ['saving', 'saved']);
  eq(raceVault.modifyCalls, ['手写批注/notes_assets__p06_race.json']);
  eq(JSON.parse(raceVault.files.get('手写批注/notes_assets__p06_race.json').text).extraHeight, 321);

  const imgAuto = 'notes_assets/p05_auto.jpg';
  store.scheduleSave(imgAuto, () => ({ version: 1, image: imgAuto, imageHeight: 1125, extraHeight: 777, strokes: [] }));
  await new Promise((r) => setTimeout(r, 600));
  const autoFile = vault.files.get('手写批注/notes_assets__p05_auto.json');
  ok(!!autoFile, 'debounced timer saved automatically');
  eq(JSON.parse(autoFile.text).extraHeight, 777);

  store.dispose();
  store2.dispose();
  raceStore.dispose();

  /* ========================================================================
   * 手写批注：detached 元素与上下文判定回归
   * ====================================================================== */
  {
    const mkImg = (src, closestFn, dataset) => ({
      tagName: 'IMG',
      dataset: dataset || {},
      getAttribute(k) {
        return k === 'src' ? src : null;
      },
      closest: closestFn || function () {
        return null;
      }
    });
    // detached：Obsidian postprocessor 回调时 el 尚未挂进 .markdown-reading-view
    const detachedImg = mkImg('app://local/notes_assets/p01_a.jpg');
    const detachedEl = {
      tagName: 'DIV',
      isConnected: false,
      querySelectorAll(sel) {
        return sel.indexOf('img') >= 0 ? [detachedImg] : [];
      },
      closest() {
        return null;
      }
    };
    const courseCtx = { sourcePath: '课程笔记/P01 导学.md' };

    ok(P.shouldProcessHandwriting(detachedEl, courseCtx), 'detached reading-view el allowed');
    ok(!P.shouldProcessHandwriting(detachedEl, { sourcePath: '知识点/KP001 控制.md' }), 'non-course note skipped');
    ok(!P.shouldProcessHandwriting(detachedEl, {}), 'missing sourcePath skipped');
    ok(!P.shouldProcessHandwriting(null, courseCtx), 'null el skipped');

    const mkScopedEl = (matchSel) => ({
      tagName: 'DIV',
      querySelectorAll() {
        return [];
      },
      closest(sel) {
        return sel.indexOf(matchSel) >= 0 ? { tagName: 'DIV' } : null;
      }
    });
    ok(!P.shouldProcessHandwriting(mkScopedEl('.cm-editor'), courseCtx), 'live preview .cm-editor skipped');
    ok(!P.shouldProcessHandwriting(mkScopedEl('.markdown-source-view'), courseCtx), 'source view skipped');
    ok(!P.shouldProcessHandwriting(mkScopedEl('.markdown-embed'), courseCtx), 'markdown-embed skipped');
    ok(
      !P.shouldProcessHandwriting(detachedEl, { sourcePath: '课程笔记/P01 导学.md', containerEl: mkScopedEl('.cm-editor') }),
      'ctx.containerEl inside editor skipped'
    );
    ok(
      P.shouldProcessHandwriting(detachedEl, { sourcePath: '课程笔记/P01 导学.md', containerEl: detachedEl }),
      'ctx.containerEl === el allowed'
    );

    eq(P.collectHandwritingImages(detachedEl), [detachedImg], 'detached el finds img');
    eq(P.collectHandwritingImages(null), []);
    ok(P.isHandwritingImageEligible(detachedImg), 'detached img eligible');
    eq(P.resolveImagePathFromImg(detachedImg), 'notes_assets/p01_a.jpg');
    ok(!P.isHandwritingImageEligible(mkImg('notes_assets/a.jpg', (s) => (s.indexOf('a') >= 0 ? {} : null))), 'img inside link skipped');
    ok(
      !P.isHandwritingImageEligible(mkImg('notes_assets/a.jpg', (s) => (s.indexOf('sn-hw') >= 0 || s.indexOf('data-sn-hw') >= 0 ? {} : null))),
      'img inside existing handwriting component skipped'
    );
    ok(
      !P.isHandwritingImageEligible(mkImg('notes_assets/a.jpg', (s) => (s.indexOf('.markdown-embed') >= 0 ? {} : null))),
      'img inside markdown embed skipped'
    );
    ok(!P.isHandwritingImageEligible(mkImg('notes_assets/a.jpg', null, { snHwAttached: '1' })), 'already attached img skipped');
    ok(!P.isHandwritingImageEligible(mkImg('https://example.com/x.png')), 'non notes_assets img skipped');

    // 走真实 processHandwriting，只替换组件工厂（Node 无 DOM）
    const plugin = Object.create(C.prototype);
    plugin.store = {};
    plugin.components = new Set();
    const created = [];
    plugin._createHandwritingComponent = function (img, imagePath, sourcePath) {
      const comp = {
        img: img,
        imagePath: imagePath,
        sourcePath: sourcePath,
        mounted: false,
        initialized: false,
        destroyed: false,
        mount() {
          this.mounted = true;
        },
        init() {
          this.initialized = true;
        },
        destroy() {
          this.destroyed = true;
        }
      };
      created.push(comp);
      return comp;
    };

    const imgA = mkImg('app://local/notes_assets/p01_a.jpg');
    const elA = {
      tagName: 'DIV',
      querySelectorAll() {
        return [imgA, imgA];
      },
      closest() {
        return null;
      }
    };
    plugin.processHandwriting(elA, courseCtx);
    eq(created.length, 1, 'detached element processed by processHandwriting');
    eq(plugin.components.size, 1);
    eq(created[0].imagePath, 'notes_assets/p01_a.jpg');
    eq(created[0].sourcePath, '课程笔记/P01 导学.md');
    ok(created[0].mounted && created[0].initialized, 'component mounted and initialized');
    eq(imgA.dataset.snHwAttached, '1');

    plugin.processHandwriting(elA, courseCtx);
    eq(created.length, 1, 'duplicate postprocessor call does not attach twice');
    eq(plugin.components.size, 1);

    const imgB = mkImg('notes_assets/p01_b.jpg');
    const editorEl = {
      tagName: 'DIV',
      querySelectorAll() {
        return [imgB];
      },
      closest(sel) {
        return sel.indexOf('.cm-editor') >= 0 ? {} : null;
      }
    };
    plugin.processHandwriting(editorEl, courseCtx);
    eq(created.length, 1, 'editor element skipped in processHandwriting');
    eq(plugin.components.size, 1);

    const imgC = mkImg('notes_assets/p01_c.jpg');
    plugin.processHandwriting(
      {
        tagName: 'DIV',
        querySelectorAll() {
          return [imgC];
        },
        closest() {
          return null;
        }
      },
      { sourcePath: '知识点/KP001 控制.md' }
    );
    eq(created.length, 1, 'non-course note skipped in processHandwriting');

    created[0].onDestroyed(created[0]);
    eq(plugin.components.size, 0, 'onDestroyed removes component');
  }

  /* ========================================================================
   * 原生 Graph：颜色转换、路径与打开节点收集
   * ====================================================================== */
  {
    eq(P.hexToRgbInt('#f59e0b'), 0xf59e0b);
    eq(P.hexToRgbInt('#fff'), 0xffffff);
    eq(P.hexToRgbInt('1d4ed8'), 0x1d4ed8);
    eq(P.hexToRgbInt('#12345'), null);
    eq(P.hexToRgbInt(null), null);
    eq(P.rgbIntToHex(0xf59e0b), '#f59e0b');
    eq(P.rgbIntToHex(0), '#000000');
    eq(P.rgbIntToHex('x'), null);
    eq(P.rgbIntToHex(P.hexToRgbInt('#1d4ed8')), '#1d4ed8');
    eq(P.makeNodeColor(0xf59e0b, 0.5), { a: 0.5, rgb: 0xf59e0b });
    eq(P.makeNodeColor(0xf59e0b), { a: 1, rgb: 0xf59e0b });
    ok(P.isNodeColor({ a: 1, rgb: 123 }));
    ok(!P.isNodeColor({ a: '1', rgb: 123 }));
    ok(!P.isNodeColor(null));
    ok(P.sameNodeColor({ a: 1, rgb: 2 }, { a: 1, rgb: 2 }));
    ok(!P.sameNodeColor({ a: 1, rgb: 2 }, { a: 1, rgb: 3 }));
    ok(!P.sameNodeColor(null, { a: 1, rgb: 2 }));
    ok(P.sameNodeColor(null, null));
    eq(P.normalizeNodeColor(null, { a: 0.3, rgb: 0x112233 }), { a: 0.3, rgb: 0x112233 });
    eq(P.normalizeNodeColor({ a: 0.8, rgb: 0x445566 }, null), { a: 0.8, rgb: 0x445566 });
    eq(P.normalizeNodeColor(undefined, undefined), { a: 1, rgb: 0x999999 });

    eq(P.graphPathKey('知识点\\KP001 控制.md'), '知识点/KP001 控制');
    eq(P.graphPathKey('/知识点/KP001 控制.MD'), '知识点/KP001 控制');
    eq(P.graphPathKey('tag:#知识点'), '');
    eq(P.graphPathKey('#知识点'), '');
    eq(P.graphPathKey(''), '');
    eq(P.nodeGraphPathKeys({ path: '知识点/KP001 x.md' }), ['知识点/KP001 x']);
    eq(P.nodeGraphPathKeys({ id: '知识点/KP001 x.md' }), ['知识点/KP001 x']);
    eq(P.nodeGraphPathKeys({ id: 'tag:#知识点' }), []);
    eq(P.nodeGraphPathKeys({ id: '知识点/KP001 x.md', path: '知识点/KP001 x' }), ['知识点/KP001 x']);
    eq(P.nodeGraphPathKeys({ file: { path: '知识点/KP002 y.md' } }), ['知识点/KP002 y']);
    eq(P.nodeGraphPathKeys(null), []);

    const leaves = [
      { view: { getViewType: () => 'markdown', file: { path: '知识点/KP001 控制.md' } } },
      { view: { getViewType: () => 'markdown', file: { path: '知识点/KP002 反馈.md' } } },
      { view: { getViewType: () => 'markdown', file: { path: '知识点/KP001 控制.md' } } },
      { view: { getViewType: () => 'markdown', file: null } },
      { view: { getViewType: () => 'graph', file: { path: '知识点/KP003 不应收集.md' } } },
      { view: { getViewType: () => 'markdown', state: { file: '课程笔记/P01 导学.md' } } },
      { view: { getViewType: () => 'markdown', file: { path: 'notes_assets/x.png' } } }
    ];
    const ws = {
      getLeavesOfType(t) {
        return t === 'markdown' ? leaves : [];
      }
    };
    const expectedOpen = ['知识点/KP001 控制.md', '知识点/KP002 反馈.md', '课程笔记/P01 导学.md'].sort();
    eq(P.collectOpenMarkdownPaths(ws), expectedOpen, 'open markdown paths collected and deduped');
    leaves.splice(1, 1);
    eq(P.collectOpenMarkdownPaths(ws), ['知识点/KP001 控制.md', '课程笔记/P01 导学.md'].sort(), 'closing a leaf removes path');
    eq(P.collectOpenMarkdownPaths(null), []);
    eq(P.collectOpenMarkdownPaths({}), []);

    // 能力检测
    eq(P.detectGraphRenderer(null).supported, false);
    eq(P.detectGraphRenderer({}).reason, 'no-renderer');
    eq(P.detectGraphRenderer({ renderer: { nodes: 'nope' } }).reason, 'renderer-shape');
    eq(P.detectGraphRenderer({ renderer: { nodes: [123] } }).reason, 'node-shape');
    eq(P.detectGraphRenderer({ renderer: { nodes: [Object.freeze({ id: 'x.md' })] } }).reason, 'node-shape');
    const fill = { a: 1, rgb: 0x999999 };
    const goodCap = P.detectGraphRenderer({
      renderer: { nodes: [{ id: 'a.md', color: { a: 1, rgb: 0x999999 } }], colors: { fill: fill }, changed() {} }
    });
    ok(goodCap.supported && goodCap.canRepaint && goodCap.hasFill && !goodCap.canSetData);
    ok(P.detectGraphRenderer({ renderer: { nodes: [], colors: {} } }).supported, 'empty node list still supported');
  }

  /* ========================================================================
   * 原生 Graph：planGraphHighlight 纯逻辑
   * ====================================================================== */
  {
    const fill = { a: 1, rgb: 0x999999 };
    const hi = P.makeNodeColor(P.hexToRgbInt(P.GRAPH_HIGHLIGHT_COLOR), 1);
    const state = new Map();
    const nodes = [
      { id: '知识点/A.md', color: { a: 1, rgb: 0x999999 } },
      { id: '知识点/B.md', color: { a: 1, rgb: 0x123456 } },
      { id: '知识点/C.md' },
      { id: 'tag:#知识点' }
    ];
    let plan = P.planGraphHighlight(nodes, ['知识点/A.md', '知识点/B.md'], state, hi, fill);
    eq(plan.highlighted, 2);
    eq(plan.restored, 0);
    eq(plan.ops.length, 2);
    ok(plan.changed && plan.needsRepaint, 'first highlight needs repaint');
    eq(state.size, 2, 'state tracks touched nodes only');
    for (const op of plan.ops) op.node.color = op.color;
    eq(nodes[0].color, hi);
    eq(nodes[1].color, hi);
    eq(nodes[2].color, undefined, 'closed/unrelated node untouched');
    eq(nodes[3].color, undefined, 'tag node untouched');

    plan = P.planGraphHighlight(nodes, ['知识点/A.md', '知识点/B.md'], state, hi, fill);
    eq(plan.ops.length, 0, 'steady state emits no ops');
    ok(!plan.changed && !plan.needsRepaint, 'steady state does not repaint');

    // 关闭 B：恢复 B 原有的自定义色（如 colorGroup），A 仍高亮
    plan = P.planGraphHighlight(nodes, ['知识点/A.md'], state, hi, fill);
    eq(plan.highlighted, 1);
    eq(plan.restored, 1);
    eq(plan.ops.length, 1);
    ok(plan.needsRepaint, 'restore needs repaint');
    for (const op of plan.ops) op.node.color = op.color;
    eq(nodes[0].color, hi);
    eq(nodes[1].color, { a: 1, rgb: 0x123456 }, 'custom original color restored');
    ok(!state.has(nodes[1]));

    // 原色为 undefined 时恢复到 fill
    const state2 = new Map();
    const nodeNoColor = { id: '知识点/C.md' };
    plan = P.planGraphHighlight([nodeNoColor], ['知识点/C.md'], state2, hi, fill);
    nodeNoColor.color = plan.ops[0].color;
    eq(nodeNoColor.color, hi);
    plan = P.planGraphHighlight([nodeNoColor], [], state2, hi, fill);
    eq(plan.restored, 1);
    eq(plan.ops[0].color, fill, 'undefined original restored to renderer fill');
    nodeNoColor.color = plan.ops[0].color;

    // Obsidian 动画把已高亮节点重置回 fill：重涂但不请求重绘
    const nodeAnim = { id: '知识点/A.md', color: { a: 1, rgb: 0x999999 } };
    const stateAnim = new Map();
    plan = P.planGraphHighlight([nodeAnim], ['知识点/A.md'], stateAnim, hi, fill);
    nodeAnim.color = plan.ops[0].color;
    nodeAnim.color = { a: 1, rgb: 0x999999 };
    plan = P.planGraphHighlight([nodeAnim], ['知识点/A.md'], stateAnim, hi, fill);
    eq(plan.ops.length, 1);
    ok(plan.changed && !plan.needsRepaint, 're-assert after reset does not spam repaint');
    eq(stateAnim.get(nodeAnim), { a: 1, rgb: 0x999999 }, 'original color kept as it was before first highlight');

    // 节点集合重建：旧节点从 state 清除，新节点重新保存原色
    const state3 = new Map();
    const oldNode = { id: 'a.md' };
    plan = P.planGraphHighlight([oldNode], ['a.md'], state3, hi, fill);
    eq(state3.size, 1);
    plan = P.planGraphHighlight([], ['a.md'], state3, hi, fill);
    eq(state3.size, 0, 'stale nodes dropped from state');
    const rebuilt = { id: 'a.md', color: { a: 1, rgb: 0x777777 } };
    plan = P.planGraphHighlight([rebuilt], ['a.md'], state3, hi, fill);
    eq(plan.highlighted, 1);
    eq(state3.get(rebuilt), { a: 1, rgb: 0x777777 }, 'rebuilt node saves its own original color');
  }

  /* ========================================================================
   * 原生 Graph：GraphHighlighter 多分页 / 关闭恢复 / 卸载还原 / 降级
   * ====================================================================== */
  {
    function makeFixture(opts) {
      opts = opts || {};
      const handlers = {};
      const refs = new Set();
      let changedCalls = 0;
      const nodeKeys = opts.nodeKeys || ['知识点/KP001 控制.md', '知识点/KP002 反馈.md', '知识点/KP003 稳态.md'];
      const graphNodes = nodeKeys.map((p, i) => ({
        id: p,
        color: i === 2 && opts.customNode2 ? { a: 1, rgb: 0xdc2626 } : undefined
      }));
      for (const n of graphNodes) {
        if (n.id === '知识点/KP001 控制.md' || n.id === '知识点/KP002 反馈.md') n.color = { a: 1, rgb: 0x999999 };
      }
      const renderer = {
        nodes: graphNodes,
        colors: { fill: { a: 1, rgb: 0x999999 } },
        changed() {
          changedCalls++;
        }
      };
      const graphLeaf = {
        view: {
          getViewType: () => 'graph',
          renderer: opts.rendererOverride !== undefined ? opts.rendererOverride : renderer
        }
      };
      const mdLeaves = [
        { view: { getViewType: () => 'markdown', file: { path: '知识点/KP001 控制.md' } } },
        { view: { getViewType: () => 'markdown', file: { path: '知识点/KP002 反馈.md' } } }
      ];
      const localLeaves = [];
      const ws = {
        on(evt, fn) {
          const ref = { evt: evt, fn: fn };
          (handlers[evt] = handlers[evt] || []).push(ref);
          refs.add(ref);
          return ref;
        },
        offref(ref) {
          refs.delete(ref);
          const arr = handlers[ref.evt] || [];
          const i = arr.indexOf(ref);
          if (i >= 0) arr.splice(i, 1);
        },
        fire(evt) {
          const arr = (handlers[evt] || []).slice();
          for (const r of arr) r.fn();
        },
        getLeavesOfType(t) {
          if (t === 'markdown') return mdLeaves;
          if (t === 'graph') return [graphLeaf];
          if (t === 'localgraph') return localLeaves;
          return [];
        }
      };
      return {
        ws: ws,
        app: { workspace: ws },
        graphNodes: graphNodes,
        renderer: renderer,
        graphLeaf: graphLeaf,
        mdLeaves: mdLeaves,
        localLeaves: localLeaves,
        handlers: handlers,
        refs: refs,
        changedCalls: () => changedCalls,
        resetChangedCalls: () => {
          changedCalls = 0;
        }
      };
    }

    // --- 多分页打开、关闭恢复、事件驱动 ---
    const fx = makeFixture({ customNode2: true });
    const h = new C.__internals.GraphHighlighter({ app: fx.app });
    h.start();
    eq(fx.refs.size, 3, 'workspace events registered');
    ok(!!fx.handlers['active-leaf-change'] && !!fx.handlers['layout-change'] && !!fx.handlers['file-open']);

    let summary = h.refresh();
    eq(summary.leaves, 1);
    eq(summary.painted, 1);
    eq(summary.skipped, 0);
    eq(summary.highlighted, 2);
    eq(summary.restored, 0);
    eq(summary.changed, 1);
    eq(fx.changedCalls(), 1, 'renderer.changed() called once on first paint');
    const hi = { a: 1, rgb: 0xf59e0b };
    eq(fx.graphNodes[0].color, hi, 'KP001 highlighted');
    eq(fx.graphNodes[1].color, hi, 'KP002 highlighted (two open tabs)');
    eq(fx.graphNodes[2].color, { a: 1, rgb: 0xdc2626 }, 'closed KP003 keeps its original custom color');

    fx.resetChangedCalls();
    summary = h.refresh();
    eq(summary.changed, 0);
    eq(fx.changedCalls(), 0, 'no repaint when colors unchanged');

    // 关闭 KP002 的标签页 → layout-change 事件触发去抖刷新
    fx.mdLeaves.pop();
    fx.ws.fire('layout-change');
    await new Promise((r) => setTimeout(r, 120));
    eq(fx.graphNodes[1].color, { a: 1, rgb: 0x999999 }, 'closed note restored to fill');
    eq(fx.graphNodes[0].color, hi, 'still-open note stays highlighted');
    eq(fx.changedCalls(), 1, 'event-driven refresh repainted once');

    // 新开 KP003（原本带自定义色）→ active-leaf-change
    fx.mdLeaves.push({ view: { getViewType: () => 'markdown', file: { path: '知识点/KP003 稳态.md' } } });
    fx.mdLeaves.push({ view: { getViewType: () => 'markdown', file: { path: '知识点/KP003 稳态.md' } } });
    fx.resetChangedCalls();
    fx.ws.fire('active-leaf-change');
    await new Promise((r) => setTimeout(r, 120));
    eq(fx.graphNodes[2].color, hi, 'KP003 highlighted from active-leaf-change (deduped tabs)');
    eq(fx.changedCalls(), 1);

    // 关闭所有打开节点 → 恢复自定义原色
    fx.mdLeaves.length = 0;
    fx.resetChangedCalls();
    summary = h.refresh();
    eq(summary.highlighted, 0);
    eq(summary.restored, 2);
    eq(fx.graphNodes[0].color, { a: 1, rgb: 0x999999 });
    eq(fx.graphNodes[1].color, { a: 1, rgb: 0x999999 });
    eq(fx.graphNodes[2].color, { a: 1, rgb: 0xdc2626 }, 'custom original color restored, not fill');
    eq(fx.changedCalls(), 1);

    // 再打开一个，然后 destroy 卸载 → 全部还原且解绑事件
    fx.mdLeaves.push({ view: { getViewType: () => 'markdown', file: { path: '知识点/KP001 控制.md' } } });
    h.refresh();
    eq(fx.graphNodes[0].color, hi);
    fx.resetChangedCalls();
    h.destroy();
    eq(fx.graphNodes[0].color, { a: 1, rgb: 0x999999 }, 'destroy restores node colors');
    eq(fx.changedCalls(), 1);
    eq(fx.refs.size, 0, 'destroy removes workspace listeners');
    h.destroy();
    eq(h.refresh().leaves, 0, 'refresh after destroy is a no-op');
    fx.mdLeaves.push({ view: { getViewType: () => 'markdown', file: { path: '知识点/KP002 反馈.md' } } });
    fx.resetChangedCalls();
    fx.ws.fire('file-open');
    await new Promise((r) => setTimeout(r, 120));
    eq(fx.changedCalls(), 0, 'no repaint after destroy');
    eq(fx.graphNodes[0].color, { a: 1, rgb: 0x999999 }, 'colors stay restored after destroy');

    // --- localgraph 同样处理 ---
    const fxLocal = makeFixture();
    const localRenderer = { nodes: [{ id: '知识点/KP001 控制.md' }], colors: { fill: { a: 1, rgb: 0x999999 } }, changed() {} };
    fxLocal.localLeaves.push({ view: { getViewType: () => 'localgraph', renderer: localRenderer } });
    const hLocal = new C.__internals.GraphHighlighter({ app: fxLocal.app });
    hLocal.start();
    summary = hLocal.refresh();
    eq(summary.painted, 2, 'graph and localgraph leaves both painted');
    eq(localRenderer.nodes[0].color, hi, 'localgraph node highlighted');
    hLocal.destroy();
    eq(localRenderer.nodes[0].color, { a: 1, rgb: 0x999999 }, 'localgraph node restored on destroy');
    eq(fxLocal.graphNodes[0].color, { a: 1, rgb: 0x999999 }, 'global graph restored on destroy');

    // --- renderer 结构异常：静默降级 + console.warn 一次 ---
    const warns = [];
    const origWarn = console.warn;
    console.warn = function () {
      warns.push(Array.prototype.slice.call(arguments).join(' '));
    };
    try {
      const fxBad = makeFixture({ rendererOverride: { nodes: 'broken' } });
      const hBad = new C.__internals.GraphHighlighter({ app: fxBad.app });
      hBad.start();
      let badSummary = hBad.refresh();
      eq(badSummary.painted, 0);
      eq(badSummary.skipped, 1);
      badSummary = hBad.refresh();
      eq(badSummary.painted, 0);
      eq(warns.length, 1, 'unsupported renderer warns exactly once');
      ok(warns[0].indexOf('Graph') >= 0, 'warning mentions Graph');
      hBad.destroy();

      // 缺少 renderer（图谱尚未加载）→ 不告警
      const fxLoading = makeFixture({ rendererOverride: null });
      const hLoading = new C.__internals.GraphHighlighter({ app: fxLoading.app });
      hLoading.start();
      eq(hLoading.refresh().skipped, 1);
      eq(warns.length, 1, 'loading graph without renderer does not warn');
      hLoading.destroy();

      // renderer 缺少 changed()：节点颜色仍写入，告警一次
      const plainRenderer = { nodes: [{ id: '知识点/KP001 控制.md' }], colors: { fill: { a: 1, rgb: 0x999999 } } };
      const fxPlain = makeFixture({ rendererOverride: plainRenderer });
      const hPlain = new C.__internals.GraphHighlighter({ app: fxPlain.app });
      hPlain.start();
      const plainSummary = hPlain.refresh();
      eq(plainSummary.painted, 1);
      eq(plainSummary.changed, 0);
      eq(plainRenderer.nodes[0].color, hi, 'color written even without changed()');
      eq(warns.length, 2, 'missing changed() warns once');
      hPlain.destroy();
      eq(plainRenderer.nodes[0].color, { a: 1, rgb: 0x999999 }, 'node without original color restored to fill');

      // 完全无 workspace API 也不抛错
      const hEmpty = new C.__internals.GraphHighlighter({ app: {} });
      hEmpty.start();
      eq(hEmpty.refresh().leaves, 0);
      hEmpty.destroy();
    } finally {
      console.warn = origWarn;
    }
  }
  /* ---------- PURE：手写图片路径解析（resolveImagePathDetailed） ---------- */
  {
    const mk = (attrs, embedAttrs, extra) => {
      const img = {
        tagName: 'IMG',
        getAttribute(k) {
          return attrs && Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
        },
        closest(sel) {
          if (!embedAttrs) return null;
          if (sel.indexOf('internal-embed') >= 0) {
            return {
              tagName: 'SPAN',
              getAttribute(k) {
                return Object.prototype.hasOwnProperty.call(embedAttrs, k) ? embedAttrs[k] : null;
              }
            };
          }
          return null;
        }
      };
      return Object.assign(img, extra || {});
    };

    const src1 = 'app://local/C:%5CVault%5Cnotes_assets%5Cp03_0346_%E8%AF%AF%E5%B7%AE.jpg?x=1#y';
    const img1 = mk({ src: src1 });
    eq(P.resolveImagePathDetailed(img1), { path: 'notes_assets/p03_0346_误差.jpg', candidates: [src1] });
    eq(P.resolveImagePathFromImg(img1), 'notes_assets/p03_0346_误差.jpg');

    eq(P.resolveImagePathDetailed(mk({ src: 'blob:xyz', alt: 'notes_assets/%25E8%25AF%25AF.png' })), {
      path: 'notes_assets/误.png',
      candidates: ['notes_assets/%25E8%25AF%25AF.png']
    });
    const winSrc = 'C:\\Vault\\notes_assets\\p02.png';
    eq(P.resolveImagePathDetailed(mk({ src: winSrc })), { path: 'notes_assets/p02.png', candidates: [winSrc] });
    const encSrc = 'app://local/notes_assets%2Fp04.png';
    eq(P.resolveImagePathDetailed(mk({ src: encSrc })), { path: 'notes_assets/p04.png', candidates: [encSrc] });
    eq(P.resolveImagePathDetailed(mk({}, { 'data-href': 'notes_assets/embed_href.webp' })), {
      path: 'notes_assets/embed_href.webp',
      candidates: ['notes_assets/embed_href.webp']
    });
    eq(P.resolveImagePathDetailed(mk({ src: 'blob:nope', 'data-src': 'notes_assets/ds.jpg' })), {
      path: 'notes_assets/ds.jpg',
      candidates: ['notes_assets/ds.jpg']
    });
    eq(P.resolveImagePathDetailed(mk({ src: 'blob:nope' }, null, { currentSrc: 'app://local/notes_assets/cur.gif' })), {
      path: 'notes_assets/cur.gif',
      candidates: ['blob:nope', 'app://local/notes_assets/cur.gif']
    });
    eq(P.resolveImagePathDetailed(mk({ alt: '"notes_assets/quoted.png"', src: 'blob:x' })), {
      path: 'notes_assets/quoted.png',
      candidates: ['"notes_assets/quoted.png"']
    });
    eq(P.resolveImagePathDetailed(mk({ src: 'blob:only' })), { path: null, candidates: ['blob:only'] });
    eq(P.resolveImagePathDetailed(mk({ src: 'https://example.com/x.png' })), {
      path: null,
      candidates: ['https://example.com/x.png']
    });

    eq(P.sanitizeImageCandidate('blob:abc'), null);
    eq(P.sanitizeImageCandidate('data:image/png;base64,AAAA'), null);
    eq(P.sanitizeImageCandidate('javascript:alert(1)'), null);
    eq(P.sanitizeImageCandidate(''), null);
    eq(P.sanitizeImageCandidate(null), null);
    eq(P.sanitizeImageCandidate('notes_assets/not-an-image.txt'), null);
    eq(P.sanitizeImageCandidate('"notes_assets/ok.jpg"'), 'notes_assets/ok.jpg');
  }

  /* ---------- PURE：课程笔记路径 / 课次 / 打开 Pxx 展开该课 KP ---------- */
  {
    ok(P.isCourseNotePath('课程笔记/P01 导学.md'), 'course note path');
    ok(P.isCourseNotePath('课程笔记\\P02 过程控制概述.md'), 'course note path with backslash');
    ok(!P.isCourseNotePath('知识点/KP017 比值控制.md'), 'kp path is not course note');
    ok(!P.isCourseNotePath('课程视频/P01 导学.md'), 'course video path is not course note');
    ok(!P.isCourseNotePath(''), 'empty path is not course note');
    ok(!P.isCourseNotePath(null), 'null path is not course note');

    eq(P.lessonFromOpenPath('课程笔记/P03 2-1 仪表与阀门.md'), 'P03');
    eq(P.lessonFromOpenPath('课程视频/P03 2-1 仪表与阀门.md'), 'P03');
    eq(P.lessonFromOpenPath('课程笔记/P3 x.md'), 'P03');
    eq(P.lessonFromOpenPath('课程笔记\\P12 3-1.md'), 'P12');
    eq(P.lessonFromOpenPath('知识点/KP017 比值控制.md'), null);
    eq(P.lessonFromOpenPath('课程笔记/00 课程总览.md'), null);
    eq(P.lessonFromOpenPath(''), null);
    eq(P.lessonFromOpenPath(null), null);

    const COURSE = '课程笔记/P03 2-1 仪表与阀门.md';
    const VIDEO = '课程视频/P03 2-1 仪表与阀门.md';
    const KP017 = '知识点/KP017 比值控制.md';
    const KP018 = '知识点/KP018 串级控制.md';
    const KP019 = '知识点/KP019 前馈控制.md';
    const KP099 = '知识点/KP099 缺 kind.md';
    const graphNodes = [
      { id: 'p03-s1', kind: '课程视频', lesson: 'P03', file: VIDEO },
      { id: 'p03-s2', kind: '知识点', lesson: 'P03', file: KP017 },
      { id: 'p03-s3', kind: '知识点', lesson: 'P03', file: KP018 },
      { id: 'p04-s2', kind: '知识点', lesson: 'P04', file: KP019 },
      { id: 'p03-x', kind: '知识点', lesson: 'P03', file: KP099 }
    ];

    eq(P.expandOpenHighlightKeys([COURSE], graphNodes), [
      '课程笔记/P03 2-1 仪表与阀门',
      '知识点/KP017 比值控制',
      '知识点/KP018 串级控制',
      '知识点/KP099 缺 kind'
    ]);
    eq(P.expandOpenHighlightKeys([VIDEO], graphNodes), [
      '课程视频/P03 2-1 仪表与阀门',
      '知识点/KP017 比值控制',
      '知识点/KP018 串级控制',
      '知识点/KP099 缺 kind'
    ]);
    eq(P.expandOpenHighlightKeys([COURSE, KP019], graphNodes), [
      '课程笔记/P03 2-1 仪表与阀门',
      '知识点/KP019 前馈控制',
      '知识点/KP017 比值控制',
      '知识点/KP018 串级控制',
      '知识点/KP099 缺 kind'
    ]);
    eq(P.expandOpenHighlightKeys([KP019], graphNodes), ['知识点/KP019 前馈控制']);
    eq(P.expandOpenHighlightKeys([], graphNodes), []);
    eq(P.expandOpenHighlightKeys(null, null), []);
    eq(P.expandOpenHighlightKeys([COURSE], null), ['课程笔记/P03 2-1 仪表与阀门']);
  }

  /* ---------- GraphHighlighter：加载 knowledge_graph.json 并展开打开 Pxx 该课 KP ---------- */
  {
    const origWarn = console.warn;
    const warns = [];
    console.warn = function () {
      warns.push(Array.prototype.map.call(arguments, String).join(' '));
    };
    try {
      const GRAPH_PATH = P.KNOWLEDGE_GRAPH_PATH;
      const COURSE_P03 = '课程笔记/P03 2-1 仪表与阀门.md';
      const VIDEO_P03 = '课程视频/P03 2-1 仪表与阀门.md';
      const KP017 = '知识点/KP017 比值控制.md';
      const KP018 = '知识点/KP018 串级控制.md';
      const KP019 = '知识点/KP019 前馈控制.md';
      const KP020 = '知识点/KP020 积分控制.md';
      const KP021 = '知识点/KP021 微分控制.md';
      const hi = { a: 1, rgb: 0xf59e0b };
      const fill = { a: 1, rgb: 0x999999 };

      const baseGraph = [
        { id: 'p03-s1', kind: '课程视频', lesson: 'P03', file: VIDEO_P03 },
        { id: 'p03-s2', kind: '知识点', lesson: 'P03', file: KP017 },
        { id: 'p03-s3', kind: '知识点', lesson: 'P03', file: KP018 },
        { id: 'p04-s2', kind: '知识点', lesson: 'P04', file: KP019 }
      ];
      const graphFile = { path: GRAPH_PATH, stat: { mtime: 1000 }, text: '' };
      const setGraph = (nodes, mtime) => {
        graphFile.text = JSON.stringify({ meta: {}, nodes, edges: [] });
        graphFile.stat.mtime = mtime;
      };
      const makeBus = () => {
        const handlers = {};
        const refs = new Set();
        return {
          handlers,
          refs,
          on(evt, fn) {
            if (!handlers[evt]) handlers[evt] = [];
            handlers[evt].push(fn);
            const ref = { evt, fn };
            refs.add(ref);
            return ref;
          },
          offref(ref) {
            refs.delete(ref);
            const arr = handlers[ref.evt] || [];
            const i = arr.indexOf(ref.fn);
            if (i >= 0) arr.splice(i, 1);
          },
          fire(evt, file) {
            const arr = (handlers[evt] || []).slice();
            for (let i = 0; i < arr.length; i++) arr[i](file);
          }
        };
      };
      const wsBus = makeBus();
      const vaultBus = makeBus();
      let changedCalls = 0;
      let reads = 0;
      const renderer = {
        nodes: [VIDEO_P03, KP017, KP018, KP019, KP020, KP021].map((id) => ({ id, color: { a: 1, rgb: 0x999999 } })),
        colors: { fill: { a: 1, rgb: 0x999999 } },
        changed() {
          changedCalls++;
        }
      };
      const graphLeaf = { view: { getViewType: () => 'graph', renderer } };
      const mdLeaves = [];
      const setNote = (p) => {
        mdLeaves.length = 0;
        if (p) mdLeaves.push({ view: { getViewType: () => 'markdown', file: { path: p } } });
      };
      const ws = {
        on: wsBus.on,
        offref: wsBus.offref,
        getLeavesOfType(t) {
          if (t === 'markdown') return mdLeaves.slice();
          if (t === 'graph') return [graphLeaf];
          return [];
        },
        onLayoutReady() {}
      };
      const vault = {
        getAbstractFileByPath(p) {
          return p === GRAPH_PATH ? graphFile : null;
        },
        async cachedRead(file) {
          reads++;
          return file.text;
        },
        on: vaultBus.on,
        offref: vaultBus.offref
      };

      const h = new C.__internals.GraphHighlighter({ app: { workspace: ws, vault } });
      setGraph(baseGraph, 1000);
      h.start();
      eq(wsBus.refs.size, 3, 'graph highlighter binds 3 workspace events');
      eq(vaultBus.refs.size, 3, 'graph highlighter binds 3 vault events');
      eq(Object.keys(vaultBus.handlers).sort(), ['create', 'delete', 'modify']);
      eq(Object.keys(wsBus.handlers).sort(), ['active-leaf-change', 'file-open', 'layout-change']);
      eq(await h.loadGraphNodes(false), true, 'first load reads knowledge_graph.json');
      eq(h._graphNodes.length, 4);
      eq(reads, 1);
      eq(await h.loadGraphNodes(false), false, 'same mtime is not re-read');
      eq(reads, 1);

      // 打开课程笔记 P03：高亮该课 2 个 KP，不亮课程视频节点与 P04 节点
      setNote(COURSE_P03);
      let s = h.refresh();
      eq(s.leaves, 1);
      eq(s.highlighted, 2);
      eq(renderer.nodes[0].color, fill);
      eq(renderer.nodes[1].color, hi);
      eq(renderer.nodes[2].color, hi);
      eq(renderer.nodes[3].color, fill);
      eq(renderer.nodes[4].color, fill);
      eq(renderer.nodes[5].color, fill);
      ok(changedCalls > 0, 'renderer.changed called for new highlight');

      // 打开课程视频 P03：连同视频节点一起高亮 3 个
      setNote(VIDEO_P03);
      s = h.refresh();
      eq(s.leaves, 1);
      eq(s.highlighted, 3);
      eq(renderer.nodes[0].color, hi);
      eq(renderer.nodes[1].color, hi);
      eq(renderer.nodes[2].color, hi);
      eq(renderer.nodes[3].color, fill);

      // 再切回课程笔记：只还原视频节点
      setNote(COURSE_P03);
      s = h.refresh();
      eq(s.highlighted, 2);
      eq(s.restored, 1);
      eq(renderer.nodes[0].color, fill);
      eq(renderer.nodes[1].color, hi);
      eq(renderer.nodes[2].color, hi);

      // 同时打开 KP019：并集高亮 3 个（P03 的 2 个 KP + 直接打开的 KP019）
      mdLeaves.push({ view: { getViewType: () => 'markdown', file: { path: KP019 } } });
      s = h.refresh();
      eq(s.highlighted, 3);
      eq(s.restored, 0);
      eq(renderer.nodes[1].color, hi);
      eq(renderer.nodes[2].color, hi);
      eq(renderer.nodes[3].color, hi);

      // 关闭课程笔记，只留 KP019
      mdLeaves.shift();
      s = h.refresh();
      eq(s.highlighted, 1);
      eq(s.restored, 2);
      eq(renderer.nodes[1].color, fill);
      eq(renderer.nodes[2].color, fill);
      eq(renderer.nodes[3].color, hi);

      // 关闭全部笔记：全部还原
      mdLeaves.length = 0;
      s = h.refresh();
      eq(s.highlighted, 0);
      eq(s.restored, 1);
      eq(renderer.nodes[3].color, fill);

      // 非 knowledge_graph.json 的 vault 事件不触发重读
      setNote(COURSE_P03);
      s = h.refresh();
      eq(s.highlighted, 2);
      eq(renderer.nodes[1].color, hi);
      eq(renderer.nodes[2].color, hi);
      const readsBefore = reads;
      vaultBus.fire('modify', { path: COURSE_P03 });
      vaultBus.fire('create', { path: KP020 });
      await wait(30);
      eq(reads, readsBefore, 'vault events on non-graph files do not reload graph');
      eq(renderer.nodes[4].color, fill);

      // knowledge_graph.json 修改后自动重读并高亮新增 KP
      const graph5 = baseGraph.concat([{ id: 'p03-s5', kind: '知识点', lesson: 'P03', file: KP020 }]);
      setGraph(graph5, 2000);
      vaultBus.fire('modify', graphFile);
      await wait(30);
      eq(reads, readsBefore + 1);
      eq(h._graphNodes.length, 5);
      eq(renderer.nodes[4].color, hi);
      eq(renderer.nodes[1].color, hi);
      eq(renderer.nodes[2].color, hi);

      // knowledge_graph.json 新增（原子保存）后同样重读
      const graph6 = graph5.concat([{ id: 'p03-s6', kind: '知识点', lesson: 'P03', file: KP021 }]);
      setGraph(graph6, 3000);
      vaultBus.fire('create', graphFile);
      await wait(30);
      eq(reads, readsBefore + 2);
      eq(h._graphNodes.length, 6);
      eq(renderer.nodes[5].color, hi);

      // 图谱 JSON 损坏：告警一次、保留上次节点、继续高亮
      const warnCount = () => warns.filter((w) => w.indexOf('读取知识图谱数据失败') >= 0).length;
      const warnBefore = warnCount();
      graphFile.text = 'not-json';
      graphFile.stat.mtime = 4000;
      vaultBus.fire('modify', graphFile);
      await wait(30);
      eq(warnCount(), warnBefore + 1, 'invalid knowledge_graph.json warns once');
      eq(h._graphNodes.length, 6, 'bad graph keeps previous nodes');
      s = h.refresh();
      eq(s.highlighted, 4);
      eq(renderer.nodes[1].color, hi);
      eq(renderer.nodes[2].color, hi);
      eq(renderer.nodes[3].color, fill);
      eq(renderer.nodes[4].color, hi);
      eq(renderer.nodes[5].color, hi);
      eq(warnCount(), warnBefore + 1, 'repeat failure does not spam warnings');

      // 图谱修复后强制重读：回到 4 节点基线
      setGraph(baseGraph, 5000);
      eq(await h.loadGraphNodes(true), true, 'force reload after graph repaired');
      s = h.refresh();
      eq(s.highlighted, 2);
      eq(s.restored, 2);
      eq(renderer.nodes[1].color, hi);
      eq(renderer.nodes[2].color, hi);
      eq(renderer.nodes[4].color, fill);
      eq(renderer.nodes[5].color, fill);

      h.destroy();
      eq(wsBus.refs.size, 0, 'destroy releases workspace refs');
      eq(vaultBus.refs.size, 0, 'destroy releases vault refs');
      eq(renderer.nodes[1].color, fill, 'destroy restores highlighted nodes');
      eq(renderer.nodes[2].color, fill, 'destroy restores highlighted nodes');
      eq(h.refresh().leaves, 0, 'destroyed highlighter no longer paints');
    } finally {
      console.warn = origWarn;
    }
  }
  /* ---------- 手写主动扫描：onload 装配、扫描去重、诊断、点击捕获、卸载清理 ---------- */
  {
    const origInfo = console.info;
    const infoLog = [];
    console.info = function () {
      infoLog.push(Array.prototype.map.call(arguments, String).join(' '));
    };
    const docDesc = Object.getOwnPropertyDescriptor(global, 'document');
    const moDesc = Object.getOwnPropertyDescriptor(global, 'MutationObserver');
    const restoreGlobal = (name, desc) => {
      if (desc) Object.defineProperty(global, name, desc);
      else delete global[name];
    };
    const COURSE_P03 = '课程笔记/P03 2-1 仪表与阀门.md';
    const COURSE_P04 = '课程笔记/P04 2-2 过程动态特性.md';
    const KP_PATH = '知识点/KP017 比值控制.md';
    const makeDoc = () => {
      const doc = {
        visibilityState: 'visible',
        body: { nodeType: 1, tagName: 'BODY' },
        listeners: [],
        removed: [],
        addEventListener(type, fn, opts) {
          doc.listeners.push({ type, fn, opts });
        },
        removeEventListener(type, fn) {
          for (let i = doc.listeners.length - 1; i >= 0; i--) {
            const it = doc.listeners[i];
            if (it.type === type && it.fn === fn) {
              doc.listeners.splice(i, 1);
              doc.removed.push({ type, fn, opts: it.opts });
              return;
            }
          }
        },
        hasListener(type, fn) {
          return doc.listeners.some((it) => it.type === type && it.fn === fn);
        },
        listenerOpts(type, fn) {
          const it = doc.listeners.find((x) => x.type === type && x.fn === fn);
          return it ? it.opts : undefined;
        }
      };
      return doc;
    };
    let lastObs = null;
    class FakeMO {
      constructor(cb) {
        this.cb = cb;
        this.observed = null;
        this.disconnected = false;
        lastObs = this;
      }
      observe(target, opts) {
        this.observed = { target, opts };
      }
      disconnect() {
        this.disconnected = true;
      }
    }
    const makeHwImg = (attrs, closestExtra) => {
      const img = {
        nodeType: 1,
        tagName: 'IMG',
        dataset: {},
        getAttribute(k) {
          return attrs && Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
        },
        closest(sel) {
          if (sel === 'img') return img;
          if (closestExtra) return closestExtra(sel);
          return null;
        },
        querySelector() {
          return null;
        }
      };
      return img;
    };
    const makeHwLeaf = (path, mode, imgs) => {
      const root = {
        imgs,
        _scrollWrites: 0,
        _scrollTop: 0,
        querySelectorAll() {
          return root.imgs.slice();
        },
        querySelector() {
          return null;
        },
        contains(el) {
          return el === root || root.imgs.indexOf(el) >= 0;
        }
      };
      const view = {
        getViewType: () => 'markdown',
        getMode: () => mode,
        getState: () => ({ mode }),
        file: { path },
        containerEl: root,
        previewMode: mode === 'preview' ? { containerEl: root } : null
      };
      Object.defineProperty(root, 'scrollTop', {
        get() {
          return this._scrollTop;
        },
        set(v) {
          this._scrollWrites++;
          this._scrollTop = v;
        }
      });
      return { root, view };
    };
    const makeHwWs = (leaves) => {
      const handlers = {};
      const ws = {
        refs: new Set(),
        handlers,
        on(evt, fn) {
          if (!handlers[evt]) handlers[evt] = [];
          handlers[evt].push(fn);
          const ref = { evt, fn };
          ws.refs.add(ref);
          return ref;
        },
        offref(ref) {
          ws.refs.delete(ref);
          const arr = handlers[ref.evt] || [];
          const i = arr.indexOf(ref.fn);
          if (i >= 0) arr.splice(i, 1);
        },
        fire(evt) {
          (handlers[evt] || []).slice().forEach((fn) => fn());
        },
        getLeavesOfType(t) {
          return t === 'markdown' ? leaves.slice() : [];
        },
        iterateAllLeaves(cb) {
          leaves.forEach(cb);
        },
        onLayoutReady() {}
      };
      return ws;
    };
    const makeEvt = (target) => ({
      target,
      prevented: 0,
      stopped: 0,
      immediate: 0,
      preventDefault() {
        this.prevented++;
      },
      stopPropagation() {
        this.stopped++;
      },
      stopImmediatePropagation() {
        this.immediate++;
      }
    });

    const imgA = makeHwImg({ src: 'app://local/notes_assets/p03_scan_a.jpg' });
    const imgEditor = makeHwImg({ src: 'notes_assets/p03_editor.png' });
    const imgKp = makeHwImg({ src: 'notes_assets/kp_other.png' });
    const p03 = makeHwLeaf(COURSE_P03, 'preview', [imgA]);
    const p03Editor = makeHwLeaf(COURSE_P03, 'source', [imgEditor]);
    const kpLeaf = makeHwLeaf(KP_PATH, 'preview', [imgKp]);
    const mdLeaves = [p03, p03Editor, kpLeaf];
    const doc = makeDoc();
    const ws = makeHwWs(mdLeaves);
    const vault = { getAbstractFileByPath: () => null };
    const created = [];
    const cmds = [];
    const registered = [];
    const plugin = Object.create(C.prototype);
    plugin.app = { workspace: ws, vault };
    plugin.addCommand = (c) => {
      cmds.push(c);
      return c;
    };
    plugin.register = (fn) => {
      registered.push(fn);
    };
    plugin._createHandwritingComponent = (img, imagePath, sourcePath) => {
      const comp = {
        img,
        imagePath,
        sourcePath,
        mounted: false,
        initialized: false,
        destroyed: false,
        mount() {
          this.mounted = true;
        },
        init() {
          this.initialized = true;
        },
        destroy() {
          if (this.destroyed) return;
          this.destroyed = true;
          if (typeof this.onDestroyed === 'function') this.onDestroyed(this);
        }
      };
      created.push(comp);
      return comp;
    };

    try {
      global.document = doc;
      global.MutationObserver = FakeMO;
      await plugin.onload();

      // 1) onload 装配：命令、register 清理、watcher、监听与捕获
      eq(cmds.length, 2);
      eq(cmds[0].id, 'rescan-handwriting');
      ok(cmds[0].name.indexOf('重新扫描截图手写') >= 0, 'command label');
      eq(typeof cmds[0].callback, 'function');
      eq(cmds[1].id, 'open-handwriting-settings');
      ok(cmds[1].name.indexOf('打开手写设置') >= 0, 'settings command label');
      eq(typeof cmds[1].callback, 'function');
      eq(plugin.getHwSettings(), { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 });
      eq(registered.length, 1);
      ok(!!lastObs && lastObs.observed && lastObs.observed.target === doc.body, 'MutationObserver observes document.body');
      eq(lastObs.observed.opts, { childList: true, subtree: true });
      const hwDown = plugin._hwHandlers.onPointerDown;
      const hwClick = plugin._hwHandlers.onClick;
      eq(typeof hwDown, 'function');
      eq(typeof hwClick, 'function');
      eq(plugin._hwHandlers.doc, doc);
      ok(doc.hasListener('pointerdown', hwDown), 'pointerdown capture listener installed');
      ok(doc.hasListener('click', hwClick), 'click capture listener installed');
      eq(doc.listenerOpts('pointerdown', hwDown), true);
      eq(doc.listenerOpts('click', hwClick), true);
      eq(ws.refs.size, 6, 'graph highlighter (3) + handwriting (3) workspace refs');
      eq(plugin._hwRefs.length, 3);
      ok(!!plugin._hwLateTimer, 'late rescan timer scheduled');
      clearTimeout(plugin._hwLateTimer);
      plugin._hwLateTimer = null;
      ok(!!plugin.graphHighlighter, 'graph highlighter created');
      ok(!!plugin._hwObs, 'mutation observer stored');
      eq(plugin._hwObs, lastObs);

      // 2) 首次延迟扫描只挂载阅读模式课程笔记里的图片，跳过编辑模式与非课程笔记
      await wait(30);
      eq(created.length, 1);
      eq(created[0].img, imgA);
      eq(created[0].imagePath, 'notes_assets/p03_scan_a.jpg');
      eq(created[0].sourcePath, COURSE_P03);
      ok(created[0].mounted, 'component mounted');
      ok(created[0].initialized, 'component initialized');
      eq(imgA.dataset.snHwAttached, '1');
      eq(imgEditor.dataset.snHwAttached, undefined);
      eq(imgKp.dataset.snHwAttached, undefined);
      eq(plugin.scanReadingViews(), { views: 1, images: 1, mounted: 0, attached: 1, unresolved: 0 });
      eq(p03.root._scrollWrites, 0, 'reading scan never writes scrollTop');
      eq(p03Editor.root._scrollWrites, 0, 'source view scan never writes scrollTop');

      // 3) 新增阅读模式截图被主动扫描挂载
      const imgB = makeHwImg({ src: 'notes_assets/p03_scan_b.jpg' });
      p03.root.imgs.push(imgB);
      eq(plugin.scanReadingViews(), { views: 1, images: 2, mounted: 1, attached: 1, unresolved: 0 });
      eq(created.length, 2);
      eq(created[1].imagePath, 'notes_assets/p03_scan_b.jpg');
      eq(created[1].sourcePath, COURSE_P03);

      // 4) 无法解析的图片计入 unresolved 并写入诊断 failures
      const imgBad = makeHwImg({ src: 'https://example.com/x.png' });
      const p04 = makeHwLeaf(COURSE_P04, 'preview', [imgBad]);
      mdLeaves.push(p04);
      eq(plugin.scanReadingViews(), { views: 2, images: 3, mounted: 0, attached: 2, unresolved: 1 });
      eq(plugin._hwLastDiag.kind, 'scan');
      eq(plugin._hwLastDiag.unresolved, 1);
      eq(plugin._hwLastDiag.failures.length, 1);
      eq(plugin._hwLastDiag.failures[0].path, COURSE_P04);
      ok(plugin._hwLastDiag.failures[0].candidates.indexOf('https://example.com/x.png') >= 0, 'scan diagnostic keeps raw candidate URL');

      // 5) 相同诊断签名不刷日志，force=true 与命令每次都输出
      const infoBefore = infoLog.length;
      eq(plugin.scanReadingViews(false), { views: 2, images: 3, mounted: 0, attached: 2, unresolved: 1 });
      eq(infoLog.length, infoBefore, 'same diagnostic signature does not log again');
      const sForce = plugin.scanReadingViews(true);
      eq(infoLog.length, infoBefore + 1);
      ok(infoLog[infoLog.length - 1].indexOf('手写主动扫描') >= 0, 'force scan logs');
      eq(sForce.views, 2);
      cmds[0].callback();
      eq(infoLog.length, infoBefore + 3);
      ok(infoLog[infoLog.length - 1].indexOf('手写扫描：视图 2') >= 0, 'command notifies user with summary');
      ok(infoLog.some((l) => l.indexOf('手写主动扫描') >= 0), 'scan diagnostic logged');
      eq(plugin._hwLastDiag.kind, 'scan');

      // 6) 断连组件清理：仅清理超过 1500ms 的已脱离组件
      const stale = {
        el: { isConnected: false },
        destroyed: false,
        destroy() {
          this.destroyed = true;
        }
      };
      stale._snConnectedSeen = Date.now() - 5000;
      const recent = {
        el: { isConnected: false },
        destroyed: false,
        destroy() {
          this.destroyed = true;
        }
      };
      recent._snConnectedSeen = Date.now();
      const live = {
        el: { isConnected: true },
        destroyed: false,
        destroy() {
          this.destroyed = true;
        }
      };
      plugin.components.add(stale);
      plugin.components.add(recent);
      plugin.components.add(live);
      plugin.scanReadingViews();
      ok(!plugin.components.has(stale), 'stale detached component removed');
      eq(stale.destroyed, true);
      ok(plugin.components.has(recent), 'recently detached component kept');
      eq(recent.destroyed, false);
      ok(plugin.components.has(live), 'connected component kept');
      eq(live.destroyed, false);
      ok(typeof live._snConnectedSeen === 'number' && Date.now() - live._snConnectedSeen < 1000, 'connected component timestamp refreshed');

      // 7) MutationObserver 仅对图片/嵌入相关节点触发延迟扫描
      const clearScanTimer = () => {
        if (plugin._hwScanTimer) {
          clearTimeout(plugin._hwScanTimer);
          plugin._hwScanTimer = null;
        }
      };
      clearScanTimer();
      eq(plugin._hwScanTimer, null);
      lastObs.cb([{ type: 'childList', addedNodes: [{ nodeType: 1, tagName: 'DIV', className: 'x', querySelector: () => null }] }]);
      eq(plugin._hwScanTimer, null, 'unrelated node does not schedule scan');
      lastObs.cb([{ type: 'attributes', addedNodes: [{ nodeType: 1, tagName: 'IMG' }] }]);
      eq(plugin._hwScanTimer, null, 'non-childList mutation ignored');
      lastObs.cb([{ type: 'childList', addedNodes: [{ nodeType: 1, tagName: 'SPAN', className: 'internal-embed' }] }]);
      ok(!!plugin._hwScanTimer, 'internal-embed node schedules scan');
      clearScanTimer();
      lastObs.cb([{ type: 'childList', addedNodes: [{ nodeType: 1, tagName: 'IMG', className: '' }] }]);
      ok(!!plugin._hwScanTimer, 'img node schedules scan');
      clearScanTimer();
      lastObs.cb([{ type: 'childList', addedNodes: [{ nodeType: 1, tagName: 'DIV', className: 'wrap', querySelector: (sel) => (sel.indexOf('img') >= 0 ? {} : null) }] }]);
      ok(!!plugin._hwScanTimer, 'container holding img schedules scan');
      clearScanTimer();
      lastObs.cb([]);
      eq(plugin._hwScanTimer, null, 'empty mutation list ignored');

      // 7b) 编辑区内的 DOM 变动不触发扫描；反复 MutationObserver 不重复挂载组件
      const editorMutationNode = {
        nodeType: 1,
        tagName: 'IMG',
        className: '',
        closest: (sel) => (String(sel).indexOf('.cm-editor') >= 0 ? { tagName: 'DIV' } : null)
      };
      lastObs.cb([{ type: 'childList', addedNodes: [editorMutationNode] }]);
      eq(plugin._hwScanTimer, null, 'mutation inside .cm-editor does not schedule scan');
      lastObs.cb([
        {
          type: 'childList',
          target: { closest: (sel) => (String(sel).indexOf('.markdown-source-view') >= 0 ? { tagName: 'DIV' } : null) },
          addedNodes: [{ nodeType: 1, tagName: 'IMG', className: '' }]
        }
      ]);
      eq(plugin._hwScanTimer, null, 'mutation target inside source view does not schedule scan');
      const attachedToA = () => Array.from(plugin.components).filter((c) => c && c.img === imgA).length;
      eq(attachedToA(), 1, 'single component for reading image before mutations');
      const createdBeforeMutations = created.length;
      for (let round = 0; round < 5; round++) {
        lastObs.cb([{ type: 'childList', addedNodes: [{ nodeType: 1, tagName: 'IMG', className: '' }] }]);
        ok(!!plugin._hwScanTimer, 'mutation round ' + round + ' schedules scan');
        await wait(230);
      }
      eq(created.length, createdBeforeMutations, 'repeated MutationObserver callbacks never mount duplicates');
      eq(attachedToA(), 1, 'repeated MutationObserver callbacks keep one component per image');
      eq([p03.root._scrollWrites, p03Editor.root._scrollWrites, kpLeaf.root._scrollWrites, p04.root._scrollWrites], [0, 0, 0, 0], 'watcher driven scans never write scrollTop');

      // 8) 工作区事件触发延迟扫描
      for (const evtName of ['active-leaf-change', 'layout-change', 'file-open']) {
        ws.fire(evtName);
        ok(!!plugin._hwScanTimer, evtName + ' schedules handwriting scan');
        clearScanTimer();
      }
      eq(plugin._hwScanTimer, null);

      // 9) 点击捕获：新图挂载并拦截，已挂载图只拦截，非课程/编辑模式/链接/不可解析不拦截
      const imgC = makeHwImg({ src: 'app://local/notes_assets/p03_click.png' });
      p03.root.imgs.push(imgC);
      const evDown = makeEvt(imgC);
      hwDown(evDown);
      eq(created.length, 3);
      eq(created[2].imagePath, 'notes_assets/p03_click.png');
      eq(created[2].sourcePath, COURSE_P03);
      eq([evDown.prevented, evDown.stopped, evDown.immediate], [1, 1, 1]);
      eq(imgC.dataset.snHwAttached, '1');
      const evClick = makeEvt(imgC);
      hwClick(evClick);
      eq(created.length, 3, 'click after pointerdown does not mount twice');
      eq(evClick.prevented, 1);
      const evDownA = makeEvt(imgA);
      hwDown(evDownA);
      eq(created.length, 3, 'already attached image is not mounted twice');
      eq(evDownA.prevented, 1);
      const evEditor = makeEvt(imgEditor);
      hwDown(evEditor);
      eq(created.length, 3);
      eq(evEditor.prevented, 0, 'editor mode image is not intercepted');
      const imgOutside = makeHwImg({ src: 'notes_assets/outside.png' });
      const evOutside = makeEvt(imgOutside);
      hwDown(evOutside);
      eq(created.length, 3);
      eq(evOutside.prevented, 0, 'image outside course reading view is not intercepted');
      const imgLink = makeHwImg({ src: 'notes_assets/p03_link.png' }, (sel) => (sel === 'a' ? { tagName: 'A' } : null));
      p03.root.imgs.push(imgLink);
      const evLink = makeEvt(imgLink);
      hwDown(evLink);
      eq(created.length, 3);
      eq(evLink.prevented, 0, 'image inside link is not intercepted');
      const evBad = makeEvt(imgBad);
      hwDown(evBad);
      eq(created.length, 3);
      eq(evBad.prevented, 0, 'unresolved image is not intercepted');
      eq(plugin._hwLastDiag.kind, 'click-unresolved');
      eq([plugin._hwLastDiag.images, plugin._hwLastDiag.unresolved], [1, 1]);
      eq(plugin._hwLastDiag.failures[0].path, COURSE_P04);
      ok(plugin._hwLastDiag.failures[0].candidates.indexOf('https://example.com/x.png') >= 0, 'click diagnostic keeps raw candidate URL');

      eq(
        [p03.root._scrollWrites, p03Editor.root._scrollWrites, kpLeaf.root._scrollWrites, p04.root._scrollWrites],
        [0, 0, 0, 0],
        'workspace events and click handling never write scrollTop'
      );

      // 10) 卸载清理：监听、refs、定时器、观察器、组件全部释放，之后点击不再处理
      plugin._cleanup();
      eq(lastObs.disconnected, true);
      ok(!doc.hasListener('pointerdown', hwDown), 'pointerdown listener removed');
      ok(!doc.hasListener('click', hwClick), 'click listener removed');
      ok(doc.removed.some((r) => r.type === 'pointerdown' && r.fn === hwDown && r.opts === true), 'pointerdown removed with capture');
      ok(doc.removed.some((r) => r.type === 'click' && r.fn === hwClick && r.opts === true), 'click removed with capture');
      eq(plugin._hwHandlers, null);
      eq(plugin._hwRefs.length, 0);
      eq(plugin._hwObs, null);
      eq(plugin._hwScanTimer, null);
      eq(ws.refs.size, 0);
      eq(plugin.graphHighlighter, null);
      eq(doc.listeners.length, 0, 'all document listeners removed');
      eq(created.length, 3);
      ok(created.every((c) => c.destroyed), 'all handwriting components destroyed');
      ok(stale.destroyed && recent.destroyed && live.destroyed, 'prune fixtures destroyed on cleanup');
      eq(plugin.components.size, 0);
      plugin._cleanup();
      eq(created.length, 3, 'cleanup is idempotent');
      const imgD = makeHwImg({ src: 'notes_assets/p03_after.png' });
      p03.root.imgs.push(imgD);
      const evAfter = makeEvt(imgD);
      hwDown(evAfter);
      eq(created.length, 3);
      eq(evAfter.prevented, 0, 'handwriting click ignored after cleanup');
    } finally {
      console.info = origInfo;
      restoreGlobal('document', docDesc);
      restoreGlobal('MutationObserver', moDesc);
    }
  }
  /* ---------- 手写路径与严格阅读模式：任意附件目录、metadataCache 解析、编辑区跳过 ---------- */
  {
    // 1) isAcceptedImagePath：只认 vault 内相对图片路径（jpg/jpeg/png/webp/gif），拒绝外链、数据 URL、协议前缀与非图片
    ok(P.isAcceptedImagePath('附件/shot 1.png'));
    ok(P.isAcceptedImagePath('notes_assets/a.JPG'));
    ok(P.isAcceptedImagePath('a/b/c.jpeg'));
    ok(P.isAcceptedImagePath('a/b/c.webp'));
    ok(P.isAcceptedImagePath('a/b/c.gif'));
    ok(P.isAcceptedImagePath('附件/a.png?x=1#y'), 'query/hash stripped before extension check');
    eq(P.isAcceptedImagePath('https://example.com/a.png'), false);
    eq(P.isAcceptedImagePath('data:image/png;base64,AAAA'), false);
    eq(P.isAcceptedImagePath('blob:xyz'), false);
    eq(P.isAcceptedImagePath('E:/Vault/a.png'), false, 'drive path is not a vault-relative path');
    eq(P.isAcceptedImagePath('app://local/a.png'), false);
    eq(P.isAcceptedImagePath('附件/a.pdf'), false);
    eq(P.isAcceptedImagePath('附件/a.txt'), false);
    eq(P.isAcceptedImagePath(''), false);
    eq(P.isAcceptedImagePath('   '), false);
    eq(P.isAcceptedImagePath(null), false);
    eq(P.isAcceptedImagePath(undefined), false);

    // 2) imageLinkCandidates：清洗 app://、URL 编码、|宽高、盘符路径
    const rawImg = (attrs) => ({
      tagName: 'IMG',
      getAttribute(k) {
        return attrs && Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
      },
      closest() {
        return null;
      }
    });
    const appRaw = 'app://local/C:%5CVault%5C%E9%99%84%E4%BB%B6%5Cshot%201.png?x=1';
    eq(P.imageLinkCandidates(rawImg({ src: appRaw })), ['Vault/附件/shot 1.png', '附件/shot 1.png', 'shot 1.png']);
    eq(P.imageLinkCandidates(rawImg({ alt: '附件/shot.png|300' })), ['附件/shot.png']);
    eq(P.imageLinkCandidates(rawImg({ src: 'C:\\Vault\\附件\\win.jpg' })), ['Vault/附件/win.jpg', '附件/win.jpg', 'win.jpg']);
    eq(P.imageLinkCandidates(rawImg({ src: 'app://obsidian.md/附件/obs.png' })), ['附件/obs.png', 'obs.png']);
    eq(P.imageLinkCandidates(rawImg({ src: 'https://example.com/x.png' })), []);
    eq(P.imageLinkCandidates(rawImg({ src: 'data:image/png;base64,AAAA' })), []);
    eq(P.imageLinkCandidates(rawImg({ src: 'blob:xyz' })), []);
    eq(P.imageLinkCandidates(rawImg({ src: '附件/笔记.pdf' })), []);
    eq(P.imageLinkCandidates(null), []);

    // 3) resolveImagePathDetailed 带 resolver：逐候选调用外部解析器，接受其返回的 vault 路径；外链不调解析器
    const srcPath = '课程笔记/P01 导学.md';
    const calls = [];
    const resolver = (link, sp) => {
      calls.push([link, sp]);
      return link === '附件/shot 1.png' ? '附件/shot 1.png' : null;
    };
    const appImg = rawImg({ src: appRaw });
    const det = P.resolveImagePathDetailed(appImg, { sourcePath: srcPath, resolveLink: resolver });
    eq(det.path, '附件/shot 1.png');
    eq(calls, [['Vault/附件/shot 1.png', srcPath], ['附件/shot 1.png', srcPath]]);
    eq(det.candidates, [appRaw], 'raw app:// URL kept for diagnostics');
    eq(P.resolveImagePathFromImg(appImg, { sourcePath: srcPath, resolveLink: resolver }), '附件/shot 1.png');

    const extCalls = [];
    const detExt = P.resolveImagePathDetailed(rawImg({ src: 'https://example.com/x.png' }), {
      sourcePath: srcPath,
      resolveLink: (l, sp) => {
        extCalls.push([l, sp]);
        return null;
      }
    });
    eq(detExt.path, null);
    eq(extCalls, [], 'external URL never reaches resolver');
    eq(detExt.candidates, ['https://example.com/x.png'], 'raw external URL kept for diagnostics');

    const detNull = P.resolveImagePathDetailed(rawImg({ src: 'app://local/unknown/x.png' }), {
      sourcePath: srcPath,
      resolveLink: () => null
    });
    eq(detNull.path, null);
    eq(detNull.candidates, ['app://local/unknown/x.png']);

    eq(
      P.resolveImagePathDetailed(rawImg({ src: '附件/a.png' }), { sourcePath: srcPath, resolveLink: () => '附件/note.pdf' }).path,
      null,
      'resolver result must be an accepted image path'
    );
    eq(
      P.resolveImagePathDetailed(rawImg({ src: '附件/a.png' }), { sourcePath: srcPath, resolveLink: () => 'https://x.com/a.png' }).path,
      null,
      'resolver cannot return external URL'
    );
    eq(P.resolveImagePathDetailed(rawImg({ src: 'app://local/notes_assets/legacy.png' })).path, 'notes_assets/legacy.png', 'no options keeps legacy notes_assets rule');

    // 4) isHandwritingRenderContext：严格阅读模式放行；.cm-editor / .markdown-source-view 一律拒绝
    const mkCtxImg = (attrs, flags) => {
      const f = flags || {};
      const img = {
        tagName: 'IMG',
        dataset: {},
        getAttribute(k) {
          return attrs && Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
        },
        closest(sel) {
          const s = String(sel);
          if (s === 'img') return img;
          if (s.indexOf('data-sn-hw') >= 0 && f.inHw) return { tagName: 'DIV' };
          if (s.indexOf('.markdown-embed') >= 0 && f.markdownEmbed) return { tagName: 'DIV' };
          if (s.indexOf('.cm-editor') >= 0 && f.editor) return { tagName: 'DIV' };
          if ((s.indexOf('pre') >= 0 || s.indexOf('code') >= 0) && f.code) return { tagName: 'PRE' };
          if (s.indexOf('image-embed') >= 0 && f.embedImg) return { tagName: 'SPAN' };
          if (s === 'a' && f.link) return { tagName: 'A' };
          return null;
        },
        querySelector() {
          return null;
        }
      };
      return img;
    };
    eq(P.isHandwritingRenderContext(mkCtxImg({}, {}), false), true, 'reading view image is eligible');
    eq(P.isHandwritingRenderContext(mkCtxImg({}, { markdownEmbed: true }), false), false, 'embed container is never processed');
    eq(P.isHandwritingRenderContext(mkCtxImg({}, { editor: true, embedImg: true }), true), false, 'Live Preview rendered image rejected');
    eq(P.isHandwritingRenderContext(mkCtxImg({}, { editor: true, embedImg: true }), false), false, 'editor ancestor rejects LP rendered image');
    eq(P.isHandwritingRenderContext(mkCtxImg({}, { editor: true }), true), false, 'LP plain source/HTML is not eligible');
    eq(P.isHandwritingRenderContext(mkCtxImg({}, { editor: true }), false), false);
    eq(P.isHandwritingRenderContext(mkCtxImg({}, { editor: true, embedImg: true, code: true }), true), false, 'code block in LP is skipped');
    eq(P.isHandwritingRenderContext(mkCtxImg({}, { editor: true, embedImg: true, markdownEmbed: true }), true), false);
    eq(P.isHandwritingRenderContext(mkCtxImg({}, { embedImg: true }), false), true, 'non-editor embed still eligible');
    eq(P.isHandwritingRenderContext(null, false), false);
    eq(P.isInEditorContext(mkCtxImg({}, { editor: true })), true, 'editor context detected');
    eq(P.isInEditorContext(mkCtxImg({}, {})), false, 'reading image is not in editor context');
    eq(P.isInEditorContext(null), false);

    // 5) shouldProcessHandwriting：编辑器（含 Live Preview）里完全不处理；游离的阅读视图元素仍放行
    const mkScopeEl = (imgs, flags) => {
      const f = flags || {};
      const el = {
        tagName: 'DIV',
        closest(sel) {
          const s = String(sel);
          if (s.indexOf('.markdown-embed') >= 0 && f.markdownEmbed) return { tagName: 'DIV' };
          if (s.indexOf('.cm-editor') >= 0 && f.editor) return { tagName: 'DIV' };
          return null;
        },
        querySelectorAll(sel) {
          return String(sel).indexOf('img') >= 0 && imgs ? imgs.slice() : [];
        },
        querySelector() {
          return null;
        }
      };
      return el;
    };
    const HW_SRC = '课程笔记/P01 导学.md';
    const lpRendered = mkCtxImg({ src: 'app://local/notes_assets/lp.png' }, { editor: true, embedImg: true });
    const lpPlain = mkCtxImg({ src: 'app://local/notes_assets/plain.png' }, { editor: true });
    const lpCode = mkCtxImg({ src: 'app://local/notes_assets/code.png' }, { editor: true, embedImg: true, code: true });
    const readImg = mkCtxImg({ src: 'app://local/notes_assets/read.png' }, {});
    const lpScope = mkScopeEl([lpRendered], { editor: true });
    eq(P.shouldProcessHandwriting(lpScope, { sourcePath: HW_SRC, containerEl: lpScope }), false, 'LP rendered image skipped in postprocessor');
    const lpPlainScope = mkScopeEl([lpPlain], { editor: true });
    eq(P.shouldProcessHandwriting(lpPlainScope, { sourcePath: HW_SRC, containerEl: lpPlainScope }), false, 'LP plain source fails postprocessor');
    const lpCodeScope = mkScopeEl([lpCode], { editor: true });
    eq(P.shouldProcessHandwriting(lpCodeScope, { sourcePath: HW_SRC, containerEl: lpCodeScope }), false, 'LP code block fails postprocessor');
    const emptyEditorScope = mkScopeEl([], { editor: true });
    eq(P.shouldProcessHandwriting(emptyEditorScope, { sourcePath: HW_SRC, containerEl: emptyEditorScope }), false, 'editor element without rendered image');
    const readingScope = mkScopeEl([readImg], {});
    eq(P.shouldProcessHandwriting(readingScope, { sourcePath: HW_SRC, containerEl: readingScope }), true, 'reading view image passes');
    eq(P.shouldProcessHandwriting(readingScope, { sourcePath: HW_SRC }), true, 'detached reading element passes');
    const detachedEl = mkScopeEl([lpRendered], {});
    const editorContainer = mkScopeEl([], { editor: true });
    eq(P.shouldProcessHandwriting(detachedEl, { sourcePath: HW_SRC, containerEl: editorContainer }), false, 'detached postprocessor element inside editor container skipped');
    eq(P.shouldProcessHandwriting(detachedEl, { sourcePath: HW_SRC, containerEl: mkScopeEl([], {}) }), true, 'detached rendered image inside reading container passes');
    eq(P.shouldProcessHandwriting(readingScope, { sourcePath: '知识点/KP017 比值控制.md' }), false, 'non-course note skipped');
    const embedScope = mkScopeEl([readImg], { markdownEmbed: true });
    eq(P.shouldProcessHandwriting(embedScope, { sourcePath: HW_SRC, containerEl: embedScope }), false, 'markdown embed skipped');
    eq(P.shouldProcessHandwriting(null, { sourcePath: HW_SRC }), false);

    // 6) isHandwritingImageEligible：带 resolver 时按 vault 解析，无 resolver 时回退旧 notes_assets 规则
    const resOpts = {
      sourcePath: HW_SRC,
      resolveLink: (link) => (link === '附件/截图.png' || link === 'notes_assets/res.png' ? link : null)
    };
    const lpImgA = mkCtxImg({ src: 'app://local/C:%5CVault%5C%E9%99%84%E4%BB%B6%5C%E6%88%AA%E5%9B%BE.png' }, { editor: true, embedImg: true });
    eq(P.isHandwritingImageEligible(lpImgA, { sourcePath: HW_SRC, resolveLink: resOpts.resolveLink }), false, 'Live Preview image rejected even with vault resolver');
    eq(P.isHandwritingImageEligible(lpImgA), false, 'app:// path is not guessed without resolver');
    const readingResolvedImg = mkCtxImg({ src: 'app://local/C:%5CVault%5C%E9%99%84%E4%BB%B6%5C%E6%88%AA%E5%9B%BE.png' }, {});
    eq(P.isHandwritingImageEligible(readingResolvedImg, { sourcePath: HW_SRC, resolveLink: resOpts.resolveLink }), true, 'reading image resolved by vault resolver');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'app://local/notes_assets/x.png' }, {})), true, 'reading image with legacy path');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'app://local/C:%5CVault%5C%E9%99%84%E4%BB%B6%5C%E6%88%AA%E5%9B%BE.png' }, {}), { sourcePath: HW_SRC, resolveLink: resOpts.resolveLink }), true, 'reading image with arbitrary vault path via resolver');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'app://local/C:%5CVault%5C%E9%99%84%E4%BB%B6%5C%E6%88%AA%E5%9B%BE.png' }, {})), false, 'without resolver arbitrary vault path is not guessed');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'app://local/notes_assets/x.png' }, { inHw: true })), false, 'image inside handwriting component');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'app://local/notes_assets/x.png' }, { link: true })), false, 'image inside link');
    const attachedImg = mkCtxImg({ src: 'app://local/notes_assets/x.png' }, {});
    attachedImg.dataset.snHwAttached = '1';
    eq(P.isHandwritingImageEligible(attachedImg), false, 'already attached image');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: '附件/a.pdf' }, {})), false, 'non-image attachment');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'app://local/notes_assets/x.png' }, { markdownEmbed: true })), false, 'embed image');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'app://local/notes_assets/x.png' }, { editor: true }), { expectLivePreview: true }), false, 'LP plain image');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'app://local/notes_assets/x.png' }, { editor: true })), false, 'LP plain image detected by editor ancestor');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'app://local/notes_assets/x.png' }, { editor: true, embedImg: true })), false, 'LP rendered image rejected by editor ancestor');
    eq(P.isHandwritingImageEligible(mkCtxImg({ src: 'https://example.com/x.png' }, {})), false, 'external image');
    eq(P.isHandwritingImageEligible(null), false);

    // 7) _resolveImageLink：metadataCache → vault.getAbstractFileByPath → vault.getFiles → 旧 notes_assets 规则
    const mkPlugin = (app) => {
      const p = Object.create(C.prototype);
      p.app = app;
      return p;
    };
    const linkCount = [];
    const mcPlugin = mkPlugin({
      metadataCache: {
        getFirstLinkpathDest(link, src) {
          linkCount.push([link, src]);
          return link === '截图.png' ? { path: '附件/截图.png' } : null;
        }
      },
      vault: { getAbstractFileByPath: () => null }
    });
    eq(mcPlugin._resolveImageLink('截图.png', HW_SRC), '附件/截图.png');
    eq(linkCount, [['截图.png', HW_SRC]]);
    eq(mcPlugin._resolveImageLink('https://example.com/x.png', HW_SRC), null);
    eq(mcPlugin._resolveImageLink('附件/笔记.pdf', HW_SRC), null);
    eq(mcPlugin._resolveImageLink('', HW_SRC), null);
    eq(mcPlugin._resolveImageLink(null, HW_SRC), null);
    eq(linkCount.length, 1, 'non-image links never reach metadataCache');

    const mcBad = mkPlugin({ metadataCache: { getFirstLinkpathDest: () => ({ path: '附件/笔记.pdf' }) }, vault: null });
    eq(mcBad._resolveImageLink('截图.png', HW_SRC), null, 'non-image metadataCache hit rejected');

    const throwPlugin = mkPlugin({
      metadataCache: { getFirstLinkpathDest() { throw new Error('boom'); } },
      vault: { getAbstractFileByPath(p) { return p === '附件/截图.png' ? { path: '附件/截图.png' } : null; } }
    });
    eq(throwPlugin._resolveImageLink('附件/截图.png', HW_SRC), '附件/截图.png', 'metadataCache error falls back to vault path');

    const folderPlugin = mkPlugin({
      metadataCache: { getFirstLinkpathDest: () => null },
      vault: { getAbstractFileByPath: () => ({ path: '附件/截图.png', children: [] }) }
    });
    eq(folderPlugin._resolveImageLink('附件/截图.png', HW_SRC), null, 'folder is not a file');

    const filesPlugin = mkPlugin({
      vault: {
        getAbstractFileByPath: () => null,
        getFiles: () => [{ path: '附件/截图.png' }, { path: 'notes/附件/截图.png' }, { path: '杂项/其它.png' }, { path: '附件/说明.md' }]
      }
    });
    eq(filesPlugin._resolveImageLink('截图.png', HW_SRC), '附件/截图.png', 'unique basename resolves via vault.getFiles');
    eq(filesPlugin._resolveImageLink('附件/截图.png', HW_SRC), '附件/截图.png', 'exact vault path wins');
    eq(filesPlugin._resolveImageLink('其它.png', HW_SRC), '杂项/其它.png');
    eq(filesPlugin._resolveImageLink('不存在.png', HW_SRC), null);

    const bare = Object.create(C.prototype);
    eq(bare._resolveImageLink('附件/a.png', HW_SRC), null, 'no app: arbitrary folder has no legacy fallback');
    eq(bare._resolveImageLink('notes_assets/a.jpg', HW_SRC), 'notes_assets/a.jpg', 'no app: legacy notes_assets rule still applies');

    const optPlugin = mkPlugin({ vault: { getAbstractFileByPath: () => null, getFiles: () => [{ path: '附件/截图.png' }] } });
    eq(optPlugin._resolveOptions(HW_SRC).sourcePath, HW_SRC);
    eq(typeof optPlugin._resolveOptions(HW_SRC).resolveLink, 'function');
    eq(optPlugin._resolveImagePathDetailed(readingResolvedImg, HW_SRC).path, '附件/截图.png');

    // 8) 严格阅读模式：Live Preview / 源码完全跳过，阅读模式仍挂载，扫描与点击不写 scrollTop
    const makeHwEvt = (target) => ({
      target,
      prevented: 0,
      stopped: 0,
      immediate: 0,
      preventDefault() {
        this.prevented++;
      },
      stopPropagation() {
        this.stopped++;
      },
      stopImmediatePropagation() {
        this.immediate++;
      }
    });
    const origInfo = console.info;
    const logged = [];
    console.info = function () {
      logged.push(Array.prototype.map.call(arguments, String).join(' '));
    };
    try {
      const LP_PATH = '课程笔记/P01 导学.md';
      const RAW_SHOT = 'app://local/C:%5CVault%5C%E9%99%84%E4%BB%B6%5C%E6%88%AA%E5%9B%BE.png';
      const lpA = mkCtxImg({ src: RAW_SHOT }, { editor: true, embedImg: true });
      const lpPlainEl = mkCtxImg({ src: 'app://local/notes_assets/plain.png' }, { editor: true });
      const lpCodeEl = mkCtxImg({ src: RAW_SHOT }, { editor: true, embedImg: true, code: true });
      const isEditorSel = (sel) => {
        const t = String(sel);
        return t.indexOf('.cm-editor') >= 0 || t.indexOf('.markdown-source-view') >= 0;
      };
      const sourceRoot = {
        imgs: [lpA, lpPlainEl, lpCodeEl],
        _scrollWrites: 0,
        _scrollTop: 240,
        querySelectorAll(sel) {
          return String(sel).indexOf('img') >= 0 ? sourceRoot.imgs.slice() : [];
        },
        querySelector() {
          return null;
        },
        contains(el) {
          return el === sourceRoot || sourceRoot.imgs.indexOf(el) >= 0;
        },
        closest(sel) {
          return isEditorSel(sel) ? { tagName: 'DIV' } : null;
        }
      };
      Object.defineProperty(sourceRoot, 'scrollTop', {
        get() {
          return this._scrollTop;
        },
        set(v) {
          this._scrollWrites++;
          this._scrollTop = v;
        }
      });
      const lpContainer = {
        querySelector(sel) {
          return sel === '.markdown-source-view' ? sourceRoot : null;
        },
        contains(el) {
          return sourceRoot.contains(el);
        }
      };
      const lpView = {
        getViewType: () => 'markdown',
        getMode: () => 'source',
        getState: () => ({ mode: 'source' }),
        file: { path: LP_PATH },
        containerEl: lpContainer,
        previewMode: null
      };
      const leaves2 = [{ view: lpView }];
      const ws2 = {
        getLeavesOfType(t) {
          return t === 'markdown' ? leaves2.slice() : [];
        }
      };
      const vault2 = {
        getAbstractFileByPath(p) {
          return p === '附件/截图.png' ? { path: p } : null;
        },
        getFiles() {
          return [{ path: '附件/截图.png' }];
        }
      };
      const plugin2 = Object.create(C.prototype);
      plugin2.app = { workspace: ws2, vault: vault2 };
      plugin2.store = { scheduleSave() {}, flush() {}, setStatusCallback() {}, clearStatusCallback() {} };
      plugin2.components = new Set();
      const created2 = [];
      plugin2._createHandwritingComponent = (img, imagePath, sourcePath) => {
        const comp = {
          img,
          imagePath,
          sourcePath,
          el: null,
          mounted: false,
          initialized: false,
          destroyed: false,
          mount() {
            this.mounted = true;
          },
          init() {
            this.initialized = true;
          },
          destroy() {
            if (this.destroyed) return;
            this.destroyed = true;
            if (typeof this.onDestroyed === 'function') this.onDestroyed(this);
          }
        };
        created2.push(comp);
        return comp;
      };

      // 8a) 源码 / Live Preview 视图：不扫描、不挂载、不写 scrollTop
      eq(plugin2.scanReadingViews(), { views: 0, images: 0, mounted: 0, attached: 0, unresolved: 0 }, 'source/Live Preview view is never scanned');
      eq(created2.length, 0, 'no component created in source/Live Preview mode');
      eq([lpA.dataset.snHwAttached, lpPlainEl.dataset.snHwAttached, lpCodeEl.dataset.snHwAttached], [undefined, undefined, undefined], 'Live Preview images untouched');
      eq(sourceRoot._scrollWrites, 0, 'scanning source view never writes scrollTop');

      // 8b) postprocessor：编辑器元素与编辑器容器内的游离元素都跳过
      const editorScope = mkScopeEl([lpA, lpPlainEl], { editor: true });
      plugin2.processHandwriting(editorScope, { sourcePath: LP_PATH, containerEl: editorScope });
      eq(created2.length, 0, 'postprocessor skips Live Preview elements');
      const detachedScope = mkScopeEl([lpA], {});
      plugin2.processHandwriting(detachedScope, { sourcePath: LP_PATH, containerEl: mkScopeEl([], { editor: true }) });
      eq(created2.length, 0, 'postprocessor skips detached element inside editor container');
      eq(editorScope._scrollWrites, undefined, 'editor scope has no scroll writes');

      // 8c) 点击捕获：Live Preview 内渲染图不拦截不挂载
      const evLp = makeHwEvt(lpA);
      plugin2._handleHandwritingInteraction(evLp, 'pointerdown');
      eq(created2.length, 0, 'Live Preview click does not mount');
      eq([evLp.prevented, evLp.stopped, evLp.immediate], [0, 0, 0], 'Live Preview click is not intercepted');
      eq(lpA.dataset.snHwAttached, undefined, 'Live Preview click leaves image untouched');

      // 8d) 阅读模式仍挂载（任意附件目录 + metadataCache/vault 解析）
      const readImgA = mkCtxImg({ src: RAW_SHOT }, {});
      const readRoot = {
        imgs: [readImgA],
        _scrollWrites: 0,
        _scrollTop: 0,
        querySelectorAll(sel) {
          return String(sel).indexOf('img') >= 0 ? readRoot.imgs.slice() : [];
        },
        querySelector() {
          return null;
        },
        contains(el) {
          return el === readRoot || readRoot.imgs.indexOf(el) >= 0;
        },
        closest() {
          return null;
        }
      };
      Object.defineProperty(readRoot, 'scrollTop', {
        get() {
          return this._scrollTop;
        },
        set(v) {
          this._scrollWrites++;
          this._scrollTop = v;
        }
      });
      const readingView = {
        getViewType: () => 'markdown',
        getMode: () => 'preview',
        getState: () => ({ mode: 'preview' }),
        file: { path: LP_PATH },
        containerEl: readRoot,
        previewMode: { containerEl: readRoot }
      };
      leaves2.push({ view: readingView });
      eq(plugin2.scanReadingViews(), { views: 1, images: 1, mounted: 1, attached: 0, unresolved: 0 }, 'reading view still mounts');
      eq(created2.length, 1);
      eq([created2[0].img, created2[0].imagePath, created2[0].sourcePath], [readImgA, '附件/截图.png', LP_PATH]);
      ok(created2[0].mounted && created2[0].initialized, 'reading component mounted and initialized');
      eq(readImgA.dataset.snHwAttached, '1');
      eq(readRoot._scrollWrites, 0, 'reading mount never writes scrollTop');
      eq(P.annotationPathForImage('附件/截图.png'), '手写批注/附件__截图.json');
      ok(P.annotationPathForImage('附件/截图.png') !== P.annotationPathForImage('截图.png'), 'annotation path keeps full relative path');

      // 8e) 反复扫描不重复挂载，也不写 scrollTop
      for (let round = 0; round < 4; round++) {
        eq(plugin2.scanReadingViews(), { views: 1, images: 1, mounted: 0, attached: 1, unresolved: 0 }, 'rescan dedupes attached reading image');
      }
      eq(created2.length, 1, 'repeated scans never duplicate component');
      eq(plugin2.components.size, 1, 'component set stays at one');
      readRoot.scrollTop = 420;
      readRoot._scrollWrites = 0;
      plugin2.scanReadingViews();
      eq(readRoot._scrollWrites, 0, 'rescan after user scroll never writes scrollTop');
      eq(readRoot.scrollTop, 420, 'scroll position preserved');

      // 8f) 阅读模式点击：已挂载图片只拦截不重复挂载，不写 scrollTop
      const evRead = makeHwEvt(readImgA);
      plugin2._handleHandwritingInteraction(evRead, 'pointerdown');
      eq([evRead.prevented, evRead.stopped], [1, 1], 'reading image click is intercepted');
      eq(created2.length, 1, 'reading click does not remount');
      eq(readRoot._scrollWrites, 0, 'click handling never writes scrollTop');
      eq(readRoot.scrollTop, 420, 'click keeps scroll position');

      // 8g) 编辑区里残留的旧组件在扫描时立即清理
      const staleEditorComp = {
        img: null,
        el: { isConnected: true, closest: (sel) => (isEditorSel(sel) ? { tagName: 'DIV' } : null) },
        destroyed: false,
        destroy() {
          this.destroyed = true;
        }
      };
      plugin2.components.add(staleEditorComp);
      eq(plugin2.scanReadingViews(), { views: 1, images: 1, mounted: 0, attached: 1, unresolved: 0 });
      ok(staleEditorComp.destroyed, 'legacy component inside editor destroyed immediately');
      ok(!plugin2.components.has(staleEditorComp), 'legacy editor component removed from set');
      eq(plugin2.components.size, 1, 'reading component kept');

      // 8h) 切回源码模式：停止扫描，脱离文档的组件被清理
      created2[0].el = { isConnected: false };
      created2[0]._snConnectedSeen = Date.now() - 5000;
      readingView.getMode = () => 'source';
      readingView.getState = () => ({ mode: 'source' });
      eq(plugin2.scanReadingViews(), { views: 0, images: 0, mounted: 0, attached: 0, unresolved: 0 }, 'switching to source mode stops scanning');
      ok(created2[0].destroyed, 'detached component destroyed after switching to source');
      eq(plugin2.components.size, 0, 'no component left after switching to source');
      eq([sourceRoot._scrollWrites, readRoot._scrollWrites], [0, 0], 'mode switch never writes scrollTop');
      ok(logged.some((l) => l.indexOf('手写主动扫描') >= 0), 'scan diagnostic logged');
    } finally {
      console.info = origInfo;
    }
  }

  /* ---------- 手写画布手势：touch-action none / passive:false / 手指模拟滚动 / 笔书写 ---------- */
  {
    const docDesc = Object.getOwnPropertyDescriptor(global, 'document');
    const restoreGlobal = (name, desc) => {
      if (desc) Object.defineProperty(global, name, desc);
      else delete global[name];
    };
    const makeEl = (tag) => {
      const el = {
        nodeType: 1,
        tagName: String(tag || 'div').toUpperCase(),
        className: '',
        textContent: '',
        type: '',
        title: '',
        style: { setProperty(k, v) { el.style[k] = v; } },
        dataset: {},
        _attrs: {},
        children: [],
        parentNode: null,
        ownerDocument: null,
        _listeners: [],
        _captured: [],
        _released: [],
        width: 0,
        height: 0,
        clientWidth: 0,
        clientHeight: 0,
        classList: {
          _s: new Set(),
          add(c) { this._s.add(c); },
          remove(c) { this._s.delete(c); },
          toggle(c, on) {
            if (on === undefined) on = !this._s.has(c);
            if (on) this._s.add(c); else this._s.delete(c);
            return on;
          },
          contains(c) { return this._s.has(c); }
        },
        setAttribute(k, v) { el._attrs[k] = String(v); },
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(el._attrs, k) ? el._attrs[k] : null; },
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(el._attrs, k); },
        appendChild(c) {
          if (c.parentNode && c.parentNode !== el && typeof c.parentNode.removeChild === 'function') c.parentNode.removeChild(c);
          c.parentNode = el;
          if (el.children.indexOf(c) < 0) el.children.push(c);
          return c;
        },
        removeChild(c) {
          const i = el.children.indexOf(c);
          if (i >= 0) el.children.splice(i, 1);
          c.parentNode = null;
          return c;
        },
        contains(x) {
          if (x === el) return true;
          for (let i = 0; i < el.children.length; i++) if (el.children[i] === x) return true;
          return false;
        },
        addEventListener(type, fn, opts) { el._listeners.push({ type, fn, opts }); },
        removeEventListener(type, fn) {
          for (let i = el._listeners.length - 1; i >= 0; i--) {
            if (el._listeners[i].type === type && el._listeners[i].fn === fn) {
              el._listeners.splice(i, 1);
              return;
            }
          }
        },
        fire(type, evt) {
          el._listeners.filter((l) => l.type === type).slice().forEach((l) => l.fn(evt));
        },
        listener(type) { return el._listeners.find((l) => l.type === type) || null; },
        closest() { return null; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        getBoundingClientRect() { return el._rect || { left: 0, top: 0, width: 0, height: 0 }; },
        setPointerCapture(id) { el._captured.push(id); },
        releasePointerCapture(id) { el._released.push(id); }
      };
      return el;
    };
    const hwDoc = {
      body: makeEl('body'),
      visibilityState: 'visible',
      listeners: [],
      createElement(tag) { return makeEl(tag); },
      addEventListener(type, fn, opts) { hwDoc.listeners.push({ type, fn, opts }); },
      removeEventListener(type, fn) {
        for (let i = hwDoc.listeners.length - 1; i >= 0; i--) {
          if (hwDoc.listeners[i].type === type && hwDoc.listeners[i].fn === fn) hwDoc.listeners.splice(i, 1);
        }
      }
    };
    const mkEvt = (target, extra) => {
      const evt = {
        target,
        type: 'pointerdown',
        pointerType: 'touch',
        pointerId: 1,
        button: 0,
        clientX: 0,
        clientY: 0,
        isPrimary: true,
        cancelable: true,
        prevented: 0,
        stopped: 0,
        immediate: 0,
        preventDefault() { this.prevented++; },
        stopPropagation() { this.stopped++; },
        stopImmediatePropagation() { this.immediate++; }
      };
      return Object.assign(evt, extra || {});
    };

    try {
      global.document = hwDoc;
      const comp = new C.__internals.HandwritingComponent(
        { store: null },
        null,
        '手写批注/x.json',
        '课程笔记/P03 2-1 仪表与阀门.md'
      );
      comp.ready = true;
      comp.imageHeight = 1000;
      comp.extraHeight = 0;
      comp.stageWidth = 1000;
      const canvas = comp.canvasEl;
      canvas._rect = { left: 0, top: 0, width: 1000, height: 1000 };

      // 1) 画布禁止浏览器原生触摸手势，自身 pointer/touch 监听全部 passive:false
      eq(canvas.style.touchAction, 'none', 'canvas touch-action none');
      ok(!!canvas.listener('contextmenu'), 'canvas contextmenu listener');
      for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'touchmove']) {
        const l = canvas.listener(type);
        ok(!!l, type + ' listener present');
        eq(l.opts && l.opts.passive, false, type + ' listener passive:false');
      }

      // 2) 容器捕获阶段 pointerdown：放行画布自身，其它区域仅阻止冒泡；click 捕获照旧拦截
      const elCapDown = comp.el._listeners.find((l) => l.type === 'pointerdown' && l.opts === true);
      ok(!!elCapDown, 'el capture pointerdown installed');
      const evOnCanvas = mkEvt(canvas, { pointerType: 'touch', pointerId: 20 });
      elCapDown.fn(evOnCanvas);
      eq([evOnCanvas.prevented, evOnCanvas.stopped], [0, 0], 'capture pointerdown lets canvas handle touch');
      const evOnOther = mkEvt({ closest: () => null }, { pointerType: 'touch', pointerId: 21 });
      elCapDown.fn(evOnOther);
      eq([evOnOther.prevented, evOnOther.stopped], [0, 1], 'capture pointerdown blocks non-canvas area');
      const elCapClick = comp.el._listeners.find((l) => l.type === 'click' && l.opts === true);
      ok(!!elCapClick, 'el capture click installed');
      const evClickOther = mkEvt({ closest: () => null }, { type: 'click' });
      elCapClick.fn(evClickOther);
      eq([evClickOther.prevented, evClickOther.stopped], [1, 1], 'capture click blocks embed default');
      const evClickBtn = mkEvt({ closest: (sel) => (String(sel).indexOf('button') >= 0 ? {} : null) }, { type: 'click' });
      elCapClick.fn(evClickBtn);
      eq([evClickBtn.prevented, evClickBtn.stopped], [0, 0], 'capture click lets toolbar buttons handle');

      // 3) findScrollableContainer：优先可滚动的 overflow 祖先，其次首个 overflow 候选，最后文档滚动元素
      const F = C.__internals.findScrollableContainer;
      const bodySentinel = hwDoc.body;
      const scrollingEl = makeEl('html');
      const fakeDoc = { body: bodySentinel, scrollingElement: null, documentElement: null };
      const scroller = (o) => ({
        style: { overflowY: o.styleOverflow || '' },
        scrollHeight: o.scrollHeight,
        clientHeight: o.clientHeight,
        parentElement: null,
        ownerDocument: o.win ? { defaultView: { getComputedStyle: () => ({ overflowY: o.computed || '' }) } } : null
      });
      const topAuto = scroller({ win: true, computed: 'auto', scrollHeight: 2000, clientHeight: 500 });
      eq(F({ parentElement: topAuto }, fakeDoc), topAuto, 'returns scrollable overflow ancestor');

      const innerAuto = scroller({ styleOverflow: 'auto', scrollHeight: 500, clientHeight: 500 });
      const outerScroll = scroller({ styleOverflow: 'scroll', scrollHeight: 2000, clientHeight: 600 });
      innerAuto.parentElement = outerScroll;
      outerScroll.parentElement = bodySentinel;
      eq(F({ parentElement: innerAuto }, fakeDoc), outerScroll, 'skips non-scrollable auto and returns scrollable upper ancestor');

      const innerCand = scroller({ styleOverflow: 'auto', scrollHeight: 500, clientHeight: 500 });
      const outerCand = scroller({ styleOverflow: 'scroll', scrollHeight: 600, clientHeight: 600 });
      innerCand.parentElement = outerCand;
      outerCand.parentElement = bodySentinel;
      eq(F({ parentElement: innerCand }, fakeDoc), innerCand, 'falls back to first overflow candidate when none scrolls');

      const plain = scroller({ styleOverflow: 'visible', scrollHeight: 0, clientHeight: 0 });
      plain.parentElement = bodySentinel;
      eq(F({ parentElement: plain }, fakeDoc), bodySentinel, 'falls back to document body');
      eq(F({}, fakeDoc), bodySentinel, 'no parent falls back to document body');
      fakeDoc.scrollingElement = scrollingEl;
      eq(F({ parentElement: plain }, fakeDoc), scrollingEl, 'prefers scrollingElement');
      fakeDoc.scrollingElement = null;
      fakeDoc.documentElement = scrollingEl;
      eq(F({ parentElement: plain }, fakeDoc), scrollingEl, 'then documentElement');
      fakeDoc.documentElement = null;

      const styleAuto = scroller({ win: true, computed: '', styleOverflow: 'auto', scrollHeight: 3000, clientHeight: 1000 });
      eq(F({ parentElement: styleAuto }, fakeDoc), styleAuto, 'uses inline overflowY when computed style is empty');

      // 4) 手指拖动：画布接管 pointer，pointermove 模拟容器滚动，不产生笔迹
      const container = { style: { overflowY: 'auto' }, scrollHeight: 2000, clientHeight: 500, scrollTop: 120, parentElement: null, ownerDocument: null };
      comp.el.parentElement = container;
      const evTouchDown = mkEvt(canvas, { type: 'pointerdown', pointerType: 'touch', pointerId: 9, clientY: 400 });
      canvas.fire('pointerdown', evTouchDown);
      ok(!!comp._pan, 'touch pointerdown starts pan');
      eq([comp._pan.pointerId, comp._pan.lastY, comp._pan.container === container], [9, 400, true]);
      eq([comp._activePointerId, comp._currentStroke, comp.strokes.length], [null, null, 0], 'touch does not draw');
      eq([evTouchDown.prevented, evTouchDown.stopped], [1, 1], 'touch pointerdown is prevented');
      ok(canvas._captured.indexOf(9) >= 0, 'touch pointerdown captures pointer');

      const evTouchDown2 = mkEvt(canvas, { type: 'pointerdown', pointerType: 'touch', pointerId: 10, clientY: 600 });
      canvas.fire('pointerdown', evTouchDown2);
      eq([comp._pan.pointerId, comp._pan.lastY], [9, 400], 'second touch during pan is ignored');
      eq(evTouchDown2.prevented, 0);
      eq(canvas._captured.indexOf(10), -1);

      const evMove1 = mkEvt(canvas, { type: 'pointermove', pointerType: 'touch', pointerId: 9, clientY: 350 });
      canvas.fire('pointermove', evMove1);
      eq(container.scrollTop, 170, 'finger drag up scrolls container down 50px');
      eq(evMove1.prevented, 1);
      eq(comp._pan.lastY, 350);
      const evMove2 = mkEvt(canvas, { type: 'pointermove', pointerType: 'touch', pointerId: 9, clientY: 500 });
      canvas.fire('pointermove', evMove2);
      eq(container.scrollTop, 20, 'finger drag down scrolls back 150px');
      eq(evMove2.prevented, 1);
      const evMove3 = mkEvt(canvas, { type: 'pointermove', pointerType: 'touch', pointerId: 9, clientY: 900 });
      canvas.fire('pointermove', evMove3);
      eq(container.scrollTop, 0, 'scrollTop clamps at 0');
      eq(evMove3.prevented, 1);
      const evMoveOther = mkEvt(canvas, { type: 'pointermove', pointerType: 'touch', pointerId: 10, clientY: 0 });
      canvas.fire('pointermove', evMoveOther);
      eq([container.scrollTop, evMoveOther.prevented], [0, 0], 'move from another pointer is ignored');
      eq([comp.strokes.length, comp.history.length], [0, 0], 'touch drag never creates strokes');

      const evTouchUp = mkEvt(canvas, { type: 'pointerup', pointerType: 'touch', pointerId: 9, clientY: 900 });
      canvas.fire('pointerup', evTouchUp);
      eq(comp._pan, null, 'touch pointerup ends pan');
      ok(canvas._released.indexOf(9) >= 0, 'touch pointerup releases capture');
      eq([comp.strokes.length, comp.history.length], [0, 0], 'touch pointerup never creates strokes');

      const evTouchDown3 = mkEvt(canvas, { type: 'pointerdown', pointerType: 'touch', pointerId: 9, clientY: 300 });
      canvas.fire('pointerdown', evTouchDown3);
      ok(!!comp._pan, 'touch pointerdown starts pan again');
      const relBefore = canvas._released.length;
      canvas.fire('lostpointercapture', mkEvt(canvas, { type: 'lostpointercapture', pointerType: 'touch', pointerId: 9 }));
      eq(comp._pan, null, 'lostpointercapture clears pan');
      eq(canvas._released.length, relBefore, 'lostpointercapture does not double release');

      // 5) 笔书写：pen 产生笔迹且不滚动容器；touch 不打断进行中的笔迹
      container.scrollTop = 20;
      const evPenDown = mkEvt(canvas, { type: 'pointerdown', pointerType: 'pen', pointerId: 3, clientX: 100, clientY: 100 });
      canvas.fire('pointerdown', evPenDown);
      eq(comp._activePointerId, 3, 'pen pointerdown starts stroke');
      ok(!!comp._currentStroke && comp._currentStroke.points.length === 1, 'pen stroke starts with one point');
      eq([evPenDown.prevented, evPenDown.stopped], [1, 1], 'pen pointerdown is prevented');
      ok(canvas._captured.indexOf(3) >= 0, 'pen pointerdown captures pointer');

      const evPenDown2 = mkEvt(canvas, { type: 'pointerdown', pointerType: 'pen', pointerId: 4, clientX: 10, clientY: 10 });
      canvas.fire('pointerdown', evPenDown2);
      eq([comp._activePointerId, evPenDown2.prevented], [3, 0], 'second pen pointer is ignored while writing');
      eq(canvas._captured.indexOf(4), -1);

      const evTouchDuringPen = mkEvt(canvas, { type: 'pointerdown', pointerType: 'touch', pointerId: 11, clientY: 100 });
      canvas.fire('pointerdown', evTouchDuringPen);
      eq([comp._pan, evTouchDuringPen.prevented, comp._activePointerId], [null, 0, 3], 'touch is ignored while pen is writing');

      const evPenMove = mkEvt(canvas, { type: 'pointermove', pointerType: 'pen', pointerId: 3, clientX: 300, clientY: 300 });
      canvas.fire('pointermove', evPenMove);
      eq(comp._currentStroke.points.length, 2, 'pen pointermove extends stroke');
      eq(evPenMove.prevented, 1);
      const evPenMoveOther = mkEvt(canvas, { type: 'pointermove', pointerType: 'pen', pointerId: 99, clientX: 400, clientY: 400 });
      canvas.fire('pointermove', evPenMoveOther);
      eq([comp._currentStroke.points.length, evPenMoveOther.prevented], [2, 0], 'move from another pen pointer is ignored');
      eq(container.scrollTop, 20, 'pen writing never scrolls container');

      const evPenUp = mkEvt(canvas, { type: 'pointerup', pointerType: 'pen', pointerId: 3, clientX: 500, clientY: 500 });
      canvas.fire('pointerup', evPenUp);
      eq(comp._activePointerId, null, 'pen pointerup ends stroke');
      eq(comp._currentStroke, null);
      eq([comp.strokes.length, comp.history.length, comp.history[0].type], [1, 1, 'add']);
      eq(comp.strokes[0].points.length, 3, 'pointerup appends the final point');
      ok(canvas._released.indexOf(3) >= 0, 'pen pointerup releases capture');
      eq(container.scrollTop, 20, 'pen stroke never scrolls container');

      const evPenDown3 = mkEvt(canvas, { type: 'pointerdown', pointerType: 'pen', pointerId: 4, clientX: 200, clientY: 200 });
      canvas.fire('pointerdown', evPenDown3);
      eq(comp._activePointerId, 4);
      canvas.fire('lostpointercapture', mkEvt(canvas, { type: 'lostpointercapture', pointerType: 'pen', pointerId: 4 }));
      eq([comp._activePointerId, comp._currentStroke], [null, null], 'pen lostpointercapture ends stroke');
      eq([comp.strokes.length, comp.strokes[1].points.length], [2, 1], 'lostpointercapture keeps one-point stroke');

      // 5b) 可滚动容器若位于编辑器内，触摸拖动也不写 scrollTop
      const editorScroller = {
        style: { overflowY: 'auto' },
        scrollHeight: 2000,
        clientHeight: 500,
        scrollTop: 300,
        parentElement: null,
        ownerDocument: null,
        closest: (sel) => (String(sel).indexOf('.cm-editor') >= 0 ? { tagName: 'DIV' } : null)
      };
      comp.el.parentElement = editorScroller;
      const evEditTouchDown = mkEvt(canvas, { type: 'pointerdown', pointerType: 'touch', pointerId: 12, clientY: 400 });
      canvas.fire('pointerdown', evEditTouchDown);
      eq(comp._pan && comp._pan.container === editorScroller, true, 'editor scroller detected for pan');
      canvas.fire('pointermove', mkEvt(canvas, { type: 'pointermove', pointerType: 'touch', pointerId: 12, clientY: 300 }));
      eq(editorScroller.scrollTop, 300, 'touch pan never writes scrollTop into editor scroller');
      canvas.fire('pointerup', mkEvt(canvas, { type: 'pointerup', pointerType: 'touch', pointerId: 12, clientY: 300 }));
      eq(comp._pan, null, 'editor scroller pan ended');
      comp.el.parentElement = container;

      // 6) touchmove 一律 preventDefault（可取消时），避免浏览器回退手势
      const tmCancel = mkEvt(canvas, { type: 'touchmove', cancelable: true });
      canvas.listener('touchmove').fn(tmCancel);
      eq(tmCancel.prevented, 1, 'touchmove prevented');
      const tmNoCancel = mkEvt(canvas, { type: 'touchmove', cancelable: false });
      canvas.listener('touchmove').fn(tmNoCancel);
      eq(tmNoCancel.prevented, 0, 'non-cancelable touchmove skipped');

      // 7) destroy 清理手势状态，之后 canvas 不再响应
      comp.destroy();
      ok(comp.destroyed, 'component destroyed');
      eq([comp._pan, comp._activePointerId, comp._currentStroke], [null, null, null], 'destroy clears gesture state');
      comp.destroy();
      const evAfter = mkEvt(canvas, { type: 'pointerdown', pointerType: 'touch', pointerId: 12 });
      canvas.fire('pointerdown', evAfter);
      eq([comp._pan, evAfter.prevented], [null, 0], 'destroyed canvas ignores pointerdown');

      // 8) 文档级点击拦截放行 .sn-hw 内部事件
      const diagCalls = [];
      const fakePlugin = {
        store: {},
        _cleanedUp: false,
        _hwImgFromEventTarget() { return null; },
        _courseReadingContextForEl() { return null; },
        _recordHandwritingDiag() { diagCalls.push(arguments); }
      };
      const evHwInner = mkEvt({ closest: (sel) => (sel === '[data-sn-hw], .sn-hw' ? {} : null) }, { type: 'pointerdown' });
      C.prototype._handleHandwritingInteraction.call(fakePlugin, evHwInner, 'pointerdown');
      eq([evHwInner.prevented, evHwInner.stopped, evHwInner.immediate, diagCalls.length], [0, 0, 0, 0], 'document handler lets .sn-hw inner events through');
      const evPlain = mkEvt({ closest: () => null }, { type: 'pointerdown' });
      C.prototype._handleHandwritingInteraction.call(fakePlugin, evPlain, 'pointerdown');
      eq([evPlain.prevented, evPlain.stopped, diagCalls.length], [0, 0, 0], 'non-image target is left alone');

      /* ---------- 0.4.0：笔尖粗细滑杆 / 笔锋 / 压感 / 合并事件 ---------- */
      const comp2 = new C.__internals.HandwritingComponent(
        { store: null },
        null,
        '手写批注/y.json',
        '课程笔记/P03 2-1 仪表与阀门.md'
      );
      comp2.ready = true;
      comp2.imageHeight = 1000;
      comp2.extraHeight = 0;
      comp2.stageWidth = 1000;
      const canvas2 = comp2.canvasEl;
      canvas2._rect = { left: 0, top: 0, width: 1000, height: 1000 };

      // 1) 粗细滑杆：范围 / 数值显示 / 新笔生效 / clamp / 控件放行
      eq(
        [comp2.widthRange.type, comp2.widthRange.min, comp2.widthRange.max, comp2.widthRange.step, comp2.widthRange.value],
        ['range', '2', '24', '1', '8'],
        'width slider attrs'
      );
      eq([comp2.widthValue.textContent, comp2.penWidth, comp2.widthRange.getAttribute('aria-label')], ['8', 8, '笔尖粗细'], 'width slider default');
      comp2.widthRange.value = '16';
      comp2.widthRange.fire('input', { target: comp2.widthRange });
      eq([comp2.penWidth, comp2.widthValue.textContent, comp2.widthRange.value], [16, '16', '16'], 'slider input updates penWidth');
      comp2.widthRange.value = '99';
      comp2.widthRange.fire('input', { target: comp2.widthRange });
      eq([comp2.penWidth, comp2.widthValue.textContent], [24, '24'], 'slider clamps to max 24');
      comp2.widthRange.value = '0';
      comp2.widthRange.fire('change', { target: comp2.widthRange });
      eq([comp2.penWidth, comp2.widthValue.textContent], [2, '2'], 'slider clamps to min 2');
      comp2.widthRange.value = 'abc';
      comp2.widthRange.fire('input', { target: comp2.widthRange });
      eq([comp2.penWidth, comp2.widthValue.textContent], [2, '2'], 'slider keeps current width on non-numeric value');
      comp2.widthRange.value = '14';
      comp2.widthRange.fire('input', { target: comp2.widthRange });
      eq([comp2.penWidth, comp2.widthValue.textContent], [14, '14'], 'slider set 14');
      ok(!!comp2.widthRange.listener('change'), 'width slider change listener');
      ok(!!comp2.widthRange.listener('pointerdown'), 'width slider pointerdown listener');
      const pdEvt = { stopped: 0, stopPropagation() { this.stopped++; } };
      comp2.widthRange.fire('pointerdown', pdEvt);
      eq(pdEvt.stopped, 1, 'slider pointerdown does not bubble');
      const evCtl = mkEvt(
        { closest: (sel) => { const s = String(sel); return s === 'button' ? null : s.indexOf('input') >= 0 ? { hasAttribute: () => false } : null; } },
        { type: 'click' }
      );
      comp2.el.fire('click', evCtl);
      eq([evCtl.prevented, evCtl.stopped], [0, 0], 'slider input inside toolbar is not blocked');
      const evNonCtl = mkEvt({ closest: () => null }, { type: 'click' });
      comp2.el.fire('click', evNonCtl);
      eq([evNonCtl.prevented, evNonCtl.stopped], [1, 1], 'non-control click still blocked');

      // 2) 注解 JSON：penWidth 默认 8 / 往返 / clamp；点第 3 元素 widthFactor
      const legacyAnnText = JSON.stringify({ version: 1, image: '笔记/a.png', imageHeight: 1000, extraHeight: 0, strokes: [{ color: 'black', width: 8, points: [[1, 2], [3, 4]] }] });
      const legacyAnn = P.parseAnnotation(legacyAnnText);
      eq([legacyAnn.penWidth, legacyAnn.strokes[0].points], [8, [[1, 2], [3, 4]]], 'legacy annotation: penWidth 8, 2-element points kept');
      eq(P.parseAnnotation(legacyAnnText, { penWidth: 12 }).penWidth, 12, 'parseAnnotation fallback penWidth');
      eq(JSON.parse(P.serializeAnnotation(legacyAnn)).penWidth, 8, 'serialize legacy annotation adds penWidth 8');
      eq(JSON.parse(P.serializeAnnotation({ image: 'a', imageHeight: 1000, extraHeight: 0, penWidth: 16, strokes: [] })).penWidth, 16, 'serialize keeps penWidth');
      eq(JSON.parse(P.serializeAnnotation({ penWidth: 99, strokes: [] })).penWidth, 24, 'serialize clamps penWidth');
      eq(JSON.parse(P.serializeAnnotation({ penWidth: 'abc', strokes: [] })).penWidth, 8, 'serialize non-numeric penWidth -> 8');
      const annText = P.serializeAnnotation({ image: 'a', imageHeight: 1000, extraHeight: 0, penWidth: 16, strokes: [{ color: 'blue', width: 10, points: [[1, 2, 1.25], [3, 4, 0.5]] }] });
      eq(Object.keys(JSON.parse(annText)), ['version', 'image', 'imageHeight', 'extraHeight', 'penWidth', 'strokes'], 'serialized key order');
      eq(P.parseAnnotation(annText).penWidth, 16, 'penWidth roundtrip');
      eq(P.parseAnnotation(annText).strokes[0].points, [[1, 2, 1.25], [3, 4, 0.5]], 'widthFactor roundtrip');
      eq(P.createEmptyAnnotation('a', 1000, 0).penWidth, 8, 'empty annotation penWidth 8');
      eq(P.applyExtraHeight({ image: 'a', imageHeight: 1000, extraHeight: 0, penWidth: 14, strokes: [] }, 300).penWidth, 14, 'applyExtraHeight keeps penWidth');
      const wfStroke = P.sanitizeStrokes([{ color: 'red', width: 6, points: [[1, 1, 0.01], [2, 2, 99], [3, 3, 1.5], [4, 4, 'bad'], [5, 5]] }])[0];
      eq([wfStroke.width, wfStroke.points], [6, [[1, 1, 0.2], [2, 2, 2.5], [3, 3, 1.5], [4, 4], [5, 5]]], 'sanitizeStrokes clamps widthFactor, old stroke.width kept');
      eq(P.sanitizeStrokes([{ color: 'black', width: 8, points: [{ x: 1, y: 2, widthFactor: 1.4 }, { x: 3, y: 4 }] }])[0].points, [[1, 2, 1.4], [3, 4]], 'object points with widthFactor');
      const cloneSrc = { color: 'black', width: 8, points: [[1, 2, 1.2], [3, 4]] };
      const cloneOut = P.cloneStroke(cloneSrc);
      eq(cloneOut, cloneSrc, 'cloneStroke keeps widthFactor');
      ok(cloneOut.points !== cloneSrc.points && cloneOut.points[0] !== cloneSrc.points[0], 'cloneStroke deep copies points');

      // 2b) 笔锋 / 命中测试纯函数
      eq(P.taperStrokePoints([]), [], 'taper empty');
      eq(P.taperStrokePoints([[5, 5]]), [[5, 5, 0.45]], 'taper single point');
      eq(P.taperStrokePoints([[0, 0], [10, 0], [20, 0], [30, 0], [40, 0]]), [[0, 0, 0.45], [10, 0, 0.78], [20, 0, 1], [30, 0, 0.78], [40, 0, 0.45]], 'taper 5 points default factor');
      eq(P.taperStrokePoints([[0, 0, 1.35], [10, 0, 1.35], [20, 0, 1.35], [30, 0, 1.35], [40, 0, 1.35]]), [[0, 0, 0.61], [10, 0, 1.05], [20, 0, 1.35], [30, 0, 1.05], [40, 0, 0.61]], 'taper scales existing factors');
      eq(P.taperStrokePoints([[0, 0, 0.01], [10, 0, 99], [20, 0, 1]]), [[0, 0, 0.2], [10, 0, 1.95], [20, 0, 0.45]], 'taper clamps factors');
      const hitStroke = { color: 'black', width: 8, points: [[0, 0, 1.2], [100, 0, 0.5]] };
      eq([P.strokeHitTest(hitStroke, { x: 50, y: 2 }, 22), P.strokeHitTest(hitStroke, { x: 50, y: 60 }, 22)], [true, false], 'strokeHitTest unaffected by widthFactor');
      eq([P.strokeHitTest({ color: 'black', width: 20, points: [[0, 0, 0.2], [100, 0, 0.2]] }, { x: 50, y: 28 }, 22), P.strokeHitTest({ color: 'black', width: 20, points: [[0, 0, 0.2], [100, 0, 0.2]] }, { x: 50, y: 35 }, 22)], [true, false], 'strokeHitTest tolerance uses stroke width');

      // 3) 新笔使用滑杆宽度（14），速度估算笔锋，收笔 taper
      canvas2.fire('pointerdown', mkEvt(canvas2, { type: 'pointerdown', pointerType: 'mouse', pointerId: 31, button: 0, clientX: 100, clientY: 100, timeStamp: 5000 }));
      eq([comp2._currentStroke.width, comp2._currentStroke.color, comp2._currentStroke.points.length], [14, 'black', 1], 'stroke starts with slider width');
      eq(comp2._currentStroke.points[0], [200, 100, 1.15], 'stroke start logical coords and velocity width factor');
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'mouse', pointerId: 31, clientX: 105, clientY: 100, timeStamp: 5016 }));
      eq(comp2._currentStroke.points.length, 2, 'mouse move appends a point');
      canvas2.fire('pointerup', mkEvt(canvas2, { type: 'pointerup', pointerType: 'mouse', pointerId: 31, button: 0, clientX: 105, clientY: 100, timeStamp: 5032 }));
      const stWidth = comp2.strokes[0];
      eq([comp2.strokes.length, stWidth.width, stWidth.points.length], [1, 14, 3], 'mouse stroke saved with penWidth 14');
      eq(stWidth.points, [[200, 100, 0.52], [207.36, 100, 0.77], [210, 100, 0.45]], 'slow stroke: smoothed coords, velocity factor, taper');
      eq(stWidth.points.map((p) => p.length), [3, 3, 3], 'all saved points have widthFactor');
      ok(stWidth.points[1][2] > stWidth.points[0][2] && stWidth.points[1][2] > stWidth.points[2][2], 'taper: middle wider than both ends');
      eq(comp2._snapshot().penWidth, 14, 'snapshot stores penWidth');

      // 4) getCoalescedEvents 合并采样 + 异常回退
      canvas2.fire('pointerdown', mkEvt(canvas2, { type: 'pointerdown', pointerType: 'mouse', pointerId: 32, button: 0, clientX: 10, clientY: 10, timeStamp: 1000 }));
      const coalEvt = mkEvt(canvas2, {
        type: 'pointermove',
        pointerType: 'mouse',
        pointerId: 32,
        clientX: 400,
        clientY: 10,
        timeStamp: 1060,
        getCoalescedEvents: () => [
          { clientX: 20, clientY: 10, timeStamp: 1005 },
          { clientX: 60, clientY: 10, timeStamp: 1010 },
          { clientX: 120, clientY: 10, timeStamp: 1016 }
        ]
      });
      canvas2.fire('pointermove', coalEvt);
      eq(comp2._currentStroke.points.length, 4, 'coalesced events each append a point');
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'mouse', pointerId: 32, clientX: 220, clientY: 10, timeStamp: 1032, getCoalescedEvents: () => [] }));
      eq(comp2._currentStroke.points.length, 5, 'empty coalesced list falls back to parent event');
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'mouse', pointerId: 32, clientX: 260, clientY: 10, timeStamp: 1040, getCoalescedEvents: () => { throw new Error('boom'); } }));
      eq(comp2._currentStroke.points.length, 6, 'throwing getCoalescedEvents falls back to parent event');
      canvas2.fire('pointerup', mkEvt(canvas2, { type: 'pointerup', pointerType: 'mouse', pointerId: 32, button: 0, clientX: 260, clientY: 10, timeStamp: 1056 }));
      const stCoal = comp2.strokes[1];
      eq([comp2.strokes.length, stCoal.points.length, comp2._currentStroke, comp2._smooth], [2, 7, null, null], 'coalesced stroke saved and state cleared');
      ok(stCoal.points.every((p) => p.length === 3 && p[2] >= P.WIDTH_FACTOR_MIN && p[2] <= P.WIDTH_FACTOR_MAX), 'coalesced stroke factors clamped');

      // 5) 压感笔：压力优先，起收笔 taper
      canvas2.fire('pointerdown', mkEvt(canvas2, { type: 'pointerdown', pointerType: 'pen', pointerId: 33, button: 0, clientX: 100, clientY: 100, timeStamp: 1000, pressure: 0.2 }));
      ok(comp2._smooth.hasPressure === true, 'pen down records pressure');
      eq(comp2._currentStroke.points, [[200, 100, 0.6]], 'pen down uses pressureWidthFactor(0.2)');
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'pen', pointerId: 33, clientX: 200, clientY: 100, timeStamp: 1016, pressure: 0.8 }));
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'pen', pointerId: 33, clientX: 300, clientY: 100, timeStamp: 1032, pressure: 0.8 }));
      canvas2.fire('pointerup', mkEvt(canvas2, { type: 'pointerup', pointerType: 'pen', pointerId: 33, button: 0, clientX: 300, clientY: 100, timeStamp: 1048, pressure: 0.8 }));
      const stPen = comp2.strokes[2];
      eq(stPen.points, [[200, 100, 0.27], [347.28, 100, 1.05], [533.38, 100, 1.05], [600, 100, 0.61]], 'pen pressure + smoothing + taper');
      ok(stPen.points[1][2] > stPen.points[0][2] && stPen.points[2][2] > stPen.points[3][2], 'pen: heavy middle, tapered ends');

      // 6) 鼠标速度估算：快笔细、慢笔粗；pen 恒定 0.5 压力不当作真实压感
      canvas2.fire('pointerdown', mkEvt(canvas2, { type: 'pointerdown', pointerType: 'mouse', pointerId: 34, button: 0, clientX: 100, clientY: 100, timeStamp: 2000 }));
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'mouse', pointerId: 34, clientX: 200, clientY: 100, timeStamp: 2016 }));
      canvas2.fire('pointerup', mkEvt(canvas2, { type: 'pointerup', pointerType: 'mouse', pointerId: 34, button: 0, clientX: 200, clientY: 100, timeStamp: 2032 }));
      const stFast = comp2.strokes[3];
      canvas2.fire('pointerdown', mkEvt(canvas2, { type: 'pointerdown', pointerType: 'mouse', pointerId: 35, button: 0, clientX: 100, clientY: 100, timeStamp: 3000 }));
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'mouse', pointerId: 35, clientX: 105, clientY: 100, timeStamp: 3016 }));
      canvas2.fire('pointerup', mkEvt(canvas2, { type: 'pointerup', pointerType: 'mouse', pointerId: 35, button: 0, clientX: 105, clientY: 100, timeStamp: 3032 }));
      const stSlow = comp2.strokes[4];
      eq([stFast.points.length, stSlow.points.length], [3, 3], 'fast/slow mouse strokes saved');
      eq(stFast.points[1][2], 0.35, 'fast mouse move hits min width factor before taper');
      eq(stSlow.points[1][2], 0.77, 'slow mouse move keeps thick factor');
      ok(stSlow.points[1][2] > stFast.points[1][2], 'slow stroke wider than fast stroke');
      canvas2.fire('pointerdown', mkEvt(canvas2, { type: 'pointerdown', pointerType: 'pen', pointerId: 36, button: 0, clientX: 100, clientY: 100, timeStamp: 4000, pressure: 0.5 }));
      eq(comp2._smooth.hasPressure, false, 'pen constant 0.5 pressure is not real pressure');
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'pen', pointerId: 36, clientX: 120, clientY: 100, timeStamp: 4016, pressure: 0.5 }));
      eq(comp2._currentStroke.points[1][2], 0.51, 'pen constant 0.5 pressure uses velocity estimate');
      ok(comp2._currentStroke.points[1][2] !== P.pressureWidthFactor(0.5), 'level pressure not treated as pressureWidthFactor');
      canvas2.fire('pointerup', mkEvt(canvas2, { type: 'pointerup', pointerType: 'pen', pointerId: 36, button: 0, clientX: 120, clientY: 100, timeStamp: 4032, pressure: 0.5 }));
      const stPenHalf = comp2.strokes[5];
      eq([stPenHalf.points.length, comp2.strokes.length], [3, 6], 'pen 0.5 pressure stroke saved');

      // 7) 擦除 / 撤销 / 清空 + 每个恢复的点保留 widthFactor
      canvas2.fire('pointerdown', mkEvt(canvas2, { type: 'pointerdown', pointerType: 'mouse', pointerId: 37, button: 0, clientX: 500, clientY: 500, timeStamp: 5000 }));
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'mouse', pointerId: 37, clientX: 550, clientY: 500, timeStamp: 5016 }));
      canvas2.fire('pointermove', mkEvt(canvas2, { type: 'pointermove', pointerType: 'mouse', pointerId: 37, clientX: 560, clientY: 500, timeStamp: 5032 }));
      canvas2.fire('pointerup', mkEvt(canvas2, { type: 'pointerup', pointerType: 'mouse', pointerId: 37, button: 0, clientX: 560, clientY: 500, timeStamp: 5048 }));
      const eraseTarget = comp2.strokes[6];
      eq([comp2.strokes.length, eraseTarget.width, eraseTarget.points.length], [7, 14, 4], 'erase target stroke saved');
      eq(comp2._eraseAt({ x: 50, y: 900 }), false, 'erase misses');
      eq(comp2._eraseAt({ x: 1000, y: 500 }), true, 'erase hits stroke');
      eq([comp2.strokes.length, comp2.history[comp2.history.length - 1].type], [6, 'erase'], 'erase removes stroke');
      comp2._undo();
      const restored = comp2.strokes[comp2.strokes.length - 1];
      eq([comp2.strokes.length, restored], [7, eraseTarget], 'undo erase restores identical stroke');
      eq(restored.points.map((p) => p.length), [3, 3, 3, 3], 'restored points keep widthFactor');
      comp2._undo();
      eq([comp2.strokes.length, comp2.history[comp2.history.length - 1].type], [6, 'add'], 'second undo removes added stroke');

      const winDesc = Object.getOwnPropertyDescriptor(global, 'window');
      try {
        Object.defineProperty(global, 'window', { value: { confirm: () => false }, configurable: true, writable: true });
        comp2._clear();
        eq(comp2.strokes.length, 6, 'clear cancelled keeps strokes');
        global.window.confirm = () => true;
        comp2._clear();
        eq([comp2.strokes.length, comp2.history[comp2.history.length - 1].type], [0, 'clear'], 'clear empties strokes');
        comp2._undo();
        eq([comp2.strokes.length, comp2.strokes[0].points.length, comp2.strokes[0].points[0].length], [6, 3, 3], 'undo clear restores strokes with widthFactor');
      } finally {
        if (winDesc) Object.defineProperty(global, 'window', winDesc);
        else delete global.window;
      }

      // 8) 可变宽 quadratic 渲染：两点旧笔迹 / 多段变宽 / 单点圆点 / 最小宽度 / 空输入
      const mkCtx = () => {
        const ctx = {
          lineWidth: 0, lineCap: '', lineJoin: '', strokeStyle: '', fillStyle: '',
          begins: 0, quads: 0, lines: 0, strokes: 0, fills: 0, moves: [], arcs: [], widths: [],
          beginPath() { ctx.begins++; },
          moveTo(x, y) { ctx.moves.push([x, y]); },
          quadraticCurveTo() { ctx.quads++; },
          lineTo() { ctx.lines++; },
          arc(x, y, r) { ctx.arcs.push([x, y, r]); },
          stroke() { ctx.strokes++; ctx.widths.push(ctx.lineWidth); },
          fill() { ctx.fills++; }
        };
        return ctx;
      };
      const ctx2pt = mkCtx();
      comp2._drawStroke(ctx2pt, { color: 'black', width: 8, points: [[0, 0], [100, 0]] });
      eq([ctx2pt.strokes, ctx2pt.quads, ctx2pt.lines, ctx2pt.begins, ctx2pt.widths, ctx2pt.moves], [1, 2, 0, 1, [8], [[0, 0]]], 'legacy 2-point stroke drawn as quadratic with uniform width');
      eq([ctx2pt.strokeStyle, ctx2pt.lineCap, ctx2pt.lineJoin], ['#111111', 'round', 'round'], 'round cap/join & palette color');
      const ctxVar = mkCtx();
      comp2._drawStroke(ctxVar, { color: 'red', width: 10, points: [[0, 0, 0.45], [10, 0, 1], [20, 0, 1.6], [30, 0, 1], [40, 0, 0.45]] });
      eq([ctxVar.strokes, ctxVar.begins, ctxVar.quads, ctxVar.widths], [5, 5, 5, [4.5, 10, 16, 10, 4.5]], 'variable width stroke splits by quantized width');
      eq(ctxVar.strokeStyle, '#e11d1d', 'red palette color');
      const ctxDot = mkCtx();
      comp2._drawStroke(ctxDot, { color: 'red', width: 8, points: [[10, 20, 0.5]] });
      eq([ctxDot.fills, ctxDot.strokes, ctxDot.begins, ctxDot.arcs, ctxDot.lineWidth, ctxDot.fillStyle], [1, 0, 1, [[10, 20, 2]], 4, '#e11d1d'], 'single point drawn as round dot');
      const ctxMin = mkCtx();
      comp2._drawStroke(ctxMin, { color: 'black', width: 2, points: [[0, 0, 0.2], [10, 0, 0.2]] });
      eq([ctxMin.strokes, ctxMin.widths, ctxMin.quads], [1, [0.5], 2], 'line width floor 0.5');
      const ctxNone = mkCtx();
      comp2._drawStroke(ctxNone, null);
      comp2._drawStroke(ctxNone, { points: [] });
      comp2._drawStroke(ctxNone, {});
      eq([ctxNone.begins, ctxNone.strokes, ctxNone.fills], [0, 0, 0], 'empty stroke inputs are ignored');

      comp2.destroy();
      ok(comp2.destroyed, 'comp2 destroyed');
      eq([comp2._smooth, comp2._currentStroke], [null, null], 'comp2 destroy clears gesture state');

      // 9) init() 重开：从注解 JSON 恢复 penWidth 到滑杆与笔迹；旧 JSON 无 penWidth 回退 8
      const hwImgMock = { complete: true, naturalWidth: 1920, naturalHeight: 1080, addEventListener() {}, removeEventListener() {}, closest: () => null };
      const mkStore = (ann) => ({
        load: async () => (ann ? JSON.parse(JSON.stringify(ann)) : null),
        setStatusCallback() {},
        scheduleSave() {},
        flush() {},
        clearStatusCallback() {}
      });
      const comp3 = new C.__internals.HandwritingComponent(
        { store: mkStore({ version: 1, image: '手写批注/z.json', imageHeight: 1125, extraHeight: 0, penWidth: 16, strokes: [{ color: 'red', width: 16, points: [[10, 10, 0.8], [20, 20, 1.2], [30, 30]] }] }) },
        hwImgMock,
        '手写批注/z.json',
        '课程笔记/P03 2-1 仪表与阀门.md'
      );
      await comp3.init();
      eq([comp3.penWidth, comp3.widthRange.value, comp3.widthValue.textContent], [16, '16', '16'], 'init restores penWidth into slider');
      eq([comp3.strokes.length, comp3.strokes[0].width, comp3.strokes[0].points], [1, 16, [[10, 10, 0.8], [20, 20, 1.2], [30, 30]]], 'init restores strokes and keeps legacy 2-element point');
      comp3.destroy();
      const comp4 = new C.__internals.HandwritingComponent(
        { store: mkStore({ version: 1, image: '手写批注/old.json', imageHeight: 1125, extraHeight: 0, strokes: [{ color: 'black', width: 8, points: [[0, 0], [50, 50]] }] }) },
        hwImgMock,
        '手写批注/old.json',
        '课程笔记/P03 2-1 仪表与阀门.md'
      );
      await comp4.init();
      eq([comp4.penWidth, comp4.widthRange.value, comp4.widthValue.textContent], [8, '8', '8'], 'old annotation without penWidth opens with 8');
      eq(comp4.strokes[0].points, [[0, 0], [50, 50]], 'old annotation two-element points untouched');
      comp4.destroy();
      const comp5 = new C.__internals.HandwritingComponent({ store: mkStore(null) }, hwImgMock, '手写批注/new.json', '课程笔记/P03 2-1 仪表与阀门.md');
      await comp5.init();
      eq([comp5.penWidth, comp5.strokes.length, comp5.ready], [8, 0, true], 'fresh image opens with penWidth 8 and no strokes');
      comp5.destroy();
      // 10) 默认扩展高度 0；已保存高度仍尊重
      eq(P.createEmptyAnnotation('a.png').extraHeight, 0);
      eq(comp5.extraHeight, 0);
      eq(comp4.extraHeight, 0);
      const compResized = new C.__internals.HandwritingComponent(
        { store: mkStore({ version: 1, image: '手写批注/resized.json', imageHeight: 1125, extraHeight: 500, strokes: [] }) },
        hwImgMock, '手写批注/resized.json', '课程笔记/P03 2-1 仪表与阀门.md');
      await compResized.init();
      eq(compResized.extraHeight, 500);
      eq(compResized.resizerEl.getAttribute('aria-valuenow'), '500');
      eq(P.resizeExtraHeight(0, 100, 700), 286);
      compResized.destroy();
      // 11) contenteditable=false；调节杆拖动/键盘保存高度
      eq(comp5.el.getAttribute('contenteditable'), 'false');
      eq(comp5.el.getAttribute('data-sn-hw'), '1');
      const saved2 = [];
      const dragStore = { load: async () => null, scheduleSave(p, getData) { saved2.push(getData()); }, flush() {}, setStatusCallback() {}, clearStatusCallback() {} };
      const compDrag = new C.__internals.HandwritingComponent({ store: dragStore }, hwImgMock, '手写批注/drag.json', '课程笔记/P03 2-1 仪表与阀门.md');
      await compDrag.init();
      eq(compDrag.extraHeight, 0);
      compDrag.stageEl.clientWidth = 1000;
      compDrag.updateLayout();
      const resizer = compDrag.resizerEl;
      resizer.fire('pointerdown', mkEvt(resizer, { pointerId: 7, clientY: 100 }));
      ok(!!compDrag._resizeState);
      resizer.fire('pointermove', mkEvt(resizer, { pointerId: 7, clientY: 200 }));
      eq(compDrag.extraHeight, 200);
      eq(saved2.length, 0);
      resizer.fire('pointerup', mkEvt(resizer, { pointerId: 7, clientY: 200 }));
      eq(compDrag._resizeState, null);
      eq(saved2.length, 1);
      eq(saved2[0].extraHeight, 200);
      const keyEv = mkEvt(resizer, { key: 'ArrowUp' });
      resizer.fire('keydown', keyEv);
      eq(keyEv.prevented, 1);
      eq(compDrag.extraHeight, 280);
      eq(saved2.length, 2);
      eq(saved2[1].extraHeight, 280);
      compDrag.destroy();

      // 12) 0.5.1：笔在「画笔 / 擦除」按钮上横向滑动，任意方向都切换工具（方向无关）
      const compSwipe = new C.__internals.HandwritingComponent({ store: null }, null, '手写批注/swipe.json', '课程笔记/P03 2-1 仪表与阀门.md');
      compSwipe.ready = true;
      compSwipe.imageHeight = 1000;
      compSwipe.extraHeight = 0;
      compSwipe.stageWidth = 1000;
      compSwipe.canvasEl._rect = { left: 0, top: 0, width: 1000, height: 1000 };
      const btnTarget = (b) => ({ closest: (sel) => (String(sel).indexOf('button') >= 0 ? b : null) });
      const outsideTarget = { closest: () => null };
      const swipeEv = (type, btn, pointerId, x, y, timeStamp, extra) => mkEvt(btn ? btnTarget(btn) : outsideTarget, Object.assign({
        type: type, pointerType: 'pen', pointerId: pointerId, button: 0, clientX: x, clientY: y, timeStamp: timeStamp
      }, extra || {}));
      const clickBtn = (btn, timeStamp) => {
        const ev = mkEvt(btnTarget(btn), { type: 'click', timeStamp: timeStamp });
        compSwipe.el.fire('click', ev);
        return ev;
      };
      eq(compSwipe.btnPen.getAttribute('data-tool'), 'pen', 'swipe: pen button has data-tool pen');
      eq(compSwipe.btnErase.getAttribute('data-tool'), 'erase', 'swipe: erase button has data-tool erase');
      eq(compSwipe.btnClear.getAttribute('data-action'), 'clear', 'swipe: clear button is not a tool button');
      eq(compSwipe._toolSwipeButtonFromEvent({ target: compSwipe.btnPen }, null), compSwipe.btnPen, 'swipe: button detected from event target');
      eq(compSwipe._toolSwipeButtonFromEvent({ target: null }, compSwipe.btnErase), compSwipe.btnErase, 'swipe: button detected from button arg');
      eq([compSwipe._toolSwipeButtonFromEvent({ target: null }, compSwipe.btnClear), compSwipe._toolSwipeButtonFromEvent({}, null)], [null, null], 'swipe: other buttons are not swipe handles');

      // 12a) 画笔按钮上向右滑 -> 擦除；提示指向目标工具、指针捕获、状态清理、不产生笔迹
      eq([compSwipe.tool, compSwipe.destroyed, compSwipe.strokes.length, compSwipe.history.length], ['pen', false, 0, 0], 'swipe: initial state');
      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnPen, 101, 100, 20, 1000));
      ok(!!compSwipe._toolSwipe, 'swipe: pen pointerdown on pen button starts swipe');
      eq([compSwipe._toolSwipe.pointerId, compSwipe._toolSwipe.startX, compSwipe._toolSwipe.startY, compSwipe._toolSwipe.hint], [101, 100, 20, null], 'swipe: gesture state initialized');
      eq(compSwipe.el.classList.contains('sn-hw-swiping'), true, 'swipe: toolbar swiping class added');
      ok(compSwipe.btnPen._captured.indexOf(101) >= 0, 'swipe: pointer captured on start button');
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 101, 140, 22, 1010));
      eq(compSwipe.btnErase.classList.contains('sn-hw-swipe-hint'), true, 'swipe: erase button hinted while sliding from pen');
      eq(compSwipe._toolSwipe.hint, 'erase', 'swipe: hint names the opposite tool');
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 999, -500, 22, 1015));
      eq([compSwipe._toolSwipe.lastX, compSwipe._toolSwipe.lastY], [140, 22], 'swipe: move from another pointer ignored');
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 101, 160, 24, 1030));
      eq(compSwipe.tool, 'erase', 'swipe: right swipe on pen button switches to erase');
      eq(compSwipe.el.classList.contains('sn-hw-erasing'), true, 'swipe: erasing class set after switch');
      eq(compSwipe._toolSwipe, null, 'swipe: gesture state cleared after pointerup');
      eq(compSwipe.el.classList.contains('sn-hw-swiping'), false, 'swipe: swiping class removed after pointerup');
      eq(compSwipe.btnErase.classList.contains('sn-hw-swipe-hint'), false, 'swipe: hint class removed after pointerup');
      ok(compSwipe.btnPen._released.indexOf(101) >= 0, 'swipe: pointer capture released after pointerup');
      eq(compSwipe.canvasEl._captured.indexOf(101), -1, 'swipe: canvas never captures swipe pointer');
      eq([compSwipe.strokes.length, compSwipe.history.length, compSwipe._currentStroke, compSwipe._activePointerId, compSwipe._pan], [0, 0, null, null, null], 'swipe: no stroke, history, pan or active pointer created');
      eq(compSwipe._toolSwipeSwitchAt, 1030, 'swipe: switch timestamp recorded');
      eq(compSwipe._toolSwipeClickGuardAt, 1030, 'swipe: click guard timestamp recorded');

      // 12b) 滑动后的点击守卫：300ms 内点工具栏按钮不切换工具
      const clickGuarded = clickBtn(compSwipe.btnPen, 1100);
      eq([clickGuarded.prevented, clickGuarded.stopped], [1, 1], 'swipe: guarded toolbar click still swallows event');
      eq(compSwipe.tool, 'erase', 'swipe: click on pen button within 300ms is ignored');

      // 12c) 冷却期内继续滑动：提示仍显示目标工具但不切换，点击守卫照常刷新
      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnErase, 102, 300, 20, 1200));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 102, 220, 20, 1210));
      eq(compSwipe.btnPen.classList.contains('sn-hw-swipe-hint'), true, 'swipe: pen button hinted while sliding from erase');
      eq(compSwipe.btnErase.classList.contains('sn-hw-swipe-hint'), false, 'swipe: previous hint replaced');
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 102, 200, 20, 1230));
      eq([compSwipe.tool, compSwipe._toolSwipe, compSwipe.btnPen.classList.contains('sn-hw-swipe-hint'), compSwipe.btnErase.classList.contains('sn-hw-swipe-hint'), compSwipe.el.classList.contains('sn-hw-swiping')], ['erase', null, false, false, false], 'swipe: toggle within cooldown does not switch');
      eq([compSwipe._toolSwipeSwitchAt, compSwipe._toolSwipeClickGuardAt], [1030, 1230], 'swipe: throttled swipe updates only click guard timestamp');
      const clickAfterThrottled = clickBtn(compSwipe.btnPen, 1260);
      eq([clickAfterThrottled.prevented, clickAfterThrottled.stopped, compSwipe.tool], [1, 1, 'erase'], 'swipe: click right after throttled swipe is still guarded');

      // 12c-2) 关键验收：与上一次同方向滑动也能再次切换（擦除 -> 画笔）
      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnPen, 103, 300, 20, 1700));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 103, 360, 20, 1710));
      eq(compSwipe.btnPen.classList.contains('sn-hw-swipe-hint'), true, 'swipe: same-direction repeat hints pen while erasing');
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 103, 360, 20, 1730));
      eq([compSwipe.tool, compSwipe._toolSwipe, compSwipe._toolSwipeSwitchAt, compSwipe._toolSwipeClickGuardAt], ['pen', null, 1730, 1730], 'swipe: same-direction swipe after cooldown toggles back to pen');
      eq(compSwipe.el.classList.contains('sn-hw-erasing'), false, 'swipe: erasing class cleared when back to pen');

      // 12d) 方向无关：同一方向可往返切换，落笔按钮与方向都不决定结果
      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnPen, 104, 300, 20, 2100));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 104, 210, 20, 2110));
      eq(compSwipe.btnErase.classList.contains('sn-hw-swipe-hint'), true, 'swipe: erase button hinted while sliding left from pen');
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 104, 200, 20, 2130));
      eq([compSwipe.tool, compSwipe._toolSwipeSwitchAt], ['erase', 2130], 'swipe: left swipe on pen button also switches to erase');
      eq(clickBtn(compSwipe.btnPen, 2200).stopped, 1, 'swipe: click guarded after swipe');
      eq(compSwipe.tool, 'erase', 'swipe: click on pen button right after swipe is ignored');

      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnErase, 105, 200, 20, 2500));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 105, 290, 20, 2510));
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 105, 295, 20, 2530));
      eq([compSwipe.tool, compSwipe._toolSwipeSwitchAt], ['pen', 2530], 'swipe: right swipe while erasing toggles back to pen');
      eq(compSwipe.el.classList.contains('sn-hw-erasing'), false, 'swipe: erasing class cleared after toggling from erase button');

      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnErase, 106, 200, 20, 2900));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 106, 290, 20, 2910));
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 106, 295, 20, 2930));
      eq([compSwipe.tool, compSwipe._toolSwipeSwitchAt], ['erase', 2930], 'swipe: right swipe on erase button starting from pen switches to erase');

      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnErase, 107, 300, 20, 3300));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 107, 215, 20, 3310));
      eq(compSwipe.btnPen.classList.contains('sn-hw-swipe-hint'), true, 'swipe: pen button hinted while sliding left from erase');
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 107, 200, 20, 3330));
      eq([compSwipe.tool, compSwipe._toolSwipe, compSwipe._toolSwipeSwitchAt], ['pen', null, 3330], 'swipe: left swipe on erase button toggles back to pen');

      // 12e) 垂直滑动不切换也不吞掉随后点击；过短横滑同理
      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnErase, 108, 200, 20, 3700));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 108, 204, 100, 3710));
      eq([compSwipe.btnErase.classList.contains('sn-hw-swipe-hint'), compSwipe.btnPen.classList.contains('sn-hw-swipe-hint')], [false, false], 'swipe: no hint for vertical move');
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 108, 205, 105, 3730));
      eq([compSwipe.tool, compSwipe._toolSwipe, Number.isNaN(compSwipe._toolSwipeClickGuardAt)], ['pen', null, true], 'swipe: vertical gesture neither switches nor guards click');
      eq(clickBtn(compSwipe.btnErase, 3750).prevented, 1, 'swipe: normal toolbar click still handled after vertical gesture');
      eq(compSwipe.tool, 'erase', 'swipe: normal click switches tool after vertical gesture');

      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnPen, 109, 300, 20, 4100));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 109, 285, 20, 4110));
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 109, 284, 20, 4130));
      eq([compSwipe.tool, compSwipe._toolSwipe, Number.isNaN(compSwipe._toolSwipeClickGuardAt)], ['erase', null, true], 'swipe: short horizontal movement below threshold is ignored');
      eq(clickBtn(compSwipe.btnPen, 4150).prevented, 1, 'swipe: short swipe keeps normal click');
      eq(compSwipe.tool, 'pen', 'swipe: click switches tool after short swipe');

      // 12f) 手指 / 鼠标按下不进入滑动；其它按钮不是滑动把手
      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnErase, 110, 100, 20, 4500, { pointerType: 'touch' }));
      eq(compSwipe._toolSwipe, null, 'swipe: touch pointerdown does not start swipe');
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 110, 170, 20, 4510, { pointerType: 'touch' }));
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 110, 180, 20, 4530, { pointerType: 'touch' }));
      eq([compSwipe.tool, compSwipe._toolSwipe], ['pen', null], 'swipe: touch drag never switches tool');
      eq(clickBtn(compSwipe.btnErase, 4550).prevented, 1, 'swipe: touch drag leaves normal click working');
      eq(compSwipe.tool, 'erase', 'swipe: click after touch drag switches tool');

      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnPen, 111, 100, 20, 4900, { pointerType: 'mouse' }));
      eq(compSwipe._toolSwipe, null, 'swipe: mouse pointerdown does not start swipe');
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 111, 170, 20, 4910, { pointerType: 'mouse' }));
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 111, 180, 20, 4930, { pointerType: 'mouse' }));
      eq([compSwipe.tool, compSwipe._toolSwipe], ['erase', null], 'swipe: mouse drag never switches tool');
      eq(clickBtn(compSwipe.btnPen, 4950).prevented, 1, 'swipe: mouse drag leaves normal click working');
      eq(compSwipe.tool, 'pen', 'swipe: click after mouse drag switches tool');

      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnClear, 112, 100, 20, 5300));
      eq(compSwipe._toolSwipe, null, 'swipe: pen down on clear button does not start swipe');
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 112, 180, 20, 5310));
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 112, 180, 20, 5330));
      eq([compSwipe.tool, compSwipe._toolSwipe, compSwipe.strokes.length], ['pen', null, 0], 'swipe: swipe on clear button never switches tool or clears strokes');

      // 12g) pointercancel / lostpointercapture 中止滑动：不切换、不留点击守卫、样式清干净
      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnPen, 113, 100, 20, 5700));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 113, 160, 20, 5710));
      eq([compSwipe.el.classList.contains('sn-hw-swiping'), compSwipe.btnErase.classList.contains('sn-hw-swipe-hint')], [true, true], 'swipe: active swipe has swiping class and hint');
      compSwipe.el.fire('pointercancel', swipeEv('pointercancel', null, 113, 180, 20, 5720));
      eq([compSwipe.tool, compSwipe._toolSwipe, compSwipe.el.classList.contains('sn-hw-swiping'), compSwipe.btnErase.classList.contains('sn-hw-swipe-hint')], ['pen', null, false, false], 'swipe: pointercancel aborts swipe without switching');
      eq(Number.isNaN(compSwipe._toolSwipeClickGuardAt), true, 'swipe: cancelled swipe sets no click guard');
      ok(compSwipe.btnPen._released.indexOf(113) >= 0 && compSwipe.btnErase._released.indexOf(113) === -1, 'swipe: cancelled swipe releases capture on start button');
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 113, 180, 20, 5730));
      eq(compSwipe.tool, 'pen', 'swipe: pointerup after cancel is ignored');

      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnPen, 114, 100, 20, 6000));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 114, 160, 20, 6010));
      compSwipe.el.fire('lostpointercapture', swipeEv('lostpointercapture', null, 114, 160, 20, 6020));
      eq([compSwipe.tool, compSwipe._toolSwipe, compSwipe.el.classList.contains('sn-hw-swiping'), compSwipe.btnErase.classList.contains('sn-hw-swipe-hint')], ['pen', null, false, false], 'swipe: lostpointercapture aborts swipe cleanly');

      // 12h) destroy 清掉进行中的滑动状态与样式
      compSwipe.el.fire('pointerdown', swipeEv('pointerdown', compSwipe.btnPen, 115, 100, 20, 6400));
      compSwipe.el.fire('pointermove', swipeEv('pointermove', null, 115, 180, 20, 6410));
      ok(!!compSwipe._toolSwipe && compSwipe.el.classList.contains('sn-hw-swiping'), 'swipe: gesture active before destroy');
      eq(compSwipe.btnErase.classList.contains('sn-hw-swipe-hint'), true, 'swipe: hint shown before destroy');
      compSwipe.destroy();
      ok(compSwipe.destroyed, 'swipe: component destroyed');
      eq([compSwipe.tool, compSwipe._toolSwipe, compSwipe.el.classList.contains('sn-hw-swiping'), compSwipe.btnErase.classList.contains('sn-hw-swipe-hint'), Number.isNaN(compSwipe._toolSwipeClickGuardAt), Number.isNaN(compSwipe._toolSwipeSwitchAt)], ['pen', null, false, false, true, true], 'swipe: destroy clears swipe state and classes');
      compSwipe.el.fire('pointerup', swipeEv('pointerup', null, 115, 180, 20, 6420));
      eq([compSwipe.tool, compSwipe._toolSwipe], ['pen', null], 'swipe: events after destroy are ignored');

      // 13) 0.6.0：手指点击「画笔 / 擦除」按钮反复切换（默认开启、默认单击）
      const mkHw = (pluginArg) => {
        const c = new C.__internals.HandwritingComponent(
          pluginArg || { store: null },
          null,
          '手写批注/touch.json',
          '课程笔记/P03 2-1 仪表与阀门.md'
        );
        c.ready = true;
        c.imageHeight = 1000;
        c.extraHeight = 0;
        c.stageWidth = 1000;
        c.canvasEl._rect = { left: 0, top: 0, width: 1000, height: 1000 };
        return c;
      };
      const fireClick = (c, btn, ts, extra) => {
        const ev = mkEvt(btnTarget(btn), Object.assign({ type: 'click', timeStamp: ts }, extra || {}));
        c.el.fire('click', ev);
        return ev;
      };
      const fireDown = (c, btn, ts, pt) => {
        const ev = mkEvt(btnTarget(btn), { type: 'pointerdown', pointerType: pt, pointerId: 1, timeStamp: ts });
        c.el.fire('pointerdown', ev);
        return ev;
      };
      const fireToolClick = (c, btn, ts, pt) => fireClick(c, btn, ts, { pointerType: pt });

      // 13a) 默认设置、默认工具、清空按钮默认隐藏且不影响其它工具栏按钮
      const compTouch = mkHw(null);
      eq(compTouch.tool, 'pen', 'touch toggle: default tool is pen');
      eq(compTouch._hwSettings, { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'touch toggle: default hw settings');
      eq(compTouch._pendingToolClick, null, 'touch toggle: no pending click initially');
      eq([compTouch._pendingToolClickTimer, compTouch._touchButtonDown], [0, null], 'touch toggle: no timer or touch record initially');
      const toolbar = compTouch.btnClear.parentNode;
      ok(
        !!toolbar &&
          toolbar.children.indexOf(compTouch.btnPen) >= 0 &&
          toolbar.children.indexOf(compTouch.btnErase) >= 0 &&
          toolbar.children.indexOf(compTouch.btnUndo) >= 0 &&
          toolbar.children.indexOf(compTouch.btnClear) >= 0,
        'touch toggle: toolbar keeps pen/erase/undo/clear buttons'
      );
      eq([compTouch.btnClear.style.display, compTouch.btnClear.classList.contains('sn-hw-clear-hidden')], ['none', true], 'touch toggle: clear button hidden by default');
      eq([compTouch.btnPen.style.display, compTouch.btnErase.style.display, compTouch.btnUndo.style.display], [undefined, undefined, undefined], 'touch toggle: hiding clear button leaves other buttons untouched');

      // 13b) 单击反复切换：同一按钮位置来回切
      const evFirstToggle = fireClick(compTouch, compTouch.btnPen, 1000);
      eq([compTouch.tool, compTouch.el.classList.contains('sn-hw-erasing')], ['erase', true], 'touch toggle: tapping pen button while pen toggles to erase');
      eq([evFirstToggle.prevented, evFirstToggle.stopped], [1, 1], 'touch toggle: click event is consumed');
      fireClick(compTouch, compTouch.btnPen, 1300);
      eq(compTouch.tool, 'pen', 'touch toggle: tapping same pen button again toggles back to pen');
      eq(compTouch.el.classList.contains('sn-hw-erasing'), false, 'touch toggle: erasing class cleared after toggling back');
      fireClick(compTouch, compTouch.btnErase, 1700);
      eq(compTouch.tool, 'erase', 'touch toggle: tapping erase button while pen toggles to erase');
      fireClick(compTouch, compTouch.btnErase, 2100);
      eq(compTouch.tool, 'pen', 'touch toggle: tapping same erase button again toggles back to pen');
      eq([compTouch.strokes.length, compTouch.history.length, compTouch._pendingToolClick, compTouch._pendingToolClickTimer, compTouch._touchButtonDown], [0, 0, null, 0, null], 'touch toggle: toggling leaves no strokes/history/pending state');

      // 13c) 无 pointerType 的 click 用 touch pointerdown 记录兜底
      fireDown(compTouch, compTouch.btnPen, 3000, 'touch');
      ok(compTouch._touchButtonDown && compTouch._touchButtonDown.button === compTouch.btnPen, 'touch toggle: touch pointerdown on pen button records target');
      fireClick(compTouch, compTouch.btnPen, 3100, { pointerType: undefined });
      eq([compTouch.tool, compTouch._touchButtonDown], ['erase', null], 'touch toggle: click without pointerType falls back to touch record');
      compTouch._setTool('erase');
      fireDown(compTouch, compTouch.btnErase, 6000, 'touch');
      fireClick(compTouch, compTouch.btnErase, 7100, { pointerType: undefined });
      eq(compTouch.tool, 'erase', 'touch toggle: touch record older than 1s is not treated as touch click');
      fireDown(compTouch, compTouch.btnPen, 8000, 'touch');
      fireClick(compTouch, compTouch.btnErase, 8100, { pointerType: undefined });
      eq(compTouch.tool, 'erase', 'touch toggle: touch record on another button does not toggle via erase button');
      compTouch._setTool('pen');
      fireDown(compTouch, compTouch.btnPen, 9000, 'mouse');
      eq(compTouch._touchButtonDown, null, 'touch toggle: mouse pointerdown clears touch record');
      fireClick(compTouch, compTouch.btnPen, 9100, { pointerType: undefined });
      eq(compTouch.tool, 'pen', 'touch toggle: click after mouse pointerdown does not toggle');
      fireDown(compTouch, compTouch.btnPen, 9400, 'pen');
      eq(compTouch._touchButtonDown, null, 'touch toggle: pen pointerdown clears touch record');
      fireClick(compTouch, compTouch.btnPen, 9500, { pointerType: undefined });
      eq(compTouch.tool, 'pen', 'touch toggle: click after pen pointerdown does not toggle');

      // 13d) 笔 / 鼠标点击保持原行为：点哪个按钮选哪个工具，不反复切换
      compTouch._setTool('pen');
      fireToolClick(compTouch, compTouch.btnPen, 10000, 'pen');
      eq(compTouch.tool, 'pen', 'touch toggle: pen click on pen button keeps pen');
      fireToolClick(compTouch, compTouch.btnErase, 10100, 'pen');
      eq(compTouch.tool, 'erase', 'touch toggle: pen click on erase button selects erase');
      fireToolClick(compTouch, compTouch.btnErase, 10200, 'pen');
      eq(compTouch.tool, 'erase', 'touch toggle: repeated pen click on erase button selects erase');
      fireToolClick(compTouch, compTouch.btnPen, 10300, 'mouse');
      eq(compTouch.tool, 'pen', 'touch toggle: mouse click on pen button selects pen');
      fireToolClick(compTouch, compTouch.btnErase, 10400, 'mouse');
      eq(compTouch.tool, 'erase', 'touch toggle: mouse click on erase button selects erase');
      fireToolClick(compTouch, compTouch.btnErase, 10500, 'mouse');
      eq(compTouch.tool, 'erase', 'touch toggle: repeated mouse click on erase button selects erase');

      // 13e) 关闭开关后恢复原行为，重新开启后恢复反复切换
      compTouch.applyHwSettings({ fingerClickToggle: false });
      eq(compTouch._hwSettings, { fingerClickToggle: false, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'touch toggle: disable switch normalizes settings');
      compTouch._setTool('pen');
      fireToolClick(compTouch, compTouch.btnPen, 11000, 'touch');
      eq(compTouch.tool, 'pen', 'touch toggle: disabled switch keeps pen when tapping pen button');
      fireToolClick(compTouch, compTouch.btnPen, 11100, 'touch');
      eq(compTouch.tool, 'pen', 'touch toggle: disabled switch never toggles on repeated pen taps');
      fireToolClick(compTouch, compTouch.btnErase, 11200, 'touch');
      eq(compTouch.tool, 'erase', 'touch toggle: disabled switch selects erase button');
      fireToolClick(compTouch, compTouch.btnErase, 11300, 'touch');
      eq(compTouch.tool, 'erase', 'touch toggle: disabled switch keeps erase on repeated erase taps');
      fireToolClick(compTouch, compTouch.btnPen, 11400, 'touch');
      eq(compTouch.tool, 'pen', 'touch toggle: disabled switch selects pen button');
      compTouch.applyHwSettings({ fingerClickToggle: true });
      fireToolClick(compTouch, compTouch.btnPen, 11500, 'touch');
      eq(compTouch.tool, 'erase', 'touch toggle: re-enabled switch toggles again');
      fireToolClick(compTouch, compTouch.btnPen, 11600, 'touch');
      eq(compTouch.tool, 'pen', 'touch toggle: re-enabled switch toggles back');
      compTouch.applyHwSettings({});
      eq(compTouch._hwSettings, { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'touch toggle: empty settings fall back to defaults');

      // 13f) 清空按钮显示切换实时生效，不移动其它按钮
      compTouch.applyHwSettings({ showClearButton: true });
      eq([compTouch.btnClear.style.display, compTouch.btnClear.classList.contains('sn-hw-clear-hidden')], ['', false], 'touch toggle: showClearButton reveals clear button in real time');
      compTouch.applyHwSettings({ showClearButton: false });
      eq([compTouch.btnClear.style.display, compTouch.btnClear.classList.contains('sn-hw-clear-hidden')], ['none', true], 'touch toggle: hiding clear button hides it in real time');
      eq(
        [
          compTouch.btnClear.parentNode === toolbar,
          toolbar.children.indexOf(compTouch.btnClear) >= 0,
          toolbar.children.indexOf(compTouch.btnUndo) >= 0,
          toolbar.children.indexOf(compTouch.btnPen) >= 0,
          toolbar.children.indexOf(compTouch.btnErase) >= 0
        ],
        [true, true, true, true, true],
        'touch toggle: clear button visibility never moves toolbar buttons'
      );
      eq([compTouch.btnPen.style.display, compTouch.btnErase.style.display, compTouch.btnUndo.style.display], [undefined, undefined, undefined], 'touch toggle: clear button visibility does not affect other buttons');
      compTouch.destroy();

      // 13g) 构造组件时从插件读取设置
      const compSet1 = mkHw({ store: null, getHwSettings: () => ({ fingerClickToggle: false, touchTrigger: 'double', showClearButton: true }) });
      eq(compSet1._hwSettings, { fingerClickToggle: false, touchTrigger: 'double', showClearButton: true, defaultPenWidth: 8 }, 'touch toggle: constructor reads settings from getHwSettings');
      eq([compSet1.btnClear.style.display, compSet1.btnClear.classList.contains('sn-hw-clear-hidden')], ['', false], 'touch toggle: constructor applies initial clear button visibility');
      compSet1.destroy();
      const compSet2 = mkHw({ store: null, hwSettings: { showClearButton: true, touchTrigger: 'invalid' } });
      eq(compSet2._hwSettings, { fingerClickToggle: true, touchTrigger: 'single', showClearButton: true, defaultPenWidth: 8 }, 'touch toggle: constructor reads and normalizes hwSettings property');
      compSet2.destroy();

      // 13h) 双击模式的清理：滑动、点击守卫、pointercancel、设置变更、颜色切换、旧 token、destroy
      const compSw = mkHw(null);
      fireDown(compSw, compSw.btnPen, 20000, 'touch');
      compSw.el.fire('pointerup', swipeEv('pointerup', null, 1, 200, 20, 20020, { pointerType: 'touch' }));
      eq([compSw._toolSwipe, compSw.tool], [null, 'pen'], 'touch toggle: touch drag on tool button does not start swipe or toggle');
      compSw.applyHwSettings({ touchTrigger: 'double' });
      fireClick(compSw, compSw.btnPen, 20100);
      ok(!!compSw._pendingToolClick && compSw._pendingToolClickTimer !== 0, 'touch toggle: double mode first tap waits in pending state');
      compSw.el.fire('pointerdown', swipeEv('pointerdown', compSw.btnPen, 201, 100, 20, 20200));
      compSw.el.fire('pointermove', swipeEv('pointermove', null, 201, 160, 20, 20210));
      compSw.el.fire('pointerup', swipeEv('pointerup', null, 201, 170, 20, 20230));
      eq([compSw.tool, compSw._pendingToolClick, compSw._pendingToolClickTimer], ['erase', null, 0], 'touch toggle: pen swipe switches tool and cancels pending tap');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq(compSw.tool, 'erase', 'touch toggle: cancelled pending tap never fires later');
      const evGuarded = fireClick(compSw, compSw.btnPen, 20300);
      eq([evGuarded.prevented, evGuarded.stopped, compSw.tool, compSw._pendingToolClick, compSw._pendingToolClickTimer, compSw._touchButtonDown], [1, 1, 'erase', null, 0, null], 'touch toggle: click right after swipe is swallowed without toggling');
      compSw._setTool('pen');
      compSw._toolSwipeClickGuardAt = 20400;
      fireClick(compSw, compSw.btnPen, 20500);
      eq([compSw.tool, compSw._pendingToolClick, compSw._pendingToolClickTimer], ['pen', null, 0], 'touch toggle: guarded click leaves tool unchanged');
      compSw._toolSwipeClickGuardAt = NaN;
      compSw.applyHwSettings({ touchTrigger: 'double' });
      fireClick(compSw, compSw.btnPen, 20600);
      ok(!!compSw._pendingToolClick, 'touch toggle: pending before touch pointercancel');
      compSw.el.fire('pointercancel', mkEvt(btnTarget(compSw.btnPen), { type: 'pointercancel', pointerType: 'touch', pointerId: 1, timeStamp: 20650 }));
      eq([compSw._pendingToolClick, compSw._pendingToolClickTimer, compSw._touchButtonDown], [null, 0, null], 'touch toggle: touch pointercancel clears pending tap and touch record');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq(compSw.tool, 'pen', 'touch toggle: cancelled pending tap does not select after timeout');
      fireClick(compSw, compSw.btnPen, 20800);
      ok(!!compSw._pendingToolClick, 'touch toggle: pending before pen pointercancel');
      compSw.el.fire('pointercancel', mkEvt(compSw.canvasEl, { type: 'pointercancel', pointerType: 'pen', pointerId: 9, timeStamp: 20850 }));
      ok(!!compSw._pendingToolClick, 'touch toggle: pen pointercancel keeps pending tap');
      compSw._setColor('red');
      eq([compSw._pendingToolClick, compSw._pendingToolClickTimer, compSw.color, compSw.tool], [null, 0, 'red', 'pen'], 'touch toggle: choosing a color cancels pending tap');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq([compSw.tool, compSw._pendingToolClick], ['pen', null], 'touch toggle: cancelled pending tap does not fire after color change');
      compSw.applyHwSettings({ touchTrigger: 'double' });
      fireClick(compSw, compSw.btnPen, 21000);
      ok(!!compSw._pendingToolClick, 'touch toggle: pending before settings change');
      compSw.applyHwSettings({ fingerClickToggle: true });
      eq([compSw._pendingToolClick, compSw._pendingToolClickTimer, compSw._touchButtonDown], [null, 0, null], 'touch toggle: applying settings cancels pending tap');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq(compSw.tool, 'pen', 'touch toggle: cancelled pending tap does not fire after settings change');
      compSw.applyHwSettings({ touchTrigger: 'double' });
      compSw._setTool('pen');
      fireClick(compSw, compSw.btnPen, 21400);
      const oldTok = compSw._pendingToolClick.token;
      compSw._cancelPendingToolClick();
      fireClick(compSw, compSw.btnErase, 21600);
      const newTok = compSw._pendingToolClick.token;
      ok(newTok !== oldTok, 'touch toggle: pending token changes after cancel');
      compSw._onPendingToolClickTimer(oldTok);
      eq([compSw.tool, compSw._pendingToolClick.token], ['pen', newTok], 'touch toggle: stale timer token cannot override newer pending tap');
      compSw._cancelPendingToolClick();
      compSw._setTool('pen');
      fireClick(compSw, compSw.btnPen, 22000);
      ok(!!compSw._pendingToolClick && compSw._pendingToolClickTimer !== 0, 'touch toggle: pending before destroy');
      compSw.destroy();
      eq([compSw.destroyed, compSw._pendingToolClick, compSw._pendingToolClickTimer, compSw._touchButtonDown], [true, null, 0, null], 'touch toggle: destroy clears pending tap timer and touch record');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq(compSw.tool, 'pen', 'touch toggle: timer after destroy is ignored');

      // 13i) 双击模式：窗口内第二次只切一次；单击超时按原按钮选择
      const compDbl = mkHw(null);
      compDbl.applyHwSettings({ touchTrigger: 'double' });
      const evDbl1 = fireClick(compDbl, compDbl.btnPen, 1000);
      eq([compDbl.tool, compDbl._pendingToolClick.target, compDbl._pendingToolClick.at, compDbl._pendingToolClickTimer !== 0, evDbl1.prevented, evDbl1.stopped], ['pen', 'pen', 1000, true, 1, 1], 'touch toggle: double mode first tap queues pending target and time');
      const evDbl2 = fireClick(compDbl, compDbl.btnPen, 1100);
      eq([compDbl.tool, compDbl._pendingToolClick, compDbl._pendingToolClickTimer, evDbl2.prevented, evDbl2.stopped], ['erase', null, 0, 1, 1], 'touch toggle: second tap inside window toggles once and clears pending');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq(compDbl.tool, 'erase', 'touch toggle: double tap toggles exactly once');
      compDbl._setTool('pen');
      fireClick(compDbl, compDbl.btnPen, 2000);
      eq([compDbl.tool, compDbl._pendingToolClick.target], ['pen', 'pen'], 'touch toggle: single tap keeps tool while waiting');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq([compDbl.tool, compDbl._pendingToolClick, compDbl._pendingToolClickTimer], ['pen', null, 0], 'touch toggle: single tap on current tool leaves tool unchanged');
      compDbl._setTool('erase');
      fireClick(compDbl, compDbl.btnPen, 3000);
      eq(compDbl.tool, 'erase', 'touch toggle: single tap on other button waits without switching');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq(compDbl.tool, 'pen', 'touch toggle: single tap timeout selects tapped button');
      compDbl._setTool('erase');
      fireClick(compDbl, compDbl.btnErase, 4000);
      fireClick(compDbl, compDbl.btnErase, 4100);
      eq(compDbl.tool, 'pen', 'touch toggle: double tap on erase button toggles to pen');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq(compDbl.tool, 'pen', 'touch toggle: double tap on erase button toggles once');
      compDbl._setTool('pen');
      fireClick(compDbl, compDbl.btnPen, 5000);
      eq([compDbl.tool, compDbl._pendingToolClick.target, compDbl._pendingToolClick.at], ['pen', 'pen', 5000], 'touch toggle: triple tap first press queues pending');
      fireClick(compDbl, compDbl.btnPen, 5050);
      eq([compDbl.tool, compDbl._pendingToolClick], ['erase', null], 'touch toggle: triple tap second press toggles once');
      fireClick(compDbl, compDbl.btnPen, 5100);
      eq([compDbl.tool, compDbl._pendingToolClick.target, compDbl._pendingToolClick.at], ['erase', 'pen', 5100], 'touch toggle: triple tap third press queues button selection');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq([compDbl.tool, compDbl._pendingToolClick], ['pen', null], 'touch toggle: triple tap third press selects tapped button after timeout');
      compDbl._setTool('pen');
      fireClick(compDbl, compDbl.btnPen, 6000);
      fireClick(compDbl, compDbl.btnPen, 6290);
      eq([compDbl.tool, compDbl._pendingToolClick.at], ['pen', 6290], 'touch toggle: tap at exactly 290ms starts a new pending window');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq([compDbl.tool, compDbl._pendingToolClick], ['pen', null], 'touch toggle: boundary tap times out to tapped button');
      compDbl.applyHwSettings({ fingerClickToggle: false, touchTrigger: 'double' });
      compDbl._setTool('pen');
      fireClick(compDbl, compDbl.btnErase, 8000);
      eq([compDbl.tool, compDbl._pendingToolClick, compDbl._pendingToolClickTimer], ['erase', null, 0], 'touch toggle: disabled switch overrides double mode');
      compDbl.destroy();

      // 13j) HwSettingTab：fallback DOM 渲染、点击更新、实时应用与保存、容错
      const tabPlugin = Object.create(C.prototype);
      tabPlugin.components = new Set();
      const tabSaved = [];
      const tabApplied = [];
      tabPlugin.loadData = async () => ({ fingerClickToggle: true, touchTrigger: 'single', showClearButton: false });
      tabPlugin.saveData = async (d) => { tabSaved.push(d); };
      tabPlugin.components.add({ applyHwSettings(raw) { tabApplied.push(raw); } });
      await tabPlugin._loadHwSettings();
      eq(tabPlugin.getHwSettings(), { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: plugin loads stored settings');
      const tab = new C.__internals.HwSettingTab(null, tabPlugin);
      eq([tab.app, tab.plugin === tabPlugin, tab.containerEl], [null, true, null], 'hw tab: constructor stores app/plugin and inherits containerEl');
      tab.containerEl = hwDoc.createElement('div');
      tab.display();
      const tabKids = tab.containerEl.children;
      eq(tabKids.length, 5, 'hw tab: fallback DOM renders heading and four setting rows');
      eq(tabKids[0].tagName, 'H3', 'hw tab: heading element');
      ok(String(tabKids[0].textContent).indexOf('手写设置') >= 0, 'hw tab: heading mentions handwriting settings');
      eq(tabKids.slice(1).map((r) => r.getAttribute('data-setting')), ['fingerClickToggle', 'touchTrigger', 'showClearButton', 'defaultPenWidth'], 'hw tab: rows carry setting keys');
      eq(tabKids.slice(1).map((r) => r.children[0].textContent), ['手指点击反复切换', '手指触发方式', '显示清空按钮', '默认笔尖粗细'], 'hw tab: row names match definitions');
      ok(String(tabKids[1].children[1].textContent).indexOf('手指轻点') >= 0, 'hw tab: finger toggle row has description');
      const toggleFinger = tabKids[1].children[2];
      eq([toggleFinger.tagName, toggleFinger.getAttribute('data-setting-toggle'), toggleFinger.textContent, toggleFinger.getAttribute('aria-pressed'), toggleFinger.classList.contains('is-active')], ['BUTTON', 'fingerClickToggle', '已开启', 'true', true], 'hw tab: finger toggle starts on');
      const toggleClear = tabKids[3].children[2];
      eq([toggleClear.getAttribute('data-setting-toggle'), toggleClear.textContent, toggleClear.getAttribute('aria-pressed'), toggleClear.classList.contains('is-active')], ['showClearButton', '已关闭', 'false', false], 'hw tab: clear toggle starts off');
      const dropGroup = tabKids[2].children[2];
      eq([dropGroup.getAttribute('data-setting-dropdown'), dropGroup.children.length], ['touchTrigger', 2], 'hw tab: trigger dropdown has two options');
      const optSingle = dropGroup.children[0];
      const optDouble = dropGroup.children[1];
      eq([optSingle.getAttribute('data-value'), optSingle.textContent, optSingle.classList.contains('is-active'), optSingle.getAttribute('aria-pressed')], ['single', '单击', true, 'true'], 'hw tab: single option active by default');
      eq([optDouble.getAttribute('data-value'), optDouble.textContent, optDouble.classList.contains('is-active'), optDouble.getAttribute('aria-pressed')], ['double', '双击', false, 'false'], 'hw tab: double option inactive by default');
      toggleFinger.fire('click', {});
      eq(tabPlugin.getHwSettings(), { fingerClickToggle: false, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: clicking finger toggle updates plugin settings');
      eq([toggleFinger.textContent, toggleFinger.getAttribute('aria-pressed'), toggleFinger.classList.contains('is-active')], ['已关闭', 'false', false], 'hw tab: finger toggle button reflects off state');
      eq([tabApplied.length, tabSaved.length], [1, 1], 'hw tab: change applies to components and saves once');
      eq(tabApplied[0], { fingerClickToggle: false, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: components receive new settings');
      eq(tabSaved[0], { fingerClickToggle: false, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: saveData receives new settings');
      optDouble.fire('click', {});
      eq(tabPlugin.getHwSettings(), { fingerClickToggle: false, touchTrigger: 'double', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: clicking double option updates trigger');
      eq([optSingle.classList.contains('is-active'), optDouble.classList.contains('is-active'), optSingle.getAttribute('aria-pressed'), optDouble.getAttribute('aria-pressed')], [false, true, 'false', 'true'], 'hw tab: dropdown options reflect double selection');
      eq([tabSaved.length, tabApplied.length], [2, 2], 'hw tab: dropdown change saves and applies once');
      eq(tabSaved[1], { fingerClickToggle: false, touchTrigger: 'double', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: saved trigger change');
      toggleClear.fire('click', {});
      eq([tabPlugin.getHwSettings().showClearButton, toggleClear.textContent, toggleClear.classList.contains('is-active')], [true, '已开启', true], 'hw tab: clicking clear toggle turns it on');
      eq([tabSaved.length, tabApplied.length], [3, 3], 'hw tab: clear toggle change saves and applies once');
      toggleClear.fire('click', {});
      eq([tabPlugin.getHwSettings().showClearButton, toggleClear.textContent], [false, '已关闭'], 'hw tab: clicking clear toggle again turns it off');
      eq([tabSaved.length, tabApplied.length], [4, 4], 'hw tab: clear toggle off saves and applies once');
      tab.display();
      const tabKids2 = tab.containerEl.children;
      eq(tabKids2.length, 5, 'hw tab: second display keeps five elements');
      const toggleFinger2 = tabKids2[1].children[2];
      eq([toggleFinger2 !== toggleFinger, toggleFinger2.textContent], [true, '已关闭'], 'hw tab: display rebuilds controls with current state');
      toggleFinger2.fire('click', {});
      eq([tabPlugin.getHwSettings().fingerClickToggle, toggleFinger2.textContent, tabSaved.length, tabApplied.length], [true, '已开启', 5, 5], 'hw tab: re-rendered toggle works and saves once');
      tabPlugin.components.add({ applyHwSettings() { throw new Error('boom'); } });
      tabPlugin.components.add({ applyHwSettings(raw) { tabApplied.push(raw); } });
      const mergedA = tabPlugin.updateHwSettings({ touchTrigger: 'single' });
      eq(mergedA, { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: update merges patch with current settings');
      eq(tabPlugin.hwSettings, mergedA, 'hw tab: plugin keeps normalized settings');
      eq(tabSaved[tabSaved.length - 1], mergedA, 'hw tab: saveData receives merged settings');
      eq(tabSaved.length, 6, 'hw tab: merge saved once');
      eq(tabApplied.length, 7, 'hw tab: throwing component is skipped and other components still updated');
      eq(tabApplied[6], mergedA, 'hw tab: later component receives merged settings after a failing one');
      const mergedB = tabPlugin.updateHwSettings({ touchTrigger: 'bogus', showClearButton: 'yes' });
      eq(mergedB, mergedA, 'hw tab: invalid patch values fall back to defaults');
      eq([tabSaved.length, tabApplied.length], [7, 9], 'hw tab: invalid patch still saves and applies once');
      const mergedC = tabPlugin.updateHwSettings(null);
      eq(mergedC, mergedA, 'hw tab: null patch keeps current settings');
      eq([tabSaved.length, tabApplied.length], [8, 11], 'hw tab: null patch still saves and applies once');
      const loadedPlugin = Object.create(C.prototype);
      loadedPlugin.loadData = async () => ({ fingerClickToggle: false, touchTrigger: 'double', showClearButton: true });
      await loadedPlugin._loadHwSettings();
      eq([loadedPlugin.hwSettings, loadedPlugin.getHwSettings()], [{ fingerClickToggle: false, touchTrigger: 'double', showClearButton: true, defaultPenWidth: 8 }, { fingerClickToggle: false, touchTrigger: 'double', showClearButton: true, defaultPenWidth: 8 }], 'hw tab: loadData values retained');
      ok(loadedPlugin.getHwSettings() !== loadedPlugin.hwSettings, 'hw tab: getHwSettings returns a fresh snapshot');
      const invalidPlugin = Object.create(C.prototype);
      invalidPlugin.loadData = async () => ({ fingerClickToggle: 1, touchTrigger: 'quadruple', showClearButton: 'yes' });
      await invalidPlugin._loadHwSettings();
      eq(invalidPlugin.getHwSettings(), { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: invalid stored values normalize to defaults');
      const brokenLoadPlugin = Object.create(C.prototype);
      brokenLoadPlugin.loadData = async () => { throw new Error('disk fail'); };
      await brokenLoadPlugin._loadHwSettings();
      eq(brokenLoadPlugin.getHwSettings(), { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: loadData failure falls back to defaults');
      const unloadedPlugin = Object.create(C.prototype);
      eq(unloadedPlugin.getHwSettings(), { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: unloaded plugin reports default settings');
      eq(unloadedPlugin.hwSettings, { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'hw tab: getHwSettings initializes stored settings');

      // 15) 0.6.1：手指点击在 pointerup 阶段处理，合成 click 被守卫吞掉
      const fireTapDown = (c, btn, ts, x, y, extra) => {
        const ev = mkEvt(btn ? btnTarget(btn) : outsideTarget, Object.assign({
          type: 'pointerdown', pointerType: 'touch', pointerId: 1, clientX: x, clientY: y, timeStamp: ts
        }, extra || {}));
        c.el.fire('pointerdown', ev);
        return ev;
      };
      const fireTapUp = (c, btn, ts, x, y, extra) => {
        const ev = mkEvt(btn ? btnTarget(btn) : outsideTarget, Object.assign({
          type: 'pointerup', pointerType: 'touch', pointerId: 1, clientX: x, clientY: y, timeStamp: ts
        }, extra || {}));
        c.el.fire('pointerup', ev);
        return ev;
      };
      const guardBtn = (g, c) => (g ? (g.button === c.btnPen ? 'pen' : g.button === c.btnErase ? 'erase' : 'other') : null);
      const guardAt = (g) => (g ? g.at : null);

      // 15a) 单击模式（默认）：pointerdown -> pointerup 立即切换并设守卫 -> 合成 click 被吞不双切
      const compTap = mkHw(null);
      eq([compTap.tool, compTap._hwSettings, compTap._touchButtonDown, compTap._toolTouchClickGuard],
        ['pen', { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, null, null],
        'touch up: default state');

      fireTapDown(compTap, compTap.btnPen, 1000, 100, 100);
      eq(compTap._touchButtonDown, { button: compTap.btnPen, pointerId: 1, at: 1000, startX: 100, startY: 100 }, 'touch up: pointerdown records button, pointerId, time and start point');
      eq([compTap._toolTouchClickGuard, compTap.tool], [null, 'pen'], 'touch up: pointerdown alone does not toggle or arm guard');
      fireTapUp(compTap, compTap.btnPen, 1080, 103, 101);
      eq([compTap.tool, compTap.el.classList.contains('sn-hw-erasing')], ['erase', true], 'touch up: pointerup toggles immediately without click');
      eq(compTap._touchButtonDown, null, 'touch up: pointerup clears touch record');
      eq([guardBtn(compTap._toolTouchClickGuard, compTap), guardAt(compTap._toolTouchClickGuard)], ['pen', 1080], 'touch up: pointerup arms click guard for the button and time');
      compTap.el.fire('lostpointercapture', mkEvt(btnTarget(compTap.btnPen), { type: 'lostpointercapture', pointerType: 'touch', pointerId: 1, timeStamp: 1095 }));
      eq([guardBtn(compTap._toolTouchClickGuard, compTap), guardAt(compTap._toolTouchClickGuard), compTap.tool], ['pen', 1080, 'erase'], 'touch up: lostpointercapture after pointerup keeps guard and tool');
      const clickAfterTapTouch = fireClick(compTap, compTap.btnPen, 1120, { pointerType: 'touch' });
      eq([clickAfterTapTouch.prevented, clickAfterTapTouch.stopped], [1, 1], 'touch up: synthetic touch click is still consumed');
      eq([compTap.tool, compTap._toolTouchClickGuard, compTap._pendingToolClick], ['erase', null, null], 'touch up: guarded touch click does not toggle twice and consumes guard');

      fireTapDown(compTap, compTap.btnPen, 1800, 90, 90);
      eq(compTap._toolTouchClickGuard, null, 'touch up: next pointerdown clears previous guard');
      fireTapUp(compTap, compTap.btnPen, 1860, 91, 91);
      eq([compTap.tool, compTap.el.classList.contains('sn-hw-erasing')], ['pen', false], 'touch up: second tap on same button toggles back to pen');
      eq([guardBtn(compTap._toolTouchClickGuard, compTap), guardAt(compTap._toolTouchClickGuard)], ['pen', 1860], 'touch up: second tap arms guard at pointerup time');
      const clickUndef = fireClick(compTap, compTap.btnPen, 1890, { pointerType: undefined });
      eq([clickUndef.prevented, clickUndef.stopped, compTap.tool, compTap._toolTouchClickGuard], [1, 1, 'pen', null], 'touch up: synthetic click without pointerType is swallowed after pointerup toggle');

      fireTapDown(compTap, compTap.btnErase, 2500, 10, 10);
      fireTapUp(compTap, compTap.btnErase, 2560, 10, 10);
      eq(compTap.tool, 'erase', 'touch up: tap on erase button while pen toggles to erase');
      eq([guardBtn(compTap._toolTouchClickGuard, compTap), guardAt(compTap._toolTouchClickGuard)], ['erase', 2560], 'touch up: erase tap arms guard for erase button');
      const clickMouse = fireClick(compTap, compTap.btnErase, 2590, { pointerType: 'mouse' });
      eq([clickMouse.prevented, clickMouse.stopped, compTap.tool, compTap._toolTouchClickGuard], [1, 1, 'erase', null], 'touch up: synthetic mouse click is swallowed after erase tap toggle');
      fireTapDown(compTap, compTap.btnErase, 3200, 10, 10);
      fireTapUp(compTap, compTap.btnErase, 3260, 13, 10);
      eq(compTap.tool, 'pen', 'touch up: repeated tap on same erase button toggles back to pen');
      fireClick(compTap, compTap.btnErase, 3290, { pointerType: 'touch' });
      eq([compTap.tool, compTap.el.classList.contains('sn-hw-erasing')], ['pen', false], 'touch up: guarded touch click after erase toggle does not double-toggle');

      // 位移阈值：12px 算 tap，超过算滚动不触发、不设守卫
      fireTapDown(compTap, compTap.btnPen, 4000, 100, 100);
      fireTapUp(compTap, compTap.btnPen, 4060, 112, 100);
      eq(compTap.tool, 'erase', 'touch up: movement of exactly 12px still counts as tap');
      fireClick(compTap, compTap.btnPen, 4090, { pointerType: undefined });
      eq([compTap.tool, compTap._toolTouchClickGuard], ['erase', null], 'touch up: guarded click after 12px tap is swallowed');

      fireTapDown(compTap, compTap.btnPen, 4400, 100, 100);
      fireTapUp(compTap, compTap.btnPen, 4460, 112.1, 100);
      eq([compTap.tool, compTap._touchButtonDown, compTap._toolTouchClickGuard], ['erase', null, null], 'touch up: movement over 12px is a scroll and does not toggle or arm guard');
      eq(compTap._pendingToolClick, null, 'touch up: scroll leaves no pending click');
      fireClick(compTap, compTap.btnPen, 4490, { pointerType: 'mouse' });
      eq(compTap.tool, 'pen', 'touch up: click after scroll follows normal select path');

      fireTapDown(compTap, compTap.btnErase, 4800, 100, 100);
      fireTapUp(compTap, compTap.btnErase, 4860, 121, 121);
      eq([compTap.tool, compTap._touchButtonDown, compTap._toolTouchClickGuard], ['pen', null, null], 'touch up: diagonal scroll over 12px does not toggle');

      // pointerId 不匹配忽略；跨按钮 pointerup 忽略；按钮外抬起回退记录按钮
      fireTapDown(compTap, compTap.btnPen, 5100, 100, 100, { pointerId: 1 });
      fireTapUp(compTap, compTap.btnPen, 5160, 100, 100, { pointerId: 2 });
      eq([compTap.tool, compTap._toolTouchClickGuard], ['pen', null], 'touch up: pointerup with different pointerId is ignored');
      eq([!!compTap._touchButtonDown, compTap._touchButtonDown && compTap._touchButtonDown.pointerId], [true, 1], 'touch up: mismatched pointerup keeps the original touch record');
      fireTapUp(compTap, compTap.btnPen, 5190, 101, 100, { pointerId: 1 });
      eq([compTap.tool, guardBtn(compTap._toolTouchClickGuard, compTap), guardAt(compTap._toolTouchClickGuard)], ['erase', 'pen', 5190], 'touch up: matching pointerup after mismatch still toggles using recorded pointerId');
      fireClick(compTap, compTap.btnPen, 5220, { pointerType: undefined });
      eq([compTap.tool, compTap._toolTouchClickGuard], ['erase', null], 'touch up: click swallowed after delayed matching pointerup');

      fireTapDown(compTap, compTap.btnPen, 5600, 100, 100);
      fireTapUp(compTap, compTap.btnErase, 5660, 102, 102);
      eq([compTap.tool, compTap._touchButtonDown, compTap._toolTouchClickGuard], ['erase', null, null], 'touch up: pointerup on a different button is ignored and leaves no guard');
      fireClick(compTap, compTap.btnPen, 5690, { pointerType: 'mouse' });
      eq(compTap.tool, 'pen', 'touch up: click after cross-button pointerup follows normal select path');

      fireTapDown(compTap, compTap.btnErase, 6100, 200, 200);
      fireTapUp(compTap, null, 6160, 203, 201);
      eq([compTap.tool, guardBtn(compTap._toolTouchClickGuard, compTap), guardAt(compTap._toolTouchClickGuard)], ['erase', 'erase', 6160], 'touch up: pointerup outside buttons falls back to recorded button and toggles');
      fireClick(compTap, compTap.btnErase, 6190, { pointerType: undefined });
      eq([compTap.tool, compTap._toolTouchClickGuard], ['erase', null], 'touch up: guarded click on recorded button is swallowed');

      // 守卫按按钮：另一按钮的 click 不被吞
      fireTapDown(compTap, compTap.btnPen, 6600, 100, 100);
      fireTapUp(compTap, compTap.btnPen, 6660, 100, 100);
      eq(compTap.tool, 'pen', 'touch up: tap on pen button toggles erase to pen');
      eq([guardBtn(compTap._toolTouchClickGuard, compTap), guardAt(compTap._toolTouchClickGuard)], ['pen', 6660], 'touch up: guard bound to pen button');
      const clickOtherBtn = fireClick(compTap, compTap.btnErase, 6690, { pointerType: 'touch' });
      eq([clickOtherBtn.prevented, clickOtherBtn.stopped], [1, 1], 'touch up: click on other button is still consumed by toolbar handler');
      eq([compTap.tool, compTap._toolTouchClickGuard], ['erase', null], 'touch up: guard does not swallow click on a different button (touch click falls through to toggle)');

      // 守卫 600ms 窗口与过期：过期后的正常 click 不被吞
      fireTapDown(compTap, compTap.btnPen, 7100, 100, 100);
      fireTapUp(compTap, compTap.btnPen, 7160, 100, 100);
      eq(compTap.tool, 'pen', 'touch up: tap on pen button toggles erase to pen before guard boundary');
      fireClick(compTap, compTap.btnPen, 7760, { pointerType: 'touch' });
      eq([compTap.tool, compTap._toolTouchClickGuard], ['pen', null], 'touch up: click at exactly 600ms after pointerup is still guarded');
      fireTapDown(compTap, compTap.btnPen, 8100, 100, 100);
      fireTapUp(compTap, compTap.btnPen, 8160, 100, 100);
      eq(compTap.tool, 'erase', 'touch up: tap toggles pen to erase before stale guard check');
      fireClick(compTap, compTap.btnPen, 8761, { pointerType: undefined });
      eq([compTap._toolTouchClickGuard, compTap.tool], [null, 'pen'], 'touch up: click 601ms after pointerup is no longer guarded and follows normal select path');

      // 鼠标 / 笔不走进 pointerup 手指路径
      compTap.el.fire('pointerdown', swipeEv('pointerdown', compTap.btnErase, 51, 50, 50, 9100, { pointerType: 'mouse' }));
      eq([compTap._touchButtonDown, compTap._toolTouchClickGuard], [null, null], 'touch up: mouse pointerdown records no touch state');
      compTap.el.fire('pointerup', swipeEv('pointerup', compTap.btnErase, 51, 50, 50, 9160, { pointerType: 'mouse' }));
      eq([compTap.tool, compTap._toolTouchClickGuard, compTap._pendingToolClick], ['pen', null, null], 'touch up: mouse pointerup does not toggle and arms no guard');
      const clickMouse2 = fireClick(compTap, compTap.btnErase, 9190, { pointerType: 'mouse' });
      eq([clickMouse2.prevented, compTap.tool], [1, 'erase'], 'touch up: mouse click selects erase as before');
      compTap.el.fire('pointerdown', swipeEv('pointerdown', compTap.btnErase, 52, 50, 50, 9500, { pointerType: 'mouse' }));
      compTap.el.fire('pointerup', swipeEv('pointerup', compTap.btnErase, 52, 50, 50, 9560, { pointerType: 'mouse' }));
      fireClick(compTap, compTap.btnErase, 9590, { pointerType: 'mouse' });
      eq(compTap.tool, 'erase', 'touch up: repeated mouse click on erase button stays erase (no toggle)');

      compTap.el.fire('pointerdown', swipeEv('pointerdown', compTap.btnPen, 61, 100, 20, 9900));
      eq(compTap._touchButtonDown, null, 'touch up: pen pointerdown clears touch record');
      compTap.el.fire('pointerup', swipeEv('pointerup', compTap.btnPen, 61, 100, 20, 9960));
      eq([compTap.tool, compTap._toolTouchClickGuard, compTap._toolSwipe], ['erase', null, null], 'touch up: pen pointerup without swipe neither toggles nor arms touch guard');
      fireClick(compTap, compTap.btnPen, 9990, { pointerType: 'pen' });
      eq(compTap.tool, 'pen', 'touch up: pen click selects pen as before');

      compTap.el.fire('pointerdown', swipeEv('pointerdown', compTap.btnPen, 62, 100, 20, 10300));
      compTap.el.fire('pointermove', swipeEv('pointermove', null, 62, 160, 20, 10310));
      compTap.el.fire('pointerup', swipeEv('pointerup', null, 62, 170, 20, 10330));
      eq([compTap.tool, compTap._toolSwipe, compTap._toolSwipeClickGuardAt, compTap._toolTouchClickGuard], ['erase', null, 10330, null], 'touch up: pen swipe still switches and arms swipe click guard');
      const clickAfterSwipe = fireClick(compTap, compTap.btnPen, 10360, { pointerType: 'pen' });
      eq([clickAfterSwipe.prevented, clickAfterSwipe.stopped, compTap.tool], [1, 1, 'erase'], 'touch up: click right after pen swipe is still swallowed by swipe guard');

      // 键盘 / 无 pointerdown 的 click 走原兜底
      const kbClick = fireClick(compTap, compTap.btnPen, 11000, { pointerType: undefined });
      eq([kbClick.prevented, kbClick.stopped, compTap.tool], [1, 1, 'pen'], 'touch up: keyboard click without pointer events selects pen');
      fireClick(compTap, compTap.btnErase, 11300, { pointerType: undefined });
      eq(compTap.tool, 'erase', 'touch up: keyboard click without pointer events selects erase');
      eq([compTap.strokes.length, compTap.history.length, compTap._activePointerId, compTap._currentStroke, compTap._pan], [0, 0, null, null, null], 'touch up: pointerup taps never create strokes/history/active pointer');
      compTap.destroy();

      // 15b) pointercancel / lostpointercapture / destroy
      const compCancel = mkHw(null);
      fireTapDown(compCancel, compCancel.btnPen, 1000, 100, 100);
      ok(!!compCancel._touchButtonDown, 'touch cancel: touch record exists before cancel');
      compCancel.el.fire('pointercancel', mkEvt(btnTarget(compCancel.btnPen), { type: 'pointercancel', pointerType: 'touch', pointerId: 1, clientX: 100, clientY: 100, timeStamp: 1040 }));
      eq([compCancel.tool, compCancel._touchButtonDown, compCancel._toolTouchClickGuard, compCancel._pendingToolClick, compCancel._pendingToolClickTimer], ['pen', null, null, null, 0], 'touch cancel: pointercancel clears touch state without toggling');
      fireTapUp(compCancel, compCancel.btnPen, 1060, 100, 100);
      eq([compCancel.tool, compCancel._toolTouchClickGuard], ['pen', null], 'touch cancel: pointerup after cancel is ignored');
      compCancel.el.fire('pointercancel', mkEvt(btnTarget(compCancel.btnPen), { type: 'pointercancel', pointerType: 'touch', pointerId: 2, timeStamp: 1070 }));
      eq(compCancel.tool, 'pen', 'touch cancel: stray pointercancel is harmless');

      fireTapDown(compCancel, compCancel.btnErase, 1200, 50, 50, { pointerId: 3 });
      compCancel.el.fire('lostpointercapture', mkEvt(btnTarget(compCancel.btnErase), { type: 'lostpointercapture', pointerType: 'touch', pointerId: 3, timeStamp: 1210 }));
      eq([compCancel._touchButtonDown && compCancel._touchButtonDown.button === compCancel.btnErase, compCancel.tool], [true, 'pen'], 'touch cancel: lostpointercapture without active swipe leaves touch record and tool intact');
      fireTapUp(compCancel, compCancel.btnErase, 1260, 50, 50, { pointerId: 3 });
      eq(compCancel.tool, 'erase', 'touch cancel: tap completes normally after lostpointercapture');
      eq(compCancel._toolTouchClickGuard && compCancel._toolTouchClickGuard.at, 1260, 'touch cancel: tap after lostpointercapture arms guard');
      fireClick(compCancel, compCancel.btnErase, 1290, { pointerType: undefined });
      eq([compCancel.tool, compCancel._toolTouchClickGuard], ['erase', null], 'touch cancel: guarded click after tap is swallowed');

      compCancel.applyHwSettings({ touchTrigger: 'double' });
      fireTapDown(compCancel, compCancel.btnPen, 1500, 100, 100);
      fireTapUp(compCancel, compCancel.btnPen, 1560, 100, 100);
      ok(!!compCancel._pendingToolClick && compCancel._pendingToolClickTimer !== 0, 'touch cancel: double-mode tap queues pending before cancel');
      compCancel.el.fire('pointercancel', mkEvt(btnTarget(compCancel.btnPen), { type: 'pointercancel', pointerType: 'touch', pointerId: 1, timeStamp: 1600 }));
      eq([compCancel._pendingToolClick, compCancel._pendingToolClickTimer, compCancel._toolTouchClickGuard, compCancel._touchButtonDown], [null, 0, null, null], 'touch cancel: pointercancel clears pending tap, timer and guard');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq([compCancel.tool, compCancel._pendingToolClick], ['erase', null], 'touch cancel: cancelled pending tap never fires after timeout');

      compCancel.applyHwSettings({ touchTrigger: 'double' });
      fireTapDown(compCancel, compCancel.btnErase, 2000, 60, 60);
      fireTapUp(compCancel, compCancel.btnErase, 2060, 60, 60);
      ok(!!compCancel._pendingToolClick, 'touch cancel: pending exists before destroy');
      fireTapDown(compCancel, compCancel.btnPen, 2100, 100, 100);
      ok(!!compCancel._touchButtonDown, 'touch cancel: touch record exists before destroy');
      compCancel.destroy();
      eq([compCancel.destroyed, compCancel._touchButtonDown, compCancel._toolTouchClickGuard, compCancel._pendingToolClick, compCancel._pendingToolClickTimer], [true, null, null, null, 0], 'touch cancel: destroy clears touch record, guard and pending timer');
      fireTapUp(compCancel, compCancel.btnPen, 2160, 100, 100);
      fireClick(compCancel, compCancel.btnPen, 2190, { pointerType: 'touch' });
      eq([compCancel.tool, compCancel._toolTouchClickGuard], ['erase', null], 'touch cancel: pointerup and click after destroy are ignored');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq(compCancel.tool, 'erase', 'touch cancel: pending timer after destroy is ignored');

      // 15c) 设置变化：清守卫/记录/待定；设置关闭走原 click 选择
      const compSettings = mkHw(null);
      fireTapDown(compSettings, compSettings.btnPen, 1000, 100, 100);
      fireTapUp(compSettings, compSettings.btnPen, 1060, 100, 100);
      eq([compSettings.tool, guardBtn(compSettings._toolTouchClickGuard, compSettings)], ['erase', 'pen'], 'touch settings: tap toggles and arms guard before settings change');
      compSettings.applyHwSettings({ showClearButton: true });
      eq([compSettings._toolTouchClickGuard, compSettings._touchButtonDown, compSettings._pendingToolClick, compSettings.btnClear.style.display], [null, null, null, ''], 'touch settings: applyHwSettings clears guard/record and updates clear button');
      fireClick(compSettings, compSettings.btnPen, 1090, { pointerType: undefined });
      eq(compSettings.tool, 'pen', 'touch settings: click after settings change is not swallowed and selects pen');

      fireTapDown(compSettings, compSettings.btnErase, 1400, 50, 50);
      ok(!!compSettings._touchButtonDown, 'touch settings: touch record exists before settings change');
      compSettings.applyHwSettings({ showClearButton: true });
      eq(compSettings._touchButtonDown, null, 'touch settings: applyHwSettings clears in-flight touch record');
      fireTapUp(compSettings, compSettings.btnErase, 1460, 50, 50);
      eq([compSettings.tool, compSettings._toolTouchClickGuard], ['pen', null], 'touch settings: pointerup after settings change does not toggle');

      compSettings.applyHwSettings({ fingerClickToggle: false });
      fireTapDown(compSettings, compSettings.btnErase, 2000, 50, 50);
      fireTapUp(compSettings, compSettings.btnErase, 2060, 52, 50);
      eq([compSettings.tool, compSettings._touchButtonDown, compSettings._toolTouchClickGuard], ['pen', null, null], 'touch settings: with toggle off pointerup leaves selection and arms no guard');
      const clickOff = fireClick(compSettings, compSettings.btnErase, 2090, { pointerType: 'touch' });
      eq([clickOff.prevented, clickOff.stopped, compSettings.tool], [1, 1, 'erase'], 'touch settings: with toggle off synthetic touch click selects erase');
      fireTapDown(compSettings, compSettings.btnErase, 2400, 50, 50);
      fireTapUp(compSettings, compSettings.btnErase, 2460, 50, 50);
      fireClick(compSettings, compSettings.btnErase, 2490, { pointerType: 'touch' });
      eq(compSettings.tool, 'erase', 'touch settings: with toggle off repeated tap on erase keeps erase');
      fireTapDown(compSettings, compSettings.btnPen, 2800, 50, 50);
      fireTapUp(compSettings, compSettings.btnPen, 2860, 50, 50);
      eq([compSettings.tool, compSettings._toolTouchClickGuard], ['erase', null], 'touch settings: with toggle off pointerup on pen leaves tool unchanged');
      fireClick(compSettings, compSettings.btnPen, 2890, { pointerType: undefined });
      eq(compSettings.tool, 'pen', 'touch settings: with toggle off click without pointerType selects pen');

      compSettings.applyHwSettings({});
      fireTapDown(compSettings, compSettings.btnPen, 3200, 50, 50);
      fireTapUp(compSettings, compSettings.btnPen, 3260, 50, 50);
      eq([compSettings.tool, guardBtn(compSettings._toolTouchClickGuard, compSettings)], ['erase', 'pen'], 'touch settings: re-enabled toggle works again at pointerup');
      fireClick(compSettings, compSettings.btnPen, 3290, { pointerType: undefined });
      eq([compSettings.tool, compSettings._toolTouchClickGuard], ['erase', null], 'touch settings: guarded click swallowed after re-enable');
      compSettings.destroy();

      // 15d) 双击模式：两击只切一次、单击超时选原按钮、三击、290ms 边界
      const compDouble = mkHw(null);
      compDouble.applyHwSettings({ touchTrigger: 'double' });
      fireTapDown(compDouble, compDouble.btnPen, 1000, 100, 100);
      fireTapUp(compDouble, compDouble.btnPen, 1060, 102, 101);
      eq([compDouble.tool, !!compDouble._pendingToolClick, compDouble._pendingToolClick && compDouble._pendingToolClick.target, compDouble._pendingToolClick && compDouble._pendingToolClick.at, compDouble._pendingToolClickTimer !== 0], ['pen', true, 'pen', 1060, true], 'touch double: first pointerup tap queues pending without switching');
      eq([guardBtn(compDouble._toolTouchClickGuard, compDouble), guardAt(compDouble._toolTouchClickGuard)], ['pen', 1060], 'touch double: first tap arms click guard');
      const dblClick1 = fireClick(compDouble, compDouble.btnPen, 1090, { pointerType: undefined });
      eq([dblClick1.prevented, compDouble._pendingToolClick && compDouble._pendingToolClick.target, compDouble._pendingToolClickTimer !== 0, compDouble.tool], [1, 'pen', true, 'pen'], 'touch double: synthetic click after first tap is swallowed and keeps pending');
      fireTapDown(compDouble, compDouble.btnPen, 1200, 100, 100);
      eq([compDouble._toolTouchClickGuard, compDouble._pendingToolClick && compDouble._pendingToolClick.target], [null, 'pen'], 'touch double: second pointerdown clears click guard and keeps pending');
      fireTapUp(compDouble, compDouble.btnPen, 1260, 101, 101);
      eq([compDouble.tool, compDouble._pendingToolClick, compDouble._pendingToolClickTimer, guardBtn(compDouble._toolTouchClickGuard, compDouble), guardAt(compDouble._toolTouchClickGuard)], ['erase', null, 0, 'pen', 1260], 'touch double: second tap inside window toggles once and arms guard');
      const dblClick2 = fireClick(compDouble, compDouble.btnPen, 1290, { pointerType: 'touch' });
      eq([dblClick2.prevented, compDouble.tool, compDouble._toolTouchClickGuard], [1, 'erase', null], 'touch double: synthetic click after second tap is swallowed');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 40);
      eq([compDouble.tool, compDouble._pendingToolClick], ['erase', null], 'touch double: double tap toggles exactly once');

      fireTapDown(compDouble, compDouble.btnPen, 3000, 100, 100);
      fireTapUp(compDouble, compDouble.btnPen, 3060, 100, 100);
      eq([compDouble.tool, compDouble._pendingToolClick && compDouble._pendingToolClick.target, compDouble._pendingToolClick && compDouble._pendingToolClick.at], ['erase', 'pen', 3060], 'touch double: single tap on pen queues pending while erase stays active');
      fireClick(compDouble, compDouble.btnPen, 3090, { pointerType: 'touch' });
      eq([compDouble.tool, compDouble._pendingToolClick && compDouble._pendingToolClick.target, compDouble._pendingToolClickTimer !== 0], ['erase', 'pen', true], 'touch double: guarded click after pending tap does not change pending');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 60);
      eq([compDouble.tool, compDouble._pendingToolClick, compDouble._pendingToolClickTimer], ['pen', null, 0], 'touch double: single tap timeout selects tapped pen button');

      fireTapDown(compDouble, compDouble.btnPen, 4000, 100, 100);
      fireTapUp(compDouble, compDouble.btnPen, 4060, 100, 100);
      eq([compDouble.tool, compDouble._pendingToolClick && compDouble._pendingToolClick.target], ['pen', 'pen'], 'touch double: single tap on current tool waits without switching');
      eq(fireClick(compDouble, compDouble.btnPen, 4090, { pointerType: undefined }).prevented, 1, 'touch double: guarded click after current-tool tap is swallowed');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 60);
      eq([compDouble.tool, compDouble._pendingToolClick], ['pen', null], 'touch double: timeout on current tool keeps pen');

      fireTapDown(compDouble, compDouble.btnErase, 5000, 200, 200);
      fireTapUp(compDouble, compDouble.btnErase, 5060, 200, 200);
      eq(compDouble.tool, 'pen', 'touch double: single tap on erase waits without switching');
      fireClick(compDouble, compDouble.btnErase, 5090, { pointerType: undefined });
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 60);
      eq([compDouble.tool, compDouble._pendingToolClick], ['erase', null], 'touch double: single tap timeout selects erase');

      fireTapDown(compDouble, compDouble.btnErase, 6000, 200, 200);
      fireTapUp(compDouble, compDouble.btnErase, 6060, 201, 201);
      eq([compDouble.tool, compDouble._pendingToolClick && compDouble._pendingToolClick.target], ['erase', 'erase'], 'touch double: double tap first press queues pending on erase');
      fireClick(compDouble, compDouble.btnErase, 6090, { pointerType: undefined });
      fireTapDown(compDouble, compDouble.btnErase, 6200, 200, 200);
      fireTapUp(compDouble, compDouble.btnErase, 6260, 201, 201);
      eq([compDouble.tool, compDouble._pendingToolClick], ['pen', null], 'touch double: double tap on erase toggles to pen');
      fireClick(compDouble, compDouble.btnErase, 6290, { pointerType: 'touch' });
      eq(compDouble.tool, 'pen', 'touch double: guarded click after double tap does not toggle again');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 60);
      eq(compDouble.tool, 'pen', 'touch double: double tap on erase toggles exactly once after timeout');

      fireTapDown(compDouble, compDouble.btnPen, 7000, 100, 100);
      fireTapUp(compDouble, compDouble.btnPen, 7060, 100, 100);
      eq([compDouble.tool, compDouble._pendingToolClick && compDouble._pendingToolClick.target, compDouble._pendingToolClick && compDouble._pendingToolClick.at], ['pen', 'pen', 7060], 'touch double: triple tap first press queues pending');
      fireClick(compDouble, compDouble.btnPen, 7090, { pointerType: undefined });
      fireTapDown(compDouble, compDouble.btnPen, 7200, 100, 100);
      fireTapUp(compDouble, compDouble.btnPen, 7260, 100, 100);
      eq([compDouble.tool, compDouble._pendingToolClick], ['erase', null], 'touch double: triple tap second press toggles once');
      fireClick(compDouble, compDouble.btnPen, 7290, { pointerType: 'touch' });
      fireTapDown(compDouble, compDouble.btnPen, 7400, 100, 100);
      fireTapUp(compDouble, compDouble.btnPen, 7460, 100, 100);
      eq([compDouble.tool, compDouble._pendingToolClick && compDouble._pendingToolClick.target, compDouble._pendingToolClick && compDouble._pendingToolClick.at], ['erase', 'pen', 7460], 'touch double: triple tap third press queues button selection');
      fireClick(compDouble, compDouble.btnPen, 7490, { pointerType: undefined });
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 60);
      eq([compDouble.tool, compDouble._pendingToolClick], ['pen', null], 'touch double: triple tap third press selects tapped pen after timeout');

      fireTapDown(compDouble, compDouble.btnPen, 8000, 100, 100);
      fireTapUp(compDouble, compDouble.btnPen, 8060, 100, 100);
      eq([compDouble.tool, compDouble._pendingToolClick && compDouble._pendingToolClick.at], ['pen', 8060], 'touch double: boundary first tap queues pending');
      fireClick(compDouble, compDouble.btnPen, 8090, { pointerType: undefined });
      fireTapDown(compDouble, compDouble.btnPen, 8250, 100, 100);
      const boundaryToken = compDouble._pendingToolClick && compDouble._pendingToolClick.token;
      fireTapUp(compDouble, compDouble.btnPen, 8350, 100, 100);
      eq([compDouble.tool, compDouble._pendingToolClick && compDouble._pendingToolClick.target, compDouble._pendingToolClick && compDouble._pendingToolClick.at], ['pen', 'pen', 8350], 'touch double: tap at exactly 290ms starts a new pending window');
      ok(compDouble._pendingToolClick && compDouble._pendingToolClick.token !== boundaryToken, 'touch double: new pending window gets a fresh token');
      ok(compDouble._pendingToolClickTimer !== 0, 'touch double: new pending window schedules a timer');
      eq([guardAt(compDouble._toolTouchClickGuard), guardBtn(compDouble._toolTouchClickGuard, compDouble)], [8350, 'pen'], 'touch double: boundary second tap arms guard for the new window');
      fireClick(compDouble, compDouble.btnPen, 8380, { pointerType: 'touch' });
      eq([compDouble.tool, compDouble._pendingToolClick && compDouble._pendingToolClick.at], ['pen', 8350], 'touch double: guarded click does not disturb new pending window');
      await wait(P.TOOL_TOUCH_DOUBLE_DELAY_MS + 60);
      eq([compDouble.tool, compDouble._pendingToolClick, compDouble._pendingToolClickTimer], ['pen', null, 0], 'touch double: new pending window times out to tapped pen');
      eq([compDouble.strokes.length, compDouble.history.length, compDouble._activePointerId], [0, 0, null], 'touch double: double taps never create strokes');
      compDouble.destroy();

      // 16) 0.7.0：默认笔尖粗细（2–24，默认 8）——组件优先级、当前组件不被设置变更打断、fallback 设置页滑杆
      const wPath = '手写批注/w.json';
      const wSrc = '课程笔记/P03 2-1 仪表与阀门.md';
      const mkInitW = async (plugin, ann, path) => {
        const c = new C.__internals.HandwritingComponent(plugin, hwImgMock, path || wPath, wSrc);
        await c.init();
        return c;
      };

      // 16a) 默认：无设置、新图 → 8；构造时滑杆即显示 8
      const compW0 = mkHw(null);
      eq([compW0.penWidth, compW0._hwSettings.defaultPenWidth, compW0.widthRange.value, compW0.widthValue.textContent], [8, 8, '8', '8'], 'default pen width: component defaults to 8');
      eq([compW0.widthRange.min, compW0.widthRange.max, compW0.widthRange.step], ['2', '24', '1'], 'default pen width: width slider stays 2-24 step 1');
      compW0.destroy();
      const compW0b = await mkInitW({ store: mkStore(null) });
      eq([compW0b.penWidth, compW0b.widthRange.value, compW0b.widthValue.textContent, compW0b._snapshot().penWidth], [8, '8', '8', 8], 'default pen width: fresh image with no settings opens at 8');
      compW0b.destroy();

      // 16b) 新图 / 无记录：使用 defaultPenWidth（含 getHwSettings 与 hwSettings 两种来源、边界与非法值）
      const compW14 = await mkInitW({ store: mkStore(null), getHwSettings: () => ({ defaultPenWidth: 14 }) });
      eq([compW14.penWidth, compW14.widthRange.value, compW14.widthValue.textContent, compW14._snapshot().penWidth], [14, '14', '14', 14], 'default pen width: new image uses getHwSettings default 14');
      compW14.destroy();
      const compW5 = await mkInitW({ store: mkStore(null), hwSettings: { defaultPenWidth: 5 } });
      eq([compW5.penWidth, compW5.widthRange.value, compW5.widthValue.textContent], [5, '5', '5'], 'default pen width: new image uses hwSettings default 5');
      compW5.destroy();
      const compW24 = await mkInitW({ store: mkStore(null), getHwSettings: () => ({ defaultPenWidth: 24 }) });
      eq([compW24.penWidth, compW24.widthRange.value], [24, '24'], 'default pen width: new image accepts boundary 24');
      compW24.destroy();
      const compW2 = await mkInitW({ store: mkStore(null), getHwSettings: () => ({ defaultPenWidth: 2 }) });
      eq([compW2.penWidth, compW2.widthRange.value], [2, '2'], 'default pen width: new image accepts boundary 2');
      compW2.destroy();
      for (const [raw, expected, label] of [
        [{ defaultPenWidth: 99 }, 24, 'over max clamps to 24'],
        [{ defaultPenWidth: 1 }, 2, 'under min clamps to 2'],
        [{ defaultPenWidth: 'abc' }, 8, 'non-numeric falls back to 8'],
        [{ defaultPenWidth: null }, 8, 'null falls back to 8'],
        [{}, 8, 'missing falls back to 8'],
        [null, 8, 'null settings falls back to 8']
      ]) {
        const c = await mkInitW({ store: mkStore(null), getHwSettings: () => raw });
        eq([c.penWidth, c.widthRange.value, c.widthValue.textContent], [expected, String(expected), String(expected)], 'default pen width: new image ' + label);
        c.destroy();
      }

      // 16c) 0.7.1：只有手写板上有笔迹时才保留 ann.penWidth；空批注 / 空缓存一律用 defaultPenWidth
      const wStroke = { color: 'black', width: 16, points: [[0, 0, 1], [10, 10, 1]] };
      const compAnn1 = await mkInitW(
        { store: mkStore({ version: 1, image: wPath, imageHeight: 1125, extraHeight: 0, penWidth: 16, strokes: [wStroke] }), getHwSettings: () => ({ defaultPenWidth: 14 }) },
        null, wPath
      );
      eq([compAnn1.penWidth, compAnn1.widthRange.value, compAnn1.widthValue.textContent], [16, '16', '16'], 'default pen width: annotation with strokes keeps penWidth 16 over default 14');
      compAnn1.destroy();
      const compAnn2 = await mkInitW(
        { store: mkStore({ version: 1, image: '手写批注/w2.json', imageHeight: 1125, extraHeight: 0, penWidth: 3, strokes: [wStroke] }), getHwSettings: () => ({ defaultPenWidth: 20 }) },
        null, '手写批注/w2.json'
      );
      eq([compAnn2.penWidth, compAnn2.widthRange.value], [3, '3'], 'default pen width: annotation with strokes keeps penWidth 3 over default 20');
      compAnn2.destroy();
      const compAnnEmpty = await mkInitW(
        { store: mkStore({ version: 1, image: '手写批注/w-empty.json', imageHeight: 1125, extraHeight: 0, penWidth: 20, strokes: [] }), getHwSettings: () => ({ defaultPenWidth: 12 }) },
        null, '手写批注/w-empty.json'
      );
      eq([compAnnEmpty.penWidth, compAnnEmpty.widthRange.value, compAnnEmpty.widthValue.textContent], [12, '12', '12'], 'default pen width: previously opened empty annotation uses default 12');
      compAnnEmpty.destroy();
      const wCachePath = '手写批注/w-cache.json';
      const emptyCacheStore = new C.__internals.AnnotationStore(null);
      emptyCacheStore.cache.set(wCachePath, { version: 1, image: wCachePath, imageHeight: 1125, extraHeight: 0, penWidth: 20, strokes: [] });
      const compAnnCache = await mkInitW({ store: emptyCacheStore, getHwSettings: () => ({ defaultPenWidth: 12 }) }, null, wCachePath);
      eq([compAnnCache.penWidth, compAnnCache.widthRange.value, compAnnCache.widthValue.textContent], [12, '12', '12'], 'default pen width: empty cached annotation uses default 12');
      compAnnCache.destroy();
      const compAnnEmptyOld = await mkInitW(
        { store: mkStore(P.parseAnnotation(JSON.stringify({ version: 1, image: '手写批注/w3.json', imageHeight: 1125, extraHeight: 0, penWidth: 8, strokes: [] }))), getHwSettings: () => ({ defaultPenWidth: 14 }) },
        null, '手写批注/w3.json'
      );
      eq([compAnnEmptyOld.penWidth, compAnnEmptyOld.widthRange.value], [14, '14'], 'default pen width: legacy empty annotation record uses default 14');
      compAnnEmptyOld.destroy();
      const compAnnOld = await mkInitW(
        { store: mkStore(P.parseAnnotation(JSON.stringify({ version: 1, image: '手写批注/w4.json', imageHeight: 1125, extraHeight: 0, strokes: [{ color: 'black', width: 8, points: [[0, 0], [50, 50]] }] }))), getHwSettings: () => ({ defaultPenWidth: 14 }) },
        null, '手写批注/w4.json'
      );
      eq([compAnnOld.penWidth, compAnnOld.widthRange.value], [8, '8'], 'default pen width: legacy annotation with strokes keeps parsed 8');
      compAnnOld.destroy();

      // 16d) 0.7.1：空手写板的当前组件在默认值变更后立即采用新默认（含非法值归一化）
      const compLive = mkHw({ store: null, getHwSettings: () => ({ defaultPenWidth: 8 }) });
      compLive.widthRange.value = '16';
      compLive.widthRange.fire('input', { target: compLive.widthRange });
      eq([compLive.penWidth, compLive.widthValue.textContent], [16, '16'], 'default pen width: live component slider sets 16');
      compLive.applyHwSettings({ defaultPenWidth: 20 });
      eq([compLive.penWidth, compLive.widthRange.value, compLive.widthValue.textContent, compLive._hwSettings.defaultPenWidth], [20, '20', '20', 20], 'default pen width: empty live component adopts new default 20 immediately');
      compLive.applyHwSettings({ defaultPenWidth: 4 });
      eq([compLive.penWidth, compLive.widthRange.value, compLive.widthValue.textContent, compLive._hwSettings.defaultPenWidth], [4, '4', '4', 4], 'default pen width: empty live component follows repeated default change to 4');
      for (const [raw, expected, label] of [
        [{ defaultPenWidth: 99 }, 24, 'over max clamps to 24'],
        [{ defaultPenWidth: 1 }, 2, 'under min clamps to 2'],
        [{ defaultPenWidth: 'abc' }, 8, 'non-numeric falls back to 8'],
        [{ defaultPenWidth: null }, 8, 'null falls back to 8']
      ]) {
        compLive.applyHwSettings(raw);
        eq([compLive.penWidth, compLive.widthRange.value, compLive.widthValue.textContent, compLive._hwSettings.defaultPenWidth], [expected, String(expected), String(expected), expected], 'default pen width: empty live component normalizes ' + label);
      }
      compLive.destroy();

      // 16e) fallback HwSettingTab：range 控件 + 可见数值 + 更新保存实时应用 + 边界/非法值 + 新建组件读到最新值
      const sliderPlugin = Object.create(C.prototype);
      sliderPlugin.components = new Set();
      const sliderSaved = [];
      const sliderApplied = [];
      sliderPlugin.loadData = async () => ({ fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 9 });
      sliderPlugin.saveData = async (d) => { sliderSaved.push(d); };
      sliderPlugin.components.add({ applyHwSettings(raw) { sliderApplied.push(raw); } });
      await sliderPlugin._loadHwSettings();
      eq(sliderPlugin.getHwSettings(), { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 9 }, 'default pen width tab: plugin loads stored default 9');
      const sliderTab = new C.__internals.HwSettingTab(null, sliderPlugin);
      sliderTab.containerEl = hwDoc.createElement('div');
      sliderTab.display();
      const sliderKids = sliderTab.containerEl.children;
      eq(sliderKids.length, 5, 'default pen width tab: heading plus four rows');
      const sliderRow = sliderKids[4];
      eq([sliderRow.getAttribute('data-setting'), sliderRow.children[0].textContent, sliderRow.children[1].textContent.length > 10, sliderRow.children.length], ['defaultPenWidth', '默认笔尖粗细', true, 3], 'default pen width tab: row shows name and description');
      const sliderWrap = sliderRow.children[2];
      eq([sliderWrap.className, sliderWrap.children.length], ['sn-hw-setting-slider', 2], 'default pen width tab: slider wrapper holds range and value');
      const rangeEl = sliderWrap.children[0];
      const rangeVal = sliderWrap.children[1];
      eq([rangeEl.tagName, rangeEl.type, rangeEl.getAttribute('data-setting-range'), rangeEl.min, rangeEl.max, rangeEl.step, rangeEl.value], ['INPUT', 'range', 'defaultPenWidth', '2', '24', '1', '9'], 'default pen width tab: fallback range has limits and current value');
      eq([rangeVal.tagName, rangeVal.className, rangeVal.getAttribute('data-setting-range-value'), rangeVal.textContent], ['SPAN', 'sn-hw-setting-range-value', 'defaultPenWidth', '9'], 'default pen width tab: visible value shows current 9');
      ok(!!rangeEl.listener('input') && !!rangeEl.listener('change'), 'default pen width tab: range listens to input and change');
      rangeEl.value = '14';
      rangeEl.fire('input', {});
      eq([sliderPlugin.getHwSettings().defaultPenWidth, sliderSaved.length, sliderApplied.length, rangeVal.textContent, rangeEl.value], [14, 1, 1, '14', '14'], 'default pen width tab: dragging range to 14 saves and applies once');
      eq(sliderSaved[0], { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 14 }, 'default pen width tab: saveData receives defaultPenWidth 14');
      eq(sliderApplied[0], sliderSaved[0], 'default pen width tab: components receive new defaultPenWidth');
      rangeEl.fire('change', {});
      eq([sliderSaved.length, sliderApplied.length], [1, 1], 'default pen width tab: unchanged change event does not save again');
      rangeEl.value = '24';
      rangeEl.fire('input', {});
      eq([sliderPlugin.getHwSettings().defaultPenWidth, rangeVal.textContent, rangeEl.value], [24, '24', '24'], 'default pen width tab: range boundary 24');
      rangeEl.value = '2';
      rangeEl.fire('change', {});
      eq([sliderPlugin.getHwSettings().defaultPenWidth, rangeVal.textContent, rangeEl.value], [2, '2', '2'], 'default pen width tab: range boundary 2');
      rangeEl.value = '99';
      rangeEl.fire('input', {});
      eq([sliderPlugin.getHwSettings().defaultPenWidth, rangeVal.textContent, rangeEl.value, sliderSaved[sliderSaved.length - 1].defaultPenWidth], [24, '24', '24', 24], 'default pen width tab: range over max clamps and saves 24');
      rangeEl.value = '1';
      rangeEl.fire('change', {});
      eq([sliderPlugin.getHwSettings().defaultPenWidth, rangeVal.textContent, rangeEl.value], [2, '2', '2'], 'default pen width tab: range under min clamps to 2');
      eq([sliderSaved.length, sliderApplied.length], [5, 5], 'default pen width tab: each real change saved and applied once');
      sliderTab.display();
      const rangeEl2 = sliderTab.containerEl.children[4].children[2].children[0];
      const rangeVal2 = sliderTab.containerEl.children[4].children[2].children[1];
      eq([rangeEl2.value, rangeVal2.textContent], ['2', '2'], 'default pen width tab: re-render shows latest saved value');
      rangeEl2.value = 'abc';
      rangeEl2.fire('input', {});
      eq([sliderPlugin.getHwSettings().defaultPenWidth, rangeVal2.textContent, rangeEl2.value, sliderSaved.length], [2, '2', '2', 5], 'default pen width tab: invalid raw value keeps current value without saving');
      const compAfter = await mkInitW({ store: mkStore(null), getHwSettings: () => sliderPlugin.getHwSettings() }, null, '手写批注/w-after.json');
      eq([compAfter.penWidth, compAfter.widthRange.value, compAfter.widthValue.textContent], [2, '2', '2'], 'default pen width tab: component mounted after save reads latest value 2');
      compAfter.destroy();
      sliderPlugin.updateHwSettings({ defaultPenWidth: 13 });
      const compAfter2 = new C.__internals.HandwritingComponent({ store: mkStore(null), getHwSettings: () => sliderPlugin.getHwSettings() }, hwImgMock, '手写批注/w-after2.json', wSrc);
      eq(compAfter2.penWidth, 13, 'default pen width tab: constructor immediately reads newly saved default 13');
      compAfter2.destroy();

      // 17) 0.7.1：空手写板用 defaultPenWidth（不强制保存旧文件）；有笔迹或书写中不被设置变更改宽；撤销/清空/擦除最后一笔恢复默认
      const liveSaveCalls = [];
      const liveStore = {
        load: async () => ({ version: 1, image: '手写批注/w-nosave.json', imageHeight: 1125, extraHeight: 0, penWidth: 20, strokes: [] }),
        scheduleSave(p, getData) { liveSaveCalls.push(getData()); },
        flush() {}, setStatusCallback() {}, clearStatusCallback() {}
      };
      const compLiveSave = await mkInitW({ store: liveStore, getHwSettings: () => ({ defaultPenWidth: 12 }) }, null, '手写批注/w-nosave.json');
      eq([compLiveSave.penWidth, compLiveSave.widthRange.value, compLiveSave.widthValue.textContent, liveSaveCalls.length], [12, '12', '12', 0], 'default pen width: empty annotation opened with default 12 does not schedule a save');
      compLiveSave.applyHwSettings({ defaultPenWidth: 15 });
      eq([compLiveSave.penWidth, compLiveSave.widthRange.value, compLiveSave.widthValue.textContent, liveSaveCalls.length], [15, '15', '15', 0], 'default pen width: applying new default updates empty board without saving');
      compLiveSave.destroy();

      const compWithStrokes = await mkInitW(
        { store: mkStore({ version: 1, image: '手写批注/w-strokes.json', imageHeight: 1125, extraHeight: 0, penWidth: 16, strokes: [wStroke] }), getHwSettings: () => ({ defaultPenWidth: 10 }) },
        null, '手写批注/w-strokes.json'
      );
      compWithStrokes.applyHwSettings({ defaultPenWidth: 5 });
      eq([compWithStrokes.penWidth, compWithStrokes.widthRange.value, compWithStrokes.widthValue.textContent, compWithStrokes._hwSettings.defaultPenWidth], [16, '16', '16', 5], 'default pen width: board with strokes keeps its width when default changes');
      compWithStrokes.destroy();

      const compWriting = mkHw({ store: null, getHwSettings: () => ({ defaultPenWidth: 8 }) });
      compWriting.penWidth = 16;
      compWriting._syncWidthUi();
      compWriting._currentStroke = { color: 'black', width: 16, points: [[0, 0, 1]] };
      compWriting._activePointerId = 7;
      compWriting.applyHwSettings({ defaultPenWidth: 22 });
      eq([compWriting.penWidth, compWriting._hwSettings.defaultPenWidth], [16, 22], 'default pen width: active stroke keeps width when default changes');
      compWriting._currentStroke = null;
      compWriting.applyHwSettings({ defaultPenWidth: 19 });
      eq([compWriting.penWidth, compWriting._hwSettings.defaultPenWidth], [16, 19], 'default pen width: active pointer keeps width when default changes');
      compWriting._activePointerId = null;
      compWriting.applyHwSettings({ defaultPenWidth: 19 });
      eq([compWriting.penWidth, compWriting.widthRange.value, compWriting.widthValue.textContent], [19, '19', '19'], 'default pen width: board becomes editable-pen default once pointer ends');
      compWriting.destroy();

      const compStrokeOnly = mkHw({ store: null, getHwSettings: () => ({ defaultPenWidth: 8 }) });
      compStrokeOnly._currentStroke = { color: 'black', width: 16, points: [[0, 0, 1]] };
      compStrokeOnly.applyHwSettings({ defaultPenWidth: 16 });
      eq([compStrokeOnly.penWidth, compStrokeOnly.widthRange.value, compStrokeOnly._hwSettings.defaultPenWidth], [8, '8', 16], 'default pen width: currentStroke alone also blocks default overwrite');
      compStrokeOnly.destroy();

      const compUndo = mkHw({ store: null, getHwSettings: () => ({ defaultPenWidth: 8 }) });
      compUndo.widthRange.value = '16';
      compUndo.widthRange.fire('input', { target: compUndo.widthRange });
      compUndo.strokes.push({ color: 'black', width: 16, points: [[0, 0, 1], [10, 0, 1]] });
      compUndo.history.push({ type: 'add', stroke: compUndo.strokes[0] });
      compUndo._undo();
      eq([compUndo.strokes.length, compUndo.penWidth, compUndo.widthRange.value, compUndo.widthValue.textContent, compUndo._snapshot().penWidth], [0, 8, '8', '8', 8], 'default pen width: undo to zero strokes restores default 8');
      compUndo.destroy();

      const compClear = await mkInitW(
        { store: mkStore({ version: 1, image: '手写批注/w-clear.json', imageHeight: 1125, extraHeight: 0, penWidth: 20, strokes: [wStroke] }), getHwSettings: () => ({ defaultPenWidth: 12 }) },
        null, '手写批注/w-clear.json'
      );
      eq(compClear.penWidth, 20, 'default pen width: board with stroke opens at 20 before clear');
      const winDesc17 = Object.getOwnPropertyDescriptor(global, 'window');
      try {
        Object.defineProperty(global, 'window', { value: { confirm: () => true }, configurable: true, writable: true });
        compClear._clear();
        eq([compClear.strokes.length, compClear.penWidth, compClear.widthRange.value, compClear.widthValue.textContent, compClear._snapshot().penWidth], [0, 12, '12', '12', 12], 'default pen width: clear restores default 12');
        compClear._undo();
        eq(compClear.strokes.length, 1, 'default pen width: undo clear restores stroke');
      } finally {
        if (winDesc17) Object.defineProperty(global, 'window', winDesc17);
        else delete global.window;
      }
      compClear.destroy();

      const compErase = await mkInitW(
        { store: mkStore({ version: 1, image: '手写批注/w-erase.json', imageHeight: 1125, extraHeight: 0, penWidth: 20, strokes: [{ color: 'black', width: 8, points: [[0, 0], [100, 0]] }] }), getHwSettings: () => ({ defaultPenWidth: 12 }) },
        null, '手写批注/w-erase.json'
      );
      eq(compErase.penWidth, 20, 'default pen width: board with stroke opens at 20 before erase');
      eq(compErase._eraseAt({ x: 50, y: 2 }), true, 'default pen width: erase last stroke hits');
      eq([compErase.strokes.length, compErase.penWidth, compErase.widthRange.value, compErase.widthValue.textContent], [0, 12, '12', '12'], 'default pen width: erasing last stroke restores default 12');
      compErase.destroy();
    } finally {
      restoreGlobal('document', docDesc);
    }
  }

  /* ---------- 0.7.0：原生 HwSettingTab slider（桩 obsidian.Setting） ---------- */
  {
    const Module = require('node:module');
    const mainPath = require.resolve('../assets/study-notes-enhanced/main.js');
    const cachedMain = require.cache[mainPath];
    const origLoad = Module._load;
    const nativeSettings = [];
    class FakeSetting {
      constructor(containerEl) {
        this.containerEl = containerEl;
        this.controlEl = null;
        this.settingName = '';
        this.settingDesc = '';
        this.sliders = [];
        this.toggles = 0;
        this.dropdowns = 0;
        nativeSettings.push(this);
      }
      setName(n) { this.settingName = n; return this; }
      setDesc(d) { this.settingDesc = d; return this; }
      addToggle(cb) {
        const rec = { values: [], changes: [] };
        cb({ setValue(v) { rec.values.push(v); return this; }, onChange(fn) { rec.changes.push(fn); return this; } });
        this.toggles++;
        return this;
      }
      addDropdown(cb) {
        const rec = { options: [], changes: [] };
        cb({
          addOption(v, l) { rec.options.push([v, l]); return this; },
          setValue(v) { rec.value = v; return this; },
          onChange(fn) { rec.changes.push(fn); return this; }
        });
        this.dropdowns++;
        return this;
      }
      addSlider(cb) {
        const rec = { limits: null, value: null, dynamicTooltip: false, changes: [] };
        const slider = {
          setLimits(min, max, step) { rec.limits = [min, max, step]; return this; },
          setValue(v) { rec.value = v; return this; },
          setDynamicTooltip() { rec.dynamicTooltip = true; return this; },
          onChange(fn) { rec.changes.push(fn); return this; }
        };
        cb(slider);
        this.sliders.push(rec);
        return this;
      }
    }
    class FakePluginSettingTab {
      constructor(app, plugin) { this.app = app; this.plugin = plugin; this.containerEl = null; }
    }
    Module._load = function (request) {
      if (request === 'obsidian') return { Setting: FakeSetting, PluginSettingTab: FakePluginSettingTab };
      return origLoad.apply(this, arguments);
    };
    try {
      delete require.cache[mainPath];
      const C2 = require('../assets/study-notes-enhanced/main.js');
      ok(C2 !== C, 'native tab: fresh module instance loaded with obsidian stub');
      const nativeSaved = [];
      const nativeApplied = [];
      const nativePlugin = {
        hwSettings: C2.__pure.normalizeHwSettings({ defaultPenWidth: 12 }),
        components: new Set([{ applyHwSettings(raw) { nativeApplied.push(raw); } }]),
        getHwSettings() { return C2.__pure.normalizeHwSettings(this.hwSettings); },
        updateHwSettings(patch) {
          this.hwSettings = C2.__pure.normalizeHwSettings(Object.assign({}, this.getHwSettings(), patch || {}));
          const snap = this.getHwSettings();
          for (const c of Array.from(this.components)) c.applyHwSettings(snap);
          nativeSaved.push(snap);
          return snap;
        }
      };
      const nativeTab = new C2.__internals.HwSettingTab(null, nativePlugin);
      nativeTab.containerEl = { empty() {} };
      nativeTab.display();
      eq(nativeSettings.length, 4, 'native tab: renders four settings');
      eq(nativeSettings.map((x) => x.settingName), ['手指点击反复切换', '手指触发方式', '显示清空按钮', '默认笔尖粗细'], 'native tab: setting names include default pen width');
      eq(nativeSettings.map((x) => [x.toggles, x.dropdowns, x.sliders.length]), [[1, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]], 'native tab: existing controls keep their widget types and new setting uses slider');
      const sliderRec = nativeSettings[3].sliders[0];
      eq(sliderRec.limits, [2, 24, 1], 'native tab: slider limits 2-24 step 1');
      eq(sliderRec.value, 12, 'native tab: slider starts from stored default 12');
      eq(sliderRec.dynamicTooltip, true, 'native tab: slider uses setDynamicTooltip');
      eq(sliderRec.changes.length, 1, 'native tab: slider registers one onChange');
      sliderRec.changes[0](18);
      eq(nativePlugin.getHwSettings().defaultPenWidth, 18, 'native tab: slider onChange saves new default 18');
      eq([nativeSaved.length, nativeApplied.length], [1, 1], 'native tab: slider change saves and applies once');
      eq(nativeSaved[0], { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 18 }, 'native tab: saved payload contains new defaultPenWidth');
      eq(nativeApplied[0], nativeSaved[0], 'native tab: components receive native slider update');
      sliderRec.changes[0]('99');
      eq(nativePlugin.getHwSettings().defaultPenWidth, 24, 'native tab: slider value over max clamps to 24');
      sliderRec.changes[0]('1');
      eq(nativePlugin.getHwSettings().defaultPenWidth, 2, 'native tab: slider value under min clamps to 2');
      sliderRec.changes[0]('abc');
      eq(nativePlugin.getHwSettings().defaultPenWidth, 2, 'native tab: invalid slider value keeps current default');
      eq([nativeSaved.length, nativeApplied.length], [3, 3], 'native tab: each valid slider change saves and applies once');
      nativeTab.display();
      eq(nativeSettings.length, 8, 'native tab: second display rebuilds four settings');
      eq(nativeSettings[7].sliders[0].value, 2, 'native tab: re-rendered slider reflects latest saved value');
      eq(nativePlugin.getHwSettings().defaultPenWidth, 2, 'native tab: plugin settings expose latest native slider value');
    } finally {
      Module._load = origLoad;
      if (cachedMain) require.cache[mainPath] = cachedMain;
      else delete require.cache[mainPath];
    }
  }

  /* ---------- 0.6.0：插件级设置注册、存储、实时应用与命令 ---------- */
  {
    const docDesc = Object.getOwnPropertyDescriptor(global, 'document');
    const moDesc = Object.getOwnPropertyDescriptor(global, 'MutationObserver');
    const restoreGlobal = (name, desc) => {
      if (desc) Object.defineProperty(global, name, desc);
      else delete global[name];
    };
    const origInfo = console.info;
    const infoLog = [];
    console.info = (...args) => { infoLog.push(args.join(' ')); };
    const listeners = [];
    const miniDoc = {
      visibilityState: 'visible',
      body: { nodeType: 1, tagName: 'BODY' },
      addEventListener(type, fn, opts) { listeners.push({ type, fn, opts }); },
      removeEventListener(type, fn) {
        for (let i = listeners.length - 1; i >= 0; i--) {
          if (listeners[i].type === type && listeners[i].fn === fn) listeners.splice(i, 1);
        }
      }
    };
    const wsRefs = new Set();
    const ws = {
      on(evt, fn) { const ref = { evt, fn }; wsRefs.add(ref); return ref; },
      offref(ref) { wsRefs.delete(ref); },
      getLeavesOfType() { return []; },
      iterateAllLeaves() {},
      onLayoutReady() {}
    };
    const mkPlugin = async (opts) => {
      const o = opts || {};
      const plugin = Object.create(C.prototype);
      plugin.app = { workspace: ws, vault: { getAbstractFileByPath: () => null } };
      plugin.manifest = o.manifest !== undefined ? o.manifest : { id: 'study-notes-enhanced' };
      plugin.tabs = [];
      plugin.cmds = [];
      plugin.registered = [];
      plugin.saved = [];
      plugin.loadData = async () => {
        if (o.loadError) throw new Error('load fail');
        return o.stored !== undefined ? o.stored : null;
      };
      plugin.saveData = async (d) => { plugin.saved.push(d); };
      plugin.addSettingTab = (t) => { plugin.tabs.push(t); };
      plugin.addCommand = (c) => { plugin.cmds.push(c); };
      plugin.register = (fn) => { plugin.registered.push(fn); };
      plugin._installHandwritingWatchers = () => {};
      await plugin.onload();
      if (plugin._hwLateTimer) { clearTimeout(plugin._hwLateTimer); plugin._hwLateTimer = null; }
      return plugin;
    };
    const defaults = { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 };

    try {
      global.document = miniDoc;
      global.MutationObserver = class { observe() {} disconnect() {} takeRecords() { return []; } };

      // 14a) onload 注册设置页、命令，默认设置
      const p1 = await mkPlugin({});
      eq(p1.getHwSettings(), defaults, 'plugin settings: defaults when no stored data');
      eq(p1.hwSettings, defaults, 'plugin settings: hwSettings normalized on load');
      eq(p1.tabs.length, 1, 'plugin settings: one setting tab registered');
      ok(p1.tabs[0] instanceof C.__internals.HwSettingTab, 'plugin settings: registered tab is HwSettingTab');
      eq([p1.tabs[0].plugin === p1, p1.tabs[0].app === p1.app], [true, true], 'plugin settings: tab bound to plugin and app');
      eq(p1.cmds.map((c) => c.id), ['rescan-handwriting', 'open-handwriting-settings'], 'plugin settings: commands registered including open settings');
      eq(p1.cmds.map((c) => c.name), ['重新扫描截图手写', '打开手写设置'], 'plugin settings: command names');
      eq([typeof p1.cmds[0].callback, typeof p1.cmds[1].callback], ['function', 'function'], 'plugin settings: commands have callbacks');
      eq(p1.registered.length, 1, 'plugin settings: onload registers cleanup callback');

      // 14b) 读取已有设置 / 非法值归一化 / 读取失败回退
      const p2 = await mkPlugin({ stored: { fingerClickToggle: false, touchTrigger: 'double', showClearButton: true } });
      eq(p2.getHwSettings(), { fingerClickToggle: false, touchTrigger: 'double', showClearButton: true, defaultPenWidth: 8 }, 'plugin settings: stored values loaded on onload');
      const p3 = await mkPlugin({ stored: { fingerClickToggle: 1, touchTrigger: 'quadruple', showClearButton: 'yes' } });
      eq(p3.getHwSettings(), defaults, 'plugin settings: invalid stored values normalize to defaults');
      const p4 = await mkPlugin({ loadError: true });
      eq(p4.getHwSettings(), defaults, 'plugin settings: loadData failure falls back to defaults');
      const p5 = await mkPlugin({ stored: { defaultPenWidth: 16 } });
      eq(p5.getHwSettings(), { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 16 }, 'plugin settings: stored defaultPenWidth 16 loaded on onload with defaults for other keys');
      const p6 = await mkPlugin({ stored: { defaultPenWidth: 99 } });
      eq(p6.getHwSettings().defaultPenWidth, 24, 'plugin settings: stored defaultPenWidth over max clamps on load');

      // 14c) updateHwSettings：合并、实时应用现有组件、saveData 写入
      const applied = [];
      p1.components.add({ applyHwSettings() { throw new Error('bad component'); } });
      p1.components.add({ notAComponent: true });
      p1.components.add({ applyHwSettings(raw) { applied.push(raw); } });
      const r1 = p1.updateHwSettings({ showClearButton: true });
      eq(r1, { fingerClickToggle: true, touchTrigger: 'single', showClearButton: true, defaultPenWidth: 8 }, 'plugin settings: updateHwSettings merges patch');
      eq(p1.getHwSettings(), r1, 'plugin settings: getHwSettings reflects update');
      eq(p1.saved.length, 1, 'plugin settings: update saves once');
      eq(p1.saved[0], r1, 'plugin settings: saved payload equals updated settings');
      eq(Object.keys(p1.saved[0]).sort(), ['defaultPenWidth', 'fingerClickToggle', 'showClearButton', 'touchTrigger'], 'plugin settings: saved payload has exactly four keys');
      eq(applied.length, 1, 'plugin settings: healthy components updated despite failing neighbour');
      eq(applied[0], r1, 'plugin settings: components receive updated settings');
      const r2 = p1.updateHwSettings({ fingerClickToggle: false, touchTrigger: 'double' });
      eq(r2, { fingerClickToggle: false, touchTrigger: 'double', showClearButton: true, defaultPenWidth: 8 }, 'plugin settings: partial patch keeps untouched keys');
      eq([p1.saved.length, applied.length], [2, 2], 'plugin settings: second update saves and applies once');
      const r3 = p1.updateHwSettings({ touchTrigger: 'nope', showClearButton: 'x' });
      eq(r3, { fingerClickToggle: false, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 8 }, 'plugin settings: invalid patch falls back to defaults');
      const r4 = p1.updateHwSettings(null);
      eq(r4, r3, 'plugin settings: null patch keeps current settings');
      eq(p1.saved.length, 4, 'plugin settings: every update call persists');
      const r5 = p1.updateHwSettings({ defaultPenWidth: 14 });
      eq(r5, { fingerClickToggle: false, touchTrigger: 'single', showClearButton: false, defaultPenWidth: 14 }, 'plugin settings: updateHwSettings stores defaultPenWidth 14');
      eq([p1.saved.length, p1.saved[p1.saved.length - 1].defaultPenWidth], [5, 14], 'plugin settings: defaultPenWidth persisted by saveData');
      eq(p1.updateHwSettings({ defaultPenWidth: 99 }).defaultPenWidth, 24, 'plugin settings: defaultPenWidth over max clamps to 24 on save');
      eq(p1.updateHwSettings({ defaultPenWidth: 1 }).defaultPenWidth, 2, 'plugin settings: defaultPenWidth under min clamps to 2 on save');
      eq(p1.updateHwSettings({ defaultPenWidth: 'abc' }).defaultPenWidth, 8, 'plugin settings: invalid defaultPenWidth falls back to 8 on save');
      eq(p1.getHwSettings().defaultPenWidth, 8, 'plugin settings: getHwSettings reports normalized defaultPenWidth');

      // 14d) 命令面板「打开手写设置」：有 setting API 直接打开，无 API 时提示
      const calls = { open: 0, tabs: [] };
      p1.app.setting = {
        open() { calls.open++; },
        openTabById(id) { calls.tabs.push(id); }
      };
      const infoBefore = infoLog.length;
      p1.cmds[1].callback();
      eq([calls.open, calls.tabs], [1, ['study-notes-enhanced']], 'plugin settings: open settings command opens plugin tab');
      eq(infoLog.length, infoBefore, 'plugin settings: no fallback notice when setting API available');
      delete p1.app.setting;
      p1.cmds[1].callback();
      eq(calls.open, 1, 'plugin settings: without setting API does not attempt open');
      eq(infoLog.length, infoBefore + 1, 'plugin settings: without setting API logs one notice');
      ok(infoLog[infoLog.length - 1].indexOf('设置') >= 0 && infoLog[infoLog.length - 1].indexOf('Study Notes Enhanced') >= 0, 'plugin settings: notice tells user where to find settings');
      p1.app.setting = {
        open() { calls.open++; },
        openTabById(id) { calls.tabs.push(id); }
      };
      eq(p1.openHandwritingSettings(), true, 'plugin settings: openHandwritingSettings reports success');
      eq([calls.open, calls.tabs.length], [2, 2], 'plugin settings: openHandwritingSettings re-opens tab');
      p1.manifest = null;
      eq(p1.openHandwritingSettings(), true, 'plugin settings: openHandwritingSettings works without manifest id');
      eq([calls.open, calls.tabs.length], [3, 2], 'plugin settings: missing manifest id skips openTabById');

      // 14e) 清理
      for (const p of [p1, p2, p3, p4, p5, p6]) p._cleanup();
      eq(wsRefs.size, 0, 'plugin settings: cleanup releases workspace refs');
      ok(p1._cleanedUp && p2._cleanedUp && p3._cleanedUp && p4._cleanedUp && p5._cleanedUp && p6._cleanedUp, 'plugin settings: cleanup marks plugins cleaned');
      eq([p1.graphHighlighter, p2.graphHighlighter, p3.graphHighlighter, p4.graphHighlighter, p5.graphHighlighter, p6.graphHighlighter], [null, null, null, null, null, null], 'plugin settings: cleanup destroys graph highlighter');
    } finally {
      console.info = origInfo;
      restoreGlobal('document', docDesc);
      restoreGlobal('MutationObserver', moDesc);
    }
  }

}

run().then(
  () => {
    console.log('ALL TESTS PASSED (' + assertions + ' assertions)');
    process.exit(0);
  },
  (err) => {
    console.error('TEST FAILED after ' + assertions + ' assertions');
    console.error(err && err.stack ? err.stack : String(err));
    process.exit(1);
  }
);
