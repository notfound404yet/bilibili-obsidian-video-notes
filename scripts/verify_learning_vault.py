#!/usr/bin/env python3
"""Verify a Bilibili-course Obsidian learning vault against lesson_index.json.

Only the Python standard library is used: MP4 (mvhd/tkhd) and JPEG/PNG sizes are
parsed directly, so ffprobe is not required.

Exit code 0 only when every check category passes.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import struct
import sys
import urllib.parse
from collections import Counter
from pathlib import Path

EDGE_TYPES = {
    "prerequisite": "前置",
    "follows": "顺承",
    "related": "关联",
    "confusable": "易混淆",
    "application": "应用",
}
EDGE_LABELS = set(EDGE_TYPES.values())
CANVAS_SIDES = {"top", "right", "bottom", "left"}
CANVAS_ENDS = {"none", "arrow"}
DURATION_TOLERANCE_DEFAULT = 2.0

_MP4_CACHE: dict[str, tuple[int, int, float] | None] = {}


# --------------------------------------------------------------------------
# Low-level media parsers (stdlib only)
# --------------------------------------------------------------------------
def _iter_boxes(buf: bytes, start: int, end: int):
    i = start
    while i + 8 <= end:
        size, typ = struct.unpack(">I4s", buf[i : i + 8])
        header = 8
        if size == 1:
            if i + 16 > end:
                break
            size = struct.unpack(">Q", buf[i + 8 : i + 16])[0]
            header = 16
        elif size == 0:
            size = end - i
        if size < header or i + size > end:
            break
        yield typ.decode("latin-1"), i + header, i + size
        i += size


def _find_box(buf: bytes, start: int, end: int, name: str):
    for typ, bstart, bend in _iter_boxes(buf, start, end):
        if typ == name:
            return bstart, bend
    return None


def parse_mp4(path: Path) -> tuple[int, int, float] | None:
    """Return (width, height, duration_seconds) or None."""
    key = str(path)
    if key in _MP4_CACHE:
        return _MP4_CACHE[key]
    try:
        with open(path, "rb") as f:
            f.seek(0, os.SEEK_END)
            total = f.tell()
            f.seek(0)
            moov = None
            pos = 0
            while pos + 8 <= total:
                f.seek(pos)
                hdr = f.read(16)
                if len(hdr) < 8:
                    break
                size, typ = struct.unpack(">I4s", hdr[:8])
                header = 8
                if size == 1:
                    if len(hdr) < 16:
                        break
                    size = struct.unpack(">Q", hdr[8:16])[0]
                    header = 16
                elif size == 0:
                    size = total - pos
                if size < header:
                    break
                if typ == b"moov":
                    f.seek(pos + header)
                    moov = f.read(size - header)
                    break
                pos += size
        if moov is None:
            _MP4_CACHE[key] = None
            return None
        mvhd = _find_box(moov, 0, len(moov), "mvhd")
        if mvhd is None:
            _MP4_CACHE[key] = None
            return None
        ms, me = mvhd
        body = moov[ms:me]
        if len(body) < 20:
            _MP4_CACHE[key] = None
            return None
        version = body[0]
        if version == 1:
            if len(body) < 32:
                _MP4_CACHE[key] = None
                return None
            timescale, duration = struct.unpack(">IQ", body[20:32])
        else:
            timescale, duration = struct.unpack(">II", body[12:20])
        if not timescale:
            _MP4_CACHE[key] = None
            return None
        seconds = duration / float(timescale)

        best_w = best_h = 0
        for typ, bstart, bend in _iter_boxes(moov, 0, len(moov)):
            if typ != "trak":
                continue
            tk = _find_box(moov, bstart, bend, "tkhd")
            if tk is None:
                continue
            tb = moov[tk[0] : tk[1]]
            if len(tb) < 8:
                continue
            # width/height are the last 8 bytes of tkhd (16.16 fixed point)
            w = struct.unpack(">I", tb[-8:-4])[0] / 65536.0
            h = struct.unpack(">I", tb[-4:])[0] / 65536.0
            if w * h > best_w * best_h:
                best_w, best_h = int(round(w)), int(round(h))
        if best_w <= 0 or best_h <= 0:
            _MP4_CACHE[key] = None
            return None
        _MP4_CACHE[key] = (best_w, best_h, seconds)
        return _MP4_CACHE[key]
    except OSError:
        _MP4_CACHE[key] = None
        return None


_JPEG_SOF = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}


def parse_image_size(path: Path) -> tuple[int, int] | None:
    try:
        data = path.read_bytes()
    except OSError:
        return None
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", data[16:24])
    if len(data) >= 4 and data[:2] == b"\xff\xd8":
        i = 2
        n = len(data)
        while i + 4 <= n:
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker == 0xFF:
                i += 1
                continue
            if marker in (0xD8, 0xD9, 0x01) or 0xD0 <= marker <= 0xD7:
                i += 2
                continue
            seg_len = struct.unpack(">H", data[i + 2 : i + 4])[0]
            if seg_len < 2:
                return None
            if marker in _JPEG_SOF:
                if i + 9 > n:
                    return None
                h, w = struct.unpack(">HH", data[i + 5 : i + 9])
                return int(w), int(h)
            i += 2 + seg_len
    return None


# --------------------------------------------------------------------------
# Small helpers
# --------------------------------------------------------------------------
def rel_posix(p: Path, root: Path) -> str:
    return p.relative_to(root).as_posix()


def walk_vault(root: Path):
    """Yield files under root, skipping hidden dirs and nested vaults."""
    files: list[Path] = []
    nested: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(root):
        dp = Path(dirpath)
        keep = []
        for d in sorted(dirnames):
            if d.startswith("."):
                continue
            if dp != root and (dp / d / ".obsidian").is_dir():
                nested.append(dp / d)
                continue
            keep.append(d)
        dirnames[:] = keep
        for fn in sorted(filenames):
            files.append(dp / fn)
    return files, nested


def parse_frontmatter(text: str) -> dict[str, str]:
    if not text.startswith("---"):
        return {}
    m = re.match(r"^---\s*\n(.*?)\n---\s*(?:\n|$)", text, re.S)
    if not m:
        return {}
    fm: dict[str, str] = {}
    for line in m.group(1).splitlines():
        if not line.strip() or line.lstrip().startswith(("#", "-")) or line[0] in " \t":
            continue
        if ":" in line:
            k, v = line.split(":", 1)
            v = v.strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            fm[k.strip()] = v
    return fm


def iter_clean_lines(text: str):
    """Yield (lineno, line) with fenced code blocks and inline code removed."""
    fence: str | None = None
    for i, line in enumerate(text.splitlines(), 1):
        s = line.lstrip()
        if fence is not None:
            if s.startswith(fence):
                fence = None
            continue
        if s.startswith("```") or s.startswith("~~~"):
            fence = s[:3]
            continue
        clean = re.sub(r"`[^`]*`", "", line)
        yield i, clean


def parse_frontmatter_tags(text: str) -> set[str]:
    """Return tag values from YAML frontmatter (inline list or block list)."""
    if not text.startswith("---"):
        return set()
    m = re.match(r"^---\s*\n(.*?)\n---\s*(?:\n|$)", text, re.S)
    if not m:
        return set()
    tags: set[str] = set()
    in_tags = False
    for line in m.group(1).splitlines():
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        if in_tags and line.lstrip().startswith("-"):
            tag = line.lstrip()[1:].strip().strip("\"'").lstrip("#")
            if tag:
                tags.add(tag)
            continue
        in_tags = False
        if line[0] in " \t" or ":" not in line:
            continue
        k, v = line.split(":", 1)
        if k.strip() != "tags":
            continue
        v = v.strip()
        if not v:
            in_tags = True
        elif v.startswith("[") and v.endswith("]"):
            for part in v[1:-1].split(","):
                tag = part.strip().strip("\"'").lstrip("#")
                if tag:
                    tags.add(tag)
        else:
            tag = v.strip("\"'").lstrip("#")
            if tag:
                tags.add(tag)
    return tags


def _seconds_from_label(alias: str) -> int | None:
    matches = re.findall(r"(\d{1,2}):(\d{2})(?::(\d{2}))?", alias)
    if not matches:
        return None
    a, b, c = matches[-1]
    if c:
        return int(a) * 3600 + int(b) * 60 + int(c)
    return int(a) * 60 + int(b)


WIKI_RE = re.compile(r"(!?)\[\[([^\[\]\n]+?)\]\]")
MD_LINK_RE = re.compile(r"!?\[[^\]\n]*\]\((?:<([^>\n]+)>|([^)\n]+))\)")
BILI_TIME_RE = re.compile(r"[?&]p=(\d+)&(?:amp;)?t=(\d+)")
STUDY_GRAPH_RE = re.compile(r"```study-graph[ \t]*\r?\n(.*?)```", re.S)
ENTRY_KIND = "课程视频"
KP_KIND = "知识点"
SUMMARY_KIND = "章节总结"
SUMMARY_TITLE = "本章思维导图"
SUMMARY_CONCLUSION_HEADING = "核心结论"
SUMMARY_IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".avif")
EXPECTED_DOC_PLUGIN_VERSION = "0.7.1"
REQUIRED_PLUGIN_VERSION = "0.7.1"
DEFAULT_EXTRA_HEIGHT = 0
ANNOTATION_DIR = "手写批注"
ANNOTATION_COLORS = {"black", "red", "blue"}
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{3,8}$")
PEN_WIDTH_MIN = 2
PEN_WIDTH_MAX = 24
WIDTH_FACTOR_MIN = 0.2
WIDTH_FACTOR_MAX = 2.5
CANVAS_CARD_W = 440
CANVAS_CARD_H_MIN = 180
CANVAS_CARD_H_MAX = 900
CANVAS_WIKILINK_RE = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]")
OLD_DOC_PHRASES = ("0.2.0", "0.3.1", "0.4.0", "0.4.1", "0.4.2", "0.5.0", "0.5.1", "Live Preview 都可用", "Live Preview 截图手写", "打开 ↗", "文件节点", "新标签")
# study-ai-assistant 现行版本号（0.2.0 起）是合法引用，检查 study-notes-enhanced 旧版本文案前先剔除 AI 插件现行版本引用（不豁免其它旧版本号）
# 1.6.0 起 study-notes-enhanced 为 0.5.1、study-ai-assistant 为 0.6.0；1.7.0 起 study-ai-assistant 为 0.7.0，1.7.1 起为 0.7.1，1.8.0 起 study-notes-enhanced 为 0.6.0（study-ai-assistant 仍为 0.7.1），0.5.0 与 0.5.1 已列入旧文案清单；剔除逻辑只在 AI 现行版本号进入旧文案清单时生效
REQUIRED_AI_PLUGIN_VERSION = "0.7.1"
AI_PLUGIN_VERSION_MENTION_RE = re.compile(r"study-ai-assistant[^\n]{0,16}" + re.escape(REQUIRED_AI_PLUGIN_VERSION))
PLUGIN_POSITIVE_KEYWORDS = (
    ("penWidth", "0.4.2 笔尖粗细 penWidth"),
    ("sanitizePenWidth", "0.4.2 笔尖粗细上限 24"),
    ("taperStrokePoints", "0.4.2 顺滑笔锋"),
    ("sn-hw-width", "0.4.2 工具栏粗细滑杆"),
    (f"DEFAULT_EXTRA_HEIGHT = {DEFAULT_EXTRA_HEIGHT}", "0.4.2 默认闭合（默认扩展高度 0）"),
    ("isInEditorContext", "0.4.2 编辑区祖先统一拒绝（严格阅读模式）"),
    ("contenteditable", "0.4.2 手写层 contenteditable 隔离"),
    ("知识地图/knowledge_graph.json", "Pxx 联动高亮读取 vault 图谱数据"),
    ("重新扫描截图手写", "手写主动扫描的命令入口"),
    ("fingerClickToggle", "0.6.0 手指轻点反复切换开关"),
    ("touchTrigger", "0.6.0 手指触发方式 single/double"),
    ("TOOL_TOUCH_DOUBLE_DELAY_MS", "0.6.0 双击触发等待窗口"),
    ("showClearButton", "0.6.0 清空按钮默认隐藏"),
    ("HwSettingTab", "0.6.0 原生手写设置页"),
    ("打开手写设置", "0.6.0 打开手写设置命令"),
    ("defaultPenWidth", "0.7.0 默认笔尖粗细设置"),
)
PLUGIN_FORBIDDEN_KEYWORDS = ("CanvasFileNavigator", "sn-canvas-open-btn", "openFile", "expectLivePreview")

REQUIRED_AI_PLUGIN_ID = "study-ai-assistant"
AI_PLUGIN_POSITIVE_KEYWORDS = (
    (("chat/completions",), "OpenAI 兼容 chat/completions 请求"),
    (("requestUrl",), "Obsidian requestUrl 网络请求"),
    (("secretStorage",), "API Key 存入设备安全存储 secretStorage（不写 data.json）"),
    (("MarkdownRenderer",), "回答使用 MarkdownRenderer 渲染"),
    (("data:image", "base64,"), "截图以 Data URL 多模态发送"),
    (("snapdom",), "页面渲染截图（SnapDOM 单一路径）"),
    (("excludeMode",), "页面渲染截图排除助手面板（excludeMode）"),
    (("data-saia-root",), "页面渲染截图忽略助手根节点（data-saia-root）"),
    (("maxSide",), "页面渲染截图分辨率上限（maxSide / maxPixels）"),
)
AI_PLUGIN_MANIFEST_FORBIDDEN_FIELDS = ("apiKey", "api_key", "secret", "secretKey", "token")
AI_PLUGIN_EMBEDDED_KEY_RE = re.compile(r"sk-[A-Za-z0-9_-]{20,}")


def _is_num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _boxes_overlap(a: dict, b: dict) -> bool:
    return (a["x"] < b["x"] + b["w"] and b["x"] < a["x"] + a["w"]
            and a["y"] < b["y"] + b["h"] and b["y"] < a["y"] + a["h"])


def _study_graph_blocks(text: str) -> list[str]:
    return STUDY_GRAPH_RE.findall(text)


def _parse_study_opts(body: str) -> dict[str, str]:
    opts: dict[str, str] = {}
    for line in body.splitlines():
        m = re.match(r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.*?)\s*$", line)
        if m:
            opts[m.group(1)] = m.group(2)
    return opts


def _check_annotation_json(rep: "Report", cat: str, rel: str, data) -> None:
    rep.add(cat, isinstance(data, dict), f"{rel} 顶层不是 JSON 对象")
    if not isinstance(data, dict):
        return
    rep.add(cat, data.get("version") == 1, f"{rel} version={data.get('version')!r} 应为 1")
    rep.add(cat, isinstance(data.get("image"), str) and bool(data["image"].strip()), f"{rel} image 应为非空字符串")
    rep.add(cat, _is_num(data.get("imageHeight")) and data["imageHeight"] > 0, f"{rel} imageHeight 应为 >0 的有限数值")
    eh = data.get("extraHeight")
    rep.add(cat, _is_num(eh) and 0 <= eh <= 6000, f"{rel} extraHeight={eh!r} 应在 0..6000")
    if "penWidth" in data:
        pw = data["penWidth"]
        rep.add(cat, isinstance(pw, int) and not isinstance(pw, bool) and PEN_WIDTH_MIN <= pw <= PEN_WIDTH_MAX,
                f"{rel} penWidth={pw!r} 应为 {PEN_WIDTH_MIN}..{PEN_WIDTH_MAX} 的整数")
    strokes = data.get("strokes")
    rep.add(cat, isinstance(strokes, list), f"{rel} strokes 应为数组")
    if not isinstance(strokes, list):
        return
    for i, st in enumerate(strokes):
        if not isinstance(st, dict):
            rep.fail(cat, f"{rel} strokes[{i}] 不是对象")
            continue
        color = st.get("color")
        rep.add(cat, isinstance(color, str) and (color in ANNOTATION_COLORS or bool(HEX_COLOR_RE.match(color))),
                f"{rel} strokes[{i}] color={color!r} 非法")
        w = st.get("width")
        rep.add(cat, _is_num(w) and 1 <= w <= 40, f"{rel} strokes[{i}] width={w!r} 应在 1..40")
        pts = st.get("points")
        rep.add(cat, isinstance(pts, list) and len(pts) > 0, f"{rel} strokes[{i}] points 应为非空数组")
        if not isinstance(pts, list):
            continue
        bad_pt = None
        for j, pt in enumerate(pts):
            okp = isinstance(pt, (list, tuple)) and len(pt) in (2, 3) and _is_num(pt[0]) and _is_num(pt[1]) \
                and 0 <= pt[0] <= 2000 and 0 <= pt[1] <= 40000
            if okp and len(pt) == 3:
                okp = _is_num(pt[2]) and WIDTH_FACTOR_MIN <= pt[2] <= WIDTH_FACTOR_MAX
            if not okp:
                bad_pt = (j, pt)
                break
        rep.add(cat, bad_pt is None, f"{rel} strokes[{i}].points 存在越界或非数值点（[x,y] 旧格式或 [x,y,widthFactor] 0.4.0 笔锋）: {bad_pt!r}")


class Report:
    def __init__(self):
        self.cats: dict[str, dict] = {}
        self.fails: list[tuple[str, str]] = []

    def add(self, cat: str, ok: bool, msg: str = ""):
        c = self.cats.setdefault(cat, {"ok": 0, "fail": 0})
        if ok:
            c["ok"] += 1
        else:
            c["fail"] += 1
            self.fails.append((cat, msg))

    def fail(self, cat: str, msg: str):
        self.add(cat, False, msg)

    def summary(self, max_errors: int) -> bool:
        order = list(self.cats.keys())
        total_fail = len(self.fails)
        for cat in order:
            c = self.cats[cat]
            if c["fail"] == 0:
                print(f"[OK]   {cat}: {c['ok']} 项通过")
            else:
                print(f"[FAIL] {cat}: {c['ok']} 通过 / {c['fail']} 失败")
        if self.fails:
            print("\n失败详情" + (f"（仅列前 {max_errors} 条，共 {total_fail} 条）" if total_fail > max_errors else ""))
            for cat, msg in self.fails[:max_errors]:
                print(f"  - [{cat}] {msg}")
        print("\nRESULT:", "PASS" if total_fail == 0 else "FAIL")
        return total_fail == 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Validate an Obsidian learning vault produced from a Bilibili course.")
    ap.add_argument("--vault", required=True, help="Obsidian vault directory")
    ap.add_argument("--index", required=True, help="lesson_index.json path")
    ap.add_argument("--graph", default=None, help="knowledge_graph.json path (default: index dir/knowledge_graph.json)")
    ap.add_argument("--allow-lower-resolution", action="store_true", help="allow videos/screenshots below 1920x1080")
    ap.add_argument("--expected-width", type=int, default=1920)
    ap.add_argument("--expected-height", type=int, default=1080)
    ap.add_argument("--duration-tolerance", type=float, default=DURATION_TOLERANCE_DEFAULT)
    ap.add_argument("--max-errors", type=int, default=100)
    args = ap.parse_args()

    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    vault = Path(args.vault).resolve()
    index_path = Path(args.index).resolve()
    graph_path = Path(args.graph).resolve() if args.graph else index_path.parent / "knowledge_graph.json"
    rep = Report()
    key_files: set[str] = set()
    entry_files: set[str] = set()
    kp_files: set[str] = set()
    summary_files: set[str] = set()
    sg_total = 0
    hw_count = 0

    if not vault.is_dir():
        print(f"[FAIL] vault 目录不存在: {vault}")
        print("\nRESULT: FAIL")
        return 1
    if not index_path.is_file():
        print(f"[FAIL] lesson_index 不存在: {index_path}")
        print("\nRESULT: FAIL")
        return 1
    try:
        index = json.loads(index_path.read_text(encoding="utf-8"))
    except Exception as e:
        print(f"[FAIL] lesson_index 解析失败: {e}")
        print("\nRESULT: FAIL")
        return 1

    exp_w, exp_h = args.expected_width, args.expected_height
    tol = args.duration_tolerance

    # Files in vault (excluding hidden + nested vaults)
    all_files, nested_vaults = walk_vault(vault)
    rel_files = {rel_posix(f, vault) for f in all_files}
    basename_map: dict[str, list[str]] = {}
    for r in rel_files:
        basename_map.setdefault(r.rsplit("/", 1)[-1], []).append(r)

    def resolve_target(raw: str, cur_rel: str) -> str | None:
        t = urllib.parse.unquote(raw.strip().replace("\\", "/"))
        if t.startswith("./"):
            t = t[2:]
        t = t.lstrip("/")
        if not t:
            return None
        variants = [t, t + ".md", t + ".canvas"]
        cur_dir = cur_rel.rsplit("/", 1)[0] if "/" in cur_rel else ""
        for v in variants:
            tried = [v]
            if cur_dir:
                tried.append(cur_dir + "/" + v)
            for cand in tried:
                norm = os.path.normpath(cand).replace("\\", "/")
                if norm.startswith("../") or norm == "..":
                    continue
                if norm in rel_files:
                    return norm
        base = t.rsplit("/", 1)[-1]
        for b in (base, base + ".md", base + ".canvas"):
            lst = basename_map.get(b)
            if lst:
                if len(lst) == 1:
                    return lst[0]
                for r in lst:
                    if r == t or r.endswith("/" + t):
                        return r
                return sorted(lst)[0]
        return None

    # ---------------------------------------------------------------- index
    cat = "index"
    required_top = ["bvid", "title", "url", "totalLessons", "totalDurationSec", "screenshotsDir", "lessons"]
    for k in required_top:
        rep.add(cat, k in index and index[k] not in (None, ""), f"index 缺少字段 {k}")
    lessons = index.get("lessons") or []
    N = int(index.get("totalLessons") or 0)
    rep.add(cat, N == len(lessons) and N > 0, f"totalLessons={index.get('totalLessons')} 与 lessons 数 {len(lessons)} 不一致")
    base = str(index.get("url", "")).rstrip("/")
    bvid = str(index.get("bvid", ""))
    rep.add(cat, bool(bvid) and bvid in base, f"bvid={bvid} 未出现在 url={base}")
    p_values = [l.get("p") for l in lessons]
    rep.add(cat, p_values == list(range(1, len(lessons) + 1)), f"分 P 序号不连续: {p_values[:10]}...")
    sum_dur = sum(int(l.get("durationSec") or 0) for l in lessons)
    rep.add(cat, sum_dur == int(index.get("totalDurationSec") or 0), f"时长合计 {sum_dur} != totalDurationSec {index.get('totalDurationSec')}")
    sdir = str(index.get("screenshotsDir") or "")
    rep.add(cat, bool(sdir) and "/" not in sdir and "\\" not in sdir, f"screenshotsDir 非法: {sdir}")

    lesson_by_p: dict[int, dict] = {}
    section_by_id: dict[str, tuple[int, dict]] = {}
    section_by_lesson: dict[int, list[dict]] = {}
    sec_ids: list[str] = []
    shot_files_idx: set[str] = set()
    for lesson in lessons:
        cat = "index"
        p = int(lesson.get("p") or 0)
        lesson_by_p[p] = lesson
        dur = int(lesson.get("durationSec") or 0)
        rep.add(cat, dur > 0, f"P{p:02d} durationSec 非法: {dur}")
        rep.add(cat, bool(str(lesson.get("title") or "").strip()), f"P{p:02d} 缺 title")
        video = str(lesson.get("video") or "")
        rep.add(cat, video == f"videos/p{p:02d}.mp4", f"P{p:02d} video={video!r} 应为 videos/p{p:02d}.mp4")
        rep.add(cat, str(lesson.get("videoUrl") or "") == f"{base}/?p={p}&t=0", f"P{p:02d} videoUrl 应为 {base}/?p={p}&t=0")
        secs = lesson.get("sections") or []
        rep.add(cat, len(secs) > 0, f"P{p:02d} 没有 sections")
        section_by_lesson[p] = secs
        prev_end = 0
        for si, sec in enumerate(secs):
            sid = str(sec.get("id") or "")
            st, en = sec.get("startSec"), sec.get("endSec")
            if not isinstance(st, int) or not isinstance(en, int):
                rep.fail(cat, f"P{p:02d} {sid} startSec/endSec 非整数")
                continue
            rep.add(cat, re.match(rf"^p{p:02d}-s\d+$", sid) is not None, f"P{p:02d} section id 格式非法: {sid}")
            rep.add(cat, sid not in section_by_id, f"section id 重复: {sid}")
            rep.add(cat, st >= 0 and en > st, f"{sid} 时间区间非法 [{st},{en})")
            if si == 0:
                rep.add(cat, st == 0, f"P{p:02d} 首节 startSec={st} 应为 0")
            else:
                rep.add(cat, st == prev_end, f"P{p:02d} {sid} startSec={st} 与上节 end={prev_end} 不连续")
            rep.add(cat, bool(str(sec.get("title") or "").strip()), f"{sid} 缺 title")
            rep.add(cat, str(sec.get("url") or "") == f"{base}/?p={p}&t={st}", f"{sid} url 应为 {base}?p={p}&t={st}")
            prev_end = en
            section_by_id[sid] = (p, sec)
            sec_ids.append(sid)
        if secs:
            last = secs[-1]
            rep.add(cat, last.get("endSec") == dur, f"P{p:02d} 末节 endSec={last.get('endSec')} 应等于 durationSec={dur}")
        shots = lesson.get("screenshots") or []
        for shot in shots:
            fname = str(shot.get("file") or "")
            m = re.match(r"^p(\d+)_(\d{4})_.+\.(jpg|jpeg|png)$", fname)
            rep.add(cat, m is not None, f"P{p:02d} 截图文件名非法: {fname}")
            if m:
                rep.add(cat, int(m.group(1)) == p, f"{fname} 的 P 号与所属 P{p:02d} 不一致")
                mmss = int(m.group(2))
                expect_sec = (mmss // 100) * 60 + (mmss % 100)
                rep.add(cat, shot.get("sec") == expect_sec, f"{fname} 文件名时间 {mmss:04d} 与 sec={shot.get('sec')} 不一致")
            sec = shot.get("sec")
            ok_in = False
            for s in secs:
                if isinstance(s.get("startSec"), int) and isinstance(s.get("endSec"), int) and s["startSec"] <= sec <= s["endSec"]:
                    ok_in = True
                    break
            rep.add(cat, ok_in, f"{fname} sec={sec} 不在本节任何时间段内")
            rep.add(cat, shot.get("url") == f"{base}/?p={p}&t={sec}", f"{fname} url 应为 {base}?p={p}&t={sec}")
            rep.add(cat, bool(str(shot.get("caption") or "").strip()), f"{fname} 缺 caption")
            rep.add(cat, fname not in shot_files_idx, f"截图文件名重复: {fname}")
            shot_files_idx.add(fname)
    # extra screenshots on disk
    sdir_path = vault / sdir
    if sdir_path.is_dir():
        disk_shots = {f.name for f in sdir_path.iterdir() if f.is_file() and not f.name.startswith(".")}
        extra = sorted(disk_shots - shot_files_idx)
        rep.add(cat, not extra, f"{sdir}/ 存在索引外截图: {extra[:5]}")
    else:
        rep.fail(cat, f"截图目录不存在: {sdir}")

    # ---------------------------------------------------------------- videos
    cat = "videos"
    actual_dur: dict[int, float] = {}
    video_durations: dict[str, float] = {}
    for p in range(1, len(lessons) + 1):
        lesson = lesson_by_p.get(p)
        if not lesson:
            continue
        vp = vault / f"videos/p{p:02d}.mp4"
        if not vp.is_file():
            rep.fail(cat, f"缺少视频 {vp.relative_to(vault).as_posix()}")
            continue
        info = parse_mp4(vp)
        if info is None:
            rep.fail(cat, f"视频无法解析 MP4 头: {vp.relative_to(vault).as_posix()}")
            continue
        w, h, secs = info
        actual_dur[p] = secs
        video_durations[f"videos/p{p:02d}.mp4"] = secs
        rep.add(cat, (w >= exp_w and h >= exp_h) or args.allow_lower_resolution, f"P{p:02d} 视频分辨率 {w}x{h} 低于 {exp_w}x{exp_h}（源视频确实低清时需显式加 --allow-lower-resolution）")
        if h:
            ratio = w / h
            rep.add(cat, abs(ratio - exp_w / exp_h) < 0.02, f"P{p:02d} 视频宽高比 {ratio:.3f} 不是 {exp_w}:{exp_h}")
        diff = abs(secs - float(lesson.get("durationSec") or 0))
        rep.add(cat, diff <= tol, f"P{p:02d} 视频实际时长 {secs:.1f}s 与索引 {lesson.get('durationSec')}s 相差 {diff:.1f}s > {tol}s")
    # remove duplicate count of resolution pass added twice
    # (the extra rep.add above mirrors the conditional; acceptable but avoid noise)

    # ----------------------------------------------------------- lesson notes
    cat = "lesson-notes"
    notes_dir = vault / "课程笔记"
    note_by_p: dict[int, Path] = {}
    if not notes_dir.is_dir():
        rep.fail(cat, "缺少 课程笔记/ 目录")
    else:
        md_files = sorted(f for f in notes_dir.glob("*.md") if not f.name.startswith("."))
        for p, lesson in lesson_by_p.items():
            cands = []
            explicit = lesson.get("note")
            if explicit and (vault / explicit).is_file():
                cands = [vault / explicit]
            else:
                for f in md_files:
                    if re.match(rf"^P0*{p}(?![0-9])", f.stem):
                        cands.append(f)
            if len(cands) != 1:
                rep.fail(cat, f"P{p:02d} 课程笔记匹配到 {len(cands)} 个文件（应为 1）")
                continue
            nf = cands[0]
            note_by_p[p] = nf
            text = nf.read_text(encoding="utf-8", errors="replace")
            rel = rel_posix(nf, vault)
            video = f"videos/p{p:02d}.mp4"
            for sec in section_by_lesson.get(p, []):
                st = sec.get("startSec")
                rep.add(cat, f"[[{video}#t={st}|" in text, f"{rel} 缺少小节链接 [[{video}#t={st}|")
                rep.add(cat, f"?p={p}&t={st}" in text, f"{rel} 缺少 B 站备用 ?p={p}&t={st}")
            for shot in lesson.get("screenshots") or []:
                sec = shot.get("sec")
                fname = shot.get("file")
                rep.add(cat, f"![[{sdir}/{fname}" in text, f"{rel} 缺少截图嵌入 ![[{sdir}/{fname}]]")
                rep.add(cat, f"[[{video}#t={sec}|" in text, f"{rel} 缺少截图时间链接 [[{video}#t={sec}|")
                rep.add(cat, f"?p={p}&t={sec}" in text, f"{rel} 缺少截图 B 站备用 ?p={p}&t={sec}")
            # 每课首节（startSec=0）的 ### 标题行必须以真实视频标题 lesson.title 开头（而非 section 标题）
            first_sec = next((s for s in section_by_lesson.get(p, []) if s.get("startSec") == 0), None)
            if first_sec is not None:
                title_line = ""
                for ln in text.splitlines():
                    if ln.startswith("### ") and f"[[{video}#t=0|" in ln:
                        title_line = ln
                        break
                head_part = title_line.split(" · ")[0]
                want_title = str(lesson.get("title") or "").strip()
                rep.add(cat, bool(title_line) and bool(want_title) and want_title in head_part,
                        f"{rel} 首节 ### 标题行未显示真实视频标题 {want_title!r}（应为 '### [[{video}#t=0|00:00]] {want_title} · [B 站 00:00](...)'）")
        # extra course notes
        claimed = {f.name for f in note_by_p.values()}
        extra_notes = [f.name for f in md_files if f.name not in claimed]
        rep.add(cat, not extra_notes, f"课程笔记/ 存在无法对应到 index 的笔记: {extra_notes[:5]}")

    # ------------------------------------------------------------ screenshots
    cat = "screenshots"
    if sdir_path.is_dir():
        for fname in sorted(shot_files_idx):
            fp = sdir_path / fname
            rep.add(cat, fp.is_file(), f"缺少截图文件 {sdir}/{fname}")
            if not fp.is_file():
                continue
            size = parse_image_size(fp)
            if size is None:
                rep.fail(cat, f"图片无法解析尺寸: {sdir}/{fname}")
                continue
            w, h = size
            ok = (w >= exp_w and h >= exp_h) or args.allow_lower_resolution
            rep.add(cat, ok, f"{sdir}/{fname} 尺寸 {w}x{h} 低于 {exp_w}x{exp_h}")
            rep.add(cat, abs(w / h - exp_w / exp_h) < 0.02 if h else False, f"{sdir}/{fname} 尺寸 {w}x{h} 宽高比异常")
    else:
        rep.fail(cat, f"截图目录不存在: {sdir}")

    # -------------------------------------------------- overview / appendix
    cat = "overview"
    overview = vault / "00 课程总览.md"
    overview_resolved: set[str] = set()
    if not overview.is_file():
        rep.fail(cat, "缺少 00 课程总览.md")
    else:
        ot = overview.read_text(encoding="utf-8", errors="replace")
        for _, line in iter_clean_lines(ot):
            for m in WIKI_RE.finditer(line):
                inner = m.group(2)
                tgt = re.split(r"(?<!\\)\|", inner, maxsplit=1)[0].strip()
                tgt = tgt.split("#", 1)[0]
                if tgt:
                    r = resolve_target(tgt, "00 课程总览.md")
                    if r:
                        overview_resolved.add(r)
        for p, nf in note_by_p.items():
            r = rel_posix(nf, vault)
            rep.add(cat, r in overview_resolved, f"00 课程总览.md 未链接课程笔记 {r}")
        rep.add(cat, "知识地图/知识点总目录.md" in overview_resolved, "00 课程总览.md 未链接 知识地图/知识点总目录.md")
        rep.add(cat, "<!-- KG-MAP-START -->" in ot and "<!-- KG-MAP-END -->" in ot, "00 课程总览.md 缺少成对的 KG-MAP 标记（知识地图区块）")
        rep.add(cat, "```study-graph" not in ot, "00 课程总览.md 仍包含 study-graph 代码块（1.2.0 起改用 Canvas 跳转）")
    toc = vault / "知识地图/知识点总目录.md"
    rep.add(cat, toc.is_file(), "缺少 知识地图/知识点总目录.md")
    toc_resolved: set[str] = set()
    if toc.is_file():
        tt = toc.read_text(encoding="utf-8", errors="replace")
        for _, line in iter_clean_lines(tt):
            for m in WIKI_RE.finditer(line):
                inner = m.group(2)
                tgt = re.split(r"(?<!\\)\|", inner, maxsplit=1)[0].strip()
                tgt = tgt.split("#", 1)[0]
                if tgt:
                    r = resolve_target(tgt, "知识地图/知识点总目录.md")
                    if r:
                        toc_resolved.add(r)
    app_dir = vault / "附录"
    app_mds = sorted(f for f in app_dir.glob("*.md")) if app_dir.is_dir() else []
    rep.add(cat, len(app_mds) >= 1, "附录/ 下没有 md 文档")

    # -------------------------------------------------------- knowledge graph
    cat = "graph"
    graph = None
    if not graph_path.is_file():
        rep.fail(cat, f"缺少 knowledge_graph.json: {graph_path}")
    else:
        try:
            graph = json.loads(graph_path.read_text(encoding="utf-8"))
            rep.add(cat, True)
        except Exception as e:
            rep.fail(cat, f"knowledge_graph.json 解析失败: {e}")
    if graph is not None:
        nodes = graph.get("nodes") or []
        edges = graph.get("edges") or []
        chapters = graph.get("chapters") or []
        meta = graph.get("meta") or {}
        node_ids: list[str] = []
        kp_ids: set[str] = set()
        node_files: set[str] = set()
        node_map: dict[str, dict] = {}
        req_node_keys = ["id", "kind", "title", "file", "lesson", "lesson_title", "chapter", "chapter_title", "start_sec", "end_sec", "url"]
        rep.add(cat, len(nodes) > 0, "nodes 为空")
        for idx_n, n in enumerate(nodes):
            nid = str(n.get("id") or "")
            kind = n.get("kind")
            rep.add(cat, bool(nid), f"node #{idx_n} 缺 id")
            rep.add(cat, kind in (ENTRY_KIND, KP_KIND, SUMMARY_KIND), f"node #{idx_n} kind={kind!r} 应为 {ENTRY_KIND}、{KP_KIND} 或 {SUMMARY_KIND}: {nid}")
            for k in req_node_keys:
                if k not in n or n[k] in (None, ""):
                    rep.fail(cat, f"node #{idx_n} 缺字段 {k}: {n.get('id')}")
            if kind == ENTRY_KIND:
                rep.add(cat, "kp_id" in n and n.get("kp_id") is None, f"{nid} 课程视频入口 kp_id 应为 null（实际 {n.get('kp_id')!r}）")
                rep.add(cat, n.get("start_sec") == 0, f"{nid} 课程视频入口应为该课首节 start_sec=0（实际 {n.get('start_sec')!r}）")
            elif kind == KP_KIND:
                kp = str(n.get("kp_id") or "")
                rep.add(cat, re.match(r"^KP\d+$", kp) is not None, f"{nid} kp_id 格式非法: {kp!r}")
                rep.add(cat, kp not in kp_ids, f"kp_id 重复: {kp}")
                kp_ids.add(kp)
            rep.add(cat, nid not in node_map, f"node id 重复: {nid}")
            node_ids.append(nid)
            node_map[nid] = n
            nf = str(n.get("file") or "").replace("\\", "/")
            rep.add(cat, nf not in node_files, f"node file 重复: {nf}")
            node_files.add(nf)
            fp = vault / nf
            rep.add(cat, fp.is_file(), f"节点笔记文件不存在: {nf}")
            if kind == ENTRY_KIND:
                entry_files.add(nf)
                rep.add(cat, nf.startswith("课程视频/") and nf.endswith(".md"), f"{nid} 课程视频入口 file 路径应在 课程视频/*.md: {nf}")
                if fp.is_file():
                    ntext = fp.read_text(encoding="utf-8", errors="replace")
                    fm = parse_frontmatter(ntext)
                    rep.add(cat, fm.get("type") == ENTRY_KIND, f"{nf} frontmatter type 应为 {ENTRY_KIND}（实际 {fm.get('type')!r}）")
                    rep.add(cat, ENTRY_KIND in parse_frontmatter_tags(ntext), f"{nf} frontmatter tags 缺少 {ENTRY_KIND}")
                    rep.add(cat, fm.get("chapter") == str(n.get("chapter_title") or ""), f"{nf} frontmatter chapter={fm.get('chapter')!r} 与 graph {n.get('chapter_title')!r} 不一致")
                    h1 = re.search(r"(?m)^#\s+(.+?)\s*$", ntext)
                    rep.add(cat, h1 is not None and h1.group(1).strip() == str(n.get("lesson_title") or "").strip(),
                            f"{nf} H1 应为真实视频标题 {n.get('lesson_title')!r}")
                    allowed_lessons = {str(n.get("lesson_title") or "")}
                    lp = re.match(r"^P0*(\d+)$", str(n.get("lesson") or ""))
                    if lp:
                        allowed_lessons.add(f"P{int(lp.group(1)):02d} {n.get('lesson_title')}")
                    rep.add(cat, fm.get("lesson") in allowed_lessons, f"{nf} frontmatter lesson={fm.get('lesson')!r} 与 graph {n.get('lesson_title')!r} 不一致（允许 'Pxx 标题' 形式）")
                    rep.add(cat, nf in toc_resolved, f"知识点总目录未链接课程视频入口 {nf}")
                    local_link = str(n.get("local_link") or "")
                    rep.add(cat, bool(local_link) and f"[[{local_link}|" in ntext, f"{nf} 缺少本地视频时间链接 [[{local_link}|")
            elif kind == KP_KIND:
                kp = str(n.get("kp_id") or "")
                kp_files.add(nf)
                rep.add(cat, nf.startswith("知识点/") and nf.endswith(".md"), f"{nid} file 路径应在 知识点/*.md: {nf}")
                rep.add(cat, Path(nf).name.startswith(kp), f"{nid} 文件名未以 kp_id {kp} 开头: {nf}")
                if fp.is_file():
                    fm = parse_frontmatter(fp.read_text(encoding="utf-8", errors="replace"))
                    rep.add(cat, fm.get("type") == KP_KIND, f"{nf} frontmatter type 应为 {KP_KIND}（实际 {fm.get('type')!r}）")
                    rep.add(cat, fm.get("chapter") == str(n.get("chapter_title") or ""), f"{nf} frontmatter chapter={fm.get('chapter')!r} 与 graph {n.get('chapter_title')!r} 不一致")
                    allowed_lessons = {str(n.get("lesson_title") or "")}
                    lp = re.match(r"^P0*(\d+)$", str(n.get("lesson") or ""))
                    if lp:
                        allowed_lessons.add(f"P{int(lp.group(1)):02d} {n.get('lesson_title')}")
                    rep.add(cat, fm.get("lesson") in allowed_lessons, f"{nf} frontmatter lesson={fm.get('lesson')!r} 与 graph {n.get('lesson_title')!r} 不一致（允许 'Pxx 标题' 形式）")
                    rep.add(cat, fm.get("kp_id", kp) == kp, f"{nf} frontmatter kp_id 不一致")
                    rep.add(cat, nf in toc_resolved, f"知识点总目录未链接 {nf}")
            elif kind == SUMMARY_KIND:
                rep.add(cat, "kp_id" in n and n.get("kp_id") is None, f"{nid} 章节总结 kp_id 应为 null（实际 {n.get('kp_id')!r}）")
                rep.add(cat, isinstance(n.get("start_sec"), int) and int(n.get("start_sec")) > 0, f"{nid} 章节总结应在章末（start_sec > 0，实际 {n.get('start_sec')!r}）")
                rep.add(cat, str(n.get("title") or "").strip() == SUMMARY_TITLE, f"{nid} 章节总结 title 应为 {SUMMARY_TITLE}（实际 {n.get('title')!r}）")
                summary_files.add(nf)
                rep.add(cat, nf.startswith("章节总结/") and nf.endswith(".md"), f"{nid} 章节总结 file 路径应在 章节总结/*.md: {nf}")
                rep.add(cat, SUMMARY_TITLE in Path(nf).name, f"{nid} 章节总结文件名应含 {SUMMARY_TITLE}: {nf}")
                rep.add(cat, not nf.startswith("知识点/"), f"{nid} 章节总结不应放入 知识点/: {nf}")
                if fp.is_file():
                    ntext = fp.read_text(encoding="utf-8", errors="replace")
                    fm = parse_frontmatter(ntext)
                    rep.add(cat, fm.get("type") == SUMMARY_KIND, f"{nf} frontmatter type 应为 {SUMMARY_KIND}（实际 {fm.get('type')!r}）")
                    rep.add(cat, SUMMARY_KIND in parse_frontmatter_tags(ntext), f"{nf} frontmatter tags 缺少 {SUMMARY_KIND}")
                    rep.add(cat, KP_KIND not in parse_frontmatter_tags(ntext), f"{nf} 章节总结不应带 {KP_KIND} 标签")
                    rep.add(cat, "kp_id" not in fm, f"{nf} 章节总结不占 KP 编号，frontmatter 不应有 kp_id")
                    rep.add(cat, fm.get("chapter") == str(n.get("chapter_title") or ""), f"{nf} frontmatter chapter={fm.get('chapter')!r} 与 graph {n.get('chapter_title')!r} 不一致")
                    allowed_lessons = {str(n.get("lesson_title") or "")}
                    lp = re.match(r"^P0*(\d+)$", str(n.get("lesson") or ""))
                    if lp:
                        allowed_lessons.add(f"P{int(lp.group(1)):02d} {n.get('lesson_title')}")
                    rep.add(cat, fm.get("lesson") in allowed_lessons, f"{nf} frontmatter lesson={fm.get('lesson')!r} 与 graph {n.get('lesson_title')!r} 不一致（允许 'Pxx 标题' 形式）")
                    rep.add(cat, SUMMARY_TITLE in ntext, f"{nf} 正文缺少「{SUMMARY_TITLE}」")
                    local_link = str(n.get("local_link") or "")
                    rep.add(cat, bool(local_link) and f"[[{local_link}|" in ntext, f"{nf} 缺少本地视频时间链接 [[{local_link}|")
                    rep.add(cat, nf in toc_resolved, f"知识点总目录未链接章节总结 {nf}")
            # section cross-check
            if nid not in section_by_id:
                rep.fail(cat, f"node id 不在 index sections 中: {nid}")
            else:
                p, sec = section_by_id[nid]
                rep.add(cat, n.get("start_sec") == sec.get("startSec") and n.get("end_sec") == sec.get("endSec"), f"{nid} 起止时间与 section 不一致")
                rep.add(cat, str(n.get("lesson")) == f"P{p:02d}" or str(n.get("lesson")) == f"P{p}", f"{nid} lesson={n.get('lesson')!r} 与所属 P{p:02d} 不一致")
                rep.add(cat, n.get("url") == sec.get("url"), f"{nid} url 与 section 不一致")
                if "video" in n and n.get("video"):
                    rep.add(cat, n.get("video") == f"videos/p{p:02d}.mp4", f"{nid} video 与所属 P{p:02d} 不一致")
        missing_secs = [sid for sid in sec_ids if sid not in node_map]
        rep.add(cat, not missing_secs, f"以下 section 没有对应节点（课程视频入口或知识点）: {missing_secs[:8]}")
        rep.add(cat, len(node_ids) == len(sec_ids), f"图节点数 {len(node_ids)} != 小节数 {len(sec_ids)}（应每节 1 个节点）")
        for sid, (p, sec) in section_by_id.items():
            n = node_map.get(sid)
            if not isinstance(n, dict):
                continue
            if sec.get("startSec") == 0:
                want_kind = ENTRY_KIND
            elif str(sec.get("title") or "").strip() == SUMMARY_TITLE:
                want_kind = SUMMARY_KIND
            else:
                want_kind = KP_KIND
            rep.add(cat, n.get("kind") == want_kind, f"{sid} startSec={sec.get('startSec')} title={sec.get('title')!r} 应为 kind={want_kind}（实际 {n.get('kind')!r}）")
        entry_by_lesson = Counter(str(n.get("lesson")) for n in nodes if n.get("kind") == ENTRY_KIND)
        rep.add(cat, len(entry_files) == len(lessons) and set(entry_by_lesson) == {f"P{p:02d}" for p in lesson_by_p} and set(entry_by_lesson.values()) == {1},
                f"课程视频入口数 {len(entry_files)} 应为课数 {len(lessons)} 且每课恰好 1 个（实际分布 {dict(sorted(entry_by_lesson.items()))}）")
        rep.add(cat, len(kp_files) == len(sec_ids) - len(lessons) - len(summary_files),
                f"知识点节点数 {len(kp_files)} 应等于 总小节数 {len(sec_ids)} - 课数 {len(lessons)} - 章节总结 {len(summary_files)} = {len(sec_ids) - len(lessons) - len(summary_files)}")
        # 章节总结：每章章末恰好 1 篇，思维导图不占 KP；按实际章数校验
        summary_by_chapter = Counter(n.get("chapter") for n in nodes if n.get("kind") == SUMMARY_KIND)
        rep.add(cat, set(summary_by_chapter) == {ch.get("no") for ch in chapters} and set(summary_by_chapter.values()) == {1},
                f"章节总结应每章恰好 1 篇（实际分布 {dict(sorted(summary_by_chapter.items(), key=lambda kv: str(kv[0])))}，章数 {len(chapters)}）")
        rep.add(cat, len(summary_files) == len(chapters), f"章节总结数 {len(summary_files)} 应等于章数 {len(chapters)}")
        kp_mindmap_bad = [f"{n.get('id')}:{n.get('file')}" for n in nodes
                          if n.get("kind") == KP_KIND and (SUMMARY_TITLE in str(n.get("title") or "") or SUMMARY_TITLE in str(n.get("file") or ""))]
        rep.add(cat, not kp_mindmap_bad, f"思维导图不应作为知识点（KP）节点: {kp_mindmap_bad[:5]}")
        summary_dir = vault / "章节总结"
        disk_summary = {rel_posix(f, vault) for f in summary_dir.glob("*.md")} if summary_dir.is_dir() else set()
        rep.add(cat, disk_summary == summary_files, f"章节总结/ 文件集合与 graph 章节总结节点不一致: 多余 {sorted(disk_summary - summary_files)[:3]} 缺少 {sorted(summary_files - disk_summary)[:3]}")
        entry_dir = vault / "课程视频"
        disk_entry = {rel_posix(f, vault) for f in entry_dir.glob("*.md")} if entry_dir.is_dir() else set()
        rep.add(cat, disk_entry == entry_files, f"课程视频/ 文件集合与 graph 入口节点不一致: 多余 {sorted(disk_entry - entry_files)[:3]} 缺少 {sorted(entry_files - disk_entry)[:3]}")
        # 知识点 dir exact match
        kp_dir = vault / "知识点"
        disk_kp = {rel_posix(f, vault) for f in kp_dir.glob("*.md")} if kp_dir.is_dir() else set()
        rep.add(cat, disk_kp == kp_files, f"知识点/ 文件集合与 graph 知识点节点不一致: 多余 {sorted(disk_kp - kp_files)[:3]} 缺少 {sorted(kp_files - disk_kp)[:3]}")
        mindmap_in_kp = sorted(rel_posix(f, vault) for f in kp_dir.glob("*.md") if SUMMARY_TITLE in f.name) if kp_dir.is_dir() else []
        rep.add(cat, not mindmap_in_kp, f"知识点/ 下不应有思维导图（应归 章节总结/）: {mindmap_in_kp[:5]}")
        # 章节总结：核心结论下的课件思维导图截图（按实际章节总结数推导，不写死章数）
        prev_cat = cat
        cat = "summary-images"
        summary_img_total = 0
        for nf in sorted(summary_files):
            fp = vault / nf
            if not fp.is_file():
                continue
            lines = fp.read_text(encoding="utf-8", errors="replace").splitlines()
            start = next((i for i, ln in enumerate(lines) if ln.startswith("## ") and SUMMARY_CONCLUSION_HEADING in ln), None)
            rep.add(cat, start is not None, f"{nf} 缺少二级标题「## …{SUMMARY_CONCLUSION_HEADING}…」")
            if start is None:
                continue
            end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("## ")), len(lines))
            section_text = "\n".join(lines[start + 1:end])
            img_targets: list[str] = []
            for lineno, line in iter_clean_lines(section_text):
                for m in WIKI_RE.finditer(line):
                    if m.group(1) != "!":
                        continue
                    raw = re.split(r"(?<!\\)\|", m.group(2), maxsplit=1)[0].split("#", 1)[0].strip()
                    if raw.lower().endswith(SUMMARY_IMAGE_EXTS):
                        img_targets.append(raw)
            rep.add(cat, bool(img_targets), f"{nf} 「{SUMMARY_CONCLUSION_HEADING}」下缺少课件思维导图图片嵌入（![[…jpg]]）")
            for raw in img_targets:
                summary_img_total += 1
                res = resolve_target(raw, nf)
                rep.add(cat, res is not None, f"{nf} 思维导图图片无法解析: ![[{raw}]]")
                if res is None:
                    continue
                size = parse_image_size(vault / res)
                rep.add(cat, size is not None, f"{nf} 思维导图图片无法读取尺寸: {res}")
                if size is not None:
                    w, h = size
                    rep.add(cat, (w, h) == (exp_w, exp_h), f"{nf} 思维导图图片 {res} 尺寸 {w}x{h} 应为 {exp_w}x{exp_h}")
        rep.add(cat, summary_img_total >= len(summary_files) and summary_img_total > 0,
                f"章节总结思维导图图片数 {summary_img_total} 应不少于章节总结数 {len(summary_files)}")
        cat = prev_cat
        # Pxx 联动展开结构：每课都有知识点节点，打开该课笔记/视频时本课 KP 高亮集合非空
        kp_by_lesson = Counter(str(n.get("lesson")) for n in nodes if n.get("kind") == KP_KIND)
        no_kp_lessons = sorted(f"P{p:02d}" for p in lesson_by_p if kp_by_lesson.get(f"P{p:02d}", 0) < 1)
        rep.add(cat, not no_kp_lessons, f"以下课程没有知识点节点（Pxx 联动高亮将无目标）: {no_kp_lessons}")
        entry_lessons = {str(n.get("lesson")) for n in nodes if n.get("kind") == ENTRY_KIND}
        rep.add(cat, set(kp_by_lesson) <= entry_lessons, f"知识点节点的 lesson 必须都有对应课程视频入口: {sorted(set(kp_by_lesson) - entry_lessons)[:5]}")
        # chapters
        chapter_nos = {}
        for ch in chapters:
            cno = ch.get("no")
            chapter_nos[cno] = ch
            rep.add(cat, bool(str(ch.get("title") or "").strip()), f"chapter no={cno} 缺 title")
            rep.add(cat, bool(ch.get("canvas")), f"chapter no={cno} 缺 canvas")
        for nid, n in node_map.items():
            ch = chapter_nos.get(n.get("chapter"))
            rep.add(cat, ch is not None, f"{nid} chapter={n.get('chapter')!r} 不在 chapters 中")
            if ch is not None:
                rep.add(cat, n.get("chapter_title") == ch.get("title"), f"{nid} chapter_title 与章节标题不一致")
        for cno, ch in chapter_nos.items():
            cnodes = [n for n in nodes if n.get("chapter") == cno]
            c_entries = [n for n in cnodes if n.get("kind") == ENTRY_KIND]
            c_kps = [n for n in cnodes if n.get("kind") == KP_KIND]
            c_summaries = [n for n in cnodes if n.get("kind") == SUMMARY_KIND]
            c_kp_ids = [str(n.get("kp_id")) for n in c_kps if n.get("kp_id")]
            rep.add(cat, len(cnodes) > 0, f"chapter no={cno} 没有 node")
            rep.add(cat, len(c_summaries) == 1, f"chapter no={cno} 应恰好有 1 个章节总结节点（实际 {len(c_summaries)}）")
            if "entry_count" in ch and ch.get("entry_count") is not None:
                rep.add(cat, int(ch["entry_count"]) == len(c_entries), f"chapter no={cno} entry_count={ch.get('entry_count')} != 实际入口 {len(c_entries)}")
            if "summary_count" in ch and ch.get("summary_count") is not None:
                rep.add(cat, int(ch["summary_count"]) == len(c_summaries), f"chapter no={cno} summary_count={ch.get('summary_count')} != 实际章节总结 {len(c_summaries)}")
            if "kp_count" in ch and ch.get("kp_count") is not None:
                rep.add(cat, int(ch["kp_count"]) == len(c_kps), f"chapter no={cno} kp_count={ch.get('kp_count')} != 实际知识点 {len(c_kps)}")
            if "node_count" in ch and ch.get("node_count") is not None:
                rep.add(cat, int(ch["node_count"]) == len(cnodes), f"chapter no={cno} node_count={ch.get('node_count')} != 实际节点 {len(cnodes)}")
            if c_kp_ids:
                if "kp_start" in ch:
                    rep.add(cat, str(ch.get("kp_start") or "") == c_kp_ids[0], f"chapter no={cno} kp_start={ch.get('kp_start')!r} 应为本章首个知识点 {c_kp_ids[0]}")
                if "kp_end" in ch:
                    rep.add(cat, str(ch.get("kp_end") or "") == c_kp_ids[-1], f"chapter no={cno} kp_end={ch.get('kp_end')!r} 应为本章末个知识点 {c_kp_ids[-1]}")
            elif ch.get("kp_start") or ch.get("kp_end"):
                rep.fail(cat, f"chapter no={cno} 没有知识点却有 kp_start/kp_end")
            if ch.get("lessons"):
                actual_lessons = sorted({str(n.get("lesson")) for n in cnodes})
                listed = [str(x) for x in ch.get("lessons")]
                rep.add(cat, {x if x.startswith("P") else f"P{int(x):02d}" for x in listed} >= {x if x.startswith("P") else f"P{int(x):02d}" for x in actual_lessons} or len(listed) == len(actual_lessons), f"chapter no={cno} lessons={listed} 与节点课程 {actual_lessons} 不一致")
        # edges
        deg = {nid: 0 for nid in node_ids}
        seen_edges: set[tuple[str, str, str]] = set()
        type_counts = {t: 0 for t in EDGE_TYPES}
        cross_lesson = cross_chapter = 0
        for i, e in enumerate(edges):
            s, t, ty, reason = e.get("source"), e.get("target"), e.get("type"), e.get("reason")
            rep.add(cat, s in node_map, f"edge #{i} source 不存在: {s}")
            rep.add(cat, t in node_map, f"edge #{i} target 不存在: {t}")
            rep.add(cat, s != t, f"edge #{i} 自环: {s}")
            rep.add(cat, ty in EDGE_TYPES, f"edge #{i} 非法 type: {ty}")
            rep.add(cat, isinstance(reason, str) and bool(reason.strip()), f"edge #{i} {s}->{t} 缺 reason")
            key = (str(s), str(t), str(ty))
            rep.add(cat, key not in seen_edges, f"edge 重复: {key}")
            seen_edges.add(key)
            if ty in type_counts:
                type_counts[ty] += 1
            if s in node_map and t in node_map:
                deg[s] += 1
                deg[t] += 1
                ns, nt = node_map[s], node_map[t]
                if ns.get("lesson") != nt.get("lesson"):
                    cross_lesson += 1
                if ns.get("chapter") != nt.get("chapter"):
                    cross_chapter += 1
        isolated = [nid for nid, d in deg.items() if d == 0]
        rep.add(cat, not isolated, f"存在孤立节点（课程视频入口或知识点）: {isolated[:8]}")
        rep.add(cat, len(edges) > 0, "edges 为空")
        rep.add(cat, cross_lesson >= 1, "缺少跨课边（至少 1 条）")
        rep.add(cat, cross_chapter >= 1, "缺少跨章边（至少 1 条）")
        # meta counts
        if "section_count" in meta:
            rep.add(cat, int(meta["section_count"]) == len(sec_ids), f"meta.section_count={meta['section_count']} != {len(sec_ids)}")
        if "node_count" in meta:
            rep.add(cat, int(meta["node_count"]) == len(nodes), f"meta.node_count={meta['node_count']} != {len(nodes)}")
        if "entry_count" in meta:
            rep.add(cat, int(meta["entry_count"]) == len(entry_files), f"meta.entry_count={meta['entry_count']} != 入口节点数 {len(entry_files)}")
        if "kp_count" in meta:
            rep.add(cat, int(meta["kp_count"]) == len(kp_files), f"meta.kp_count={meta['kp_count']} != 知识点节点数 {len(kp_files)}")
        if "summary_count" in meta:
            rep.add(cat, int(meta["summary_count"]) == len(summary_files), f"meta.summary_count={meta['summary_count']} != 章节总结节点数 {len(summary_files)}")
            rep.add(cat, int(meta.get("summary_count") or 0) + len(entry_files) + len(kp_files) == len(nodes),
                    f"meta 计数 入口 {len(entry_files)} + 章节总结 {len(summary_files)} + 知识点 {len(kp_files)} 应等于节点数 {len(nodes)}")
        if "summary_rule" in meta:
            srule = str(meta.get("summary_rule") or "")
            rep.add(cat, SUMMARY_KIND in srule and "kp_id" in srule and SUMMARY_TITLE in srule,
                    "meta.summary_rule 应说明章节总结规则（kind=章节总结、kp_id=null、本章思维导图）")
        if "key_count" in meta:
            rep.add(cat, isinstance(meta["key_count"], int) and not isinstance(meta["key_count"], bool) and meta["key_count"] > 0,
                    f"meta.key_count={meta['key_count']!r} 应为正整数")
        if "edge_count" in meta:
            rep.add(cat, int(meta["edge_count"]) == len(edges), f"meta.edge_count={meta['edge_count']} != {len(edges)}")
        if isinstance(meta.get("edge_types"), dict):
            for ty, cnt in meta["edge_types"].items():
                rep.add(cat, ty in type_counts and int(cnt) == type_counts[ty], f"meta.edge_types[{ty}]={cnt} != 实际 {type_counts.get(ty)}")

    # --------------------------------------------------------------- canvases
    cat = "canvases"
    canvas_files = sorted(p for p in all_files if p.suffix == ".canvas")
    canvas_info: dict[str, dict] = {}
    chapter_canvas_rels: set[str] = set()
    card_total = 0
    group_total = 0
    file_node_total = 0
    for cf in canvas_files:
        cr = rel_posix(cf, vault)
        try:
            data = json.loads(cf.read_text(encoding="utf-8"))
        except Exception as e:
            rep.fail(cat, f"{cr} JSON 解析失败: {e}")
            continue
        if not isinstance(data, dict) or not isinstance(data.get("nodes"), list) or not isinstance(data.get("edges"), list):
            rep.fail(cat, f"{cr} 缺少 nodes/edges 数组")
            continue
        nids: set[str] = set()
        text_ids: set[str] = set()
        cards: list[dict] = []
        groups: list[dict] = []
        group_labels: list[str] = []
        card_links: dict[str, list[str | None]] = {}
        files_in_canvas = 0
        ok = True
        for n in data["nodes"]:
            nid = n.get("id")
            ntype = n.get("type")
            if not nid or not ntype:
                rep.fail(cat, f"{cr} 存在缺 id/type 的节点")
                ok = False
                continue
            if nid in nids:
                rep.fail(cat, f"{cr} 节点 id 重复: {nid}")
                ok = False
            nids.add(nid)
            if ntype == "file":
                files_in_canvas += 1
                rep.fail(cat, f"{cr} 仍含 file 节点 {nid} -> {n.get('file')!r}（0.4.0 起 Canvas 只能用 text 文本卡与 group）")
                ok = False
                continue
            allowed_type = ntype in ("text", "group")
            rep.add(cat, allowed_type, f"{cr} 节点 {nid} type={ntype!r} 非法（只允许 text 文本卡与 group）")
            if not allowed_type:
                ok = False
                continue
            geo_ok = all(_is_num(n.get(g)) for g in ("x", "y", "width", "height"))
            if not geo_ok:
                rep.fail(cat, f"{cr} 节点 {nid} 缺有限数值 x/y/width/height")
                ok = False
            if ntype == "group":
                label = n.get("label")
                rep.add(cat, isinstance(label, str) and bool(str(label).strip()), f"{cr} 分组 {nid} 缺 label")
                group_labels.append(str(label or ""))
                if geo_ok:
                    groups.append({"id": str(nid), "x": n["x"], "y": n["y"], "w": n["width"], "h": n["height"]})
            else:
                text_ids.add(nid)
                txt = n.get("text")
                if not (isinstance(txt, str) and txt.strip()):
                    rep.fail(cat, f"{cr} 文本卡 {nid} text 应为非空字符串")
                    ok = False
                    continue
                links = [m.group(1).strip() for m in CANVAS_WIKILINK_RE.finditer(txt)]
                card_links[nid] = [resolve_target(t, cr) for t in links]
                rep.add(cat, len(links) == 1, f"{cr} 文本卡 {nid} 应恰好含 1 个 Wiki 链接（实际 {len(links)}）")
                for t in links:
                    rep.add(cat, resolve_target(t, cr) is not None, f"{cr} 文本卡 {nid} 的 Wiki 链接坏链: [[{t}]]")
                has_head = "### 核心结论" in txt
                rep.add(cat, has_head, f"{cr} 文本卡 {nid} 缺少「### 核心结论」")
                if has_head:
                    after = txt.split("### 核心结论", 1)[1]
                    bullets = [ln for ln in after.splitlines() if ln.lstrip().startswith("- ")]
                    rep.add(cat, bool(bullets), f"{cr} 文本卡 {nid} 的「### 核心结论」下没有 '- ' 条目")
                rep.add(cat, not txt.lstrip().startswith("---"), f"{cr} 文本卡 {nid} 不应包含 frontmatter")
                for body_h in ("## 关系", "## 来源"):
                    rep.add(cat, body_h not in txt, f"{cr} 文本卡 {nid} 不应包含笔记正文段落: {body_h}")
                if geo_ok:
                    rep.add(cat, n["width"] == CANVAS_CARD_W,
                            f"{cr} 文本卡 {nid} width={n['width']} 应为 {CANVAS_CARD_W}")
                    rep.add(cat, CANVAS_CARD_H_MIN <= n["height"] <= CANVAS_CARD_H_MAX,
                            f"{cr} 文本卡 {nid} height={n['height']} 应在 {CANVAS_CARD_H_MIN}..{CANVAS_CARD_H_MAX}")
                    cards.append({"id": str(nid), "x": n["x"], "y": n["y"], "w": n["width"], "h": n["height"]})
        # card overlap / group overlap / containment
        overlap_pairs: list[str] = []
        for i in range(len(cards)):
            for j in range(i + 1, len(cards)):
                if _boxes_overlap(cards[i], cards[j]):
                    overlap_pairs.append(f"{cards[i]['id']}×{cards[j]['id']}")
        rep.add(cat, not overlap_pairs, f"{cr} 文本卡重叠: {overlap_pairs[:5]}")
        group_overlap: list[str] = []
        for i in range(len(groups)):
            for j in range(i + 1, len(groups)):
                if _boxes_overlap(groups[i], groups[j]):
                    group_overlap.append(f"{groups[i]['id']}×{groups[j]['id']}")
        rep.add(cat, not group_overlap, f"{cr} 分组重叠: {group_overlap[:5]}")
        outside = []
        for c in cards:
            inside = any(g["x"] <= c["x"] and c["x"] + c["w"] <= g["x"] + g["w"]
                         and g["y"] <= c["y"] and c["y"] + c["h"] <= g["y"] + g["h"] for g in groups)
            if not inside:
                outside.append(c["id"])
        rep.add(cat, not outside, f"{cr} 文本卡未落在任何分组内: {outside[:5]}")
        empty_groups = [g["id"] for g in groups
                        if not any(g["x"] <= c["x"] and c["x"] + c["w"] <= g["x"] + g["w"]
                                   and g["y"] <= c["y"] and c["y"] + c["h"] <= g["y"] + g["h"] for c in cards)]
        rep.add(cat, not empty_groups, f"{cr} 存在没有任何文本卡的分组: {empty_groups[:5]}")
        eids: set[str] = set()
        for e in data["edges"]:
            eid = e.get("id")
            if not eid or eid in eids:
                rep.fail(cat, f"{cr} edge id 缺失或重复: {eid}")
                ok = False
            eids.add(eid)
            if e.get("fromNode") not in nids or e.get("toNode") not in nids:
                rep.fail(cat, f"{cr} edge {eid} 端点不存在")
                ok = False
            if e.get("fromEnd", "none") not in CANVAS_ENDS or e.get("toEnd", "none") not in CANVAS_ENDS:
                rep.fail(cat, f"{cr} edge {eid} 端点箭头类型非法")
                ok = False
            for side_k in ("fromSide", "toSide"):
                if side_k in e and e[side_k] not in CANVAS_SIDES:
                    rep.fail(cat, f"{cr} edge {eid} {side_k}={e[side_k]!r} 非法")
                    ok = False
            if e.get("label") is not None and e.get("label") not in EDGE_LABELS:
                rep.fail(cat, f"{cr} edge {eid} label={e.get('label')!r} 不在五类边标签内")
        rep.add(cat, files_in_canvas == 0, f"{cr} 含 {files_in_canvas} 个 file 节点（0.4.0 起必须为 0）")
        rep.add(cat, len(data["edges"]) > 0 or len(cards) <= 1, f"{cr} 多张文本卡却没有任何边")
        rep.add(cat, ok)
        card_total += len(text_ids)
        group_total += len(groups)
        file_node_total += files_in_canvas
        canvas_info[cr] = {
            "text_ids": text_ids,
            "card_links": card_links,
            "card_count": len(text_ids),
            "groups": len(groups),
            "group_labels": group_labels,
            "edge_count": len(data["edges"]),
            "file_nodes": files_in_canvas,
            "nodes": len(data["nodes"]),
        }
    rep.add(cat, len(canvas_files) > 0, "vault 中没有任何 .canvas 文件")

    chapters_for_canvas = (graph or {}).get("chapters") or []
    nodes_for_canvas = (graph or {}).get("nodes") or []
    node_file_map = {str(n.get("id")): str(n.get("file") or "").replace("\\", "/") for n in nodes_for_canvas}
    node_kind_map = {str(n.get("id")): n.get("kind") for n in nodes_for_canvas}
    chapter_node_ids = {
        ch.get("no"): {str(n.get("id")) for n in nodes_for_canvas if n.get("chapter") == ch.get("no")}
        for ch in chapters_for_canvas
    }
    for ch in chapters_for_canvas:
        cpath = str(ch.get("canvas") or "").replace("\\", "/")
        if not cpath:
            continue
        chapter_canvas_rels.add(cpath)
        rep.add(cat, cpath in rel_files, f"第{ch.get('no')}章 Canvas 不存在: {cpath}")
        if cpath in canvas_info:
            info = canvas_info[cpath]
            need = chapter_node_ids.get(ch.get("no"), set())
            missing = sorted(need - info["text_ids"])
            extra = sorted(info["text_ids"] - need)
            rep.add(cat, not missing and not extra,
                    f"{cpath} 文本卡 id 应恰好等于本章全部节点（课程视频入口+知识点+章节总结）: 缺少 {missing[:5]} 多余 {extra[:5]}")
            rep.add(cat, info["groups"] >= 1, f"{cpath} 没有分组（group）节点")
            rep.add(cat, info["file_nodes"] == 0, f"{cpath} 不应含 file 节点（实际 {info['file_nodes']}）")
            if any(n.get("kind") == SUMMARY_KIND for n in nodes_for_canvas if n.get("chapter") == ch.get("no")):
                rep.add(cat, any(SUMMARY_KIND in lab for lab in info.get("group_labels") or []),
                        f"{cpath} 缺少章节总结分组（group 标签应含「{SUMMARY_KIND}」）")
    for cr, info in sorted(canvas_info.items()):
        bad_link: list[str] = []
        for cid, tgts in (info.get("card_links") or {}).items():
            want = node_file_map.get(cid)
            if want is None:
                continue
            if not tgts or any(t is None or t != want for t in tgts):
                bad_link.append(f"{cid} -> {tgts}")
        rep.add(cat, not bad_link, f"{cr} 文本卡 Wiki 链接未指向该节点自己的笔记: {bad_link[:5]}")
    total_canvas = str((graph or {}).get("meta", {}).get("total_canvas") or "").replace("\\", "/")
    if total_canvas:
        rep.add(cat, total_canvas in rel_files, f"meta.total_canvas 不存在: {total_canvas}")
        total_candidates = [total_canvas] if total_canvas in canvas_info else []
    else:
        total_candidates = [c for c in canvas_info if c not in chapter_canvas_rels]
    rep.add(cat, len(total_candidates) >= 1, "找不到总 Canvas（非分章 canvas）")
    for cpath in sorted(chapter_canvas_rels):
        rep.add(cat, cpath in overview_resolved, f"00 课程总览.md 未链接分章 Canvas: {cpath}")
    for cpath in total_candidates:
        rep.add(cat, cpath in overview_resolved, f"00 课程总览.md 未链接总 Canvas: {cpath}")
    if total_candidates and graph is not None:
        key_ids: list[str] = []
        meta_key = (graph.get("meta") or {}).get("key_nodes") or []
        if isinstance(meta_key, list):
            key_ids.extend(str(x) for x in meta_key)
        for ch in chapters_for_canvas:
            for x in (ch.get("key") or []):
                key_ids.append(str(x))
        key_ids = list(dict.fromkeys(key_ids))
        if not key_ids:
            # 0.4.0 起源图谱可以不带 key 列表：回退读 vault 图谱里 key: true 的节点
            try:
                vg = json.loads((vault / "知识地图/knowledge_graph.json").read_text(encoding="utf-8"))
                if isinstance(vg, dict) and isinstance(vg.get("nodes"), list):
                    key_ids = [str(n.get("id")) for n in vg["nodes"] if isinstance(n, dict) and n.get("key") is True]
            except Exception:
                pass
        key_id_set = set(key_ids)
        rep.add(cat, bool(key_id_set), "找不到关键节点（key）集合：源图谱未提供 meta.key_nodes / chapters[].key，vault 图谱也没有 key: true 节点")
        entry_key_ids = [i for i in key_ids if node_kind_map.get(i) in (ENTRY_KIND, SUMMARY_KIND)]
        rep.add(cat, not entry_key_ids, f"关键节点（key）不能是课程视频入口或章节总结: {entry_key_ids[:5]}")
        kp_id_set = {str(n.get("id")) for n in nodes_for_canvas if n.get("kind") == KP_KIND}
        non_kp_keys = sorted(key_id_set - kp_id_set)
        rep.add(cat, bool(key_id_set) and not non_kp_keys,
                f"关键节点（key）必须全部为知识点（非知识点 key: {non_kp_keys[:5] or '无 key 来源'}）")
        satisfied = any(
            info and info["file_nodes"] == 0 and info["text_ids"] == key_id_set
            and info["edge_count"] > 0 and info["groups"] >= 1
            for info in (canvas_info.get(c) for c in total_candidates)
        )
        rep.add(cat, satisfied, "总 Canvas 的文本卡应恰好等于关键知识点集合（且含分组与边，0 个 file 节点）")

    # ---------------------------------------------------------- knowledge map docs
    cat = "knowledge-map"
    ov_doc = vault / "00 课程总览.md"
    if not ov_doc.is_file():
        rep.fail(cat, "缺少 00 课程总览.md（无法检查知识地图区块）")
    else:
        ovt = ov_doc.read_text(encoding="utf-8", errors="replace")
        ov_s = ovt.find("<!-- KG-MAP-START -->")
        ov_e = ovt.find("<!-- KG-MAP-END -->")
        rep.add(cat, ov_s >= 0 and ov_e > ov_s, "00 课程总览.md 缺少成对的 KG-MAP 标记")
        rep.add(cat, "```study-graph" not in ovt, "00 课程总览.md 不应再包含 study-graph 代码块")
    guide = vault / "截图手写与图谱使用说明.md"
    if not guide.is_file():
        rep.fail(cat, "缺少 截图手写与图谱使用说明.md")
    else:
        gt = guide.read_text(encoding="utf-8", errors="replace")
        for kw in ("手写批注", "阅读模式", "调节杆", "graph.json", "study-notes-enhanced", "iPad", "知识地图", "Canvas", "高亮", "tag:#知识点",
                   "章节总结", "重新扫描截图手写", "Pxx", "并集",
                   EXPECTED_DOC_PLUGIN_VERSION, "文本卡", "Wiki", "核心结论", "粗细", "笔锋", "旧笔迹",
                   "阅读模式", "编辑模式", "默认", "下拉", "旧高度", "思维导图"):
            rep.add(cat, kw in gt, f"截图手写与图谱使用说明.md 缺少关键说明: {kw}")
    kguide = vault / "知识地图/知识图谱使用说明.md"
    if not kguide.is_file():
        rep.fail(cat, "缺少 知识地图/知识图谱使用说明.md")
    else:
        kt = kguide.read_text(encoding="utf-8", errors="replace")
        for kw in ("knowledge_graph.json", "Canvas", "tag:#知识点", "高亮", "课程视频", "知识点",
                   "章节总结", "Pxx", "并集",
                   EXPECTED_DOC_PLUGIN_VERSION, "文本卡", "Wiki", "核心结论", "笔尖",
                   "阅读模式", "编辑模式", "默认", "思维导图"):
            rep.add(cat, kw in kt, f"知识地图/知识图谱使用说明.md 缺少关键说明: {kw}")
    use_doc = vault / "使用说明.md"
    if not use_doc.is_file():
        rep.fail(cat, "缺少 使用说明.md")
    else:
        ut = use_doc.read_text(encoding="utf-8", errors="replace")
        for kw in ("study-notes-enhanced", EXPECTED_DOC_PLUGIN_VERSION, "章节总结", "Pxx", "并集",
                   "文本卡", "Wiki", "核心结论", "笔尖", "笔锋",
                   "阅读模式", "编辑模式", "默认", "下拉", "旧高度", "思维导图"):
            rep.add(cat, kw in ut, f"使用说明.md 缺少关键说明: {kw}")
    for mf in [p for p in (ov_doc, use_doc, guide, kguide) if p.is_file()]:
        mtext = mf.read_text(encoding="utf-8", errors="replace")
        mrel = rel_posix(mf, vault)
        old_probe_text = AI_PLUGIN_VERSION_MENTION_RE.sub("", mtext)
        for phrase in OLD_DOC_PHRASES:
            probe_text = old_probe_text if phrase == REQUIRED_AI_PLUGIN_VERSION else mtext
            rep.add(cat, phrase not in probe_text, f"{mrel} 仍含旧版本文案: {phrase}")

    # ------------------------------------------------- no embedded graph blocks
    cat = "no-embedded-graph"
    sg_marker_hits: list[str] = []
    sg_block_hits: list[str] = []
    md_scan = [p for p in all_files if p.suffix == ".md"]
    for mf in md_scan:
        mrel = rel_posix(mf, vault)
        mt = mf.read_text(encoding="utf-8", errors="replace")
        if "<!-- STUDY-GRAPH-START -->" in mt or "<!-- STUDY-GRAPH-END -->" in mt:
            sg_marker_hits.append(mrel)
        if _study_graph_blocks(mt):
            sg_block_hits.append(mrel)
    sg_total = len(sg_block_hits)
    rep.add(cat, not sg_marker_hits, f"仍有 STUDY-GRAPH 标记: {sg_marker_hits[:5]}")
    rep.add(cat, sg_total == 0, f"仍有内嵌 study-graph 代码块（{sg_total} 个）: {sg_block_hits[:5]}")

    vg_path = vault / "知识地图/knowledge_graph.json"
    vault_graph = None
    if not vg_path.is_file():
        rep.fail(cat, "缺少 知识地图/knowledge_graph.json")
    else:
        try:
            vault_graph = json.loads(vg_path.read_text(encoding="utf-8"))
            rep.add(cat, isinstance(vault_graph, dict), "知识地图/knowledge_graph.json 顶层不是对象")
        except Exception as e:
            rep.fail(cat, f"知识地图/knowledge_graph.json 解析失败: {e}")

    key_files = set()
    if isinstance(vault_graph, dict):
        vmeta = vault_graph.get("meta") if isinstance(vault_graph.get("meta"), dict) else {}
        vl = vmeta.get("vault_layout")
        rep.add(cat, isinstance(vl, dict) and vl.get("generated_by") == "prepare_vault_graph.py",
                "vault 图谱 meta.vault_layout.generated_by 应为 prepare_vault_graph.py")
        vnodes = vault_graph.get("nodes") if isinstance(vault_graph.get("nodes"), list) else []
        vedges = vault_graph.get("edges") if isinstance(vault_graph.get("edges"), list) else []
        geo_bad: list[str] = []
        key_bad: list[str] = []
        for n in vnodes:
            if not isinstance(n, dict):
                geo_bad.append(repr(n))
                continue
            nid = n.get("id")
            for gk in ("x", "y", "width", "height"):
                if not _is_num(n.get(gk)):
                    geo_bad.append(f"{nid}.{gk}")
            k = n.get("key")
            if not isinstance(k, bool):
                key_bad.append(f"{nid}.key")
                continue
            ov = n.get("overview")
            if k:
                key_files.add(str(n.get("file") or "").replace("\\", "/"))
                if not (isinstance(ov, dict) and all(_is_num(ov.get(g)) for g in ("x", "y", "width", "height"))):
                    key_bad.append(f"{nid}.overview")
            elif ov is not None and not (isinstance(ov, dict) and all(_is_num(ov.get(g)) for g in ("x", "y", "width", "height"))):
                key_bad.append(f"{nid}.overview")
        rep.add(cat, not geo_bad, f"vault 图谱节点缺少有限数值坐标: {geo_bad[:5]}")
        rep.add(cat, not key_bad, f"vault 图谱 key/overview 字段非法: {key_bad[:5]}")
        key_entry_bad = [str(n.get("id")) for n in vnodes
                         if isinstance(n, dict) and n.get("key") is True and n.get("kind") != KP_KIND]
        rep.add(cat, not key_entry_bad, f"vault 图谱 key 节点必须全部为知识点（课程视频入口与章节总结不得为 key）: {key_entry_bad[:5]}")
        rep.add(cat, len(key_files) > 0, "vault 图谱没有 key 节点（key: true）")

        if graph is None:
            rep.fail(cat, "源 knowledge_graph.json 未加载，无法与 vault 图谱对比")
        else:
            snodes_cmp = graph.get("nodes") or []
            sedges_cmp = graph.get("edges") or []
            vids = [n.get("id") for n in vnodes if isinstance(n, dict)]
            sids = [sn.get("id") for sn in snodes_cmp if isinstance(sn, dict)]
            rep.add(cat, vids == sids and len(vids) == len(sids),
                    f"vault 图谱节点 id 序列与源不一致（vault {len(vids)} / 源 {len(sids)}）")
            vmap = {n.get("id"): n for n in vnodes if isinstance(n, dict)}
            field_bad: list[str] = []
            for sn in snodes_cmp:
                if not isinstance(sn, dict):
                    continue
                vn = vmap.get(sn.get("id"))
                if not isinstance(vn, dict):
                    field_bad.append(str(sn.get("id")))
                    continue
                for k, v in sn.items():
                    if vn.get(k) != v:
                        field_bad.append(f"{sn.get('id')}.{k}")
                        break
            rep.add(cat, not field_bad, f"vault 图谱节点字段与源不一致: {field_bad[:5]}")

            def _ekey(e):
                e = e if isinstance(e, dict) else {}
                return (e.get("source"), e.get("target"), e.get("type"), e.get("reason"))

            rep.add(cat, len(vedges) == len(sedges_cmp) and Counter(map(_ekey, vedges)) == Counter(map(_ekey, sedges_cmp)),
                    f"vault 图谱边与源不一致（vault {len(vedges)} / 源 {len(sedges_cmp)}）")
            rep.add(cat, vault_graph.get("chapters") == graph.get("chapters"),
                    "vault 图谱 chapters 与源不一致")
            smeta = graph.get("meta") if isinstance(graph.get("meta"), dict) else {}
            meta_bad = [k for k, v in smeta.items() if vmeta.get(k) != v]
            rep.add(cat, not meta_bad, f"vault 图谱 meta 与源不一致: {meta_bad[:5]}")
            if "key_count" in smeta:
                rep.add(cat, int(smeta["key_count"]) == len(key_files),
                        f"meta.key_count={smeta['key_count']} != vault 图谱 key:true 节点数 {len(key_files)}")

        total_ok = False
        key_id_set = {str(n.get("id")) for n in vnodes if isinstance(n, dict) and n.get("key") is True}
        for c in total_candidates:
            info = canvas_info.get(c)
            if not info or info["file_nodes"] != 0 or not key_id_set or info["text_ids"] != key_id_set:
                continue
            try:
                cdata = json.loads((vault / c).read_text(encoding="utf-8"))
            except Exception:
                continue
            tmap: dict[str, dict] = {}
            for cn in cdata.get("nodes", []):
                if isinstance(cn, dict) and cn.get("type") == "text":
                    tmap[str(cn.get("id"))] = cn
            allov = True
            for n in vnodes:
                if not isinstance(n, dict) or n.get("key") is not True:
                    continue
                tn = tmap.get(str(n.get("id")))
                ov = n.get("overview")
                if not isinstance(tn, dict) or not isinstance(ov, dict):
                    allov = False
                    break
                if (ov.get("x"), ov.get("y"), ov.get("width"), ov.get("height")) != (
                        tn.get("x"), tn.get("y"), tn.get("width"), tn.get("height")):
                    allov = False
                    break
            if allov:
                total_ok = True
                break
        rep.add(cat, total_ok, f"vault 图谱 key 节点 ({len(key_files)}) 与总 Canvas 文本卡 id / overview 坐标不一致")

    gp = vault / ".obsidian/graph.json"
    if not gp.is_file():
        rep.fail(cat, "缺少 .obsidian/graph.json")
    else:
        try:
            gd = json.loads(gp.read_text(encoding="utf-8"))
            rep.add(cat, isinstance(gd, dict), ".obsidian/graph.json 顶层不是对象")
            if isinstance(gd, dict):
                rep.add(cat, gd.get("search") == "tag:#知识点", f".obsidian/graph.json search={gd.get('search')!r} 应为 'tag:#知识点'")
                rep.add(cat, gd.get("showTags") is False, ".obsidian/graph.json showTags 应为 false")
                rep.add(cat, gd.get("showAttachments") is False, ".obsidian/graph.json showAttachments 应为 false")
                rep.add(cat, gd.get("hideUnresolved") is True, ".obsidian/graph.json hideUnresolved 应为 true")
                rep.add(cat, gd.get("showOrphans") is True, ".obsidian/graph.json showOrphans 应为 true")
                rep.add(cat, gd.get("showArrow") is True, ".obsidian/graph.json showArrow 应为 true")
        except Exception as e:
            rep.fail(cat, f".obsidian/graph.json 解析失败: {e}")

    hw_dir = vault / ANNOTATION_DIR
    if not hw_dir.is_dir():
        rep.add(cat, True)
    else:
        rep.add(cat, True)
        for hf in sorted(hw_dir.glob("*.json")):
            hrel = rel_posix(hf, vault)
            hw_count += 1
            try:
                hdata = json.loads(hf.read_text(encoding="utf-8"))
            except Exception as e:
                rep.fail(cat, f"{hrel} JSON 解析失败: {e}")
                continue
            _check_annotation_json(rep, cat, hrel, hdata)

    # ----------------------------------------------------------------- links
    cat = "links"
    md_files = [p for p in all_files if p.suffix == ".md"]
    link_count = 0
    bad_count = 0
    for mf in md_files:
        mrel = rel_posix(mf, vault)
        text = mf.read_text(encoding="utf-8", errors="replace")
        for lineno, line in iter_clean_lines(text):
            # wikilinks
            for m in WIKI_RE.finditer(line):
                link_count += 1
                inner = m.group(2)
                parts = re.split(r"(?<!\\)\|", inner, maxsplit=1)
                target = parts[0].strip().replace("\\|", "|")
                alias = parts[1].strip() if len(parts) > 1 else ""
                if not target or target.startswith("#"):
                    continue
                if "#" in target:
                    pathpart, frag = target.split("#", 1)
                else:
                    pathpart, frag = target, ""
                pathpart = pathpart.strip()
                if not pathpart:
                    continue
                res = resolve_target(pathpart, mrel)
                if res is None:
                    bad_count += 1
                    rep.fail(cat, f"{mrel}:{lineno} 坏 wikilink: [[{inner}]]")
                    continue
                fm_t = re.match(r"^t=(\d+)$", frag.strip())
                if fm_t:
                    sec = int(fm_t.group(1))
                    if res in video_durations:
                        dur = video_durations[res]
                        if sec > dur + 0.5:
                            bad_count += 1
                            rep.fail(cat, f"{mrel}:{lineno} 视频时间超出时长: [[{inner}]] ({sec}s > {dur:.1f}s)")
                        lab_sec = _seconds_from_label(alias) if alias else None
                        if lab_sec is not None and lab_sec != sec:
                            bad_count += 1
                            rep.fail(cat, f"{mrel}:{lineno} 时间标签 {alias!r} 与 #t={sec} 不一致: [[{inner}]]")
                    elif not res.lower().endswith((".mp4", ".webm", ".mkv", ".mov")):
                        # t= fragment on non-video is ignored
                        pass
            # markdown links
            for m in MD_LINK_RE.finditer(line):
                raw = m.group(1) if m.group(1) is not None else m.group(2)
                raw = raw.strip()
                if not raw or raw.startswith("#"):
                    continue
                if re.match(r"^[a-zA-Z][a-zA-Z0-9+.\-]*:", raw):
                    continue
                raw = re.sub(r'\s+"[^"]*"\s*$', "", raw).strip()
                raw = raw.split("#", 1)[0].strip()
                if not raw:
                    continue
                link_count += 1
                res = resolve_target(raw, mrel)
                if res is None:
                    bad_count += 1
                    rep.fail(cat, f"{mrel}:{lineno} 坏本地链接: ({raw})")
            # Bilibili time links
            for m in BILI_TIME_RE.finditer(line):
                link_count += 1
                p = int(m.group(1))
                t = int(m.group(2))
                if p not in lesson_by_p:
                    bad_count += 1
                    rep.fail(cat, f"{mrel}:{lineno} B 站链接 p={p} 超出范围 1..{len(lessons)}")
                elif t > int(lesson_by_p[p].get("durationSec") or 0):
                    bad_count += 1
                    rep.fail(cat, f"{mrel}:{lineno} B 站链接 t={t} 超出 P{p:02d} 时长 {lesson_by_p[p].get('durationSec')}s")
    rep.add(cat, bad_count == 0, f"共发现 {bad_count} 个坏链/越界时间戳")
    # per-file stats placed in cats ok counter
    rep.cats[cat]["ok"] += 1

    # --------------------------------------------------------------- plugins
    cat = "plugins"
    comm = vault / ".obsidian/community-plugins.json"
    enabled: list[str] = []
    if not comm.is_file():
        rep.fail(cat, "缺少 .obsidian/community-plugins.json")
    else:
        try:
            enabled = json.loads(comm.read_text(encoding="utf-8"))
            rep.add(cat, True)
        except Exception as e:
            rep.fail(cat, f"community-plugins.json 解析失败: {e}")
    for pid, need_license in (("video-notes", True), ("study-notes-enhanced", False), (REQUIRED_AI_PLUGIN_ID, False)):
        pdir = vault / ".obsidian/plugins" / pid
        man_p = pdir / "manifest.json"
        if not man_p.is_file():
            rep.fail(cat, f"插件 {pid} 缺少 manifest.json")
        else:
            try:
                man = json.loads(man_p.read_text(encoding="utf-8"))
                rep.add(cat, isinstance(man, dict), f"插件 {pid} manifest 顶层不是对象")
                if isinstance(man, dict):
                    rep.add(cat, man.get("id") == pid, f"插件 {pid} manifest.id={man.get('id')!r}")
                    rep.add(cat, man.get("isDesktopOnly") is False, f"插件 {pid} manifest.isDesktopOnly 必须为 false")
                    if pid == "study-notes-enhanced":
                        rep.add(cat, man.get("version") == REQUIRED_PLUGIN_VERSION,
                                f"插件 {pid} manifest.version={man.get('version')!r} 应为 {REQUIRED_PLUGIN_VERSION}")
                        rep.add(cat, isinstance(man.get("minAppVersion"), str) and bool(man["minAppVersion"].strip()), f"插件 {pid} manifest.minAppVersion 不能为空")
                    elif pid == REQUIRED_AI_PLUGIN_ID:
                        rep.add(cat, man.get("version") == REQUIRED_AI_PLUGIN_VERSION,
                                f"插件 {pid} manifest.version={man.get('version')!r} 应为 {REQUIRED_AI_PLUGIN_VERSION}")
                        rep.add(cat, isinstance(man.get("minAppVersion"), str) and bool(man["minAppVersion"].strip()), f"插件 {pid} manifest.minAppVersion 不能为空")
                        leaked = [k for k in AI_PLUGIN_MANIFEST_FORBIDDEN_FIELDS if k in man]
                        rep.add(cat, not leaked, f"插件 {pid} manifest 不得包含密钥字段: {', '.join(leaked)}")
            except Exception as e:
                rep.fail(cat, f"插件 {pid} manifest 解析失败: {e}")
        files = ("main.js", "styles.css", "LICENSE") if need_license else ("main.js", "styles.css")
        for f in files:
            rep.add(cat, (pdir / f).is_file(), f"插件 {pid} 缺少 {f}")
        if pid == "study-notes-enhanced" and (pdir / "main.js").is_file():
            main_text = (pdir / "main.js").read_text(encoding="utf-8", errors="replace")
            for kw, desc in PLUGIN_POSITIVE_KEYWORDS:
                rep.add(cat, kw in main_text, f"插件 study-notes-enhanced main.js 缺少{desc}: {kw}")
            for kw in PLUGIN_FORBIDDEN_KEYWORDS:
                rep.add(cat, kw not in main_text, f"插件 study-notes-enhanced main.js 不应再含旧 Canvas 跳转脚本: {kw}")
            css_p = pdir / "styles.css"
            if css_p.is_file():
                css_text = css_p.read_text(encoding="utf-8", errors="replace")
                rep.add(cat, "sn-hw-width" in css_text, "插件 study-notes-enhanced styles.css 缺少粗细滑杆样式: sn-hw-width")
                rep.add(cat, "sn-hw-clear-hidden" in css_text, "插件 study-notes-enhanced styles.css 缺少默认隐藏清空按钮样式: sn-hw-clear-hidden")
                for kw in PLUGIN_FORBIDDEN_KEYWORDS:
                    rep.add(cat, kw not in css_text, f"插件 study-notes-enhanced styles.css 不应再含旧 Canvas 跳转样式: {kw}")
        if pid == REQUIRED_AI_PLUGIN_ID and (pdir / "main.js").is_file():
            main_text = (pdir / "main.js").read_text(encoding="utf-8", errors="replace")
            for kws, desc in AI_PLUGIN_POSITIVE_KEYWORDS:
                rep.add(cat, any(kw in main_text for kw in kws),
                        f"插件 {pid} main.js 缺少{desc}: {' / '.join(kws)}")
            rep.add(cat, AI_PLUGIN_EMBEDDED_KEY_RE.search(main_text) is None,
                    f"插件 {pid} main.js 不得内嵌 API Key（匹配 sk-...）")
        rep.add(cat, pid in enabled, f"community-plugins.json 未启用 {pid}")

    ok = rep.summary(args.max_errors)
    total_nodes = len((graph or {}).get("nodes") or [])
    print(f"\n统计: 分P {len(lessons)} | 小节 {len(sec_ids)} | 截图 {len(shot_files_idx)} | 课程视频入口 {len(entry_files)} | 章节总结 {len(summary_files)} | 知识点 {len(kp_files)} | 图节点 {total_nodes} | 边 {len((graph or {}).get('edges') or [])} | 内嵌图谱块 {sg_total} | 关键节点 {len(key_files)} | Canvas {len(canvas_files)} | Canvas 文本卡 {card_total} | 分组 {group_total} | file 节点 {file_node_total} | Markdown {len(md_files)} | 链接 {link_count} | 坏链 {bad_count} | 手写批注 {hw_count}")
    if nested_vaults:
        print("已跳过嵌套 vault:", ", ".join(rel_posix(n, vault) for n in nested_vaults))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
