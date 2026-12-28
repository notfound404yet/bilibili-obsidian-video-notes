'use strict';

/*
 * study-notes-enhanced
 * 纯本地 Obsidian 插件：阅读模式截图手写批注 + study-graph 知识图谱代码块。
 * 不发起任何网络请求，不依赖 Node/Electron 内置模块，只使用 vault API 与 DOM。
 */

/* ============================================================================
 * 纯函数区（不访问 DOM / Obsidian，供 main.js 内部与 Node 单元测试共用）
 * ========================================================================== */
const PURE = (function () {
  const LOGICAL_WIDTH = 2000;
  const DEFAULT_EXTRA_HEIGHT = 0;
  const MAX_EXTRA_HEIGHT = 6000;
  const MIN_EXTRA_HEIGHT = 0;
  const ANNOTATION_VERSION = 1;
  const ANNOTATION_FOLDER = '手写批注';
  const PEN_COLORS = { black: '#111111', red: '#e11d1d', blue: '#1d4ed8' };
  const PEN_WIDTH = 8;
  const PEN_WIDTH_MIN = 2;
  const PEN_WIDTH_MAX = 24;
  const WIDTH_FACTOR_MIN = 0.2;
  const WIDTH_FACTOR_MAX = 2.5;
  const STROKE_TAPER = [0.45, 0.78];
  const ERASE_TOLERANCE = 22;
  const SAVE_DEBOUNCE_MS = 400;
  const TOOL_SWIPE_THRESHOLD = 24;
  const TOOL_SWIPE_RATIO = 1.4;
  const TOOL_SWIPE_COOLDOWN_MS = 300;
  const TOOL_TOUCH_DOUBLE_DELAY_MS = 290;
  const TOUCH_CLICK_RECORD_MS = 1000;
  const TOUCH_TAP_SLOP = 12;
  const TOUCH_CLICK_GUARD_MS = 600;
  const HW_SETTINGS_DEFAULTS = { fingerClickToggle: true, touchTrigger: 'single', showClearButton: false, defaultPenWidth: PEN_WIDTH };
  const DEFAULT_IMAGE_HEIGHT = 1125;
  const GRAPH_MIN_SCALE = 0.25;
  const GRAPH_MAX_SCALE = 4;
  const GRAPH_FIT_MIN = 0.6;
  const GRAPH_FIT_MAX = 1.0;

  const EDGE_WIDTH = { prerequisite: 3, application: 3, follows: 2, confusable: 2, related: 1 };
  const EDGE_TYPE_LABEL = {
    prerequisite: '前置',
    follows: '顺承',
    related: '关联',
    confusable: '易混淆',
    application: '应用'
  };
  const EDGE_TYPE_COLOR = {
    prerequisite: '#2563eb',
    follows: '#64748b',
    related: '#16a34a',
    confusable: '#dc2626',
    application: '#7c3aed'
  };
  const EDGE_DIRECTED = {
    prerequisite: true,
    follows: true,
    application: true,
    related: false,
    confusable: false
  };
  const EDGE_TYPES = ['prerequisite', 'follows', 'related', 'confusable', 'application'];

  const CHAPTER_COLORS = {
    1: { fill: '#eff6ff', stroke: '#3b82f6' },
    2: { fill: '#ecfeff', stroke: '#0891b2' },
    3: { fill: '#f0fdf4', stroke: '#16a34a' },
    4: { fill: '#fff7ed', stroke: '#ea580c' },
    5: { fill: '#faf5ff', stroke: '#9333ea' },
    6: { fill: '#fdf2f8', stroke: '#db2777' },
    7: { fill: '#fefce8', stroke: '#ca8a04' }
  };
  const CHAPTER_COLOR_FALLBACK = { fill: '#f8fafc', stroke: '#64748b' };

  function isFiniteNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function round2(v) {
    return Math.round(v * 100) / 100;
  }

  function clampNum(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function normalizeVaultPath(p) {
    let s = String(p == null ? '' : p).replace(/\\/g, '/');
    s = s.replace(/\/{2,}/g, '/');
    while (s.indexOf('./') === 0) s = s.slice(2);
    s = s.replace(/^\/+/, '');
    return s;
  }

  /* ---------- 手写批注：几何与高度 ---------- */

  function clampExtraHeight(h) {
    const n = Number(h);
    if (!isFinite(n)) return 0;
    return clampNum(Math.round(n), MIN_EXTRA_HEIGHT, MAX_EXTRA_HEIGHT);
  }

  function computeImageHeight(nw, nh, width) {
    const w = width === undefined ? LOGICAL_WIDTH : width;
    if (!isFiniteNum(Number(nw)) || !isFiniteNum(Number(nh)) || Number(nw) <= 0 || Number(nh) <= 0) {
      return DEFAULT_IMAGE_HEIGHT;
    }
    return round2((w * Number(nh)) / Number(nw));
  }

  function resizeExtraHeight(startExtra, deltaYpx, stageWidthPx) {
    const start = isFiniteNum(Number(startExtra)) ? Number(startExtra) : 0;
    const w = Number(stageWidthPx);
    const dy = Number(deltaYpx);
    if (!isFiniteNum(w) || w <= 0 || !isFiniteNum(dy)) return clampExtraHeight(start);
    return clampExtraHeight(start + (dy / w) * LOGICAL_WIDTH);
  }

  function clientToLogical(clientX, clientY, rect, totalLogicalHeight) {
    if (!rect || !(rect.width > 0) || !(totalLogicalHeight > 0)) return { x: 0, y: 0 };
    const scale = LOGICAL_WIDTH / rect.width;
    let x = (clientX - rect.left) * scale;
    let y;
    if (rect.height > 0) y = (clientY - rect.top) * (totalLogicalHeight / rect.height);
    else y = (clientY - rect.top) * scale;
    x = clampNum(x, 0, LOGICAL_WIDTH);
    y = clampNum(y, 0, totalLogicalHeight);
    return { x: round2(x), y: round2(y) };
  }

  function pointSegmentDistance(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const ex = px - ax;
    const ey = py - ay;
    if (len2 <= 1e-9) return Math.sqrt(ex * ex + ey * ey);
    let t = (ex * dx + ey * dy) / len2;
    t = clampNum(t, 0, 1);
    const qx = ax + t * dx;
    const qy = ay + t * dy;
    const rx = px - qx;
    const ry = py - qy;
    return Math.sqrt(rx * rx + ry * ry);
  }

  function strokeHitTest(stroke, point, tolerance) {
    if (!stroke || !Array.isArray(stroke.points) || !stroke.points.length || !point) return false;
    const base = isFiniteNum(Number(tolerance)) ? Number(tolerance) : ERASE_TOLERANCE;
    const tol = base + (isFiniteNum(Number(stroke.width)) ? Number(stroke.width) : PEN_WIDTH) / 2;
    const pts = stroke.points;
    const px = Number(point.x);
    const py = Number(point.y);
    if (!isFiniteNum(px) || !isFiniteNum(py)) return false;
    if (pts.length === 1) {
      return Math.sqrt((px - pts[0][0]) * (px - pts[0][0]) + (py - pts[0][1]) * (py - pts[0][1])) <= tol;
    }
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (pointSegmentDistance(px, py, a[0], a[1], b[0], b[1]) <= tol) return true;
    }
    return false;
  }

  function findStrokeIndexAt(strokes, point, tolerance) {
    if (!Array.isArray(strokes)) return -1;
    for (let i = strokes.length - 1; i >= 0; i--) {
      if (strokeHitTest(strokes[i], point, tolerance)) return i;
    }
    return -1;
  }

  /* ---------- 手写批注：数据结构与序列化 ---------- */

  function annotationPathForImage(imagePath) {
    let p = normalizeVaultPath(imagePath);
    p = p.split('?')[0].split('#')[0];
    p = p.replace(/\.(?:jpe?g|png|webp|gif)$/i, '');
    p = p.replace(/^\/+/, '').replace(/\//g, '__');
    if (!p) p = 'image';
    return ANNOTATION_FOLDER + '/' + p + '.json';
  }

  function sanitizeColor(c) {
    if (typeof c === 'string') {
      if (Object.prototype.hasOwnProperty.call(PEN_COLORS, c)) return c;
      if (/^#[0-9a-fA-F]{3,8}$/.test(c)) return c.toLowerCase();
    }
    return 'black';
  }

  /* ---------- 手写批注：笔尖粗细与笔锋 ---------- */

  function isBlankValue(v) {
    return v === undefined || v === null || v === '' || typeof v === 'boolean';
  }

  function sanitizePenWidth(v, fallback) {
    let fb = PEN_WIDTH;
    if (!isBlankValue(fallback)) {
      const f = Number(fallback);
      if (isFiniteNum(f)) fb = clampNum(Math.round(f), PEN_WIDTH_MIN, PEN_WIDTH_MAX);
    }
    if (isBlankValue(v)) return fb;
    const n = Number(v);
    if (!isFiniteNum(n)) return fb;
    return clampNum(Math.round(n), PEN_WIDTH_MIN, PEN_WIDTH_MAX);
  }

  function normalizeWidthFactor(v) {
    if (isBlankValue(v)) return NaN;
    const n = Number(v);
    if (!isFiniteNum(n)) return NaN;
    return round2(clampNum(n, WIDTH_FACTOR_MIN, WIDTH_FACTOR_MAX));
  }

  function clampWidthFactor(f, fallback) {
    const n = normalizeWidthFactor(f);
    if (isFiniteNum(n)) return n;
    const b = normalizeWidthFactor(fallback);
    if (isFiniteNum(b)) return b;
    return 1;
  }

  function pressureWidthFactor(p) {
    const n = Number(p);
    const pr = isFiniteNum(n) ? clampNum(n, 0, 1) : 0.5;
    return round2(0.35 + (1.6 - 0.35) * pr);
  }

  function velocityWidthFactor(speed) {
    const s = Number(speed);
    if (!isFiniteNum(s) || s <= 0) return 1.15;
    return round2(clampNum(1.15 - s * 0.35, 0.45, 1.15));
  }

  function smoothAlpha(dt) {
    const d = Number(dt);
    if (!isFiniteNum(d) || d <= 0) return 0.25;
    return clampNum(1 - Math.exp(-d / 12), 0.25, 0.9);
  }

  function taperStrokePoints(points) {
    if (!Array.isArray(points) || !points.length) return [];
    const n = points.length;
    const out = [];
    for (let i = 0; i < n; i++) {
      const p = points[i];
      if (!p) continue;
      let base = normalizeWidthFactor(p.length > 2 ? p[2] : undefined);
      if (!isFiniteNum(base)) base = 1;
      const d = Math.min(i, n - 1 - i);
      let f = base;
      if (d < STROKE_TAPER.length) f *= STROKE_TAPER[d];
      out.push([round2(Number(p[0])), round2(Number(p[1])), clampWidthFactor(f)]);
    }
    return out;
  }

  /* ---------- 手写批注：笔在工具栏按钮上横向滑动切换 画笔 / 擦除 ---------- */

  function isToolSwipePointer(pointerType) {
    return pointerType === 'pen';
  }

  // 方向无关：任意一次有效横向滑动都返回 'toggle'，由调用方在当前工具与另一工具间切换。
  function resolveToolSwipe(dx, dy) {
    const x = Number(dx);
    const y = Number(dy);
    if (!isFiniteNum(x) || !isFiniteNum(y)) return null;
    const ax = Math.abs(x);
    if (ax < TOOL_SWIPE_THRESHOLD) return null;
    if (ax < Math.abs(y) * TOOL_SWIPE_RATIO) return null;
    return 'toggle';
  }

  function toolSwipeCooldownActive(now, lastAt) {
    const t = Number(now);
    const last = Number(lastAt);
    if (!isFiniteNum(t) || !isFiniteNum(last)) return false;
    if (t < last) return false;
    return t - last < TOOL_SWIPE_COOLDOWN_MS;
  }

  /* ---------- 手写设置：手指点击反复切换 / 单击·双击触发 / 清空按钮可见 ---------- */

  function normalizeHwSettings(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    return {
      fingerClickToggle: typeof r.fingerClickToggle === 'boolean' ? r.fingerClickToggle : HW_SETTINGS_DEFAULTS.fingerClickToggle,
      touchTrigger: r.touchTrigger === 'double' || r.touchTrigger === 'single' ? r.touchTrigger : HW_SETTINGS_DEFAULTS.touchTrigger,
      showClearButton: typeof r.showClearButton === 'boolean' ? r.showClearButton : HW_SETTINGS_DEFAULTS.showClearButton,
      defaultPenWidth: sanitizePenWidth(r.defaultPenWidth)
    };
  }

  function isToolTouchPointer(pointerType) {
    return pointerType === 'touch';
  }

  function toolToggleNext(tool) {
    return tool === 'erase' ? 'pen' : 'erase';
  }

  // 双击触发窗口：第一次 touch 点击后 TOOL_TOUCH_DOUBLE_DELAY_MS 内再点视为一次双击。
  function toolTouchWindowOpen(pending, now) {
    if (!pending || typeof pending !== 'object') return false;
    const at = Number(pending.at);
    const t = Number(now);
    if (!isFiniteNum(at) || !isFiniteNum(t)) return false;
    if (t < at) return false;
    return t - at < TOOL_TOUCH_DOUBLE_DELAY_MS;
  }

  // 工具按钮点击决策：
  // - 非 touch（笔 / 鼠标 / 键盘）或关闭手指反复切换：保持原按钮选择 'select'；
  // - 手指单击：立即 'toggle'；
  // - 手指双击：首次 'pending'（等待超时后按原按钮选择），窗口内第二次 'toggle' 一次。
  function planToolButtonClick(opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const s = normalizeHwSettings(o.settings);
    const target = o.target === 'erase' ? 'erase' : 'pen';
    if (o.touch !== true || !s.fingerClickToggle) {
      return { action: 'select', target: target, pending: null };
    }
    if (s.touchTrigger !== 'double') {
      return { action: 'toggle', target: target, pending: null };
    }
    const pending = o.pending && typeof o.pending === 'object' && typeof o.pending.target === 'string' ? o.pending : null;
    const now = Number(o.now);
    if (pending && toolTouchWindowOpen(pending, now)) {
      return { action: 'toggle', target: target, pending: null };
    }
    return { action: 'pending', target: target, pending: { target: target, at: isFiniteNum(now) ? now : 0 } };
  }

  // 手指按下到抬起位移不超过 TOUCH_TAP_SLOP 才算点击，否则视为滚动。
  function isToolTouchTap(rec, endX, endY) {
    if (!rec || typeof rec !== 'object') return false;
    const sx = Number(rec.startX);
    const sy = Number(rec.startY);
    const ex = Number(endX);
    const ey = Number(endY);
    if (!isFiniteNum(sx) || !isFiniteNum(sy) || !isFiniteNum(ex) || !isFiniteNum(ey)) return false;
    const dx = ex - sx;
    const dy = ey - sy;
    return dx * dx + dy * dy <= TOUCH_TAP_SLOP * TOUCH_TAP_SLOP;
  }

  // pointerup 已处理手指点击后，按按钮 + 短时间窗口吞掉随后合成的 click，避免同一次点击切两次。
  function toolTouchClickGuardActive(guard, now, button) {
    if (!guard || typeof guard !== 'object') return false;
    if (!button || guard.button !== button) return false;
    const at = Number(guard.at);
    const t = Number(now);
    if (!isFiniteNum(at) || !isFiniteNum(t)) return false;
    if (t < at) return false;
    return t - at <= TOUCH_CLICK_GUARD_MS;
  }

  function hwSettingDefinitions(raw) {
    const s = normalizeHwSettings(raw);
    return [
      {
        key: 'fingerClickToggle',
        name: '手指点击反复切换',
        desc: '开启后，手指轻点「画笔 / 擦除」按钮会在两种工具间反复切换，轻点同一按钮位置也能来回切；关闭后恢复为点哪个按钮就用哪个工具（Apple Pencil 与鼠标不受影响）。',
        type: 'toggle',
        value: s.fingerClickToggle
      },
      {
        key: 'touchTrigger',
        name: '手指触发方式',
        desc: '单击：手指轻点立即切换；双击：第一次轻点先等待约 0.3 秒，窗口内再次轻点只切换一次，超时未再点则按原按钮选择工具。',
        type: 'dropdown',
        value: s.touchTrigger,
        options: [
          { value: 'single', label: '单击' },
          { value: 'double', label: '双击' }
        ]
      },
      {
        key: 'showClearButton',
        name: '显示清空按钮',
        desc: '在工具栏显示「清空」按钮（默认隐藏，避免手写时误触清空全部批注）。',
        type: 'toggle',
        value: s.showClearButton
      },
      {
        key: 'defaultPenWidth',
        name: '默认笔尖粗细',
        desc: '2–24，默认 8。只对之后新打开、尚无手写粗细记录的截图生效；已有批注保留该图上次使用的粗细，当前已打开的截图不会被突然改粗改细。',
        type: 'slider',
        value: s.defaultPenWidth,
        min: PEN_WIDTH_MIN,
        max: PEN_WIDTH_MAX,
        step: 1
      }
    ];
  }

  function sanitizeStroke(s) {
    if (!s || typeof s !== 'object' || !Array.isArray(s.points)) return null;
    const pts = [];
    for (let i = 0; i < s.points.length && pts.length < 20000; i++) {
      const p = s.points[i];
      if (!p) continue;
      let x;
      let y;
      let rawF;
      if (Array.isArray(p)) {
        x = Number(p[0]);
        y = Number(p[1]);
        rawF = p[2];
      } else {
        x = Number(p.x);
        y = Number(p.y);
        rawF = p.widthFactor;
      }
      if (!isFiniteNum(x) || !isFiniteNum(y)) continue;
      x = clampNum(x, 0, LOGICAL_WIDTH);
      y = clampNum(y, 0, 40000);
      const wf = normalizeWidthFactor(rawF);
      if (isFiniteNum(wf)) pts.push([round2(x), round2(y), wf]);
      else pts.push([round2(x), round2(y)]);
    }
    if (!pts.length) return null;
    let width = Number(s.width);
    if (!isFiniteNum(width) || width <= 0) width = PEN_WIDTH;
    width = clampNum(round2(width), 1, 40);
    return { color: sanitizeColor(s.color), width: width, points: pts };
  }

  function sanitizeStrokes(list) {
    const out = [];
    if (!Array.isArray(list)) return out;
    for (let i = 0; i < list.length; i++) {
      const st = sanitizeStroke(list[i]);
      if (st) out.push(st);
    }
    return out;
  }

  function cloneStroke(s) {
    return {
      color: s.color,
      width: s.width,
      points: s.points.map(function (p) {
        return p.length > 2 && p[2] !== undefined ? [p[0], p[1], p[2]] : [p[0], p[1]];
      })
    };
  }

  function createEmptyAnnotation(imagePath, imageHeight, extraHeight) {
    const ih = isFiniteNum(Number(imageHeight)) && Number(imageHeight) > 0 ? round2(Number(imageHeight)) : DEFAULT_IMAGE_HEIGHT;
    return {
      version: ANNOTATION_VERSION,
      image: String(imagePath == null ? '' : imagePath),
      imageHeight: ih,
      extraHeight: extraHeight === undefined ? DEFAULT_EXTRA_HEIGHT : clampExtraHeight(extraHeight),
      penWidth: PEN_WIDTH,
      strokes: []
    };
  }

  function parseAnnotation(text, fallback) {
    if (typeof text !== 'string' || !text.trim()) return null;
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (err) {
      return null;
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (typeof raw.image !== 'string' || !raw.image) return null;
    const ih = Number(raw.imageHeight);
    if (!isFiniteNum(ih) || ih <= 0) return null;
    if (raw.strokes !== undefined && raw.strokes !== null && !Array.isArray(raw.strokes)) return null;
    const fb = fallback && typeof fallback === 'object' ? fallback : {};
    let extra;
    if (raw.extraHeight === undefined || raw.extraHeight === null) {
      extra = clampExtraHeight(fb.extraHeight === undefined ? DEFAULT_EXTRA_HEIGHT : fb.extraHeight);
    } else {
      extra = clampExtraHeight(raw.extraHeight);
    }
    return {
      version: ANNOTATION_VERSION,
      image: raw.image,
      imageHeight: round2(ih),
      extraHeight: extra,
      penWidth: sanitizePenWidth(raw.penWidth, fb.penWidth),
      strokes: sanitizeStrokes(raw.strokes || [])
    };
  }

  function serializeAnnotation(ann) {
    const a = ann && typeof ann === 'object' ? ann : {};
    const ih = Number(a.imageHeight);
    const clean = {
      version: ANNOTATION_VERSION,
      image: String(a.image == null ? '' : a.image),
      imageHeight: isFiniteNum(ih) && ih > 0 ? round2(ih) : DEFAULT_IMAGE_HEIGHT,
      extraHeight: clampExtraHeight(a.extraHeight),
      penWidth: sanitizePenWidth(a.penWidth),
      strokes: sanitizeStrokes(a.strokes)
    };
    return JSON.stringify(clean, null, 2) + '\n';
  }

  // 仅改变书写区高度：笔迹的逻辑坐标原样保留，不移动已有笔迹。
  function applyExtraHeight(ann, extra) {
    const a = ann && typeof ann === 'object' ? ann : {};
    const ih = Number(a.imageHeight);
    return {
      version: ANNOTATION_VERSION,
      image: String(a.image == null ? '' : a.image),
      imageHeight: isFiniteNum(ih) && ih > 0 ? round2(ih) : DEFAULT_IMAGE_HEIGHT,
      extraHeight: clampExtraHeight(extra),
      penWidth: sanitizePenWidth(a.penWidth),
      strokes: sanitizeStrokes(a.strokes).map(cloneStroke)
    };
  }

  /* ---------- 手写批注：图片路径解析 ---------- */

  function decodeCandidate(candidate) {
    let c = candidate;
    for (let i = 0; i < 3; i++) {
      if (c.indexOf('%') < 0) break;
      let next = c;
      try {
        next = decodeURIComponent(c);
      } catch (err) {
        next = c
          .replace(/%2f/gi, '/')
          .replace(/%5c/gi, '\\')
          .replace(/%20/gi, ' ')
          .replace(/%23/gi, '#')
          .replace(/%3f/gi, '?');
      }
      if (next === c) break;
      c = next;
    }
    return c;
  }

  function sanitizeImageCandidate(candidate) {
    if (typeof candidate !== 'string' || !candidate) return null;
    let c = candidate.trim();
    if (!c) return null;
    if ((c.charAt(0) === '"' && c.charAt(c.length - 1) === '"') || (c.charAt(0) === "'" && c.charAt(c.length - 1) === "'")) {
      c = c.slice(1, -1).trim();
      if (!c) return null;
    }
    if (/^(?:blob|data|javascript):/i.test(c)) return null;
    c = decodeCandidate(c);
    c = c.split('?')[0].split('#')[0].replace(/\\/g, '/');
    const idx = c.indexOf('notes_assets/');
    if (idx >= 0) c = c.slice(idx);
    if (/^notes_assets\/[^/]+\.(?:jpe?g|png|webp|gif)$/i.test(c)) return c;
    return null;
  }

  function collectImageCandidates(img) {
    const cands = [];
    const push = (v) => {
      if (typeof v === 'string' && v.trim()) cands.push(v);
    };
    if (!img) return cands;
    const embed = closestSafe(img, '.internal-embed, .image-embed');
    if (embed && embed !== img && typeof embed.getAttribute === 'function') {
      push(embed.getAttribute('src'));
      push(embed.getAttribute('alt'));
      push(embed.getAttribute('data-src'));
      push(embed.getAttribute('data-href'));
      push(embed.getAttribute('data-path'));
    }
    if (typeof img.getAttribute === 'function') {
      push(img.getAttribute('alt'));
      push(img.getAttribute('data-src'));
      push(img.getAttribute('data-href'));
      push(img.getAttribute('data-path'));
      push(img.getAttribute('src'));
    }
    if (typeof img.currentSrc === 'string') push(img.currentSrc);
    if (typeof img.src === 'string') push(img.src);
    return cands;
  }

  const IMAGE_EXT_RE = /\.(?:jpe?g|png|webp|gif)$/i;
  const EXTERNAL_SCHEME_RE = /^(?:https?|data|blob|file|javascript|mailto|tel|ftp):/i;
  const APP_SCHEME_RE = /^(?:app|capacitor|obsidian):\/\/[^/]*\/?(.*)$/i;

  // 任意 vault 内图片的相对路径都接受：排除外链/数据 URL/协议前缀与盘符，只认常见图片扩展名。
  function isAcceptedImagePath(p) {
    if (typeof p !== 'string') return false;
    const s = normalizeVaultPath(p).trim();
    if (!s) return false;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s)) return false;
    const clean = s.split('?')[0].split('#')[0];
    return IMAGE_EXT_RE.test(clean);
  }

  // 把嵌入元素上的各种原始 URL（app://、URL 编码、|宽高、盘符路径）清洗为可交给链接解析器的候选。
  function cleanLinkCandidates(raw) {
    const out = [];
    if (typeof raw !== 'string') return out;
    let c = raw.trim();
    if (!c) return out;
    if ((c.charAt(0) === '"' && c.charAt(c.length - 1) === '"') || (c.charAt(0) === "'" && c.charAt(c.length - 1) === "'")) {
      c = c.slice(1, -1).trim();
      if (!c) return out;
    }
    c = decodeCandidate(c);
    const bar = c.indexOf('|');
    if (bar >= 0) c = c.slice(0, bar).trim();
    if (!c || EXTERNAL_SCHEME_RE.test(c)) return out;
    c = c.split('?')[0].split('#')[0].replace(/\\/g, '/');
    if (!c) return out;
    const push = (v) => {
      const s = normalizeVaultPath(v).trim();
      if (!s || !isAcceptedImagePath(s) || out.indexOf(s) >= 0) return;
      out.push(s);
    };
    const pushSegments = (segs) => {
      for (let i = 0; i < segs.length; i++) push(segs.slice(i).join('/'));
      if (segs.length) push(segs[segs.length - 1]);
    };
    const appMatch = c.match(APP_SCHEME_RE);
    if (appMatch) {
      pushSegments(appMatch[1].replace(/\\/g, '/').split('/').filter((s) => s));
      return out;
    }
    const driveMatch = c.match(/^[A-Za-z]:\/(.*)$/);
    if (driveMatch) {
      pushSegments(driveMatch[1].split('/').filter((s) => s));
      return out;
    }
    push(c);
    return out;
  }

  function imageLinkCandidates(img) {
    const candidates = collectImageCandidates(img);
    const out = [];
    for (let i = 0; i < candidates.length && out.length < 24; i++) {
      const list = cleanLinkCandidates(candidates[i]);
      for (let j = 0; j < list.length && out.length < 24; j++) {
        if (out.indexOf(list[j]) < 0) out.push(list[j]);
      }
    }
    return out;
  }

  // 返回解析结果与失败候选，供扫描诊断使用（iPad app://、blob:、URL 编码等）。
  // options.resolveLink(link, sourcePath) 由插件提供（vault / metadataCache 解析），缺省时退回过时的 notes_assets 规则。
  function resolveImagePathDetailed(img, options) {
    const candidates = collectImageCandidates(img);
    const tried = [];
    const resolver = options && typeof options.resolveLink === 'function' ? options.resolveLink : null;
    const sourcePath = options && typeof options.sourcePath === 'string' ? options.sourcePath : '';
    for (let i = 0; i < candidates.length; i++) {
      const raw = candidates[i];
      if (tried.indexOf(raw) < 0) tried.push(raw);
      if (resolver) {
        const links = cleanLinkCandidates(raw);
        for (let j = 0; j < links.length; j++) {
          let hit = null;
          try {
            hit = resolver(links[j], sourcePath);
          } catch (err) {
            hit = null;
          }
          if (typeof hit === 'string' && isAcceptedImagePath(hit)) {
            return { path: normalizeVaultPath(hit), candidates: tried };
          }
        }
      } else {
        const hit = sanitizeImageCandidate(raw);
        if (hit) return { path: hit, candidates: tried };
      }
    }
    return { path: null, candidates: tried };
  }

  function resolveImagePathFromImg(img, options) {
    return resolveImagePathDetailed(img, options).path;
  }

  /* ---------- 图谱：模式与过滤 ---------- */

  function normalizeLesson(v) {
    if (typeof v !== 'string') return null;
    const s = v.trim();
    let m = s.match(/^[Pp]\s*0*(\d{1,2})$/);
    if (!m) m = s.match(/^[Pp]\s*0*(\d{1,2})[\s:_\-—]/);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    if (!(n >= 1 && n <= 99)) return null;
    return 'P' + (n < 10 ? '0' : '') + n;
  }

  function isCourseNotePath(p) {
    const s = normalizeVaultPath(p);
    return !!s && s.indexOf('课程笔记/') === 0;
  }

  function lessonFromSourcePath(sourcePath) {
    const p = normalizeVaultPath(sourcePath);
    if (!p) return null;
    let m = p.match(/(?:^|\/)课程笔记\/P(\d{1,2})(?:[^/]*)$/i);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    if (!(n >= 1 && n <= 99)) return null;
    return 'P' + (n < 10 ? '0' : '') + n;
  }

  // 当前打开的 课程笔记/Pxx 或 课程视频/Pxx → 课次编号。
  function lessonFromOpenPath(p) {
    const s = normalizeVaultPath(p);
    if (!s) return null;
    const m = s.match(/(?:^|\/)课程(?:笔记|视频)\/P(\d{1,2})(?:[^/]*)$/i);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    if (!(n >= 1 && n <= 99)) return null;
    return 'P' + (n < 10 ? '0' : '') + n;
  }

  function isOverviewPath(sourcePath) {
    const p = normalizeVaultPath(sourcePath);
    const base = p.split('/').pop();
    return base === '00 课程总览.md';
  }

  function parseCodeBlockOptions(source) {
    const out = {};
    const lines = String(source == null ? '' : source).split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.charAt(0) === '#' || line.indexOf('//') === 0) continue;
      const pos = line.indexOf(':');
      if (pos <= 0) continue;
      const key = line.slice(0, pos).trim().toLowerCase();
      let val = line.slice(pos + 1).trim();
      if (val.length >= 2) {
        const a = val.charAt(0);
        const b = val.charAt(val.length - 1);
        if ((a === '"' && b === '"') || (a === "'" && b === "'")) val = val.slice(1, -1);
      }
      if (key === 'height') {
        const n = Number(val);
        if (isFiniteNum(n) && n > 0) out.height = clampNum(Math.round(n), 240, 1200);
      } else if (key === 'lesson') {
        const l = normalizeLesson(val);
        if (l) out.lesson = l;
      } else if (key === 'keyonly') {
        if (/^(true|1|yes|on)$/i.test(val)) out.keyOnly = true;
        else if (/^(false|0|no|off)$/i.test(val)) out.keyOnly = false;
      } else if (key === 'neighbors') {
        if (/^(true|1|yes|on)$/i.test(val)) out.neighbors = true;
        else if (/^(false|0|no|off)$/i.test(val)) out.neighbors = false;
      }
    }
    return out;
  }

  function resolveGraphMode(sourcePath, options) {
    const opts = options && typeof options === 'object' ? options : {};
    if (opts.keyOnly === true || isOverviewPath(sourcePath)) {
      return { mode: 'overview', lesson: null, keyOnly: true, neighbors: false };
    }
    const lesson = opts.lesson ? normalizeLesson(opts.lesson) : lessonFromSourcePath(sourcePath);
    if (lesson) {
      return { mode: 'lesson', lesson: lesson, keyOnly: false, neighbors: opts.neighbors === true };
    }
    return { mode: 'overview', lesson: null, keyOnly: true, neighbors: false };
  }

  function isKnowledgePointNode(node) {
    if (!node || typeof node !== 'object') return false;
    if (typeof node.id !== 'string' || !node.id) return false;
    if (typeof node.kp_id !== 'string' || !/^KP\d+/.test(node.kp_id)) return false;
    if (typeof node.file !== 'string') return false;
    const f = normalizeVaultPath(node.file);
    return f.indexOf('知识点/') === 0 && /\.md$/i.test(f);
  }

  function filterGraph(nodes, edges, opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const all = Array.isArray(nodes) ? nodes : [];
    const valid = all.filter(isKnowledgePointNode);
    const byId = new Map();
    for (let i = 0; i < valid.length; i++) {
      if (!byId.has(valid[i].id)) byId.set(valid[i].id, valid[i]);
    }
    let selected = [];
    if (o.keyOnly) {
      selected = valid.filter(function (n) {
        return n.key === true;
      });
      if (!selected.length) {
        selected = valid.filter(function (n) {
          return n.overview && isFiniteNum(n.overview.x) && isFiniteNum(n.overview.y);
        });
      }
    } else if (o.lesson) {
      const lesson = normalizeLesson(o.lesson) || o.lesson;
      selected = valid.filter(function (n) {
        return n.lesson === lesson;
      });
    } else {
      selected = valid.slice();
    }
    const chosen = new Set();
    for (let i = 0; i < selected.length; i++) chosen.add(selected[i].id);
    const allEdges = Array.isArray(edges) ? edges : [];
    if (o.neighbors) {
      const base = new Set(chosen);
      for (let i = 0; i < allEdges.length; i++) {
        const e = allEdges[i];
        if (!e) continue;
        if (base.has(e.source) && byId.has(e.target) && !chosen.has(e.target)) chosen.add(e.target);
        else if (base.has(e.target) && byId.has(e.source) && !chosen.has(e.source)) chosen.add(e.source);
      }
    }
    const outNodes = valid.filter(function (n) {
      return chosen.has(n.id);
    });
    const outEdges = allEdges.filter(function (e) {
      return e && byId.has(e.source) && byId.has(e.target) && chosen.has(e.source) && chosen.has(e.target);
    });
    return { nodes: outNodes, edges: outEdges };
  }

  function resolvePositions(nodes, mode) {
    const useOverview = mode === 'overview';
    const list = Array.isArray(nodes) ? nodes : [];
    const out = [];
    const missing = [];
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (!n) continue;
      let pos = null;
      const ov = n.overview;
      if (useOverview && ov && isFiniteNum(ov.x) && isFiniteNum(ov.y)) {
        pos = {
          id: n.id,
          x: ov.x,
          y: ov.y,
          width: isFiniteNum(ov.width) && ov.width > 0 ? ov.width : 300,
          height: isFiniteNum(ov.height) && ov.height > 0 ? ov.height : 100
        };
      } else if (isFiniteNum(n.x) && isFiniteNum(n.y)) {
        pos = {
          id: n.id,
          x: n.x,
          y: n.y,
          width: isFiniteNum(n.width) && n.width > 0 ? n.width : 320,
          height: isFiniteNum(n.height) && n.height > 0 ? n.height : 140
        };
      }
      if (pos) out.push(pos);
      else missing.push(n);
    }
    if (missing.length) {
      let maxY = null;
      for (let i = 0; i < out.length; i++) {
        const b = out[i].y + out[i].height;
        if (maxY === null || b > maxY) maxY = b;
      }
      const baseY = maxY === null ? 40 : maxY + 80;
      const sorted = missing.slice().sort(function (a, b) {
        const ka = String(a.kp_id || a.id);
        const kb = String(b.kp_id || b.id);
        if (ka !== kb) return ka < kb ? -1 : 1;
        const ia = String(a.id);
        const ib = String(b.id);
        if (ia !== ib) return ia < ib ? -1 : 1;
        return 0;
      });
      for (let i = 0; i < sorted.length; i++) {
        const col = i % 4;
        const row = Math.floor(i / 4);
        out.push({
          id: sorted[i].id,
          x: 40 + col * 380,
          y: baseY + row * 180,
          width: 300,
          height: 100
        });
      }
    }
    return out;
  }

  /* ---------- 图谱：边样式与标签 ---------- */

  function edgeWidth(type) {
    return Object.prototype.hasOwnProperty.call(EDGE_WIDTH, type) ? EDGE_WIDTH[type] : 1;
  }

  function edgeColor(type) {
    return Object.prototype.hasOwnProperty.call(EDGE_TYPE_COLOR, type) ? EDGE_TYPE_COLOR[type] : '#64748b';
  }

  function edgeLabel(type) {
    return Object.prototype.hasOwnProperty.call(EDGE_TYPE_LABEL, type) ? EDGE_TYPE_LABEL[type] : String(type || '');
  }

  function isDirectedEdge(type) {
    return EDGE_DIRECTED[type] === true;
  }

  function chapterColor(chapter) {
    const n = Number(chapter);
    return CHAPTER_COLORS[n] || CHAPTER_COLOR_FALLBACK;
  }

  /* ---------- 图谱：标签换行 ---------- */

  function charDisplayWidth(ch) {
    const code = ch.codePointAt(0);
    return code < 0x2e80 ? 0.55 : 1;
  }

  function textDisplayWidth(s) {
    let w = 0;
    const chars = Array.from(s);
    for (let i = 0; i < chars.length; i++) w += charDisplayWidth(chars[i]);
    return w;
  }

  function wrapLabel(title, maxWidth, height, fontSize) {
    const fs = isFiniteNum(fontSize) && fontSize > 0 ? fontSize : 15;
    const text = String(title == null ? '' : title).replace(/\s+/g, ' ').trim();
    if (!text) return [];
    const rawLines = Math.floor((Math.max(0, height - 24)) / (fs * 1.28));
    const maxLines = clampNum(rawLines || 1, 1, 3);
    const maxW = Math.max(1, maxWidth / fs);
    const chars = Array.from(text);
    const all = [];
    let cur = '';
    let curW = 0;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const w = charDisplayWidth(ch);
      if (cur && curW + w > maxW) {
        all.push(cur);
        cur = '';
        curW = 0;
      }
      cur += ch;
      curW += w;
    }
    if (cur) all.push(cur);
    if (all.length <= maxLines) return all;
    const out = all.slice(0, maxLines);
    const lastChars = Array.from(out[maxLines - 1]);
    const ellW = charDisplayWidth('…');
    let lw = textDisplayWidth(out[maxLines - 1]);
    while (lastChars.length > 0 && lw + ellW > maxW) {
      const removed = lastChars.pop();
      lw -= charDisplayWidth(removed);
    }
    out[maxLines - 1] = lastChars.join('') + '…';
    return out;
  }

  /* ---------- 手写批注：阅读模式上下文判定 ---------- */

  function closestSafe(el, selector) {
    if (!el || typeof el.closest !== 'function') return null;
    try {
      return el.closest(selector);
    } catch (err) {
      return null;
    }
  }

  function isInCodeContext(el) {
    return !!closestSafe(el, 'pre, code, .HyperMD-codeblock, .cm-codeblock');
  }

  // 严格阅读模式：编辑区（源码模式 / Live Preview）里的任何元素一律不挂载手写组件。
  function isInEditorContext(el) {
    return !!closestSafe(el, '.cm-editor, .markdown-source-view');
  }

  function isHandwritingRenderContext(img) {
    if (!img) return false;
    if (closestSafe(img, '.markdown-embed')) return false;
    if (isInEditorContext(img)) return false;
    return true;
  }

  // MarkdownPostProcessor 回调时 el 可能还未插入文档；此时 closest() 一律返回 null，
  // 不能据此否定阅读视图。只有能确定元素落在编辑器或嵌入容器里时才排除。
  function shouldProcessHandwriting(el, ctx) {
    if (!el) return false;
    if (!isCourseNotePath(ctx && ctx.sourcePath ? ctx.sourcePath : '')) return false;
    if (closestSafe(el, '.markdown-embed')) return false;
    const containerEl = ctx && ctx.containerEl;
    if (containerEl && containerEl !== el && closestSafe(containerEl, '.markdown-embed')) return false;
    if (isInEditorContext(el)) return false;
    if (containerEl && containerEl !== el && isInEditorContext(containerEl)) return false;
    return true;
  }

  function collectHandwritingImages(el) {
    const found = [];
    if (!el) return found;
    if (el.tagName === 'IMG' && typeof el.matches === 'function' && el.matches('.image-embed img, img')) {
      found.push(el);
    }
    if (typeof el.querySelectorAll === 'function') {
      let imgs = [];
      try {
        imgs = el.querySelectorAll('.internal-embed img, .image-embed img, img') || [];
      } catch (err) {
        imgs = [];
      }
      for (let i = 0; i < imgs.length; i++) {
        if (found.indexOf(imgs[i]) < 0) found.push(imgs[i]);
      }
    }
    return found;
  }

  function isHandwritingImageEligible(img, opts) {
    if (!img) return false;
    if (closestSafe(img, '[data-sn-hw], .sn-hw')) return false;
    if (closestSafe(img, 'a')) return false;
    if (img.dataset && img.dataset.snHwAttached === '1') return false;
    if (!isHandwritingRenderContext(img)) return false;
    const hasResolver = !!(opts && typeof opts.resolveLink === 'function');
    return !!resolveImagePathFromImg(img, hasResolver ? opts : undefined);
  }

  /* ---------- 原生 Graph：打开笔记节点高亮 ---------- */

  const KNOWLEDGE_GRAPH_PATH = '知识地图/knowledge_graph.json';
  const GRAPH_HIGHLIGHT_COLOR = '#f59e0b';
  const GRAPH_DEFAULT_FILL = { a: 1, rgb: 0x999999 };

  function hexToRgbInt(hex) {
    if (typeof hex !== 'string') return null;
    let s = hex.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(s)) {
      s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    }
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return parseInt(s, 16);
  }

  function rgbIntToHex(rgb) {
    if (!isFiniteNum(rgb)) return null;
    const n = Math.max(0, Math.min(0xffffff, Math.round(rgb)));
    return '#' + ('000000' + n.toString(16)).slice(-6);
  }

  function makeNodeColor(rgb, alpha) {
    const r = isFiniteNum(rgb) ? Math.max(0, Math.min(0xffffff, Math.round(rgb))) : 0x999999;
    return { a: isFiniteNum(alpha) ? alpha : 1, rgb: r };
  }

  function isNodeColor(c) {
    return !!c && typeof c === 'object' && isFiniteNum(c.a) && isFiniteNum(c.rgb);
  }

  function sameNodeColor(a, b) {
    if (!a && !b) return true;
    if (!a || !b) return false;
    return a.a === b.a && a.rgb === b.rgb;
  }

  function normalizeNodeColor(c, fallback) {
    if (isNodeColor(c)) return makeNodeColor(c.rgb, c.a);
    if (isNodeColor(fallback)) return makeNodeColor(fallback.rgb, fallback.a);
    return makeNodeColor(GRAPH_DEFAULT_FILL.rgb, GRAPH_DEFAULT_FILL.a);
  }

  // 图谱节点比对键：统一斜杠、去 .md，标签/未解析节点（含 #）返回空串。
  function graphPathKey(p) {
    let s = normalizeVaultPath(p);
    if (!s) return '';
    if (s.indexOf('#') >= 0) return '';
    if (/\.md$/i.test(s)) s = s.slice(0, -3);
    if (!s) return '';
    return s;
  }

  function nodeGraphPathKeys(node) {
    const keys = [];
    if (!node) return keys;
    const cands = [];
    if (typeof node.path === 'string') cands.push(node.path);
    if (node.file && typeof node.file.path === 'string') cands.push(node.file.path);
    if (typeof node.id === 'string') cands.push(node.id);
    for (let i = 0; i < cands.length; i++) {
      const k = graphPathKey(cands[i]);
      if (k && keys.indexOf(k) < 0) keys.push(k);
    }
    return keys;
  }

  function collectOpenMarkdownPaths(workspace) {
    const out = [];
    const seen = Object.create(null);
    const addLeaf = (leaf) => {
      if (!leaf) return;
      const view = leaf.view;
      let viewType = '';
      try {
        viewType = view && typeof view.getViewType === 'function' ? view.getViewType() : view && view.viewType ? view.viewType : '';
      } catch (err) {
        viewType = '';
      }
      if (viewType && viewType !== 'markdown') return;
      const file = (view && view.file) || (view && view.state && view.state.file ? { path: view.state.file } : null);
      const p = file && typeof file.path === 'string' ? normalizeVaultPath(file.path) : '';
      if (!p || !/\.md$/i.test(p)) return;
      const key = graphPathKey(p);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(p);
    };
    let leaves = [];
    if (workspace && typeof workspace.getLeavesOfType === 'function') {
      try {
        leaves = workspace.getLeavesOfType('markdown') || [];
      } catch (err) {
        leaves = [];
      }
    }
    for (let i = 0; i < leaves.length; i++) addLeaf(leaves[i]);
    if (!leaves.length && workspace && typeof workspace.iterateAllLeaves === 'function') {
      try {
        workspace.iterateAllLeaves((leaf) => addLeaf(leaf));
      } catch (err) {
        /* ignore */
      }
    }
    out.sort();
    return out;
  }

  // 打开的 课程笔记/Pxx 或 课程视频/Pxx → 该课全部 kind=知识点 的 file；
  // 与直接打开的 KP 路径取并集，结果均为 graphPathKey 形式。
  function expandOpenHighlightKeys(openPaths, graphNodes) {
    const out = [];
    const seen = Object.create(null);
    const add = (k) => {
      if (k && !seen[k]) {
        seen[k] = true;
        out.push(k);
      }
    };
    const paths = Array.isArray(openPaths) ? openPaths : [];
    const lessons = Object.create(null);
    for (let i = 0; i < paths.length; i++) {
      add(graphPathKey(paths[i]));
      const lesson = lessonFromOpenPath(paths[i]);
      if (lesson) lessons[lesson] = true;
    }
    const lessonKeys = Object.keys(lessons);
    if (lessonKeys.length && Array.isArray(graphNodes)) {
      for (let i = 0; i < graphNodes.length; i++) {
        const node = graphNodes[i];
        if (!node || typeof node !== 'object') continue;
        if (node.kind !== '知识点') continue;
        const lesson = normalizeLesson(node.lesson);
        if (!lesson || !lessons[lesson]) continue;
        const file = typeof node.file === 'string' ? node.file : typeof node.path === 'string' ? node.path : '';
        add(graphPathKey(file));
      }
    }
    return out;
  }

  // 能力检测：Obsidian 无公开 Graph 节点着色 API，需探测内部 renderer 结构。
  function detectGraphRenderer(view) {
    if (!view || typeof view !== 'object') return { supported: false, reason: 'no-view', renderer: null };
    const renderer = view.renderer;
    if (!renderer || typeof renderer !== 'object') return { supported: false, reason: 'no-renderer', renderer: null };
    if (!Array.isArray(renderer.nodes)) return { supported: false, reason: 'renderer-shape', renderer: renderer };
    for (let i = 0; i < renderer.nodes.length; i++) {
      const node = renderer.nodes[i];
      if (!node) continue;
      if (typeof node !== 'object') return { supported: false, reason: 'node-shape', renderer: renderer };
      if (!('color' in node) && !Object.isExtensible(node)) return { supported: false, reason: 'node-shape', renderer: renderer };
      break;
    }
    return {
      supported: true,
      renderer: renderer,
      canRepaint: typeof renderer.changed === 'function',
      canSetData: typeof renderer.setData === 'function',
      hasFill: !!(renderer.colors && isNodeColor(renderer.colors.fill)),
      reason: ''
    };
  }

  // 计算本轮应写入的节点颜色；state 记录“被我们改过的节点 → 原色”（原色可为 undefined）。
  // 不直接改 node.color，由调用方按 ops 写入，便于测试。
  function planGraphHighlight(nodes, openPathKeys, state, highlightColor, defaultFill) {
    const highlight = normalizeNodeColor(highlightColor, makeNodeColor(hexToRgbInt(GRAPH_HIGHLIGHT_COLOR), 1));
    const fill = normalizeNodeColor(defaultFill, GRAPH_DEFAULT_FILL);
    const ops = [];
    const present = new Set();
    let highlighted = 0;
    let restored = 0;
    let needsRepaint = false;
    let openKeys = null;
    if (openPathKeys instanceof Set) openKeys = openPathKeys;
    else {
      openKeys = new Set();
      if (openPathKeys) {
        for (let i = 0; i < openPathKeys.length; i++) {
          const k = graphPathKey(openPathKeys[i]);
          if (k) openKeys.add(k);
        }
      }
    }
    if (!Array.isArray(nodes)) nodes = [];
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node || typeof node !== 'object') continue;
      present.add(node);
      const keys = nodeGraphPathKeys(node);
      let open = false;
      for (let k = 0; k < keys.length; k++) {
        if (openKeys.has(keys[k])) {
          open = true;
          break;
        }
      }
      if (open) {
        highlighted++;
        const wasTracked = state.has(node);
        if (!wasTracked) state.set(node, node.color);
        if (!sameNodeColor(node.color, highlight)) {
          ops.push({ node: node, color: makeNodeColor(highlight.rgb, highlight.a) });
          if (!wasTracked) needsRepaint = true;
        }
      } else if (state.has(node)) {
        const orig = state.get(node);
        state.delete(node);
        restored++;
        const target = isNodeColor(orig) ? makeNodeColor(orig.rgb, orig.a) : makeNodeColor(fill.rgb, fill.a);
        if (!sameNodeColor(node.color, target)) {
          ops.push({ node: node, color: target });
          needsRepaint = true;
        }
      }
    }
    for (const node of Array.from(state.keys())) {
      if (!present.has(node)) state.delete(node);
    }
    return { ops: ops, changed: ops.length > 0, needsRepaint: needsRepaint, highlighted: highlighted, restored: restored };
  }

  return {
    LOGICAL_WIDTH: LOGICAL_WIDTH,
    DEFAULT_EXTRA_HEIGHT: DEFAULT_EXTRA_HEIGHT,
    MAX_EXTRA_HEIGHT: MAX_EXTRA_HEIGHT,
    MIN_EXTRA_HEIGHT: MIN_EXTRA_HEIGHT,
    ANNOTATION_VERSION: ANNOTATION_VERSION,
    ANNOTATION_FOLDER: ANNOTATION_FOLDER,
    PEN_COLORS: PEN_COLORS,
    PEN_WIDTH: PEN_WIDTH,
    PEN_WIDTH_MIN: PEN_WIDTH_MIN,
    PEN_WIDTH_MAX: PEN_WIDTH_MAX,
    WIDTH_FACTOR_MIN: WIDTH_FACTOR_MIN,
    WIDTH_FACTOR_MAX: WIDTH_FACTOR_MAX,
    STROKE_TAPER: STROKE_TAPER,
    ERASE_TOLERANCE: ERASE_TOLERANCE,
    SAVE_DEBOUNCE_MS: SAVE_DEBOUNCE_MS,
    TOOL_SWIPE_THRESHOLD: TOOL_SWIPE_THRESHOLD,
    TOOL_SWIPE_RATIO: TOOL_SWIPE_RATIO,
    TOOL_SWIPE_COOLDOWN_MS: TOOL_SWIPE_COOLDOWN_MS,
    TOOL_TOUCH_DOUBLE_DELAY_MS: TOOL_TOUCH_DOUBLE_DELAY_MS,
    TOUCH_CLICK_RECORD_MS: TOUCH_CLICK_RECORD_MS,
    TOUCH_TAP_SLOP: TOUCH_TAP_SLOP,
    TOUCH_CLICK_GUARD_MS: TOUCH_CLICK_GUARD_MS,
    HW_SETTINGS_DEFAULTS: HW_SETTINGS_DEFAULTS,
    DEFAULT_IMAGE_HEIGHT: DEFAULT_IMAGE_HEIGHT,
    GRAPH_MIN_SCALE: GRAPH_MIN_SCALE,
    GRAPH_MAX_SCALE: GRAPH_MAX_SCALE,
    GRAPH_FIT_MIN: GRAPH_FIT_MIN,
    GRAPH_FIT_MAX: GRAPH_FIT_MAX,
    EDGE_WIDTH: EDGE_WIDTH,
    EDGE_TYPE_LABEL: EDGE_TYPE_LABEL,
    EDGE_TYPE_COLOR: EDGE_TYPE_COLOR,
    EDGE_DIRECTED: EDGE_DIRECTED,
    EDGE_TYPES: EDGE_TYPES,
    CHAPTER_COLORS: CHAPTER_COLORS,
    isFiniteNum: isFiniteNum,
    round2: round2,
    clampNum: clampNum,
    normalizeVaultPath: normalizeVaultPath,
    clampExtraHeight: clampExtraHeight,
    computeImageHeight: computeImageHeight,
    resizeExtraHeight: resizeExtraHeight,
    clientToLogical: clientToLogical,
    pointSegmentDistance: pointSegmentDistance,
    strokeHitTest: strokeHitTest,
    findStrokeIndexAt: findStrokeIndexAt,
    annotationPathForImage: annotationPathForImage,
    sanitizeColor: sanitizeColor,
    sanitizePenWidth: sanitizePenWidth,
    normalizeWidthFactor: normalizeWidthFactor,
    clampWidthFactor: clampWidthFactor,
    pressureWidthFactor: pressureWidthFactor,
    velocityWidthFactor: velocityWidthFactor,
    smoothAlpha: smoothAlpha,
    taperStrokePoints: taperStrokePoints,
    isToolSwipePointer: isToolSwipePointer,
    resolveToolSwipe: resolveToolSwipe,
    toolSwipeCooldownActive: toolSwipeCooldownActive,
    normalizeHwSettings: normalizeHwSettings,
    isToolTouchPointer: isToolTouchPointer,
    toolToggleNext: toolToggleNext,
    toolTouchWindowOpen: toolTouchWindowOpen,
    planToolButtonClick: planToolButtonClick,
    isToolTouchTap: isToolTouchTap,
    toolTouchClickGuardActive: toolTouchClickGuardActive,
    hwSettingDefinitions: hwSettingDefinitions,
    sanitizeStrokes: sanitizeStrokes,
    cloneStroke: cloneStroke,
    createEmptyAnnotation: createEmptyAnnotation,
    parseAnnotation: parseAnnotation,
    serializeAnnotation: serializeAnnotation,
    applyExtraHeight: applyExtraHeight,
    sanitizeImageCandidate: sanitizeImageCandidate,
    isAcceptedImagePath: isAcceptedImagePath,
    imageLinkCandidates: imageLinkCandidates,
    resolveImagePathDetailed: resolveImagePathDetailed,
    resolveImagePathFromImg: resolveImagePathFromImg,
    isCourseNotePath: isCourseNotePath,
    normalizeLesson: normalizeLesson,
    lessonFromSourcePath: lessonFromSourcePath,
    lessonFromOpenPath: lessonFromOpenPath,
    isOverviewPath: isOverviewPath,
    parseCodeBlockOptions: parseCodeBlockOptions,
    resolveGraphMode: resolveGraphMode,
    isKnowledgePointNode: isKnowledgePointNode,
    filterGraph: filterGraph,
    resolvePositions: resolvePositions,
    edgeWidth: edgeWidth,
    edgeColor: edgeColor,
    edgeLabel: edgeLabel,
    isDirectedEdge: isDirectedEdge,
    chapterColor: chapterColor,
    textDisplayWidth: textDisplayWidth,
    wrapLabel: wrapLabel,
    KNOWLEDGE_GRAPH_PATH: KNOWLEDGE_GRAPH_PATH,
    GRAPH_HIGHLIGHT_COLOR: GRAPH_HIGHLIGHT_COLOR,
    GRAPH_DEFAULT_FILL: GRAPH_DEFAULT_FILL,
    hexToRgbInt: hexToRgbInt,
    rgbIntToHex: rgbIntToHex,
    makeNodeColor: makeNodeColor,
    isNodeColor: isNodeColor,
    sameNodeColor: sameNodeColor,
    normalizeNodeColor: normalizeNodeColor,
    graphPathKey: graphPathKey,
    nodeGraphPathKeys: nodeGraphPathKeys,
    collectOpenMarkdownPaths: collectOpenMarkdownPaths,
    expandOpenHighlightKeys: expandOpenHighlightKeys,
    shouldProcessHandwriting: shouldProcessHandwriting,
    isInEditorContext: isInEditorContext,
    isHandwritingRenderContext: isHandwritingRenderContext,
    collectHandwritingImages: collectHandwritingImages,
    isHandwritingImageEligible: isHandwritingImageEligible,
    detectGraphRenderer: detectGraphRenderer,
    planGraphHighlight: planGraphHighlight
  };
})();

/* ============================================================================
 * Obsidian 基类与依赖（在 Node 测试环境里 require('obsidian') 失败 → 使用桩）
 * ========================================================================== */
function getObsidian() {
  try {
    if (typeof require === 'function') return require('obsidian');
  } catch (err) {
    /* 非 Obsidian 环境 */
  }
  return null;
}

const ObsidianNS = getObsidian();
const BasePlugin =
  (ObsidianNS && ObsidianNS.Plugin) ||
  class PluginStub {
    constructor(app, manifest) {
      this.app = app;
      this.manifest = manifest;
    }
    register() {}
    registerEvent() {}
    registerDomEvent() {}
    registerInterval() {}
    registerMarkdownPostProcessor() {}
    registerMarkdownCodeBlockProcessor() {}
    addCommand() {}
    addSettingTab() {}
    async loadData() {
      return null;
    }
    async saveData() {}
  };
const MarkdownRenderChild = (ObsidianNS && ObsidianNS.MarkdownRenderChild) || null;
const BaseSettingTab =
  (ObsidianNS && ObsidianNS.PluginSettingTab) ||
  class PluginSettingTabStub {
    constructor(app, plugin) {
      this.app = app;
      this.plugin = plugin;
      this.containerEl = null;
    }
    display() {}
    hide() {}
  };

/* ============================================================================
 * AnnotationStore：通过 vault API 读写 手写批注/<...>.json
 * ========================================================================== */
async function ensureAnnotationFolder(vault) {
  if (!vault) return null;
  let folder = null;
  try {
    folder = vault.getAbstractFileByPath(PURE.ANNOTATION_FOLDER);
  } catch (err) {
    folder = null;
  }
  if (folder) return folder;
  try {
    await vault.createFolder(PURE.ANNOTATION_FOLDER);
  } catch (err) {
    /* 并发时可能已被别的写入创建 */
  }
  try {
    folder = vault.getAbstractFileByPath(PURE.ANNOTATION_FOLDER);
  } catch (err) {
    folder = null;
  }
  return folder;
}

class AnnotationStore {
  constructor(app) {
    this.app = app;
    this.cache = new Map();
    this.pending = new Map();
    this.timers = new Map();
    this.chains = new Map();
    this.statusCbs = new Map();
  }

  _vault() {
    return this.app && this.app.vault ? this.app.vault : null;
  }

  getCached(imagePath) {
    return this.cache.has(imagePath) ? this.cache.get(imagePath) : null;
  }

  async load(imagePath) {
    if (this.cache.has(imagePath)) return this.cache.get(imagePath);
    const vault = this._vault();
    if (!vault) return null;
    const filePath = PURE.annotationPathForImage(imagePath);
    try {
      const file = vault.getAbstractFileByPath(filePath);
      if (!file) return null;
      const text = await vault.cachedRead(file);
      const ann = PURE.parseAnnotation(text);
      if (!ann) return null;
      ann.image = imagePath;
      this.cache.set(imagePath, ann);
      return ann;
    } catch (err) {
      return null;
    }
  }

  setStatusCallback(imagePath, cb) {
    if (typeof cb === 'function') this.statusCbs.set(imagePath, cb);
    else this.statusCbs.delete(imagePath);
  }

  clearStatusCallback(imagePath, cb) {
    if (!cb || this.statusCbs.get(imagePath) === cb) this.statusCbs.delete(imagePath);
  }

  _notify(imagePath, status) {
    const cb = this.statusCbs.get(imagePath);
    if (!cb) return;
    try {
      cb(status);
    } catch (err) {
      /* 状态回调异常不影响保存 */
    }
  }

  scheduleSave(imagePath, getData, statusCb) {
    let data = null;
    try {
      data = getData();
    } catch (err) {
      data = null;
    }
    if (data) this.cache.set(imagePath, data);
    this.pending.set(imagePath, getData);
    if (typeof statusCb === 'function') this.statusCbs.set(imagePath, statusCb);
    const oldTimer = this.timers.get(imagePath);
    if (oldTimer) clearTimeout(oldTimer);
    const timer = setTimeout(() => {
      this.timers.delete(imagePath);
      this.flush(imagePath);
    }, PURE.SAVE_DEBOUNCE_MS);
    this.timers.set(imagePath, timer);
    this._notify(imagePath, 'saving');
  }

  flush(imagePath) {
    const timer = this.timers.get(imagePath);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(imagePath);
    }
    const pending = this.pending.get(imagePath);
    if (!pending) {
      return this.chains.get(imagePath) || Promise.resolve();
    }
    this.pending.delete(imagePath);
    return this.enqueue(imagePath, async () => {
      let data = null;
      try {
        data = pending();
      } catch (err) {
        data = null;
      }
      if (!data) return;
      data.image = imagePath;
      this.cache.set(imagePath, data);
      try {
        await this._write(imagePath, data);
        this._notify(imagePath, 'saved');
      } catch (err) {
        this._notify(imagePath, 'error');
      }
    });
  }

  enqueue(imagePath, fn) {
    const prev = this.chains.get(imagePath) || Promise.resolve();
    const next = prev.catch(function () {}).then(fn);
    this.chains.set(imagePath, next);
    next.catch(function () {}).then(() => {
      if (this.chains.get(imagePath) === next) this.chains.delete(imagePath);
    });
    return next;
  }

  async _write(imagePath, data) {
    const vault = this._vault();
    if (!vault) throw new Error('vault unavailable');
    const text = PURE.serializeAnnotation(data);
    const filePath = PURE.annotationPathForImage(imagePath);
    await ensureAnnotationFolder(vault);
    let file = vault.getAbstractFileByPath(filePath);
    if (file && file.children !== undefined) {
      throw new Error('annotation path is a folder: ' + filePath);
    }
    if (!file) {
      try {
        await vault.create(filePath, text);
        return;
      } catch (err) {
        file = vault.getAbstractFileByPath(filePath);
        if (!file) throw err;
      }
    }
    await vault.modify(file, text);
  }

  async flushAll() {
    const keys = new Set();
    for (const k of this.pending.keys()) keys.add(k);
    for (const k of this.timers.keys()) keys.add(k);
    const list = Array.from(keys).map((k) => this.flush(k));
    return Promise.allSettled(list);
  }

  dispose() {
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }
}

/* ============================================================================
 * 手写批注组件（阅读模式）
 * ========================================================================== */
function svgEl(tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  if (attrs) {
    for (const k in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, k)) el.setAttribute(k, String(attrs[k]));
    }
  }
  return el;
}

function waitForImage(img, timeoutMs) {
  const FALLBACK = { w: 1920, h: 1080 };
  return new Promise(function (resolve) {
    if (!img) {
      resolve(FALLBACK);
      return;
    }
    if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      resolve({ w: img.naturalWidth, h: img.naturalHeight });
      return;
    }
    let done = false;
    const finish = function (w, h) {
      if (done) return;
      done = true;
      cleanup();
      if (w > 0 && h > 0) resolve({ w: w, h: h });
      else resolve(FALLBACK);
    };
    const onLoad = function () {
      finish(img.naturalWidth, img.naturalHeight);
    };
    const onError = function () {
      finish(0, 0);
    };
    const cleanup = function () {
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
      if (t) clearTimeout(t);
    };
    const t = setTimeout(function () {
      finish(img.naturalWidth, img.naturalHeight);
    }, timeoutMs || 4000);
    img.addEventListener('load', onLoad);
    img.addEventListener('error', onError);
  });
}

function resolveHwSettings(source) {
  try {
    if (source && typeof source.getHwSettings === 'function') return PURE.normalizeHwSettings(source.getHwSettings());
    if (source && source.hwSettings) return PURE.normalizeHwSettings(source.hwSettings);
  } catch (err) {
    /* 读取设置失败时退回默认值 */
  }
  return PURE.normalizeHwSettings(null);
}

class HandwritingComponent {
  constructor(plugin, img, imagePath, sourcePath) {
    this.plugin = plugin;
    this.store = plugin.store;
    this.img = img;
    this.imagePath = imagePath;
    this.sourcePath = sourcePath;
    this.imageHeight = PURE.DEFAULT_IMAGE_HEIGHT;
    this.extraHeight = PURE.DEFAULT_EXTRA_HEIGHT;
    this.strokes = [];
    this.history = [];
    this.tool = 'pen';
    this.color = 'black';
    this._hwSettings = resolveHwSettings(plugin);
    this.penWidth = this._hwSettings.defaultPenWidth;
    this.ready = false;
    this.destroyed = false;
    this.stageWidth = 0;
    this._activePointerId = null;
    this._currentStroke = null;
    this._smooth = null;
    this._erasing = false;
    this._pan = null;
    this._resizeState = null;
    this._toolSwipe = null;
    this._toolSwipeClickGuardAt = NaN;
    this._toolSwipeSwitchAt = NaN;
    this._toolSwipeWinBound = false;
    this._toolSwipeWinMove = null;
    this._toolSwipeWinUp = null;
    this._toolSwipeWinCancel = null;
    this._pendingToolClick = null;
    this._pendingToolClickTimer = 0;
    this._pendingToolClickSeq = 0;
    this._touchButtonDown = null;
    this._toolTouchClickGuard = null;
    this._raf = 0;
    this._resizeObs = null;
    this._status = 'saved';
    this._onWinResize = () => this._onResize();
    this._onWinScroll = null;
    this._onVis = () => {
      if (document.visibilityState === 'hidden') this._save(true);
    };

    this.el = document.createElement('div');
    this.el.className = 'sn-hw';
    this.el.setAttribute('data-sn-hw', '1');
    this.el.setAttribute('data-image', imagePath);
    this.el.setAttribute('contenteditable', 'false');
    this._buildDom();
  }

  _buildDom() {
    const el = this.el;

    const bar = document.createElement('div');
    bar.className = 'sn-hw-toolbar';

    const mkBtn = (cls, text, title, attrs) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sn-hw-btn ' + cls;
      b.textContent = text;
      b.title = title || text;
      if (attrs) {
        for (const k in attrs) {
          if (Object.prototype.hasOwnProperty.call(attrs, k)) b.setAttribute(k, attrs[k]);
        }
      }
      return b;
    };
    this.btnPen = mkBtn('sn-hw-tool', '✎ 画笔', '用笔书写', { 'data-tool': 'pen' });
    this.btnErase = mkBtn('sn-hw-tool sn-hw-icon', '⌫ 擦除', '整笔擦除：点按或划过笔迹删除整笔', { 'data-tool': 'erase' });
    bar.appendChild(this.btnPen);
    bar.appendChild(this.btnErase);

    const sep1 = document.createElement('span');
    sep1.className = 'sn-hw-sep';
    bar.appendChild(sep1);

    this.colorBtns = {};
    const colorDefs = [
      ['black', '●', '黑色笔'],
      ['red', '●', '红色笔'],
      ['blue', '●', '蓝色笔']
    ];
    for (const [key, glyph, title] of colorDefs) {
      const b = mkBtn('sn-hw-color', glyph, title, { 'data-color': key });
      b.style.setProperty('--sn-hw-color', PURE.PEN_COLORS[key]);
      b.setAttribute('aria-label', title);
      this.colorBtns[key] = b;
      bar.appendChild(b);
    }

    const widthWrap = document.createElement('label');
    widthWrap.className = 'sn-hw-width';
    widthWrap.title = '笔尖粗细（对之后新写的笔迹生效）';
    const widthLabel = document.createElement('span');
    widthLabel.className = 'sn-hw-width-label';
    widthLabel.textContent = '粗细';
    this.widthRange = document.createElement('input');
    this.widthRange.type = 'range';
    this.widthRange.className = 'sn-hw-width-range';
    this.widthRange.min = String(PURE.PEN_WIDTH_MIN);
    this.widthRange.max = String(PURE.PEN_WIDTH_MAX);
    this.widthRange.step = '1';
    this.widthRange.value = String(this.penWidth);
    this.widthRange.setAttribute('aria-label', '笔尖粗细');
    this.widthValue = document.createElement('span');
    this.widthValue.className = 'sn-hw-width-value';
    this.widthValue.setAttribute('data-role', 'width-value');
    this.widthValue.textContent = String(this.penWidth);
    widthWrap.appendChild(widthLabel);
    widthWrap.appendChild(this.widthRange);
    widthWrap.appendChild(this.widthValue);
    bar.appendChild(widthWrap);

    const sep2 = document.createElement('span');
    sep2.className = 'sn-hw-sep';
    bar.appendChild(sep2);

    this.btnUndo = mkBtn('sn-hw-action', '↶ 撤销', '撤销上一步（书写 / 擦除 / 清空）', { 'data-action': 'undo' });
    this.btnClear = mkBtn('sn-hw-action', '清空', '清空这张截图上的全部手写批注', { 'data-action': 'clear' });
    bar.appendChild(this.btnUndo);
    bar.appendChild(this.btnClear);

    this.statusEl = document.createElement('span');
    this.statusEl.className = 'sn-hw-status';
    this.statusEl.setAttribute('data-role', 'status');
    this.statusEl.textContent = '已保存';
    bar.appendChild(this.statusEl);

    const countEl = document.createElement('span');
    countEl.className = 'sn-hw-count';
    this.countEl = countEl;
    bar.appendChild(countEl);

    el.appendChild(bar);

    const stage = document.createElement('div');
    stage.className = 'sn-hw-stage';
    const imageHolder = document.createElement('div');
    imageHolder.className = 'sn-hw-image';
    const extraEl = document.createElement('div');
    extraEl.className = 'sn-hw-extra';
    const canvas = document.createElement('canvas');
    canvas.className = 'sn-hw-canvas';
    canvas.setAttribute('aria-label', '手写批注画布');
    // 画布自己接管手势：笔书写不滚动页面；手指滚动由 pointermove 模拟
    canvas.style.touchAction = 'none';
    stage.appendChild(imageHolder);
    stage.appendChild(extraEl);
    stage.appendChild(canvas);
    el.appendChild(stage);
    this.stageEl = stage;
    this.imageHolder = imageHolder;
    this.extraEl = extraEl;
    this.canvasEl = canvas;

    const resizer = document.createElement('div');
    resizer.className = 'sn-hw-resizer';
    resizer.setAttribute('role', 'separator');
    resizer.setAttribute('aria-orientation', 'horizontal');
    resizer.setAttribute('aria-label', '上下拖动调整底部书写区高度');
    resizer.setAttribute('tabindex', '0');
    resizer.title = '上下拖动调整底部书写区高度（键盘 ↑ ↓ 也可调）';
    const grip = document.createElement('span');
    grip.className = 'sn-hw-grip';
    const rlabel = document.createElement('span');
    rlabel.className = 'sn-hw-resizer-label';
    rlabel.textContent = '上下拖动 · 调整底部书写区';
    resizer.appendChild(grip);
    resizer.appendChild(rlabel);
    el.appendChild(resizer);
    this.resizerEl = resizer;

    const hint = document.createElement('div');
    hint.className = 'sn-hw-hint';
    hint.textContent = '用 Apple Pencil 或鼠标书写；手指滑动页面滚动。拖下方调节杆可加高书写区，笔迹保存在 手写批注/ 目录。';
    el.appendChild(hint);

    this._syncClearButtonVisibility();
    this._bindUi();
  }

  mount() {
    const anchor = this.img && this.img.closest ? this.img.closest('.internal-embed, .image-embed') || this.img : this.img;
    if (anchor && anchor.replaceWith) {
      anchor.replaceWith(this.el);
      this.imageHolder.appendChild(anchor);
    } else if (this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el.classList.toggle('sn-hw-pending', true);
    this._setActiveButtons();
  }

  async init() {
    const dims = await waitForImage(this.img, 4000);
    if (this.destroyed) return;
    const naturalHeight = PURE.computeImageHeight(dims.w, dims.h);
    let ann = null;
    try {
      ann = this.store ? await this.store.load(this.imagePath) : null;
    } catch (err) {
      ann = null;
    }
    if (this.destroyed) return;
    if (ann) {
      this.imageHeight = naturalHeight > 0 ? naturalHeight : ann.imageHeight;
      this.extraHeight = PURE.clampExtraHeight(ann.extraHeight);
      this.strokes = PURE.sanitizeStrokes(ann.strokes).map(PURE.cloneStroke);
      if (this.strokes.length) this.penWidth = PURE.sanitizePenWidth(ann.penWidth, this._hwSettings.defaultPenWidth);
      else this.penWidth = PURE.sanitizePenWidth(this._hwSettings.defaultPenWidth);
      this._setStatus('saved', true);
    } else {
      this.imageHeight = naturalHeight;
      this.extraHeight = PURE.DEFAULT_EXTRA_HEIGHT;
      this.penWidth = PURE.sanitizePenWidth(this._hwSettings.defaultPenWidth);
      this.strokes = [];
      this._setStatus('saved', true);
    }
    this._syncWidthUi();
    this.ready = true;
    this.el.classList.remove('sn-hw-pending');
    this._updateCount();
    this.updateLayout();
    this._attachObservers();
    if (this.store) this.store.setStatusCallback(this.imagePath, (st) => this._setStatus(st));
  }

  _attachObservers() {
    if (typeof ResizeObserver !== 'undefined' && this.stageEl) {
      this._resizeObs = new ResizeObserver(() => {
        this._onResize();
      });
      try {
        this._resizeObs.observe(this.stageEl);
      } catch (err) {
        /* ignore */
      }
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this._onWinResize);
      document.addEventListener('visibilitychange', this._onVis);
    }
  }

  _onResize() {
    if (this.destroyed || !this.ready) return;
    const w = this.stageEl ? this.stageEl.clientWidth : 0;
    if (w > 0) this.stageWidth = w;
    this._scheduleRender();
  }

  updateLayout() {
    if (this.destroyed) return;
    const w = this.stageEl ? this.stageEl.clientWidth : 0;
    if (w > 0) this.stageWidth = w;
    const extraPx = this.stageWidth > 0 ? (this.stageWidth * this.extraHeight) / PURE.LOGICAL_WIDTH : 0;
    if (this.extraEl) this.extraEl.style.height = Math.max(0, Math.round(extraPx)) + 'px';
    this._renderNow();
    this._updateResizerAria();
  }

  _updateResizerAria() {
    if (!this.resizerEl) return;
    this.resizerEl.setAttribute('aria-valuemin', String(PURE.MIN_EXTRA_HEIGHT));
    this.resizerEl.setAttribute('aria-valuemax', String(PURE.MAX_EXTRA_HEIGHT));
    this.resizerEl.setAttribute('aria-valuenow', String(this.extraHeight));
    this.resizerEl.setAttribute('aria-valuetext', '底部书写区 ' + Math.round(this.extraHeight / this.imageHeight * 100) + '%');
  }

  _scheduleRender() {
    if (this._raf) return;
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : function (fn) { return setTimeout(fn, 16); };
    this._raf = raf(() => {
      this._raf = 0;
      this._renderNow();
    });
  }

  _renderNow() {
    if (this.destroyed) return;
    const canvas = this.canvasEl;
    if (!canvas) return;
    const cssW = canvas.clientWidth || (this.stageEl ? this.stageEl.clientWidth : 0);
    const cssH = canvas.clientHeight || 0;
    const total = this.imageHeight + this.extraHeight;
    if (cssW <= 0 || cssH <= 0 || total <= 0) return;
    const dpr = Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    const bw = Math.max(1, Math.round(cssW * dpr));
    const bh = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, bw, bh);
    ctx.setTransform(bw / PURE.LOGICAL_WIDTH, 0, 0, bh / total, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < this.strokes.length; i++) this._drawStroke(ctx, this.strokes[i]);
    if (this._currentStroke) this._drawStroke(ctx, this._currentStroke);
  }

  _drawStroke(ctx, stroke) {
    if (!stroke || !Array.isArray(stroke.points) || !stroke.points.length) return;
    const color = PURE.PEN_COLORS[stroke.color] || stroke.color || '#111111';
    const width = PURE.isFiniteNum(Number(stroke.width)) ? Number(stroke.width) : PURE.PEN_WIDTH;
    const pts = stroke.points;
    const widthAt = (i) => {
      const p = pts[i];
      const raw = p && p.length > 2 ? p[2] : undefined;
      const f = Number(raw);
      return Math.max(0.5, width * (PURE.isFiniteNum(f) && f > 0 ? f : 1));
    };
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (pts.length === 1) {
      ctx.lineWidth = widthAt(0);
      ctx.beginPath();
      ctx.arc(pts[0][0], pts[0][1], widthAt(0) / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const segs = [];
    if (n === 2) {
      const m = mid(pts[0], pts[1]);
      segs.push({ from: pts[0], ctrl: pts[0], to: m, w: widthAt(0) });
      segs.push({ from: m, ctrl: pts[1], to: pts[1], w: widthAt(1) });
    } else {
      let prevMid = mid(pts[0], pts[1]);
      segs.push({ from: pts[0], ctrl: pts[0], to: prevMid, w: widthAt(0) });
      for (let i = 1; i < n - 1; i++) {
        const nextMid = mid(pts[i], pts[i + 1]);
        segs.push({ from: prevMid, ctrl: pts[i], to: nextMid, w: widthAt(i) });
        prevMid = nextMid;
      }
      segs.push({ from: prevMid, ctrl: pts[n - 1], to: pts[n - 1], w: widthAt(n - 1) });
    }
    const quantize = (w) => Math.max(0.5, Math.round(w * 4) / 4);
    let i = 0;
    while (i < segs.length) {
      const q = quantize(segs[i].w);
      ctx.lineWidth = q;
      ctx.beginPath();
      ctx.moveTo(segs[i].from[0], segs[i].from[1]);
      while (i < segs.length && quantize(segs[i].w) === q) {
        ctx.quadraticCurveTo(segs[i].ctrl[0], segs[i].ctrl[1], segs[i].to[0], segs[i].to[1]);
        i++;
      }
      ctx.stroke();
    }
  }

  _setActiveButtons() {
    if (!this.el) return;
    for (const b of this.el.querySelectorAll('.sn-hw-tool')) {
      const on = b.getAttribute('data-tool') === this.tool;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    for (const key in this.colorBtns) {
      const b = this.colorBtns[key];
      if (!b) continue;
      const on = this.tool === 'pen' && key === this.color;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    this.el.classList.toggle('sn-hw-erasing', this.tool === 'erase');
  }

  _setTool(tool) {
    this.tool = tool === 'erase' ? 'erase' : 'pen';
    this._setActiveButtons();
  }

  /* ---------- 手写设置实时应用：手指点击反复切换 / 清空按钮可见 ---------- */

  applyHwSettings(raw) {
    this._hwSettings = PURE.normalizeHwSettings(raw);
    this._syncClearButtonVisibility();
    this._cancelPendingToolClick();
    this._touchButtonDown = null;
    this._toolTouchClickGuard = null;
    this._syncEmptyBoardPenWidth();
  }

  _syncEmptyBoardPenWidth() {
    if (this.strokes.length || this._currentStroke || this._activePointerId !== null) return false;
    this.penWidth = PURE.sanitizePenWidth(this._hwSettings && this._hwSettings.defaultPenWidth);
    this._syncWidthUi();
    return true;
  }

  _syncClearButtonVisibility() {
    if (!this.btnClear) return;
    const show = !!this._hwSettings.showClearButton;
    this.btnClear.style.display = show ? '' : 'none';
    if (this.btnClear.classList) this.btnClear.classList.toggle('sn-hw-clear-hidden', !show);
  }

  _cancelPendingToolClick() {
    if (this._pendingToolClickTimer) {
      try {
        clearTimeout(this._pendingToolClickTimer);
      } catch (err) {
        /* ignore */
      }
      this._pendingToolClickTimer = 0;
    }
    this._pendingToolClick = null;
    this._pendingToolClickSeq++;
  }

  _isTouchToolClick(e, b) {
    const pt = e ? e.pointerType : undefined;
    if (pt === 'touch') return true;
    if (pt === 'mouse' || pt === 'pen') return false;
    const rec = this._touchButtonDown;
    if (!rec || !b || rec.button !== b) return false;
    const now = this._eventTime(e);
    if (!PURE.isFiniteNum(now) || !PURE.isFiniteNum(rec.at)) return false;
    const dt = now - rec.at;
    return dt >= 0 && dt <= PURE.TOUCH_CLICK_RECORD_MS;
  }

  _recordTouchButtonDown(e, b) {
    if (!e) return;
    const pt = e.pointerType;
    if (pt === 'touch') {
      this._toolTouchClickGuard = null;
      if (b === this.btnPen || b === this.btnErase) {
        this._touchButtonDown = {
          button: b,
          pointerId: e.pointerId,
          at: this._eventTime(e),
          startX: Number(e.clientX),
          startY: Number(e.clientY)
        };
      } else {
        this._touchButtonDown = null;
      }
      return;
    }
    if (pt === 'mouse' || pt === 'pen') {
      this._touchButtonDown = null;
      this._toolTouchClickGuard = null;
    }
  }

  _onToolPointerCancel(e) {
    if (!e) return;
    const rec = this._touchButtonDown;
    if (e.pointerType === 'touch' || (rec && e.pointerId === rec.pointerId)) {
      this._touchButtonDown = null;
      this._toolTouchClickGuard = null;
      this._cancelPendingToolClick();
    }
  }

  _applyToolClickPlan(move, now) {
    if (move.action === 'toggle') {
      this._cancelPendingToolClick();
      const next = PURE.toolToggleNext(this.tool);
      if (this.tool !== next) this._setTool(next);
    } else if (move.action === 'pending') {
      this._cancelPendingToolClick();
      const token = ++this._pendingToolClickSeq;
      this._pendingToolClick = { target: move.target, at: move.pending ? move.pending.at : now, token: token };
      this._pendingToolClickTimer = setTimeout(() => this._onPendingToolClickTimer(token), PURE.TOOL_TOUCH_DOUBLE_DELAY_MS);
    } else {
      this._cancelPendingToolClick();
      this._setTool(move.target);
    }
  }

  // 手指在「画笔 / 擦除」按钮上抬起：直接按可信的 pointerup 处理点击（不依赖合成 click 的 pointerType），
  // 位移超过 TOUCH_TAP_SLOP 视为滚动不触发；处理过后登记短时点击守卫，吞掉随后合成的 click。
  _onToolTouchUp(e) {
    if (!e || this.destroyed) return;
    if (!PURE.isToolTouchPointer(e.pointerType)) return;
    const rec = this._touchButtonDown;
    if (!rec) return;
    if (e.pointerId !== rec.pointerId) return;
    this._touchButtonDown = null;
    const upBtn = this._toolSwipeButtonFromEvent(e, e.target && e.target.closest ? e.target.closest('button') : null);
    if (upBtn && upBtn !== rec.button) return;
    const btn = upBtn || rec.button;
    if (btn !== this.btnPen && btn !== this.btnErase) return;
    if (!PURE.isToolTouchTap(rec, e.clientX, e.clientY)) return;
    const now = this._eventTime(e);
    const move = PURE.planToolButtonClick({
      settings: this._hwSettings,
      touch: true,
      target: btn.getAttribute('data-tool'),
      pending: this._pendingToolClick,
      now: now
    });
    if (move.action === 'select') return;
    this._toolTouchClickGuard = { button: btn, at: now };
    this._applyToolClickPlan(move, now);
  }

  // 合成 click 若命中刚在 pointerup 处理过的同一按钮且处于短时窗口内，就吞掉它，防止再切一次。
  _isToolTouchClickGuarded(e, b) {
    const guard = this._toolTouchClickGuard;
    if (!guard) return false;
    this._toolTouchClickGuard = null;
    return PURE.toolTouchClickGuardActive(guard, this._eventTime(e), b);
  }

  _handleToolButtonClick(e, b) {
    if (this.destroyed) return;
    const now = this._eventTime(e);
    const touch = this._isTouchToolClick(e, b);
    this._touchButtonDown = null;
    const move = PURE.planToolButtonClick({
      settings: this._hwSettings,
      touch: touch,
      target: b.getAttribute('data-tool'),
      pending: this._pendingToolClick,
      now: now
    });
    this._applyToolClickPlan(move, now);
  }

  _onPendingToolClickTimer(token) {
    if (this.destroyed) return;
    const pending = this._pendingToolClick;
    if (!pending || pending.token !== token) return;
    this._pendingToolClick = null;
    this._pendingToolClickTimer = 0;
    this._setTool(pending.target);
  }

  // 笔落在「画笔 / 擦除」按钮上后横向滑动切换工具；全程只跟踪同一 pointerId，
  // 不触碰画布，因此不会产生或擦除任何笔迹。
  _toolSwipeButtonFromEvent(e, buttonArg) {
    const t = e ? e.target : null;
    if (t === this.btnPen || t === this.btnErase) return t;
    if (buttonArg === this.btnPen || buttonArg === this.btnErase) return buttonArg;
    return null;
  }

  _bindToolSwipeWindow() {
    if (this._toolSwipeWinBound) return;
    if (typeof window === 'undefined' || !window || typeof window.addEventListener !== 'function') return;
    this._toolSwipeWinBound = true;
    this._toolSwipeWinMove = (e) => this._onToolSwipeMove(e);
    this._toolSwipeWinUp = (e) => this._onToolSwipeUp(e);
    this._toolSwipeWinCancel = (e) => this._onToolSwipeCancel(e);
    try {
      window.addEventListener('pointermove', this._toolSwipeWinMove, true);
      window.addEventListener('pointerup', this._toolSwipeWinUp, true);
      window.addEventListener('pointercancel', this._toolSwipeWinCancel, true);
    } catch (err) {
      /* ignore */
    }
  }

  _unbindToolSwipeWindow() {
    if (!this._toolSwipeWinBound) return;
    this._toolSwipeWinBound = false;
    if (typeof window !== 'undefined' && window && typeof window.removeEventListener === 'function') {
      try {
        window.removeEventListener('pointermove', this._toolSwipeWinMove, true);
        window.removeEventListener('pointerup', this._toolSwipeWinUp, true);
        window.removeEventListener('pointercancel', this._toolSwipeWinCancel, true);
      } catch (err) {
        /* ignore */
      }
    }
    this._toolSwipeWinMove = null;
    this._toolSwipeWinUp = null;
    this._toolSwipeWinCancel = null;
  }

  _onToolSwipeDown(e, buttonArg) {
    if (!e || this.destroyed) return;
    if (!PURE.isToolSwipePointer(e.pointerType)) return;
    const button = this._toolSwipeButtonFromEvent(e, buttonArg);
    if (!button) return;
    if (this._toolSwipe) return;
    const x = Number(e.clientX);
    const y = Number(e.clientY);
    if (!PURE.isFiniteNum(x) || !PURE.isFiniteNum(y)) return;
    this._toolSwipeClickGuardAt = NaN;
    this._toolSwipe = {
      pointerId: e.pointerId,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      button: button,
      hint: null
    };
    try {
      if (typeof button.setPointerCapture === 'function') button.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    if (this.el && this.el.classList) this.el.classList.add('sn-hw-swiping');
    this._bindToolSwipeWindow();
  }

  _updateToolSwipeHint(sw) {
    if (!sw) return;
    const target = PURE.resolveToolSwipe(sw.lastX - sw.startX, sw.lastY - sw.startY)
      ? (this.tool === 'erase' ? 'pen' : 'erase')
      : null;
    if (target === sw.hint) return;
    if (sw.hint) {
      const oldBtn = sw.hint === 'erase' ? this.btnErase : this.btnPen;
      if (oldBtn && oldBtn.classList) oldBtn.classList.remove('sn-hw-swipe-hint');
    }
    sw.hint = target;
    if (target) {
      const nextBtn = target === 'erase' ? this.btnErase : this.btnPen;
      if (nextBtn && nextBtn.classList) nextBtn.classList.add('sn-hw-swipe-hint');
    }
  }

  _onToolSwipeMove(e) {
    const sw = this._toolSwipe;
    if (!sw || !e || e.pointerId !== sw.pointerId) return;
    const x = Number(e.clientX);
    const y = Number(e.clientY);
    if (PURE.isFiniteNum(x)) sw.lastX = x;
    if (PURE.isFiniteNum(y)) sw.lastY = y;
    this._updateToolSwipeHint(sw);
  }

  _onToolSwipeUp(e) {
    const sw = this._toolSwipe;
    if (!sw || !e || e.pointerId !== sw.pointerId) return;
    const x = Number(e.clientX);
    const y = Number(e.clientY);
    if (PURE.isFiniteNum(x)) sw.lastX = x;
    if (PURE.isFiniteNum(y)) sw.lastY = y;
    this._finishToolSwipe(sw, true, e);
  }

  _onToolSwipeCancel(e) {
    const sw = this._toolSwipe;
    if (!sw || !e || e.pointerId !== sw.pointerId) return;
    this._finishToolSwipe(sw, false, e);
  }

  _teardownToolSwipe(sw) {
    this._toolSwipe = null;
    this._unbindToolSwipeWindow();
    if (this.el && this.el.classList) this.el.classList.remove('sn-hw-swiping');
    if (!sw) return;
    if (sw.hint) {
      const oldBtn = sw.hint === 'erase' ? this.btnErase : this.btnPen;
      if (oldBtn && oldBtn.classList) oldBtn.classList.remove('sn-hw-swipe-hint');
    }
    try {
      if (sw.button && typeof sw.button.releasePointerCapture === 'function') {
        sw.button.releasePointerCapture(sw.pointerId);
      }
    } catch (err) {
      /* ignore */
    }
  }

  _finishToolSwipe(sw, commit, e) {
    this._teardownToolSwipe(sw);
    if (!commit || !sw) return;
    const swiped = PURE.resolveToolSwipe(sw.lastX - sw.startX, sw.lastY - sw.startY);
    if (!swiped) return;
    this._cancelPendingToolClick();
    const now = this._eventTime(e);
    this._toolSwipeClickGuardAt = now;
    if (PURE.toolSwipeCooldownActive(now, this._toolSwipeSwitchAt)) return;
    this._toolSwipeSwitchAt = now;
    const next = this.tool === 'erase' ? 'pen' : 'erase';
    if (this.tool !== next) this._setTool(next);
  }

  _isToolSwipeClickGuarded(e) {
    return PURE.toolSwipeCooldownActive(this._eventTime(e), this._toolSwipeClickGuardAt);
  }

  _setColor(color) {
    if (!PURE.PEN_COLORS[color]) return;
    this._cancelPendingToolClick();
    this.color = color;
    this.tool = 'pen';
    this._setActiveButtons();
  }

  _syncWidthUi() {
    const v = String(this.penWidth);
    if (this.widthRange) this.widthRange.value = v;
    if (this.widthValue) this.widthValue.textContent = v;
  }

  _setStatus(status, silent) {
    this._status = status;
    if (!this.statusEl) return;
    const map = { saved: '已保存', saving: '保存中…', error: '保存失败' };
    this.statusEl.textContent = map[status] || '已保存';
    this.statusEl.setAttribute('data-state', status);
    this.statusEl.classList.toggle('is-error', status === 'error');
    if (!silent && status === 'saved') {
      this.statusEl.classList.remove('is-flash');
      /* 触发一次重绘以重启动画 */
      void this.statusEl.offsetWidth;
      this.statusEl.classList.add('is-flash');
    }
  }

  _updateCount() {
    if (!this.countEl) return;
    this.countEl.textContent = this.strokes.length ? this.strokes.length + ' 笔' : '';
  }

  _snapshot() {
    return {
      version: PURE.ANNOTATION_VERSION,
      image: this.imagePath,
      imageHeight: this.imageHeight,
      extraHeight: this.extraHeight,
      penWidth: this.penWidth,
      strokes: this.strokes.map(PURE.cloneStroke)
    };
  }

  _save(immediate) {
    if (!this.ready || !this.store) return;
    this.store.scheduleSave(this.imagePath, () => this._snapshot(), (st) => this._setStatus(st));
    if (immediate) {
      try {
        this.store.flush(this.imagePath);
      } catch (err) {
        /* ignore */
      }
    }
  }

  _logicalPoint(e) {
    const rect = this.canvasEl.getBoundingClientRect ? this.canvasEl.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    return PURE.clientToLogical(e.clientX, e.clientY, rect, this.imageHeight + this.extraHeight);
  }

  _eventTime(e) {
    const t = e ? Number(e.timeStamp) : NaN;
    if (PURE.isFiniteNum(t) && t > 0) return t;
    return Date.now();
  }

  _collectSamples(e) {
    if (e && typeof e.getCoalescedEvents === 'function') {
      let list = null;
      try {
        list = e.getCoalescedEvents();
      } catch (err) {
        list = null;
      }
      if (list && typeof list.length === 'number' && list.length > 0) {
        return Array.prototype.slice.call(list);
      }
    }
    return [e];
  }

  // 压力采集：sample 优先于父事件；0 / 0.5 视为无真实压力（鼠标、部分电容笔）。
  _readPressure(sample, parent) {
    const vals = [];
    if (sample && sample.pressure !== undefined) vals.push(sample.pressure);
    if (parent && parent.pressure !== undefined) vals.push(parent.pressure);
    let neutral = NaN;
    for (let i = 0; i < vals.length; i++) {
      const n = Number(vals[i]);
      if (!PURE.isFiniteNum(n) || n <= 0) continue;
      if (Math.abs(n - 0.5) > 0.001) return n;
      if (!PURE.isFiniteNum(neutral)) neutral = n;
    }
    return neutral;
  }

  _sampleWidthFactor(sm, sample, parent) {
    const pType = (sample && sample.pointerType) || (parent && parent.pointerType) || '';
    const raw = this._readPressure(sample, parent);
    const real = PURE.isFiniteNum(raw) && Math.abs(raw - 0.5) > 0.001;
    if (pType === 'pen' && sm) {
      if (real) sm.hasPressure = true;
      if (sm.hasPressure && PURE.isFiniteNum(raw)) return PURE.pressureWidthFactor(raw);
    }
    return PURE.velocityWidthFactor(sm ? sm.speed : 0);
  }

  _appendStrokeSample(stroke, sample, parent) {
    if (!sample) return false;
    const cx = Number(sample.clientX);
    const cy = Number(sample.clientY);
    if (!PURE.isFiniteNum(cx) || !PURE.isFiniteNum(cy)) return false;
    const pt = this._logicalPoint(sample);
    const t = this._eventTime(sample);
    let sm = this._smooth;
    if (!sm) {
      sm = { x: pt.x, y: pt.y, t: t, speed: 0, hasPressure: false };
      this._smooth = sm;
    }
    const dt = Math.max(0.5, t - sm.t);
    const alpha = PURE.smoothAlpha(dt);
    const nx = sm.x + (pt.x - sm.x) * alpha;
    const ny = sm.y + (pt.y - sm.y) * alpha;
    const dist = Math.sqrt((nx - sm.x) * (nx - sm.x) + (ny - sm.y) * (ny - sm.y));
    const inst = dist / dt;
    sm.speed = sm.speed > 0 ? sm.speed * 0.6 + inst * 0.4 : inst;
    sm.x = nx;
    sm.y = ny;
    sm.t = t;
    const last = stroke.points[stroke.points.length - 1];
    if (last && Math.abs(nx - last[0]) + Math.abs(ny - last[1]) < 0.8) return false;
    const wf = this._sampleWidthFactor(sm, sample, parent);
    stroke.points.push([PURE.round2(nx), PURE.round2(ny), wf]);
    return true;
  }

  _onPointerDown(e) {
    if (!this.ready || this.destroyed) return;
    if (e.pointerType === 'touch') {
      // 画布 touch-action:none 后浏览器不会自行滚动：手指拖动由这里接管并模拟滚动
      if (this._pan || this._activePointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this._pan = {
        pointerId: e.pointerId,
        lastY: Number(e.clientY) || 0,
        container: findScrollableContainer(this.el)
      };
      try {
        this.canvasEl.setPointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this._activePointerId !== null) return;
    e.preventDefault();
    e.stopPropagation();
    const pt = this._logicalPoint(e);
    if (this.tool === 'erase') {
      this._activePointerId = e.pointerId;
      this._smooth = null;
      this._erasing = true;
      try {
        this.canvasEl.setPointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      this._eraseAt(pt);
      return;
    }
    this._activePointerId = e.pointerId;
    this._smooth = { x: pt.x, y: pt.y, t: this._eventTime(e), speed: 0, hasPressure: false };
    const wf = this._sampleWidthFactor(this._smooth, e, null);
    this._currentStroke = { color: this.color, width: this.penWidth, points: [[pt.x, pt.y, wf]] };
    try {
      this.canvasEl.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    this._scheduleRender();
  }

  _onPointerMove(e) {
    if (this._pan && e.pointerId === this._pan.pointerId) {
      e.preventDefault();
      const y = Number(e.clientY);
      if (!Number.isFinite(y)) return;
      const dy = this._pan.lastY - y;
      this._pan.lastY = y;
      if (!this._pan.container) this._pan.container = findScrollableContainer(this.el);
      const container = this._pan.container;
      if (container && typeof container.scrollTop === 'number' && dy && !closestSafe(container, '.cm-editor, .markdown-source-view')) {
        container.scrollTop = Math.max(0, container.scrollTop + dy);
      }
      return;
    }
    if (this._activePointerId === null || e.pointerId !== this._activePointerId) return;
    if (e.pointerType === 'touch') return;
    e.preventDefault();
    const pt = this._logicalPoint(e);
    if (this._erasing) {
      this._eraseAt(pt);
      return;
    }
    const stroke = this._currentStroke;
    if (!stroke) return;
    const samples = this._collectSamples(e);
    let changed = false;
    for (let i = 0; i < samples.length; i++) {
      if (this._appendStrokeSample(stroke, samples[i], e)) changed = true;
    }
    if (changed) this._scheduleRender();
  }

  _onPointerUp(e) {
    if (this._pan && e.pointerId === this._pan.pointerId) {
      this._pan = null;
      try {
        this.canvasEl.releasePointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      return;
    }
    if (this._activePointerId === null || e.pointerId !== this._activePointerId) return;
    const sm = this._smooth;
    this._smooth = null;
    this._activePointerId = null;
    try {
      this.canvasEl.releasePointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    if (this._erasing) {
      this._erasing = false;
      let changed = false;
      while (this._eraseAt(this._logicalPoint(e))) changed = true;
      if (changed) this._save();
      return;
    }
    const stroke = this._currentStroke;
    this._currentStroke = null;
    if (!stroke) return;
    if (e.type === 'pointerup') {
      const cx = Number(e.clientX);
      const cy = Number(e.clientY);
      if (PURE.isFiniteNum(cx) && PURE.isFiniteNum(cy)) {
        const pt = this._logicalPoint(e);
        const last = stroke.points[stroke.points.length - 1];
        if (!last || Math.abs(pt.x - last[0]) + Math.abs(pt.y - last[1]) >= 0.8) {
          stroke.points.push([pt.x, pt.y, this._sampleWidthFactor(sm, e, null)]);
        }
      }
    }
    stroke.points = PURE.taperStrokePoints(stroke.points);
    this.strokes.push(stroke);
    this.history.push({ type: 'add', stroke: stroke });
    this._updateCount();
    this._save();
    this._scheduleRender();
  }

  _eraseAt(pt) {
    const idx = PURE.findStrokeIndexAt(this.strokes, pt, PURE.ERASE_TOLERANCE);
    if (idx < 0) return false;
    const removed = this.strokes.splice(idx, 1)[0];
    this.history.push({ type: 'erase', stroke: removed, index: idx });
    this._updateCount();
    this._syncEmptyBoardPenWidth();
    this._save();
    this._scheduleRender();
    return true;
  }

  _undo() {
    if (!this.history.length) return;
    const item = this.history.pop();
    if (item.type === 'add') {
      const idx = this.strokes.lastIndexOf(item.stroke);
      if (idx >= 0) this.strokes.splice(idx, 1);
    } else if (item.type === 'erase') {
      const idx = Math.max(0, Math.min(this.strokes.length, item.index));
      this.strokes.splice(idx, 0, item.stroke);
    } else if (item.type === 'clear') {
      this.strokes = item.strokes.map(PURE.cloneStroke);
    }
    this._updateCount();
    this._syncEmptyBoardPenWidth();
    this._save();
    this._scheduleRender();
  }

  _clear() {
    if (!this.strokes.length) return;
    let ok = true;
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      try {
        ok = window.confirm('确定清空这张截图上的全部手写批注吗？');
      } catch (err) {
        ok = true;
      }
    }
    if (!ok) return;
    this.history.push({ type: 'clear', strokes: this.strokes.map(PURE.cloneStroke) });
    this.strokes = [];
    this._updateCount();
    this._syncEmptyBoardPenWidth();
    this._save();
    this._scheduleRender();
  }

  _bindUi() {
    const stop = (e) => {
      if (!e) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const isControl = (t) => {
      return !!(t && t.closest && t.closest('button, .sn-hw-resizer, a, input, .sn-hw-width'));
    };
    const isCanvasTarget = (t) => {
      if (!t) return false;
      if (t === this.canvasEl) return true;
      return !!(t.closest && t.closest('.sn-hw-canvas'));
    };
    // 阻止 Obsidian 对嵌入图片的点击放大 / 双击 / 右键等默认行为。
    // pointerdown 必须放行画布：由画布自己的监听器接管书写 / 手指滚动（捕获阶段拦截会让事件到不了画布）。
    this.el.addEventListener('click', (e) => { if (!isControl(e.target)) stop(e); }, true);
    this.el.addEventListener('dblclick', (e) => { if (!isControl(e.target)) stop(e); }, true);
    this.el.addEventListener('mousedown', (e) => { if (!isControl(e.target)) stop(e); }, true);
    this.el.addEventListener('pointerdown', (e) => {
      if (!isControl(e.target) && !isCanvasTarget(e.target)) e.stopPropagation();
    }, true);

    this.el.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      if (b.hasAttribute('data-tool')) {
        if (this._isToolSwipeClickGuarded(e)) {
          this._touchButtonDown = null;
          this._cancelPendingToolClick();
          return;
        }
        if (this._isToolTouchClickGuarded(e, b)) {
          this._touchButtonDown = null;
          return;
        }
        this._handleToolButtonClick(e, b);
      } else if (b.hasAttribute('data-color')) {
        this._touchButtonDown = null;
        this._setColor(b.getAttribute('data-color'));
      } else if (b.getAttribute('data-action') === 'undo') {
        this._touchButtonDown = null;
        this._undo();
      } else if (b.getAttribute('data-action') === 'clear') {
        this._touchButtonDown = null;
        this._clear();
      }
    });
    this.el.addEventListener('pointerdown', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('button') : null;
      if (b) e.stopPropagation();
      this._recordTouchButtonDown(e, b);
      this._onToolSwipeDown(e, b);
    });
    this.el.addEventListener('pointermove', (e) => this._onToolSwipeMove(e));
    this.el.addEventListener('pointerup', (e) => {
      this._onToolSwipeUp(e);
      this._onToolTouchUp(e);
    });
    this.el.addEventListener('pointercancel', (e) => {
      this._onToolPointerCancel(e);
      this._onToolSwipeCancel(e);
    });
    this.el.addEventListener('lostpointercapture', (e) => this._onToolSwipeCancel(e));

    const applyWidth = (e) => {
      const src = e && e.target && e.target.value !== undefined ? e.target : this.widthRange;
      const next = PURE.sanitizePenWidth(src ? src.value : undefined, this.penWidth);
      if (next !== this.penWidth) {
        this.penWidth = next;
        this._syncWidthUi();
        this._save();
      } else {
        this._syncWidthUi();
      }
    };
    if (this.widthRange) {
      this.widthRange.addEventListener('input', applyWidth);
      this.widthRange.addEventListener('change', applyWidth);
      this.widthRange.addEventListener('pointerdown', (e) => { if (e && e.stopPropagation) e.stopPropagation(); });
    }

    const canvas = this.canvasEl;
    const active = { passive: false };
    canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e), active);
    canvas.addEventListener('pointermove', (e) => this._onPointerMove(e), active);
    canvas.addEventListener('pointerup', (e) => this._onPointerUp(e), active);
    canvas.addEventListener('pointercancel', (e) => this._onPointerUp(e), active);
    canvas.addEventListener('lostpointercapture', (e) => {
      if (this._pan && e.pointerId === this._pan.pointerId) this._pan = null;
      else if (this._activePointerId === e.pointerId) this._onPointerUp(e);
    }, active);
    canvas.addEventListener('touchmove', (e) => {
      if (e && e.cancelable) e.preventDefault();
    }, active);
    canvas.addEventListener('contextmenu', (e) => {
      if (this.tool === 'erase') e.preventDefault();
    });

    // 调节杆
    const res = this.resizerEl;
    res.addEventListener('pointerdown', (e) => {
      if (this._resizeState) return;
      e.preventDefault();
      e.stopPropagation();
      this._resizeState = {
        pointerId: e.pointerId,
        startY: e.clientY,
        startExtra: this.extraHeight,
        stageWidth: (this.stageEl && this.stageEl.clientWidth) || this.stageWidth || 1
      };
      try {
        res.setPointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      this.el.classList.add('sn-hw-resizing');
    });
    res.addEventListener('pointermove', (e) => {
      const st = this._resizeState;
      if (!st || e.pointerId !== st.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      const next = PURE.resizeExtraHeight(st.startExtra, e.clientY - st.startY, st.stageWidth);
      if (next !== this.extraHeight) {
        this.extraHeight = next;
        this.updateLayout();
      }
    });
    const endResize = (e) => {
      const st = this._resizeState;
      if (!st || e.pointerId !== st.pointerId) return;
      this._resizeState = null;
      this.el.classList.remove('sn-hw-resizing');
      try {
        res.releasePointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      this._save();
    };
    res.addEventListener('pointerup', endResize);
    res.addEventListener('pointercancel', endResize);
    res.addEventListener('lostpointercapture', (e) => {
      if (this._resizeState && e.pointerId === this._resizeState.pointerId) endResize(e);
    });
    res.addEventListener('keydown', (e) => {
      const step = 80;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const delta = e.key === 'ArrowUp' ? step : -step;
        const next = PURE.clampExtraHeight(this.extraHeight + delta);
        if (next !== this.extraHeight) {
          this.extraHeight = next;
          this.updateLayout();
          this._save();
        }
      }
    });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this._pan = null;
    this._activePointerId = null;
    this._currentStroke = null;
    this._smooth = null;
    this._toolSwipeClickGuardAt = NaN;
    this._toolSwipeSwitchAt = NaN;
    this._cancelPendingToolClick();
    this._touchButtonDown = null;
    this._toolTouchClickGuard = null;
    this._teardownToolSwipe(this._toolSwipe);
    if (this._raf) {
      const caf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout;
      try {
        caf(this._raf);
      } catch (err) {
        /* ignore */
      }
      this._raf = 0;
    }
    if (this._resizeObs) {
      try {
        this._resizeObs.disconnect();
      } catch (err) {
        /* ignore */
      }
      this._resizeObs = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this._onWinResize);
      document.removeEventListener('visibilitychange', this._onVis);
    }
    if (this.store) {
      try {
        this.store.flush(this.imagePath);
      } catch (err) {
        /* ignore */
      }
      this.store.clearStatusCallback(this.imagePath);
    }
    if (typeof this.onDestroyed === 'function') {
      try {
        this.onDestroyed(this);
      } catch (err) {
        /* ignore */
      }
    }
  }
}

/* ============================================================================
 * study-graph 渲染器
 * ========================================================================== */
let GRAPH_UID = 0;

function round2(v) {
  return Math.round(v * 100) / 100;
}

function rectExitPoint(rect, towardX, towardY, pad) {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const dx = towardX - cx;
  const dy = towardY - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const p = pad === undefined ? 4 : pad;
  const tx = dx === 0 ? Infinity : (rect.width / 2 + p) / Math.abs(dx);
  const ty = dy === 0 ? Infinity : (rect.height / 2 + p) / Math.abs(dy);
  const t = Math.min(1, Math.min(tx, ty));
  return { x: cx + dx * t, y: cy + dy * t };
}

// 找到元素所在的可滚动阅读容器：优先已可滚动的祖先，其次首个 overflow-y 为 auto/scroll 的祖先，
// 最后兜底文档滚动元素。手写画布 touch-action:none 后，手指拖动靠滚动这个容器来模拟页面滚动。
function findScrollableContainer(el, docOverride) {
  const doc = docOverride || (typeof document !== 'undefined' ? document : null);
  const body = doc ? doc.body : null;
  let node = el && el.parentElement ? el.parentElement : null;
  let overflowCandidate = null;
  while (node && node !== body) {
    let overflowY = '';
    try {
      const win = (node.ownerDocument && node.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
      const view = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(node) : null;
      overflowY = view && view.overflowY ? view.overflowY : '';
    } catch (err) {
      overflowY = '';
    }
    if (!overflowY && node.style && node.style.overflowY) overflowY = node.style.overflowY;
    overflowY = String(overflowY || '').toLowerCase();
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
      if (!overflowCandidate) overflowCandidate = node;
      if (typeof node.scrollHeight === 'number' && typeof node.clientHeight === 'number' && node.scrollHeight > node.clientHeight + 1) {
        return node;
      }
    }
    node = node.parentElement || null;
  }
  if (overflowCandidate) return overflowCandidate;
  if (doc) return doc.scrollingElement || doc.documentElement || doc.body || null;
  return null;
}

class GraphRenderer {
  constructor(plugin, root, ctx, opts) {
    this.plugin = plugin;
    this.root = root;
    this.ctx = ctx || {};
    this.graph = opts.graph;
    this.mode = opts.mode;
    this.visible = opts.visible;
    this.options = opts.options || {};
    this.posById = new Map();
    const positions = opts.positions || [];
    for (let i = 0; i < positions.length; i++) this.posById.set(positions[i].id, positions[i]);
    this.nodeById = new Map();
    for (const n of this.visible.nodes) this.nodeById.set(n.id, n);
    this.uid = 'sn-g' + ++GRAPH_UID;
    this.W = 680;
    this.H = 560;
    this.k = 1;
    this.tx = 0;
    this.ty = 0;
    this.userMoved = false;
    this.destroyed = false;
    this.pointers = new Map();
    this.pinch = null;
    this.down = null;
    this.pinnedInfo = '';
    this.infoEl = null;
    this.zoomLabel = null;
    this.svg = null;
    this.viewport = null;
    this.wrapEl = null;
    this._ro = null;
    this._onWinResize = () => this.resize(false);
  }

  _titleText() {
    if (this.mode.mode === 'lesson') {
      let lessonTitle = '';
      for (const n of this.visible.nodes) {
        if (n.lesson_title) {
          lessonTitle = n.lesson_title;
          break;
        }
      }
      const lid = this.mode.lesson || '';
      return '本课知识图谱 · ' + (lessonTitle ? lid + ' ' + lessonTitle : lid);
    }
    return '知识图谱总览 · ' + this.visible.nodes.length + ' 个关键知识点';
  }

  _subText() {
    const counts = {};
    for (const e of this.visible.edges) counts[e.type] = (counts[e.type] || 0) + 1;
    const parts = [];
    for (const t of PURE.EDGE_TYPES) {
      if (counts[t]) parts.push(PURE.edgeLabel(t) + ' ' + counts[t]);
    }
    let s = this.visible.nodes.length + ' 个知识点 · ' + this.visible.edges.length + ' 条关系';
    if (parts.length) s += '（' + parts.join(' · ') + '）';
    return s;
  }

  build() {
    this.root.textContent = '';
    this.root.classList.add('sn-graph');

    const header = document.createElement('div');
    header.className = 'sn-graph-header';
    const titleEl = document.createElement('div');
    titleEl.className = 'sn-graph-title';
    titleEl.textContent = this._titleText();
    const subEl = document.createElement('div');
    subEl.className = 'sn-graph-sub';
    subEl.textContent = this._subText();
    header.appendChild(titleEl);
    header.appendChild(subEl);
    this.root.appendChild(header);

    const controls = document.createElement('div');
    controls.className = 'sn-graph-controls';
    const mkBtn = (act, label, tip) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sn-graph-btn';
      b.setAttribute('data-act', act);
      b.textContent = label;
      b.title = tip;
      return b;
    };
    this.btnIn = mkBtn('zoom-in', '＋', '放大');
    this.btnOut = mkBtn('zoom-out', '－', '缩小');
    this.btnReset = mkBtn('reset', '复位', '回到初始视图');
    this.zoomLabel = document.createElement('span');
    this.zoomLabel.className = 'sn-graph-zoomlabel';
    this.zoomLabel.textContent = '100%';
    controls.appendChild(this.btnIn);
    controls.appendChild(this.btnOut);
    controls.appendChild(this.btnReset);
    controls.appendChild(this.zoomLabel);
    controls.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!b) return;
      const act = b.getAttribute('data-act');
      if (act === 'zoom-in') this.zoomBy(1.25);
      else if (act === 'zoom-out') this.zoomBy(0.8);
      else if (act === 'reset') this.resetView();
    });
    this.root.appendChild(controls);

    const legend = document.createElement('div');
    legend.className = 'sn-graph-legend';
    const legParts = [];
    for (const t of PURE.EDGE_TYPES) {
      const color = PURE.edgeColor(t);
      const w = Math.max(1.2, PURE.edgeWidth(t) * 0.9);
      const arrow = PURE.isDirectedEdge(t) ? '→' : '↔';
      legParts.push(
        '<span class="sn-g-leg"><svg width="34" height="10" viewBox="0 0 34 10" aria-hidden="true"><line x1="2" y1="5" x2="32" y2="5" stroke="' +
          color +
          '" stroke-width="' +
          w +
          '" stroke-linecap="round"/></svg>' +
          PURE.edgeLabel(t) +
          ' ' +
          arrow +
          '</span>'
      );
    }
    legParts.push('<span class="sn-g-leg sn-g-leg-note">线宽 3/2/1（前置·应用 / 顺承·易混淆 / 关联） · → 单向，↔ 双向 · 点击节点打开笔记 · 点连线看关系原因</span>');
    legend.innerHTML = legParts.join('');
    this.root.appendChild(legend);

    this.wrapEl = document.createElement('div');
    this.wrapEl.className = 'sn-graph-wrap';
    this.root.appendChild(this.wrapEl);

    this.infoEl = document.createElement('div');
    this.infoEl.className = 'sn-graph-info';
    this.hintText =
      this.mode.mode === 'lesson'
        ? '提示：点击节点打开对应知识点笔记；拖动空白处平移；双指捏合或滚轮缩放；点「复位」回到初始视图。'
        : '提示：本图显示 ' +
          this.visible.nodes.length +
          ' 个关键知识点；点击节点打开对应笔记；拖动空白处平移；双指捏合或滚轮缩放；点连线查看关系原因。';
    this.infoEl.textContent = this.hintText;
    this.root.appendChild(this.infoEl);

    this._buildSvg();
    this.resetView();
    this._attachObservers();
  }

  _computeHeight() {
    const optH = Number(this.options.height);
    let h = PURE.isFiniteNum(optH) && optH >= 240 ? optH : 560;
    if (typeof window !== 'undefined' && window.innerHeight) {
      h = Math.min(h, Math.max(320, Math.round(window.innerHeight * 0.72)));
    }
    return Math.max(280, Math.round(h));
  }

  _buildSvg() {
    const NS = 'http://www.w3.org/2000/svg';
    const measured = this.wrapEl.clientWidth;
    this.W = Math.max(260, Math.round(measured || 680));
    this.H = this._computeHeight();
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'sn-graph-svg');
    svg.setAttribute('viewBox', '0 0 ' + this.W + ' ' + this.H);
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', String(this.H));
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', this._titleText());
    this.svg = svg;

    const defs = document.createElementNS(NS, 'defs');
    for (const t of PURE.EDGE_TYPES) {
      const color = PURE.edgeColor(t);
      const mk = (suffix, d, refX) => {
        const m = document.createElementNS(NS, 'marker');
        m.setAttribute('id', this.uid + '-' + suffix + '-' + t);
        m.setAttribute('viewBox', '0 0 12 10');
        m.setAttribute('markerWidth', '11');
        m.setAttribute('markerHeight', '9');
        m.setAttribute('refX', String(refX));
        m.setAttribute('refY', '5');
        m.setAttribute('orient', 'auto');
        m.setAttribute('markerUnits', 'userSpaceOnUse');
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d);
        p.setAttribute('fill', color);
        m.appendChild(p);
        defs.appendChild(m);
      };
      mk('end', 'M0,0 L12,5 L0,10 z', 11);
      mk('start', 'M12,0 L0,5 L12,10 z', 1);
    }
    svg.appendChild(defs);

    const viewport = document.createElementNS(NS, 'g');
    viewport.setAttribute('class', 'sn-g-viewport');
    svg.appendChild(viewport);
    this.viewport = viewport;

    const edgeLayer = document.createElementNS(NS, 'g');
    edgeLayer.setAttribute('class', 'sn-g-edges');
    viewport.appendChild(edgeLayer);

    const nodeLayer = document.createElementNS(NS, 'g');
    nodeLayer.setAttribute('class', 'sn-g-nodes');
    viewport.appendChild(nodeLayer);

    this._buildEdges(edgeLayer);
    this._buildNodes(nodeLayer);

    this.wrapEl.appendChild(svg);

    svg.addEventListener('pointerdown', (e) => this._onDown(e));
    svg.addEventListener('pointermove', (e) => this._onMove(e));
    svg.addEventListener('pointerup', (e) => this._onUp(e, false));
    svg.addEventListener('pointercancel', (e) => this._onUp(e, true));
    svg.addEventListener('wheel', (e) => this._onWheel(e), { passive: false });
    svg.addEventListener('pointerleave', () => {
      if (!this.pinnedInfo) this._setInfo(this.hintText);
    });
    svg.addEventListener('pointerover', (e) => {
      const g = e.target && e.target.closest ? e.target.closest('[data-edge-idx]') : null;
      if (g) {
        const idx = parseInt(g.getAttribute('data-edge-idx'), 10);
        this._setInfo(this._edgeInfo(idx));
      }
    });
    svg.addEventListener('pointerout', (e) => {
      const g = e.target && e.target.closest ? e.target.closest('[data-edge-idx]') : null;
      if (!g) return;
      const to = e.relatedTarget;
      if (to && to.closest && to.closest('[data-edge-idx]') === g) return;
      this._setInfo(this.pinnedInfo || this.hintText);
    });
  }

  _buildEdges(layer) {
    const NS = 'http://www.w3.org/2000/svg';
    const edges = this.visible.edges || [];
    const pairGroups = new Map();
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (!e) continue;
      const key = [e.source, e.target].sort().join('|');
      if (!pairGroups.has(key)) pairGroups.set(key, []);
      pairGroups.get(key).push(i);
    }
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (!e) continue;
      const src = this.posById.get(e.source);
      const dst = this.posById.get(e.target);
      if (!src || !dst) continue;
      const scx = src.x + src.width / 2;
      const scy = src.y + src.height / 2;
      const dcx = dst.x + dst.width / 2;
      const dcy = dst.y + dst.height / 2;
      let p1 = rectExitPoint(src, dcx, dcy, 4);
      let p2 = rectExitPoint(dst, scx, scy, 4);
      const key = [e.source, e.target].sort().join('|');
      const grp = pairGroups.get(key) || [];
      let off = 0;
      if (grp.length > 1) {
        const gi = grp.indexOf(i);
        off = (gi - (grp.length - 1) / 2) * 16;
      }
      if (off) {
        const vx = p2.x - p1.x;
        const vy = p2.y - p1.y;
        const len = Math.hypot(vx, vy) || 1;
        const nx = -vy / len;
        const ny = vx / len;
        p1 = { x: p1.x + nx * off, y: p1.y + ny * off };
        p2 = { x: p2.x + nx * off, y: p2.y + ny * off };
      }
      const type = e.type;
      const color = PURE.edgeColor(type);
      const directed = PURE.isDirectedEdge(type);

      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'sn-g-edge sn-g-edge-' + String(type || 'unknown'));
      g.setAttribute('data-edge-idx', String(i));
      g.setAttribute('data-edge-type', String(type || ''));

      const line = document.createElementNS(NS, 'line');
      line.setAttribute('class', 'sn-g-edge-line');
      line.setAttribute('x1', String(round2(p1.x)));
      line.setAttribute('y1', String(round2(p1.y)));
      line.setAttribute('x2', String(round2(p2.x)));
      line.setAttribute('y2', String(round2(p2.y)));
      line.setAttribute('stroke', color);
      line.setAttribute('stroke-width', String(PURE.edgeWidth(type)));
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      line.setAttribute('pointer-events', 'none');
      if (directed) {
        line.setAttribute('marker-end', 'url(#' + this.uid + '-end-' + type + ')');
      } else {
        line.setAttribute('marker-start', 'url(#' + this.uid + '-start-' + type + ')');
        line.setAttribute('marker-end', 'url(#' + this.uid + '-end-' + type + ')');
      }

      const hit = document.createElementNS(NS, 'line');
      hit.setAttribute('class', 'sn-g-edge-hit');
      hit.setAttribute('x1', String(round2(p1.x)));
      hit.setAttribute('y1', String(round2(p1.y)));
      hit.setAttribute('x2', String(round2(p2.x)));
      hit.setAttribute('y2', String(round2(p2.y)));
      hit.setAttribute('stroke', 'transparent');
      hit.setAttribute('stroke-width', '18');
      hit.setAttribute('stroke-linecap', 'round');
      hit.setAttribute('fill', 'none');
      hit.setAttribute('vector-effect', 'non-scaling-stroke');
      hit.style.pointerEvents = 'stroke';

      const t = document.createElementNS(NS, 'title');
      t.textContent = this._edgeInfo(i);

      g.appendChild(line);
      g.appendChild(hit);
      g.appendChild(t);
      layer.appendChild(g);
    }
  }

  _buildNodes(layer) {
    const NS = 'http://www.w3.org/2000/svg';
    for (const n of this.visible.nodes) {
      const p = this.posById.get(n.id);
      if (!p) continue;
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'sn-g-node sn-g-node-ch' + String(n.chapter || ''));
      g.setAttribute('data-node-id', String(n.id));
      g.setAttribute('data-file', PURE.normalizeVaultPath(n.file || ''));
      g.setAttribute('transform', 'translate(' + round2(p.x) + ',' + round2(p.y) + ')');

      const cc = PURE.chapterColor(n.chapter);
      const rect = document.createElementNS(NS, 'rect');
      rect.setAttribute('x', '0');
      rect.setAttribute('y', '0');
      rect.setAttribute('width', String(p.width));
      rect.setAttribute('height', String(p.height));
      rect.setAttribute('rx', '12');
      rect.setAttribute('ry', '12');
      rect.setAttribute('fill', cc.fill);
      rect.setAttribute('stroke', cc.stroke);
      rect.setAttribute('stroke-width', '2');
      rect.setAttribute('vector-effect', 'non-scaling-stroke');
      g.appendChild(rect);

      const kp = document.createElementNS(NS, 'text');
      kp.setAttribute('class', 'sn-g-node-kp');
      kp.setAttribute('x', '10');
      kp.setAttribute('y', '18');
      kp.setAttribute('font-size', '11');
      kp.setAttribute('fill', '#475569');
      kp.setAttribute('pointer-events', 'none');
      kp.textContent = n.kp_id || '';
      g.appendChild(kp);

      const fontSize = p.width >= 340 ? 15 : 14;
      const lines = PURE.wrapLabel(n.title || n.kp_id || '', p.width - 20, p.height - 22, fontSize);
      const lineH = Math.round(fontSize * 1.28);
      const blockH = lines.length * lineH;
      const top = 20 + Math.max(0, (p.height - 20 - blockH) / 2);
      const tl = document.createElementNS(NS, 'text');
      tl.setAttribute('class', 'sn-g-node-title');
      tl.setAttribute('x', String(round2(p.width / 2)));
      tl.setAttribute('text-anchor', 'middle');
      tl.setAttribute('font-size', String(fontSize));
      tl.setAttribute('fill', '#0f172a');
      tl.setAttribute('pointer-events', 'none');
      for (let i = 0; i < lines.length; i++) {
        const ts = document.createElementNS(NS, 'tspan');
        ts.setAttribute('x', String(round2(p.width / 2)));
        ts.setAttribute('y', String(round2(top + lineH * i + fontSize)));
        ts.textContent = lines[i];
        tl.appendChild(ts);
      }
      g.appendChild(tl);

      const t = document.createElementNS(NS, 'title');
      t.textContent = (n.kp_id ? n.kp_id + ' ' : '') + (n.title || '');
      g.appendChild(t);
      layer.appendChild(g);
    }
  }

  _edgeInfo(idx) {
    const e = this.visible.edges[idx];
    if (!e) return this.hintText;
    const src = this.nodeById.get(e.source);
    const dst = this.nodeById.get(e.target);
    const sn = src ? ((src.kp_id ? src.kp_id + ' ' : '') + (src.title || '')).trim() : e.source;
    const dn = dst ? ((dst.kp_id ? dst.kp_id + ' ' : '') + (dst.title || '')).trim() : e.target;
    const arrow = PURE.isDirectedEdge(e.type) ? '→' : '↔';
    return PURE.edgeLabel(e.type) + '：' + sn + ' ' + arrow + ' ' + dn + (e.reason ? ' —— ' + e.reason : '');
  }

  _setInfo(text) {
    if (this.infoEl) this.infoEl.textContent = text || this.hintText;
    if (this.infoEl) this.infoEl.classList.toggle('is-detail', !!text && text !== this.hintText);
  }

  _bbox() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of this.posById.values()) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x + p.width > maxX) maxX = p.x + p.width;
      if (p.y + p.height > maxY) maxY = p.y + p.height;
    }
    if (!isFinite(minX) || !isFinite(minY) || maxX <= minX || maxY <= minY) {
      return { x: 0, y: 0, width: 1000, height: 600 };
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  _applyTransform() {
    if (!this.viewport) return;
    this.viewport.setAttribute('transform', 'translate(' + round2(this.tx) + ',' + round2(this.ty) + ') scale(' + round2(this.k) + ')');
    if (this.zoomLabel) this.zoomLabel.textContent = Math.round(this.k * 100) + '%';
  }

  resetView() {
    if (!this.svg) return;
    const b = this._bbox();
    const pad = 50;
    let k = Math.min(this.W / (b.width + pad * 2), this.H / (b.height + pad * 2));
    k = Math.max(PURE.GRAPH_FIT_MIN, Math.min(PURE.GRAPH_FIT_MAX, k));
    this.k = k;
    this.tx = (this.W - b.width * k) / 2 - b.x * k;
    this.ty = (this.H - b.height * k) / 2 - b.y * k;
    this.userMoved = false;
    this._applyTransform();
  }

  zoomBy(factor, anchorSx, anchorSy) {
    if (!this.svg) return;
    const sx = PURE.isFiniteNum(anchorSx) ? anchorSx : this.W / 2;
    const sy = PURE.isFiniteNum(anchorSy) ? anchorSy : this.H / 2;
    const k = Math.max(PURE.GRAPH_MIN_SCALE, Math.min(PURE.GRAPH_MAX_SCALE, this.k * factor));
    if (!isFinite(k) || k === this.k) return;
    const wx = (sx - this.tx) / this.k;
    const wy = (sy - this.ty) / this.k;
    this.k = k;
    this.tx = sx - wx * k;
    this.ty = sy - wy * k;
    this.userMoved = true;
    this._applyTransform();
  }

  _clientToSvg(clientX, clientY) {
    const rect = this.svg.getBoundingClientRect ? this.svg.getBoundingClientRect() : { left: 0, top: 0, width: this.W, height: this.H };
    const rw = rect.width || this.W;
    const rh = rect.height || this.H;
    return {
      x: ((clientX - rect.left) * this.W) / rw,
      y: ((clientY - rect.top) * this.H) / rh
    };
  }

  _onDown(e) {
    if (this.destroyed) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      this.svg.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    if (this.pointers.size === 1) {
      const target = e.target;
      const nodeEl = target && target.closest ? target.closest('[data-node-id]') : null;
      const edgeEl = target && target.closest ? target.closest('[data-edge-idx]') : null;
      this.down = {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false,
        nodeEl: nodeEl,
        edgeEl: edgeEl
      };
    } else if (this.pointers.size === 2) {
      this.down = null;
      this._startPinch();
    }
    if (e.cancelable) e.preventDefault();
  }

  _onMove(e) {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    prev.x = e.clientX;
    prev.y = e.clientY;
    if (this.pointers.size >= 2 && this.pinch) {
      this._updatePinch();
      return;
    }
    const d = this.down;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.lastX;
    const dy = e.clientY - d.lastY;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) {
        d.moved = true;
        this.svg.classList.add('is-panning');
      }
    }
    if (d.moved) {
      this.tx += dx;
      this.ty += dy;
      this.userMoved = true;
      this._applyTransform();
    }
  }

  _startPinch() {
    const ids = Array.from(this.pointers.keys());
    if (ids.length < 2) return;
    const a = this.pointers.get(ids[0]);
    const b = this.pointers.get(ids[1]);
    const mid = this._clientToSvg((a.x + b.x) / 2, (a.y + b.y) / 2);
    this.pinch = {
      dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      mid: mid,
      k: this.k,
      tx: this.tx,
      ty: this.ty
    };
  }

  _updatePinch() {
    const p = this.pinch;
    if (!p) return;
    const ids = Array.from(this.pointers.keys());
    if (ids.length < 2) return;
    const a = this.pointers.get(ids[0]);
    const b = this.pointers.get(ids[1]);
    const mid = this._clientToSvg((a.x + b.x) / 2, (a.y + b.y) / 2);
    const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    let k = p.k * (dist / p.dist);
    k = Math.max(PURE.GRAPH_MIN_SCALE, Math.min(PURE.GRAPH_MAX_SCALE, k));
    const wx = (p.mid.x - p.tx) / p.k;
    const wy = (p.mid.y - p.ty) / p.k;
    this.k = k;
    this.tx = mid.x - wx * k;
    this.ty = mid.y - wy * k;
    this.userMoved = true;
    this._applyTransform();
  }

  _onUp(e, cancelled) {
    const had = this.pointers.has(e.pointerId);
    this.pointers.delete(e.pointerId);
    try {
      this.svg.releasePointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    if (this.pointers.size < 2) this.pinch = null;
    const d = this.down;
    if (d && d.pointerId === e.pointerId) {
      this.down = null;
      this.svg.classList.remove('is-panning');
      if (had && !cancelled && !d.moved) {
        if (d.nodeEl) {
          const file = d.nodeEl.getAttribute('data-file');
          this._openNode(file, !!(e.ctrlKey || e.metaKey));
        } else if (d.edgeEl) {
          const idx = parseInt(d.edgeEl.getAttribute('data-edge-idx'), 10);
          if (!isNaN(idx)) {
            this.pinnedInfo = this._edgeInfo(idx);
            this._setInfo(this.pinnedInfo);
          }
        }
      }
    }
  }

  _openNode(file, newLeaf) {
    if (!file) return;
    const link = String(file).replace(/\.md$/i, '');
    try {
      this.plugin.app.workspace.openLinkText(link, this.ctx.sourcePath || '', !!newLeaf);
    } catch (err) {
      console.error('[study-notes-enhanced] 打开知识点失败', err);
    }
  }

  _onWheel(e) {
    if (this.destroyed) return;
    e.preventDefault();
    const pt = this._clientToSvg(e.clientX, e.clientY);
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    else if (e.deltaMode === 2) dy *= 100;
    const factor = Math.exp(-dy * 0.0015);
    this.zoomBy(factor, pt.x, pt.y);
  }

  _attachObservers() {
    if (typeof ResizeObserver !== 'undefined' && this.wrapEl) {
      this._ro = new ResizeObserver(() => this.resize(false));
      try {
        this._ro.observe(this.wrapEl);
      } catch (err) {
        /* ignore */
      }
    }
    if (typeof window !== 'undefined') window.addEventListener('resize', this._onWinResize);
  }

  resize(initial) {
    if (this.destroyed || !this.svg || !this.wrapEl) return;
    const w = Math.round(this.wrapEl.clientWidth || 0);
    if (w < 100) return;
    const h = this._computeHeight();
    if (w === this.W && h === this.H) return;
    this.W = w;
    this.H = h;
    this.svg.setAttribute('viewBox', '0 0 ' + this.W + ' ' + this.H);
    this.svg.setAttribute('height', String(this.H));
    if (initial || !this.userMoved) this.resetView();
    else this._applyTransform();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this._ro) {
      try {
        this._ro.disconnect();
      } catch (err) {
        /* ignore */
      }
      this._ro = null;
    }
    if (typeof window !== 'undefined') window.removeEventListener('resize', this._onWinResize);
  }
}

/* ============================================================================
 * GraphHighlighter：原生全局 Graph 中高亮当前已打开的笔记节点
 * Obsidian 未提供 Graph 节点着色的公开 API；这里对内部 renderer 做能力检测，
 * 通过 node.color（{a, rgb}）着色并调用 renderer.changed() 重绘，卸载时还原。
 * 接口结构变化时静默跳过并只 console.warn 一次，不影响 Graph 其他功能。
 * ========================================================================== */
class GraphHighlighter {
  constructor(plugin) {
    this.plugin = plugin;
    this.app = plugin && plugin.app;
    this.color = PURE.makeNodeColor(PURE.hexToRgbInt(PURE.GRAPH_HIGHLIGHT_COLOR), 1);
    this._states = new WeakMap();
    this._refs = [];
    this._timer = null;
    this._interval = null;
    this._onFocus = null;
    this._started = false;
    this._destroyed = false;
    this._warned = false;
    this._graphNodes = [];
    this._graphMtime = -1;
    this._graphLoaded = false;
    this._graphLoading = null;
    this._graphDataWarned = false;
  }

  _vault() {
    return this.app && this.app.vault ? this.app.vault : null;
  }

  // 异步读取 知识地图/knowledge_graph.json；按 mtime 缓存，force=true 时强制重读。
  loadGraphNodes(force) {
    const vault = this._vault();
    if (!vault || typeof vault.getAbstractFileByPath !== 'function') return Promise.resolve(false);
    if (this._graphLoading) {
      if (!force) return this._graphLoading;
      return this._graphLoading.then(() => this.loadGraphNodes(true));
    }
    let file = null;
    try {
      file = vault.getAbstractFileByPath(PURE.KNOWLEDGE_GRAPH_PATH);
    } catch (err) {
      file = null;
    }
    if (!file) return Promise.resolve(false);
    const mtime = file.stat && file.stat.mtime ? file.stat.mtime : 0;
    if (!force && this._graphLoaded && this._graphMtime === mtime) return Promise.resolve(false);
    const p = Promise.resolve()
      .then(() => vault.cachedRead(file))
      .then((text) => {
        let data;
        try {
          data = JSON.parse(text);
        } catch (err) {
          throw new Error('knowledge_graph.json 不是有效的 JSON');
        }
        if (!data || !Array.isArray(data.nodes)) throw new Error('knowledge_graph.json 缺少 nodes 数组');
        this._graphNodes = data.nodes;
        this._graphMtime = mtime;
        this._graphLoaded = true;
        return true;
      })
      .catch((err) => {
        if (!this._graphDataWarned) {
          this._graphDataWarned = true;
          try {
            console.warn(
              '[study-notes-enhanced] 读取知识图谱数据失败（打开课程笔记时高亮 KP 暂不可用）：' + (err && err.message ? err.message : String(err))
            );
          } catch (e) {
            /* ignore */
          }
        }
        return false;
      })
      .then((changed) => {
        this._graphLoading = null;
        return changed;
      });
    this._graphLoading = p;
    return p;
  }

  _checkGraphData() {
    const vault = this._vault();
    if (!vault || typeof vault.getAbstractFileByPath !== 'function') return;
    if (this._graphLoading) return;
    const pending = this.loadGraphNodes(false);
    if (pending && typeof pending.then === 'function') {
      pending.then((changed) => {
        if (changed && !this._destroyed) this.schedule(0);
      });
    }
  }

  _onGraphFileChange(evtName, file) {
    const p = file && typeof file.path === 'string' ? PURE.normalizeVaultPath(file.path) : '';
    if (p !== PURE.KNOWLEDGE_GRAPH_PATH) return;
    if (evtName === 'delete') {
      this._graphNodes = [];
      this._graphMtime = -1;
      this._graphLoaded = false;
      if (!this._destroyed) this.schedule(0);
      return;
    }
    this.loadGraphNodes(true).then((changed) => {
      if (changed && !this._destroyed) this.schedule(0);
    });
  }

  start() {
    if (this._started || this._destroyed) return;
    this._started = true;
    const ws = this.app && this.app.workspace;
    const onChange = () => this.schedule();
    if (ws && typeof ws.on === 'function') {
      const events = ['active-leaf-change', 'layout-change', 'file-open'];
      for (let i = 0; i < events.length; i++) {
        try {
          const ref = ws.on(events[i], onChange);
          this._refs.push({ source: 'workspace', evt: events[i], fn: onChange, ref: ref });
        } catch (err) {
          /* 单个事件不可用不影响其余 */
        }
      }
    }
    const vault = this._vault();
    if (vault && typeof vault.on === 'function') {
      const vevents = ['modify', 'create', 'delete'];
      for (let i = 0; i < vevents.length; i++) {
        const evtName = vevents[i];
        const handler = (file) => this._onGraphFileChange(evtName, file);
        try {
          const ref = vault.on(evtName, handler);
          this._refs.push({ source: 'vault', evt: evtName, fn: handler, ref: ref });
        } catch (err) {
          /* ignore */
        }
      }
      this.loadGraphNodes(false).then((changed) => {
        if (changed && !this._destroyed) this.schedule(0);
      });
    }
    if (ws && typeof ws.onLayoutReady === 'function') {
      try {
        ws.onLayoutReady(() => this.schedule(0));
      } catch (err) {
        /* ignore */
      }
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this._onFocus = onChange;
      try {
        window.addEventListener('focus', this._onFocus);
      } catch (err) {
        this._onFocus = null;
      }
    }
    const tick = () => {
      if (!this._destroyed) this.refresh();
    };
    try {
      if (this.plugin && typeof this.plugin.registerInterval === 'function' && typeof window !== 'undefined') {
        const id = window.setInterval(tick, 1500);
        this.plugin.registerInterval(id);
      } else if (typeof setInterval === 'function') {
        this._interval = setInterval(tick, 1500);
        if (this._interval && typeof this._interval.unref === 'function') this._interval.unref();
      }
    } catch (err) {
      /* 定时兜底不可用时仍由事件驱动 */
    }
    this.schedule(0);
  }

  schedule(delay) {
    if (this._destroyed) return;
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    const ms = typeof delay === 'number' ? delay : 60;
    this._timer = setTimeout(() => {
      this._timer = null;
      if (!this._destroyed) this.refresh();
    }, ms);
    if (this._timer && typeof this._timer.unref === 'function') this._timer.unref();
  }

  _graphLeaves() {
    const ws = this.app && this.app.workspace;
    const leaves = [];
    if (!ws || typeof ws.getLeavesOfType !== 'function') return leaves;
    const types = ['graph', 'localgraph'];
    const seen = new Set();
    for (let t = 0; t < types.length; t++) {
      let arr = [];
      try {
        arr = ws.getLeavesOfType(types[t]) || [];
      } catch (err) {
        arr = [];
      }
      for (let i = 0; i < arr.length; i++) {
        const leaf = arr[i];
        if (leaf && !seen.has(leaf)) {
          seen.add(leaf);
          leaves.push(leaf);
        }
      }
    }
    return leaves;
  }

  _warnOnce(msg, err) {
    if (this._warned) return;
    this._warned = true;
    try {
      const detail = err && err.message ? err.message : err === undefined ? '' : String(err);
      console.warn('[study-notes-enhanced] 原生 Graph 节点高亮不可用（已静默跳过）：' + msg + (detail ? ' — ' + detail : ''));
    } catch (e) {
      /* ignore */
    }
  }

  refresh() {
    const summary = { leaves: 0, painted: 0, skipped: 0, changed: 0, highlighted: 0, restored: 0 };
    if (this._destroyed) return summary;
    const ws = this.app && this.app.workspace;
    const openPaths = PURE.collectOpenMarkdownPaths(ws);
    const expanded = PURE.expandOpenHighlightKeys(openPaths, this._graphNodes);
    const openKeys = new Set();
    for (let i = 0; i < expanded.length; i++) {
      const k = PURE.graphPathKey(expanded[i]);
      if (k) openKeys.add(k);
    }
    this._checkGraphData();
    const leaves = this._graphLeaves();
    summary.leaves = leaves.length;
    for (let i = 0; i < leaves.length; i++) {
      try {
        const r = this._paintLeaf(leaves[i], openKeys);
        if (r && r.painted) {
          summary.painted++;
          summary.highlighted += r.highlighted || 0;
          summary.restored += r.restored || 0;
          if (r.repainted) summary.changed++;
        } else {
          summary.skipped++;
        }
      } catch (err) {
        summary.skipped++;
        this._warnOnce('刷新 Graph 高亮时出错', err);
      }
    }
    return summary;
  }

  _paintLeaf(leaf, openKeys) {
    const view = leaf && leaf.view;
    if (!view) return { painted: false };
    let viewType = '';
    try {
      viewType = typeof view.getViewType === 'function' ? view.getViewType() : '';
    } catch (err) {
      viewType = '';
    }
    if (viewType && viewType !== 'graph' && viewType !== 'localgraph') return { painted: false };
    const cap = PURE.detectGraphRenderer(view);
    if (!cap.supported) {
      if (cap.reason === 'renderer-shape' || cap.reason === 'node-shape') {
        this._warnOnce('renderer 结构与预期不符（' + cap.reason + '）');
      }
      return { painted: false };
    }
    const renderer = cap.renderer;
    let state = this._states.get(renderer);
    if (!state) {
      state = new Map();
      this._states.set(renderer, state);
    }
    const defaultFill = renderer.colors && PURE.isNodeColor(renderer.colors.fill) ? renderer.colors.fill : PURE.GRAPH_DEFAULT_FILL;
    const plan = PURE.planGraphHighlight(renderer.nodes, openKeys, state, this.color, defaultFill);
    for (let i = 0; i < plan.ops.length; i++) {
      const op = plan.ops[i];
      try {
        op.node.color = op.color;
      } catch (err) {
        this._warnOnce('节点颜色不可写', err);
        return { painted: false };
      }
    }
    let repainted = false;
    if (plan.needsRepaint) {
      if (typeof renderer.changed === 'function') {
        try {
          renderer.changed();
          repainted = true;
        } catch (err) {
          this._warnOnce('renderer.changed() 调用失败', err);
        }
      } else if (plan.changed) {
        this._warnOnce('renderer 缺少 changed()，节点颜色已写入但可能不会立即重绘');
      }
    }
    return {
      painted: true,
      highlighted: plan.highlighted,
      restored: plan.restored,
      repainted: repainted
    };
  }

  restoreAll() {
    const leaves = this._graphLeaves();
    for (let i = 0; i < leaves.length; i++) {
      try {
        const view = leaves[i] && leaves[i].view;
        const cap = PURE.detectGraphRenderer(view);
        if (!cap.supported) continue;
        const renderer = cap.renderer;
        const state = this._states.get(renderer);
        if (!state || !state.size) continue;
        const fill = renderer.colors && PURE.isNodeColor(renderer.colors.fill) ? renderer.colors.fill : PURE.GRAPH_DEFAULT_FILL;
        let changed = false;
        for (const node of Array.from(state.keys())) {
          const orig = state.get(node);
          const target = PURE.isNodeColor(orig)
            ? PURE.makeNodeColor(orig.rgb, orig.a)
            : PURE.makeNodeColor(fill.rgb, fill.a);
          if (!PURE.sameNodeColor(node.color, target)) {
            node.color = target;
            changed = true;
          }
        }
        state.clear();
        if (changed && typeof renderer.changed === 'function') {
          try {
            renderer.changed();
          } catch (err) {
            /* ignore */
          }
        }
      } catch (err) {
        this._warnOnce('恢复 Graph 节点颜色时出错', err);
      }
    }
    this._states = new WeakMap();
  }

  destroy() {
    if (this._destroyed) return;
    try {
      this.restoreAll();
    } catch (err) {
      /* ignore */
    }
    this._destroyed = true;
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    if (this._interval) {
      try {
        clearInterval(this._interval);
      } catch (err) {
        /* ignore */
      }
      this._interval = null;
    }
    const ws = this.app && this.app.workspace;
    const vault = this._vault();
    for (let i = 0; i < this._refs.length; i++) {
      const r = this._refs[i];
      try {
        const target = r.source === 'vault' ? vault : ws;
        if (target && typeof target.offref === 'function') target.offref(r.ref);
        else if (target && typeof target.off === 'function') target.off(r.evt, r.fn);
      } catch (err) {
        /* ignore */
      }
    }
    this._refs = [];
    if (this._onFocus && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      try {
        window.removeEventListener('focus', this._onFocus);
      } catch (err) {
        /* ignore */
      }
    }
    this._onFocus = null;
  }
}

/* ============================================================================
 * 通用：事件拦截与用户提示
 * ========================================================================== */

function closestSafe(el, selector) {
  if (!el || typeof el.closest !== 'function') return null;
  try {
    return el.closest(selector);
  } catch (err) {
    return null;
  }
}

function stopHandledEvent(evt) {
  if (!evt) return;
  try {
    if (typeof evt.preventDefault === 'function') evt.preventDefault();
  } catch (err) {
    /* ignore */
  }
  try {
    if (typeof evt.stopPropagation === 'function') evt.stopPropagation();
  } catch (err) {
    /* ignore */
  }
  try {
    if (typeof evt.stopImmediatePropagation === 'function') evt.stopImmediatePropagation();
  } catch (err) {
    /* ignore */
  }
}

function notifyUser(msg) {
  try {
    if (ObsidianNS && typeof ObsidianNS.Notice === 'function') {
      new ObsidianNS.Notice(msg);
      return;
    }
  } catch (err) {
    /* ignore */
  }
  try {
    console.info('[study-notes-enhanced] ' + msg);
  } catch (err) {
    /* ignore */
  }
}

/* ============================================================================
 * 手写设置页（Obsidian 原生 PluginSettingTab；无 Obsidian Setting API 时退回 DOM 控件）
 * ========================================================================== */
class HwSettingTab extends BaseSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.app = app;
    this.plugin = plugin;
  }

  _current() {
    try {
      if (this.plugin && typeof this.plugin.getHwSettings === 'function') return this.plugin.getHwSettings();
    } catch (err) {
      /* ignore */
    }
    return PURE.normalizeHwSettings(null);
  }

  _update(patch) {
    try {
      if (this.plugin && typeof this.plugin.updateHwSettings === 'function') return this.plugin.updateHwSettings(patch);
    } catch (err) {
      /* ignore */
    }
    return this._current();
  }

  display() {
    const containerEl = this.containerEl;
    if (!containerEl) return;
    try {
      if (typeof containerEl.empty === 'function') {
        containerEl.empty();
      } else if (Array.isArray(containerEl.children)) {
        while (containerEl.children.length) {
          const last = containerEl.children[containerEl.children.length - 1];
          if (typeof containerEl.removeChild === 'function') containerEl.removeChild(last);
          else containerEl.children.pop();
        }
      }
    } catch (err) {
      /* ignore */
    }
    const defs = PURE.hwSettingDefinitions(this._current());
    const NS = ObsidianNS;
    if (NS && typeof NS.Setting === 'function') {
      for (const def of defs) {
        try {
          const setting = new NS.Setting(containerEl).setName(def.name).setDesc(def.desc);
          if (def.type === 'toggle') {
            setting.addToggle((t) => {
              t.setValue(!!def.value).onChange((v) => {
                this._update({ [def.key]: !!v });
              });
              return t;
            });
          } else if (def.type === 'dropdown') {
            setting.addDropdown((d) => {
              for (const opt of def.options || []) d.addOption(opt.value, opt.label);
              d.setValue(def.value).onChange((v) => {
                this._update({ [def.key]: v });
              });
              return d;
            });
          } else if (def.type === 'slider') {
            let valueEl = null;
            try {
              const ctrl = setting.controlEl;
              const nativeDoc = (ctrl && ctrl.ownerDocument) || containerEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
              if (ctrl && typeof ctrl.appendChild === 'function' && nativeDoc && typeof nativeDoc.createElement === 'function') {
                valueEl = nativeDoc.createElement('span');
                valueEl.className = 'sn-hw-setting-range-value';
                valueEl.setAttribute('data-setting-range-value', def.key);
                valueEl.textContent = String(def.value);
                ctrl.appendChild(valueEl);
              }
            } catch (err) {
              valueEl = null;
            }
            setting.addSlider((s) => {
              s.setLimits(def.min, def.max, def.step).setValue(def.value);
              if (typeof s.setDynamicTooltip === 'function') s.setDynamicTooltip();
              if (typeof s.onChange === 'function') {
                s.onChange((v) => {
                  const cur = this._current();
                  const current = cur && Object.prototype.hasOwnProperty.call(cur, def.key) ? cur[def.key] : def.value;
                  const numeric = v !== '' && typeof v !== 'boolean' && v !== null && v !== undefined && Number.isFinite(Number(v));
                  const next = numeric ? PURE.normalizeHwSettings(Object.assign({}, cur, { [def.key]: v }))[def.key] : current;
                  if (next !== current) this._update({ [def.key]: v });
                  if (valueEl) valueEl.textContent = String(next);
                });
              }
              return s;
            });
          }
        } catch (err) {
          /* 单个设置项渲染失败不影响其它项 */
        }
      }
      return;
    }
    const doc = containerEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.createElement !== 'function') return;
    const heading = doc.createElement('h3');
    heading.textContent = 'Study Notes Enhanced 手写设置';
    containerEl.appendChild(heading);
    for (const def of defs) {
      const row = doc.createElement('div');
      row.className = 'sn-hw-setting-item';
      row.setAttribute('data-setting', def.key);
      const nameEl = doc.createElement('div');
      nameEl.className = 'sn-hw-setting-name';
      nameEl.textContent = def.name;
      const descEl = doc.createElement('div');
      descEl.className = 'sn-hw-setting-desc';
      descEl.textContent = def.desc;
      row.appendChild(nameEl);
      row.appendChild(descEl);
      if (def.type === 'toggle') {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'sn-hw-setting-toggle';
        btn.setAttribute('data-setting-toggle', def.key);
        const sync = (on) => {
          btn.textContent = on ? '已开启' : '已关闭';
          btn.setAttribute('aria-pressed', on ? 'true' : 'false');
          if (btn.classList) btn.classList.toggle('is-active', !!on);
        };
        sync(!!def.value);
        btn.addEventListener('click', () => {
          const next = !this._current()[def.key];
          this._update({ [def.key]: next });
          sync(!!this._current()[def.key]);
        });
        row.appendChild(btn);
      } else if (def.type === 'dropdown') {
        const group = doc.createElement('div');
        group.className = 'sn-hw-setting-options';
        group.setAttribute('data-setting-dropdown', def.key);
        const items = [];
        for (const opt of def.options || []) {
          const ob = doc.createElement('button');
          ob.type = 'button';
          ob.className = 'sn-hw-setting-option';
          ob.textContent = opt.label;
          ob.setAttribute('data-value', opt.value);
          const active = def.value === opt.value;
          if (active && ob.classList) ob.classList.add('is-active');
          ob.setAttribute('aria-pressed', active ? 'true' : 'false');
          ob.addEventListener('click', () => {
            this._update({ [def.key]: opt.value });
            const cur = this._current();
            for (const it of items) {
              const on = cur[def.key] === it.btn.getAttribute('data-value');
              if (it.btn.classList) it.btn.classList.toggle('is-active', on);
              it.btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            }
          });
          items.push({ btn: ob, value: opt.value });
          group.appendChild(ob);
        }
        row.appendChild(group);
      } else if (def.type === 'slider') {
        const wrap = doc.createElement('div');
        wrap.className = 'sn-hw-setting-slider';
        const input = doc.createElement('input');
        input.type = 'range';
        input.className = 'sn-hw-setting-range';
        input.setAttribute('data-setting-range', def.key);
        input.min = String(def.min);
        input.max = String(def.max);
        input.step = String(def.step);
        input.value = String(def.value);
        const valEl = doc.createElement('span');
        valEl.className = 'sn-hw-setting-range-value';
        valEl.setAttribute('data-setting-range-value', def.key);
        valEl.textContent = String(def.value);
        const syncRange = () => {
          const cur = this._current();
          const current = cur && Object.prototype.hasOwnProperty.call(cur, def.key) ? cur[def.key] : def.value;
          const raw = input.value;
          const numeric = raw !== '' && typeof raw !== 'boolean' && raw !== null && raw !== undefined && Number.isFinite(Number(raw));
          const next = numeric ? PURE.normalizeHwSettings(Object.assign({}, cur, { [def.key]: raw }))[def.key] : current;
          if (next !== current) this._update({ [def.key]: raw });
          valEl.textContent = String(next);
          input.value = String(next);
        };
        input.addEventListener('input', syncRange);
        input.addEventListener('change', syncRange);
        wrap.appendChild(input);
        wrap.appendChild(valEl);
        row.appendChild(wrap);
      }
      containerEl.appendChild(row);
    }
  }
}

/* ============================================================================
 * 插件主类
 * ========================================================================== */
class StudyNotesEnhancedPlugin extends BasePlugin {
  async onload() {
    this._cleanedUp = false;
    await this._loadHwSettings();
    this.store = new AnnotationStore(this.app);
    this.components = new Set();
    this.graphRenderers = new Set();
    this._graphCache = null;
    this.graphHighlighter = null;
    this._hwRefs = [];
    this._hwObs = null;
    this._hwHandlers = null;
    this._hwScanTimer = null;
    this._hwLateTimer = null;
    this._hwDiagSig = '';
    this._hwLastDiag = null;
    this._lastHwClickImage = null;
    this._hwClickGuardUntil = 0;

    this.registerMarkdownPostProcessor((el, ctx) => {
      try {
        this.processHandwriting(el, ctx);
      } catch (err) {
        console.error('[study-notes-enhanced] 手写批注处理失败', err);
      }
    });

    this.registerMarkdownCodeBlockProcessor('study-graph', async (source, el, ctx) => {
      try {
        await this.renderGraphBlock(source, el, ctx);
      } catch (err) {
        console.error('[study-notes-enhanced] 图谱渲染失败', err);
        try {
          el.textContent = '图谱渲染失败：' + (err && err.message ? err.message : String(err));
        } catch (e2) {
          /* ignore */
        }
      }
    });

    this._onPageHide = () => {
      try {
        this.store.flushAll();
      } catch (err) {
        /* ignore */
      }
    };
    this._onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        try {
          this.store.flushAll();
        } catch (err) {
          /* ignore */
        }
      }
    };
    if (typeof window !== 'undefined') window.addEventListener('pagehide', this._onPageHide);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this._onVisibility);

    try {
      this.graphHighlighter = new GraphHighlighter(this);
      this.graphHighlighter.start();
    } catch (err) {
      this.graphHighlighter = null;
      console.warn('[study-notes-enhanced] 原生 Graph 高亮初始化失败（已跳过）', err);
    }

    // 手写主动扫描：不依赖 postprocessor 挂载时机，覆盖异步渲染与点击兜底
    try {
      this._installHandwritingWatchers();
    } catch (err) {
      console.warn('[study-notes-enhanced] 手写主动扫描初始化失败（已跳过）', err);
    }

    if (typeof this.addSettingTab === 'function') {
      try {
        this.addSettingTab(new HwSettingTab(this.app, this));
      } catch (err) {
        /* ignore */
      }
    }

    if (typeof this.addCommand === 'function') {
      try {
        this.addCommand({
          id: 'rescan-handwriting',
          name: '重新扫描截图手写',
          callback: () => {
            const s = this.scanReadingViews(true);
            notifyUser(
              '手写扫描：视图 ' + s.views + '，图片 ' + s.images + '，新挂载 ' + s.mounted + '，已挂载 ' + s.attached + '，解析失败 ' + s.unresolved
            );
          }
        });
        this.addCommand({
          id: 'open-handwriting-settings',
          name: '打开手写设置',
          callback: () => this.openHandwritingSettings()
        });
      } catch (err) {
        /* ignore */
      }
    }

    this.register(() => this._cleanup());
  }

  onunload() {
    this._cleanup();
  }

  /* ---------- 手写设置存储（plugin.loadData / saveData）与实时应用 ---------- */

  async _loadHwSettings() {
    let raw = null;
    try {
      if (typeof this.loadData === 'function') raw = await this.loadData();
    } catch (err) {
      raw = null;
    }
    this.hwSettings = PURE.normalizeHwSettings(raw);
    return this.hwSettings;
  }

  getHwSettings() {
    if (!this.hwSettings) this.hwSettings = PURE.normalizeHwSettings(null);
    return PURE.normalizeHwSettings(this.hwSettings);
  }

  updateHwSettings(patch) {
    const cur = this.getHwSettings();
    const merged = Object.assign({}, cur, patch && typeof patch === 'object' ? patch : {});
    this.hwSettings = PURE.normalizeHwSettings(merged);
    this._applyHwSettingsToComponents();
    try {
      if (typeof this.saveData === 'function') {
        const p = this.saveData(this.getHwSettings());
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (err) {
      /* ignore */
    }
    return this.getHwSettings();
  }

  _applyHwSettingsToComponents() {
    if (!this.components) return;
    const snapshot = this.getHwSettings();
    for (const c of Array.from(this.components)) {
      if (!c || typeof c.applyHwSettings !== 'function') continue;
      try {
        c.applyHwSettings(snapshot);
      } catch (err) {
        /* 单个组件应用失败不影响其它组件 */
      }
    }
  }

  openHandwritingSettings() {
    try {
      const setting = this.app && this.app.setting;
      if (setting && typeof setting.open === 'function') {
        setting.open();
        const id = this.manifest && this.manifest.id;
        if (id && typeof setting.openTabById === 'function') setting.openTabById(id);
        return true;
      }
    } catch (err) {
      /* ignore */
    }
    notifyUser('请在「设置 → 第三方插件 → Study Notes Enhanced」中调整手写设置');
    return false;
  }

  _cleanup() {
    if (this._cleanedUp) return;
    this._cleanedUp = true;
    this._cleanupHandwritingWatchers();
    if (this.graphHighlighter) {
      try {
        this.graphHighlighter.destroy();
      } catch (err) {
        /* ignore */
      }
      this.graphHighlighter = null;
    }
    if (typeof window !== 'undefined' && this._onPageHide) window.removeEventListener('pagehide', this._onPageHide);
    if (typeof document !== 'undefined' && this._onVisibility) document.removeEventListener('visibilitychange', this._onVisibility);
    for (const r of this.graphRenderers) {
      try {
        r.destroy();
      } catch (err) {
        /* ignore */
      }
    }
    this.graphRenderers.clear();
    for (const c of this.components) {
      try {
        c.destroy();
      } catch (err) {
        /* ignore */
      }
    }
    this.components.clear();
    try {
      this.store.flushAll();
    } catch (err) {
      /* ignore */
    }
    try {
      this.store.dispose();
    } catch (err) {
      /* ignore */
    }
  }

  _createHandwritingComponent(img, imagePath, sourcePath) {
    return new HandwritingComponent(this, img, imagePath, sourcePath);
  }

  // 把链接候选解析为 vault 内的真实图片路径：metadataCache 优先，其次 vault 索引，最后兼容旧 notes_assets 规则。
  _resolveImageLink(linktext, sourcePath) {
    if (typeof linktext !== 'string') return null;
    const link = PURE.normalizeVaultPath(linktext.trim());
    if (!link || !PURE.isAcceptedImagePath(link)) return null;
    const src = PURE.normalizeVaultPath(sourcePath || '');
    const app = this.app || {};
    const clean = (hit) => {
      if (hit && typeof hit.path === 'string' && PURE.isAcceptedImagePath(hit.path)) return PURE.normalizeVaultPath(hit.path);
      return null;
    };
    if (app.metadataCache && typeof app.metadataCache.getFirstLinkpathDest === 'function') {
      try {
        const dest = app.metadataCache.getFirstLinkpathDest(link, src);
        const found = clean(dest);
        if (found) return found;
      } catch (err) {
        /* ignore */
      }
    }
    const vault = app.vault;
    if (vault && typeof vault.getAbstractFileByPath === 'function') {
      try {
        const f = vault.getAbstractFileByPath(link);
        if (f && !f.children) {
          const found = clean(f);
          if (found) return found;
        }
      } catch (err) {
        /* ignore */
      }
    }
    if (vault && typeof vault.getFiles === 'function') {
      try {
        const files = vault.getFiles() || [];
        let suffixHit = null;
        let baseHit = null;
        const base = link.slice(link.lastIndexOf('/') + 1);
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          if (!f || typeof f.path !== 'string' || !PURE.isAcceptedImagePath(f.path)) continue;
          const fp = PURE.normalizeVaultPath(f.path);
          if (fp === link) return fp;
          if (!suffixHit && fp.endsWith('/' + link)) suffixHit = fp;
          if (!baseHit && fp.slice(fp.lastIndexOf('/') + 1) === base) baseHit = fp;
        }
        if (suffixHit) return suffixHit;
        if (baseHit) return baseHit;
      } catch (err) {
        /* ignore */
      }
    }
    return PURE.sanitizeImageCandidate(link);
  }

  _resolveOptions(sourcePath) {
    const src = PURE.normalizeVaultPath(sourcePath || '');
    return {
      sourcePath: src,
      resolveLink: (link, sp) => this._resolveImageLink(link, sp || src)
    };
  }

  _resolveImagePathDetailed(img, sourcePath) {
    return PURE.resolveImagePathDetailed(img, this._resolveOptions(sourcePath));
  }

  // 去重挂载逻辑：postprocessor、主动扫描、点击兜底共用。
  _attachHandwritingImage(img, sourcePath, ctx) {
    if (!img) return { status: 'skip', reason: 'no-img' };
    if (!this.components) this.components = new Set();
    if (closestSafe(img, '[data-sn-hw], .sn-hw')) return { status: 'skip', reason: 'inside' };
    if (closestSafe(img, '.markdown-embed')) return { status: 'skip', reason: 'embed' };
    if (closestSafe(img, 'a')) return { status: 'skip', reason: 'link' };
    if (PURE.isInEditorContext(img) || !PURE.isHandwritingRenderContext(img)) return { status: 'skip', reason: 'source' };
    for (const c of Array.from(this.components)) {
      if (c && c.img === img && !c.destroyed) return { status: 'skip', reason: 'attached' };
    }
    const path = PURE.normalizeVaultPath(sourcePath);
    const detail = this._resolveImagePathDetailed(img, path);
    if (!detail.path) return { status: 'unresolved', candidates: detail.candidates || [] };
    // CM6 重渲染会换掉旧 img：同路径的旧组件若已断连则回收，避免残留重复组件
    for (const c of Array.from(this.components)) {
      if (!c || c.destroyed || c.img === img || c.imagePath !== detail.path) continue;
      let connected = false;
      try {
        connected = !!(c.el && c.el.isConnected === true);
      } catch (err) {
        connected = false;
      }
      if (connected) continue;
      try {
        c.destroy();
      } catch (err) {
        /* ignore */
      }
      this.components.delete(c);
    }
    if (img.dataset) img.dataset.snHwAttached = '1';
    const comp = this._createHandwritingComponent(img, detail.path, path);
    comp.onDestroyed = (c) => this.components.delete(c);
    this.components.add(comp);
    try {
      comp.mount();
    } catch (err) {
      console.error('[study-notes-enhanced] 挂载手写组件失败', err);
      this.components.delete(comp);
      try {
        if (img.dataset) delete img.dataset.snHwAttached;
      } catch (e) {
        /* ignore */
      }
      return { status: 'failed', imagePath: detail.path };
    }
    try {
      comp.init();
    } catch (err) {
      /* init 返回 Promise；同步异常不应中断后续图片 */
    }
    if (MarkdownRenderChild && ctx && typeof ctx.addChild === 'function' && comp.el) {
      try {
        const child = new MarkdownRenderChild(comp.el);
        child.onunload = () => comp.destroy();
        ctx.addChild(child);
      } catch (err) {
        /* 忽略：组件仍会随插件卸载清理 */
      }
    }
    return { status: 'mounted', imagePath: detail.path };
  }

  _recordHandwritingDiag(kind, payload, force) {
    const p = payload && typeof payload === 'object' ? payload : {};
    const failures = [];
    const rawFailures = Array.isArray(p.failures) ? p.failures : [];
    for (let i = 0; i < rawFailures.length && failures.length < 4; i++) {
      const f = rawFailures[i];
      if (!f) continue;
      const cands = [];
      const list = Array.isArray(f.candidates) ? f.candidates : [];
      for (let j = 0; j < list.length && cands.length < 4; j++) {
        let s = String(list[j] == null ? '' : list[j]);
        if (s.length > 160) s = s.slice(0, 160) + '…';
        cands.push(s);
      }
      failures.push({ path: typeof f.path === 'string' ? f.path : '', candidates: cands });
    }
    const data = {
      kind: kind,
      views: typeof p.views === 'number' ? p.views : 0,
      images: typeof p.images === 'number' ? p.images : 0,
      mounted: typeof p.mounted === 'number' ? p.mounted : 0,
      attached: typeof p.attached === 'number' ? p.attached : 0,
      unresolved: typeof p.unresolved === 'number' ? p.unresolved : 0,
      sourcePath: typeof p.sourcePath === 'string' ? p.sourcePath : '',
      failures: failures
    };
    this._hwLastDiag = data;
    let sig = '';
    try {
      sig = JSON.stringify(data);
    } catch (err) {
      sig = '';
    }
    if (!force && this._hwDiagSig === sig) return;
    this._hwDiagSig = sig;
    let label = '手写诊断';
    if (kind === 'scan') label = '手写主动扫描';
    else if (kind === 'postprocessor') label = '手写后处理';
    else if (kind === 'click-unresolved') label = '手写点击兜底（图片路径未解析）';
    try {
      console.info('[study-notes-enhanced] ' + label + '：', data);
    } catch (err) {
      /* ignore */
    }
  }

  processHandwriting(el, ctx) {
    if (!this.store || !el || !el.querySelectorAll) return;
    if (!PURE.shouldProcessHandwriting(el, ctx)) return;
    const sourcePath = PURE.normalizeVaultPath(ctx && ctx.sourcePath ? ctx.sourcePath : '');
    const resolveOpts = this._resolveOptions(sourcePath);
    const found = PURE.collectHandwritingImages(el);
    const diag = { sourcePath: sourcePath, images: 0, mounted: 0, attached: 0, unresolved: 0, failures: [] };
    for (let i = 0; i < found.length; i++) {
      const img = found[i];
      if (!PURE.isHandwritingImageEligible(img, resolveOpts)) continue;
      diag.images++;
      const res = this._attachHandwritingImage(img, sourcePath, ctx);
      if (!res) continue;
      if (res.status === 'mounted') diag.mounted++;
      else if (res.status === 'skip' && res.reason === 'attached') diag.attached++;
      else if (res.status === 'unresolved') {
        diag.unresolved++;
        if (diag.failures.length < 4) diag.failures.push({ path: sourcePath, candidates: res.candidates || [] });
      }
    }
    this._recordHandwritingDiag('postprocessor', diag, false);
  }

  /* ---------- 手写：阅读视图主动扫描与点击兜底 ---------- */

  _markdownLeaves() {
    const ws = this.app && this.app.workspace ? this.app.workspace : null;
    const out = [];
    const seen = new Set();
    const add = (leaf) => {
      if (leaf && !seen.has(leaf)) {
        seen.add(leaf);
        out.push(leaf);
      }
    };
    if (!ws) return out;
    if (typeof ws.getLeavesOfType === 'function') {
      let arr = [];
      try {
        arr = ws.getLeavesOfType('markdown') || [];
      } catch (err) {
        arr = [];
      }
      for (let i = 0; i < arr.length; i++) add(arr[i]);
    }
    if (!out.length && typeof ws.iterateAllLeaves === 'function') {
      try {
        ws.iterateAllLeaves((leaf) => {
          const view = leaf && leaf.view;
          let vt = '';
          try {
            vt = view && typeof view.getViewType === 'function' ? view.getViewType() : '';
          } catch (err) {
            vt = '';
          }
          if (vt === 'markdown') add(leaf);
        });
      } catch (err) {
        /* ignore */
      }
    }
    return out;
  }

  _pathForMarkdownView(view) {
    if (!view) return '';
    let raw = '';
    if (view.file && typeof view.file.path === 'string') raw = view.file.path;
    else if (view.state && typeof view.state.file === 'string') raw = view.state.file;
    return PURE.normalizeVaultPath(raw);
  }

  _isReadingView(view) {
    if (!view) return false;
    try {
      if (typeof view.getMode === 'function') {
        const m = view.getMode();
        if (typeof m === 'string' && m) return m === 'preview';
      }
    } catch (err) {
      /* ignore */
    }
    try {
      const st = typeof view.getState === 'function' ? view.getState() : view.state;
      if (st && typeof st.mode === 'string' && st.mode) return st.mode === 'preview';
    } catch (err) {
      /* ignore */
    }
    if (view.currentMode && typeof view.currentMode.type === 'string' && view.currentMode.type) {
      return view.currentMode.type === 'preview';
    }
    const root = (view.previewMode && view.previewMode.containerEl) || view.containerEl || null;
    if (root && typeof root.querySelector === 'function') {
      try {
        if (root.querySelector('.markdown-reading-view, .markdown-preview-view')) return true;
      } catch (err) {
        /* ignore */
      }
    }
    return !!(view.previewMode && view.previewMode.containerEl);
  }

  _markdownViewRoot(view) {
    if (!view || !this._isReadingView(view)) return null;
    if (view.previewMode && view.previewMode.containerEl) return view.previewMode.containerEl;
    const container = view.containerEl || null;
    if (container && typeof container.querySelector === 'function') {
      try {
        const reading = container.querySelector('.markdown-reading-view') || container.querySelector('.markdown-preview-view');
        if (reading) return reading;
      } catch (err) {
        /* ignore */
      }
    }
    return container;
  }

  _scanCourseReadingView(view) {
    if (!view) return null;
    let vt = '';
    try {
      vt = typeof view.getViewType === 'function' ? view.getViewType() : view.viewType || '';
    } catch (err) {
      vt = '';
    }
    if (vt && vt !== 'markdown') return null;
    const path = this._pathForMarkdownView(view);
    if (!PURE.isCourseNotePath(path)) return null;
    if (!this._isReadingView(view)) return null;
    const root = this._markdownViewRoot(view);
    if (!root || typeof root.querySelectorAll !== 'function') return null;
    if (PURE.isInEditorContext(root)) return null;
    return { path: path, root: root };
  }

  scanReadingViews(force) {
    const summary = { views: 0, images: 0, mounted: 0, attached: 0, unresolved: 0 };
    const failures = [];
    if (!this.store) return summary;
    if (!this.components) this.components = new Set();
    const leaves = this._markdownLeaves();
    for (let i = 0; i < leaves.length; i++) {
      const view = leaves[i] && leaves[i].view;
      const scoped = this._scanCourseReadingView(view);
      if (!scoped) continue;
      summary.views++;
      let imgs = [];
      try {
        imgs = scoped.root.querySelectorAll('.internal-embed img, .image-embed img, img') || [];
      } catch (err) {
        imgs = [];
      }
      for (let j = 0; j < imgs.length; j++) {
        const img = imgs[j];
        if (!img) continue;
        if (!PURE.isHandwritingRenderContext(img)) continue;
        summary.images++;
        const res = this._attachHandwritingImage(img, scoped.path, { sourcePath: scoped.path, containerEl: scoped.root });
        if (!res) continue;
        if (res.status === 'mounted') summary.mounted++;
        else if (res.status === 'skip' && res.reason === 'attached') summary.attached++;
        else if (res.status === 'unresolved') {
          summary.unresolved++;
          if (failures.length < 6) failures.push({ path: scoped.path, candidates: res.candidates || [] });
        }
      }
    }
    this._pruneDetachedComponents();
    this._recordHandwritingDiag(
      'scan',
      {
        views: summary.views,
        images: summary.images,
        mounted: summary.mounted,
        attached: summary.attached,
        unresolved: summary.unresolved,
        failures: failures
      },
      !!force
    );
    return summary;
  }

  _pruneDetachedComponents() {
    if (!this.components) return;
    const now = Date.now();
    const list = Array.from(this.components);
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c) continue;
      // 编辑区（源码 / Live Preview）里残留的旧组件立即清理
      if ((c.el && PURE.isInEditorContext(c.el)) || (c.img && PURE.isInEditorContext(c.img))) {
        try {
          c.destroy();
        } catch (err) {
          /* ignore */
        }
        this.components.delete(c);
        continue;
      }
      if (!c.el) continue;
      let connected = false;
      try {
        connected = c.el.isConnected === true;
      } catch (err) {
        connected = false;
      }
      if (connected) {
        c._snConnectedSeen = now;
        continue;
      }
      if (typeof c._snConnectedSeen === 'number' && now - c._snConnectedSeen > 1500) {
        try {
          c.destroy();
        } catch (err) {
          /* ignore */
        }
        this.components.delete(c);
      }
    }
  }

  _installHandwritingWatchers() {
    if (!this._hwRefs) this._hwRefs = [];
    const ws = this.app && this.app.workspace ? this.app.workspace : null;
    const schedule = (delay) => this._scheduleHandwritingScan(delay);
    if (ws && typeof ws.on === 'function') {
      const events = ['active-leaf-change', 'layout-change', 'file-open'];
      for (let i = 0; i < events.length; i++) {
        const evt = events[i];
        const fn = () => schedule(160);
        try {
          const ref = ws.on(evt, fn);
          this._hwRefs.push({ evt: evt, fn: fn, ref: ref });
        } catch (err) {
          /* ignore */
        }
      }
    }
    if (ws && typeof ws.onLayoutReady === 'function') {
      try {
        ws.onLayoutReady(() => schedule(200));
      } catch (err) {
        /* ignore */
      }
    }
    const doc = typeof document !== 'undefined' ? document : null;
    if (doc && typeof doc.addEventListener === 'function') {
      const onPointerDown = (evt) => {
        try {
          this._handleHandwritingInteraction(evt, 'pointerdown');
        } catch (err) {
          /* ignore */
        }
      };
      const onClick = (evt) => {
        try {
          this._handleHandwritingInteraction(evt, 'click');
        } catch (err) {
          /* ignore */
        }
      };
      try {
        doc.addEventListener('pointerdown', onPointerDown, true);
      } catch (err) {
        /* ignore */
      }
      try {
        doc.addEventListener('click', onClick, true);
      } catch (err) {
        /* ignore */
      }
      this._hwHandlers = { doc: doc, onPointerDown: onPointerDown, onClick: onClick };
    }
    if (doc && doc.body && typeof MutationObserver !== 'undefined') {
      try {
        const obs = new MutationObserver((mutations) => {
          if (!mutations || !mutations.length) return;
          let hit = false;
          for (let i = 0; i < mutations.length && !hit; i++) {
            const m = mutations[i];
            if (!m || m.type !== 'childList' || !m.addedNodes) continue;
            if (closestSafe(m.target, '.cm-editor, .markdown-source-view')) continue;
            const added = m.addedNodes;
            for (let j = 0; j < added.length; j++) {
              const n = added[j];
              if (!n || n.nodeType !== 1) continue;
              if (closestSafe(n, '.cm-editor, .markdown-source-view')) continue;
              const tag = typeof n.tagName === 'string' ? n.tagName.toUpperCase() : '';
              const cls = typeof n.className === 'string' ? n.className : '';
              if (tag === 'IMG' || cls.indexOf('internal-embed') >= 0 || cls.indexOf('image-embed') >= 0 || cls.indexOf('sn-hw') >= 0) {
                hit = true;
                break;
              }
              try {
                if (typeof n.querySelector === 'function' && n.querySelector('img, .internal-embed, .image-embed')) {
                  hit = true;
                  break;
                }
              } catch (err) {
                /* ignore */
              }
            }
          }
          if (hit) schedule(180);
        });
        obs.observe(doc.body, { childList: true, subtree: true });
        this._hwObs = obs;
      } catch (err) {
        this._hwObs = null;
      }
    }
    this._scheduleHandwritingScan(0);
    try {
      const late = setTimeout(() => {
        this._hwLateTimer = null;
        if (!this._cleanedUp) this._scheduleHandwritingScan(0);
      }, 900);
      if (late && typeof late.unref === 'function') late.unref();
      this._hwLateTimer = late;
    } catch (err) {
      /* ignore */
    }
  }

  _scheduleHandwritingScan(delay) {
    if (this._cleanedUp) return;
    if (this._hwScanTimer) {
      clearTimeout(this._hwScanTimer);
      this._hwScanTimer = null;
    }
    const ms = typeof delay === 'number' ? delay : 160;
    const timer = setTimeout(() => {
      this._hwScanTimer = null;
      if (this._cleanedUp) return;
      try {
        this.scanReadingViews(false);
      } catch (err) {
        console.error('[study-notes-enhanced] 主动扫描手写失败', err);
      }
    }, ms);
    if (timer && typeof timer.unref === 'function') timer.unref();
    this._hwScanTimer = timer;
  }

  _cleanupHandwritingWatchers() {
    if (this._hwScanTimer) {
      try {
        clearTimeout(this._hwScanTimer);
      } catch (err) {
        /* ignore */
      }
      this._hwScanTimer = null;
    }
    if (this._hwLateTimer) {
      try {
        clearTimeout(this._hwLateTimer);
      } catch (err) {
        /* ignore */
      }
      this._hwLateTimer = null;
    }
    if (this._hwObs) {
      try {
        this._hwObs.disconnect();
      } catch (err) {
        /* ignore */
      }
      this._hwObs = null;
    }
    const h = this._hwHandlers;
    if (h && h.doc && typeof h.doc.removeEventListener === 'function') {
      try {
        h.doc.removeEventListener('pointerdown', h.onPointerDown, true);
      } catch (err) {
        /* ignore */
      }
      try {
        h.doc.removeEventListener('click', h.onClick, true);
      } catch (err) {
        /* ignore */
      }
    }
    this._hwHandlers = null;
    const ws = this.app && this.app.workspace ? this.app.workspace : null;
    const refs = this._hwRefs || [];
    for (let i = 0; i < refs.length; i++) {
      const r = refs[i];
      try {
        if (ws && typeof ws.offref === 'function') ws.offref(r.ref);
        else if (ws && typeof ws.off === 'function') ws.off(r.evt, r.fn);
      } catch (err) {
        /* ignore */
      }
    }
    this._hwRefs = [];
    this._lastHwClickImage = null;
    this._hwClickGuardUntil = 0;
  }

  _hwImgFromEventTarget(target) {
    let el = target;
    if (!el) return null;
    if (el.nodeType === 3 && el.parentElement) el = el.parentElement;
    if (typeof el.closest === 'function') {
      const img = closestSafe(el, 'img');
      if (img) return closestSafe(img, '[data-sn-hw], .sn-hw') ? null : img;
    }
    if (el.tagName && String(el.tagName).toUpperCase() === 'IMG') {
      return closestSafe(el, '[data-sn-hw], .sn-hw') ? null : el;
    }
    if (typeof el.querySelector === 'function') {
      let img = null;
      try {
        img = el.querySelector('.internal-embed img, .image-embed img, img');
      } catch (err) {
        img = null;
      }
      if (img) return closestSafe(img, '[data-sn-hw], .sn-hw') ? null : img;
    }
    return null;
  }

  _courseReadingContextForEl(el) {
    if (!el) return null;
    const leaves = this._markdownLeaves();
    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      const view = leaf && leaf.view;
      if (!view) continue;
      let vt = '';
      try {
        vt = typeof view.getViewType === 'function' ? view.getViewType() : view.viewType || '';
      } catch (err) {
        vt = '';
      }
      if (vt && vt !== 'markdown') continue;
      const path = this._pathForMarkdownView(view);
      if (!PURE.isCourseNotePath(path)) continue;
      if (!this._isReadingView(view)) continue;
      const root = this._markdownViewRoot(view);
      if (!root || typeof root.contains !== 'function') continue;
      let inside = false;
      try {
        inside = root.contains(el);
      } catch (err) {
        inside = false;
      }
      if (inside) return { leaf: leaf, view: view, path: path, root: root };
    }
    return null;
  }

  _handleHandwritingInteraction(evt, phase) {
    if (!evt || !this.store || this._cleanedUp) return;
    // 手写组件内部（画笔 / 擦除 / 加高调节杆 / 画布）的事件一律不拦截
    if (evt.target && closestSafe(evt.target, '[data-sn-hw], .sn-hw')) return;
    const img = this._hwImgFromEventTarget(evt.target);
    if (!img) return;
    if (closestSafe(img, '.markdown-embed') || closestSafe(img, 'a')) return;
    if (PURE.isInEditorContext(img)) return;
    const ctxInfo = this._courseReadingContextForEl(img);
    if (!ctxInfo) return;
    if (!PURE.isHandwritingRenderContext(img)) return;
    const detail = this._resolveImagePathDetailed(img, ctxInfo.path);
    if (!detail.path) {
      this._recordHandwritingDiag(
        'click-unresolved',
        {
          images: 1,
          unresolved: 1,
          failures: [{ path: ctxInfo.path, candidates: detail.candidates || [] }]
        },
        false
      );
      return;
    }
    // 在原生图片预览 / 文本选择之前接管本次点击；仅首次挂载，后续点击只拦截不重复挂载
    stopHandledEvent(evt);
    const now = Date.now();
    if (this._lastHwClickImage === img && now < this._hwClickGuardUntil) return;
    this._lastHwClickImage = img;
    this._hwClickGuardUntil = now + 800;
    const res = this._attachHandwritingImage(img, ctxInfo.path, { sourcePath: ctxInfo.path, containerEl: ctxInfo.root });
    if (res && res.status === 'unresolved') {
      this._recordHandwritingDiag(
        'click-unresolved',
        {
          images: 1,
          unresolved: 1,
          failures: [{ path: ctxInfo.path, candidates: res.candidates || [] }]
        },
        false
      );
    }
  }

  async loadGraph() {
    const vault = this.app.vault;
    const path = '知识地图/knowledge_graph.json';
    const file = vault.getAbstractFileByPath(path);
    if (!file) throw new Error('未找到 ' + path);
    const mtime = file.stat && file.stat.mtime ? file.stat.mtime : 0;
    if (this._graphCache && this._graphCache.mtime === mtime && mtime) {
      return this._graphCache.data;
    }
    const text = await vault.cachedRead(file);
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Error(path + ' 不是有效的 JSON');
    }
    if (!data || !Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
      throw new Error(path + ' 缺少 nodes / edges');
    }
    this._graphCache = { mtime: mtime, data: data };
    return data;
  }

  async renderGraphBlock(source, el, ctx) {
    while (el.firstChild) el.removeChild(el.firstChild);
    const root = document.createElement('div');
    root.className = 'sn-graph-loading';
    root.textContent = '正在加载图谱…';
    el.appendChild(root);

    let graph;
    try {
      graph = await this.loadGraph();
    } catch (err) {
      root.className = 'sn-graph-error';
      root.textContent = '无法加载图谱数据：' + (err && err.message ? err.message : String(err)) + '。请确认 vault 内存在 知识地图/knowledge_graph.json。';
      return;
    }
    if (!graph) {
      root.className = 'sn-graph-error';
      root.textContent = '无法加载图谱数据：知识地图/knowledge_graph.json 不存在。';
      return;
    }
    const options = PURE.parseCodeBlockOptions(source || '');
    const mode = PURE.resolveGraphMode(ctx && ctx.sourcePath, options);
    const visible = PURE.filterGraph(graph.nodes, graph.edges, mode);
    if (!visible.nodes.length) {
      root.className = 'sn-graph-error';
      root.textContent =
        mode.mode === 'lesson'
          ? '没有找到 ' + mode.lesson + ' 的知识点节点。'
          : '图谱里没有可显示的关键知识点节点。';
      return;
    }
    const positions = PURE.resolvePositions(visible.nodes, mode.mode);
    const renderer = new GraphRenderer(this, root, ctx, {
      graph: graph,
      mode: mode,
      visible: visible,
      positions: positions,
      options: options
    });
    this.graphRenderers.add(renderer);
    try {
      renderer.build();
    } catch (err) {
      this.graphRenderers.delete(renderer);
      root.textContent = '图谱渲染失败：' + (err && err.message ? err.message : String(err));
      throw err;
    }
  }
}

module.exports = StudyNotesEnhancedPlugin;
module.exports.__pure = PURE;
module.exports.__internals = {
  AnnotationStore: AnnotationStore,
  HandwritingComponent: HandwritingComponent,
  GraphRenderer: GraphRenderer,
  GraphHighlighter: GraphHighlighter,
  HwSettingTab: HwSettingTab,
  ensureAnnotationFolder: ensureAnnotationFolder,
  rectExitPoint: rectExitPoint,
  findScrollableContainer: findScrollableContainer
};
