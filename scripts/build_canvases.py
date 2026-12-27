#!/usr/bin/env python3
"""Build Obsidian JSON Canvas files from a generic knowledge_graph.json.

Outputs:
  * one total canvas (key nodes when meta.key_nodes / chapters[].key / node `key: true`
    exist, otherwise all kind=知识点 nodes; kind=课程视频 entry nodes and kind=章节总结
    summary nodes never enter the total canvas, and never count as key nodes)
  * one canvas per chapter (all nodes of the chapter: entry nodes, knowledge points and the
    chapter summary node in its own trailing group)

Every canvas uses only Obsidian native nodes: `group` boxes and `text` cards (0.4.0: no
`file` nodes, no jump buttons). Each text card is `**title**` + one wikilink to the note +
`### 核心结论` bullet list (bullets come from node bullets/summary, else from the note's
`## 核心结论` section when --vault is given, else a fallback built from node fields). Card
height is estimated from the text length (width 440, height clamped to 180..900). Cards
stack vertically inside their group with a 30px gap; groups are laid out column by column.

Files written by this script are tracked in <out>/.canvas_manifest.json. Existing
files that are not tracked, or were modified after generation, cause a refusal
(exit code 2) with nothing written, unless --force is passed.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

EDGE_STYLE = {
    "prerequisite": ("前置", "5"),
    "follows": ("顺承", None),
    "related": ("关联", "4"),
    "confusable": ("易混淆", "1"),
    "application": ("应用", "6"),
}
GROUP_COLORS = ["5", "3", "4", "2", "6", "1"]
MANIFEST_NAME = ".canvas_manifest.json"
GENERATOR = "build_canvases.py"


def sanitize_filename(name: str) -> str:
    s = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip().rstrip(". ")
    return s or "untitled"


def norm_lesson(v) -> str:
    s = str(v if v is not None else "").strip()
    m = re.match(r"^[Pp]?\s*0*(\d+)$", s)
    if m:
        return f"P{int(m.group(1)):02d}"
    return s


def lesson_sort_key(v: str):
    m = re.match(r"^P(\d+)$", v)
    return (0, int(m.group(1))) if m else (1, v)


def lesson_range(lessons: list[str]) -> str:
    ls = sorted(set(lessons), key=lesson_sort_key)
    if not ls:
        return ""
    if len(ls) == 1:
        return ls[0]
    nums = [int(x[1:]) for x in ls if re.match(r"^P\d+$", x)]
    if len(nums) == len(ls):
        return f"P{min(nums):02d}–P{max(nums):02d}"
    return f"{ls[0]}–{ls[-1]}"


def is_entry(n: dict) -> bool:
    return n.get("kind") == "课程视频"


def is_summary(n: dict) -> bool:
    return n.get("kind") == "章节总结"


def sha256_text(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def dump_canvas(nodes: list[dict], edges: list[dict]) -> str:
    return json.dumps({"nodes": nodes, "edges": edges}, ensure_ascii=False, indent=2) + "\n"


CARD_W = 440
CARD_PAD = 24
CARD_FONT = 16
CARD_LINE_H = 26
CARD_BLOCK_GAP = 10
CARD_SAFETY = 1.15
CARD_MIN_H = 180
CARD_MAX_H = 900
GROUP_PAD_X = 40
GROUP_TOP = 70
GROUP_BOTTOM = 30
CARD_GAP_Y = 30
GROUP_GAP_X = 120
TOTAL_GROUP_GAP_X = 140
GROUP_W = CARD_W + 2 * GROUP_PAD_X
VAULT_ROOT: Path | None = None
WIKILINK_RE = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]")


def note_rel(n: dict) -> str:
    return str(n.get("file") or "").replace("\\", "/").strip()


def note_target(n: dict) -> str:
    rel = note_rel(n)
    return rel[:-3] if rel.lower().endswith(".md") else rel


def note_stem(n: dict) -> str:
    target = note_target(n)
    return target.rsplit("/", 1)[-1] if target else str(n.get("id") or "")


def wikilink(n: dict) -> str:
    stem = note_stem(n)
    return f"[[{note_target(n)}|{stem}]]"


def card_title(n: dict) -> str:
    if is_summary(n):
        cno = n.get("chapter")
        if isinstance(cno, int) and not isinstance(cno, bool):
            return f"第{cno}章 章节总结"
        m = re.match(r"^(?:第)?0*(\d+)(?:章)?$", str(cno or "").strip())
        if m:
            return f"第{int(m.group(1))}章 章节总结"
        ct = str(n.get("chapter_title") or "").strip()
        return f"{ct} 章节总结" if ct else "章节总结"
    return note_stem(n)


def _plain(text) -> str:
    s = str(text or "").strip()
    s = WIKILINK_RE.sub(lambda m: (m.group(2) or m.group(1)).strip(), s)
    s = re.sub(r"^\s*(?:[-*+•]|\d+[.)、])\s+", "", s)
    return s.replace("**", "").replace("__", "").replace("`", "").strip()


def _split_lines(text) -> list[str]:
    return [p for p in (_plain(line) for line in str(text or "").splitlines()) if p]


def _vault_bullets(n: dict) -> list[str]:
    if VAULT_ROOT is None or not note_rel(n):
        return []
    fp = VAULT_ROOT / note_rel(n)
    if not fp.is_file():
        return []
    try:
        text = fp.read_text(encoding="utf-8", errors="replace")
    except Exception:
        return []
    m = re.search(r"^##\s*核心结论\s*$(.*?)(?=^##\s|\Z)", text, re.M | re.S)
    if not m:
        return []
    out = []
    for line in m.group(1).splitlines():
        s = line.strip()
        if s.startswith("- "):
            p = _plain(s[2:])
            if p:
                out.append(p)
    return out


def collect_bullets(n: dict) -> list[str]:
    bullets: list[str] = []
    raw = n.get("bullets")
    if isinstance(raw, list):
        for item in raw:
            bullets += _split_lines(item)
    if not bullets:
        for key in ("summary", "one_liner", "desc", "description"):
            v = n.get(key)
            if isinstance(v, str) and v.strip():
                bullets = _split_lines(v)
                if bullets:
                    break
    if not bullets:
        bullets = _vault_bullets(n)
    if not bullets:
        title = str(n.get("title") or note_stem(n) or n.get("id") or "").strip()
        bullets = [title or "见原笔记"]
        for key in ("section_title", "lesson_title", "chapter_title"):
            extra = str(n.get(key) or "").strip()
            if extra and extra not in bullets and extra != title:
                bullets.append(extra)
                break
    return bullets


def card_text(n: dict) -> str:
    lines = [f"**{card_title(n)}**", "", wikilink(n), "", "### 核心结论", ""]
    lines += [f"- {b}" for b in collect_bullets(n)]
    return "\n".join(lines)


def _text_px(s: str) -> float:
    w = 0.0
    for ch in s:
        w += CARD_FONT if unicodedata.east_asian_width(ch) in ("W", "F") else CARD_FONT * 0.56
    return w


def card_height(text: str) -> int:
    cw = CARD_W - 2 * CARD_PAD
    px = 0.0
    for line in text.splitlines():
        if not line:
            px += CARD_BLOCK_GAP
            continue
        n_lines = max(1, int(math.ceil(_text_px(line) / cw)))
        px += n_lines * CARD_LINE_H + CARD_BLOCK_GAP
    h = 2 * CARD_PAD + px * CARD_SAFETY
    h = int(math.ceil(h / 10.0)) * 10
    return max(CARD_MIN_H, min(h, CARD_MAX_H))


def text_node(n: dict, x: int, y: int) -> dict:
    text = card_text(n)
    return {
        "id": n["id"],
        "type": "text",
        "text": text,
        "x": x,
        "y": y,
        "width": CARD_W,
        "height": card_height(text),
    }


def stack_cards(items: list[dict], gx: int) -> tuple[list[dict], dict[str, dict], int]:
    cards: list[dict] = []
    pos: dict[str, dict] = {}
    y = GROUP_TOP
    for n in items:
        item = text_node(n, gx + GROUP_PAD_X, y)
        cards.append(item)
        pos[n["id"]] = item
        y += item["height"] + CARD_GAP_Y
    gh = (y - CARD_GAP_Y + GROUP_BOTTOM) if cards else (GROUP_TOP + GROUP_BOTTOM)
    return cards, pos, gh


def pick_side(src: dict, dst: dict) -> tuple[str, str]:
    sx, sy = src["x"], src["y"]
    dx, dy = dst["x"], dst["y"]
    if abs(sx - dx) < 1e-6:
        if dy >= sy:
            return "bottom", "top"
        return "top", "bottom"
    if dx > sx:
        return "right", "left"
    return "left", "right"


def build_edges(edge_list: list[dict], positions: dict[str, dict], node_ids: set[str], problems: list[str]) -> list[dict]:
    out = []
    for i, e in enumerate(edge_list):
        s, t = e.get("source"), e.get("target")
        if s not in node_ids or t not in node_ids:
            continue
        et = e.get("type")
        if et not in EDGE_STYLE:
            problems.append(f"edge #{i} {s}->{t} 非法 type: {et!r}")
            continue
        label, color = EDGE_STYLE[et]
        fs, ts = pick_side(positions[s], positions[t])
        item = {
            "id": f"e-{len(out) + 1:03d}",
            "fromNode": s,
            "fromSide": fs,
            "toNode": t,
            "toSide": ts,
            "fromEnd": "none",
            "toEnd": "arrow",
            "label": label,
        }
        if color:
            item["color"] = color
        out.append(item)
    return out


def get_chapters(graph: dict, nodes: list[dict]) -> list[dict]:
    chapters = graph.get("chapters") or []
    if not chapters:
        seen: dict = {}
        for n in nodes:
            cno = n.get("chapter")
            if cno not in seen:
                seen[cno] = {
                    "no": cno,
                    "title": n.get("chapter_title") or f"第{cno}章",
                    "lessons": [],
                }
        chapters = list(seen.values())
    out = []
    for ch in chapters:
        cno = ch.get("no")
        title = str(ch.get("title") or f"第{cno}章")
        cnodes = [n for n in nodes if n.get("chapter") == cno]
        lessons_raw = ch.get("lessons")
        if lessons_raw:
            lessons = [norm_lesson(x) for x in lessons_raw]
        else:
            lessons = sorted({norm_lesson(n.get("lesson")) for n in cnodes}, key=lesson_sort_key)
        out.append(
            {
                "no": cno,
                "id": str(ch.get("id") or f"ch{cno}"),
                "title": title,
                "lessons": lessons,
                "canvas": ch.get("canvas"),
                "color": ch.get("color"),
                "key": ch.get("key") or [],
                "nodes": cnodes,
            }
        )
    # chapters missing from graph.chapters but present in nodes
    covered = {ch["no"] for ch in out}
    for n in nodes:
        if n.get("chapter") not in covered:
            cno = n.get("chapter")
            covered.add(cno)
            out.append(
                {
                    "no": cno,
                    "id": f"ch{cno}",
                    "title": str(n.get("chapter_title") or f"第{cno}章"),
                    "lessons": sorted({norm_lesson(x.get("lesson")) for x in nodes if x.get("chapter") == cno}, key=lesson_sort_key),
                    "canvas": None,
                    "color": None,
                    "key": [],
                    "nodes": [x for x in nodes if x.get("chapter") == cno],
                }
            )
    return out


def build_total(chapters: list[dict], nodes: list[dict], edges: list[dict], key_ids: list[str], problems: list[str]):
    node_map = {n["id"]: n for n in nodes}
    key_set = {k for k in key_ids if k in node_map}
    for k in key_ids:
        if k not in node_map:
            problems.append(f"关键节点 {k!r} 不在 nodes 中")
    key_mode = bool(key_set)
    c_nodes: list[dict] = []
    c_pos: dict[str, dict] = {}
    col = 0
    for ch in chapters:
        if key_mode:
            ch_nodes = [node_map[k] for k in key_ids
                        if k in node_map and node_map[k].get("chapter") == ch["no"]
                        and not is_entry(node_map[k]) and not is_summary(node_map[k])]
            # de-dup while preserving key order
            seen = set()
            ch_nodes = [n for n in ch_nodes if not (n["id"] in seen or seen.add(n["id"]))]
        else:
            ch_nodes = [n for n in ch["nodes"] if not is_entry(n) and not is_summary(n)]
        if not ch_nodes:
            continue
        gx = col * (GROUP_W + TOTAL_GROUP_GAP_X)
        cards, pos, gh = stack_cards(ch_nodes, gx)
        lrange = lesson_range([norm_lesson(n.get("lesson")) for n in ch_nodes])
        suffix = "关键知识点" if key_mode else "知识点"
        label = f"{ch['title']}\n{lrange} · {len(ch_nodes)} 个{suffix}"
        c_nodes.append(
            {
                "id": f"group-{ch['id']}",
                "type": "group",
                "x": gx,
                "y": 0,
                "width": GROUP_W,
                "height": gh,
                "label": label,
                "color": ch.get("color") or GROUP_COLORS[col % len(GROUP_COLORS)],
            }
        )
        c_nodes += cards
        c_pos.update(pos)
        col += 1
    ids = set(c_pos)
    c_edges = build_edges(edges, c_pos, ids, problems)
    return c_nodes, c_edges


def build_chapter(ch: dict, edges: list[dict], color: str, problems: list[str]):
    node_ids = {n["id"] for n in ch["nodes"]}
    sum_nodes = [n for n in ch["nodes"] if is_summary(n)]
    lesson_order = sorted({norm_lesson(n.get("lesson")) for n in ch["nodes"] if not is_summary(n)}, key=lesson_sort_key)
    c_nodes: list[dict] = []
    c_pos: dict[str, dict] = {}
    col = 0
    for ls in lesson_order:
        l_nodes = [n for n in ch["nodes"] if not is_summary(n) and norm_lesson(n.get("lesson")) == ls]
        if not l_nodes:
            continue
        gx = col * (GROUP_W + GROUP_GAP_X)
        col += 1
        ordered = [n for _, n in sorted(enumerate(l_nodes), key=lambda p: (0 if is_entry(p[1]) else 1, p[0]))]
        cards, pos, gh = stack_cards(ordered, gx)
        lt = str(l_nodes[0].get("lesson_title") or "")
        if lt.startswith(ls):
            label_head = lt
        elif lt:
            label_head = f"{ls} {lt}"
        else:
            label_head = ls
        n_entry = sum(1 for n in l_nodes if is_entry(n))
        n_kp = len(l_nodes) - n_entry
        if n_entry:
            label = f"{label_head}（{n_entry} 个课程视频 + {n_kp} 个知识点）"
        else:
            label = f"{label_head}（{n_kp} 个知识点）"
        c_nodes.append(
            {
                "id": f"group-{ls}",
                "type": "group",
                "x": gx,
                "y": 0,
                "width": GROUP_W,
                "height": gh,
                "label": label,
                "color": color,
            }
        )
        c_nodes += cards
        c_pos.update(pos)
    if sum_nodes:
        gx = col * (GROUP_W + GROUP_GAP_X)
        col += 1
        cards, pos, gh = stack_cards(sum_nodes, gx)
        c_nodes.append(
            {
                "id": f"group-summary-{ch['id']}",
                "type": "group",
                "x": gx,
                "y": 0,
                "width": GROUP_W,
                "height": gh,
                "label": f"章节总结（{len(sum_nodes)} 篇）",
                "color": color,
            }
        )
        c_nodes += cards
        c_pos.update(pos)
    c_edges = build_edges(edges, c_pos, node_ids & set(c_pos), problems)
    return c_nodes, c_edges


def main() -> int:
    ap = argparse.ArgumentParser(description="Build Obsidian canvases (total + per chapter) from knowledge_graph.json")
    ap.add_argument("--graph", required=True, help="knowledge_graph.json path")
    ap.add_argument("--out", required=True, help="output directory for .canvas files")
    ap.add_argument("--vault", default=None, help="optional vault root; if given, verify every node file exists")
    ap.add_argument("--total-name", default="00 知识图谱总地图.canvas", help="filename of the total canvas")
    ap.add_argument("--force", action="store_true", help="overwrite conflicting / modified files")
    args = ap.parse_args()

    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    global VAULT_ROOT
    VAULT_ROOT = Path(args.vault) if args.vault else None

    graph_path = Path(args.graph)
    out_dir = Path(args.out)
    if not graph_path.is_file():
        print(f"ERROR: graph 文件不存在: {graph_path}")
        return 1
    try:
        graph = json.loads(graph_path.read_text(encoding="utf-8"))
    except Exception as e:
        print(f"ERROR: graph JSON 解析失败: {e}")
        return 1
    if not isinstance(graph, dict):
        print("ERROR: graph 顶层必须是对象")
        return 1

    nodes = graph.get("nodes")
    edges = graph.get("edges")
    if not isinstance(nodes, list) or not nodes:
        print("ERROR: graph.nodes 为空或不是数组")
        return 1
    if not isinstance(edges, list):
        print("ERROR: graph.edges 不是数组")
        return 1

    problems: list[str] = []
    seen_ids: set[str] = set()
    for i, n in enumerate(nodes):
        if not isinstance(n, dict):
            problems.append(f"node #{i} 不是对象")
            continue
        nid = n.get("id")
        for k in ("id", "file", "lesson", "chapter", "title"):
            if n.get(k) in (None, ""):
                problems.append(f"node #{i} ({nid}) 缺字段 {k}")
        if nid in seen_ids:
            problems.append(f"node id 重复: {nid}")
        seen_ids.add(nid)
        if n.get("file") and args.vault:
            fp = Path(args.vault) / str(n["file"]).replace("\\", "/")
            if not fp.is_file():
                problems.append(f"node {nid} 的 file 在 vault 中不存在: {n['file']}")
    for i, e in enumerate(edges):
        if not isinstance(e, dict):
            problems.append(f"edge #{i} 不是对象")
            continue
        if e.get("source") not in seen_ids:
            problems.append(f"edge #{i} source 不存在: {e.get('source')}")
        if e.get("target") not in seen_ids:
            problems.append(f"edge #{i} target 不存在: {e.get('target')}")
        if e.get("type") not in EDGE_STYLE:
            problems.append(f"edge #{i} 非法 type: {e.get('type')}")
    if problems:
        print("ERROR: graph 校验失败:")
        for p in problems[:50]:
            print("  -", p)
        return 1

    chapters = get_chapters(graph, nodes)
    chapters = [ch for ch in chapters if ch["nodes"]]
    if not chapters:
        print("ERROR: 没有可用的章节数据")
        return 1

    meta = graph.get("meta") or {}
    key_ids: list[str] = []
    for k in meta.get("key_nodes") or []:
        if k not in key_ids:
            key_ids.append(k)
    for ch in chapters:
        for k in ch.get("key") or []:
            if k not in key_ids:
                key_ids.append(k)
    for n in nodes:
        if isinstance(n, dict) and n.get("key") is True and n.get("id") not in key_ids:
            key_ids.append(n["id"])
    node_map = {n.get("id"): n for n in nodes if isinstance(n, dict)}
    entry_keys = [k for k in key_ids if k in node_map and (is_entry(node_map[k]) or is_summary(node_map[k]))]
    if entry_keys:
        print("WARN: 关键节点包含课程视频入口或章节总结，已自动排除: " + ", ".join(map(str, entry_keys)))
        key_ids = [k for k in key_ids if k not in entry_keys]

    files: dict[str, str] = {}

    total_nodes, total_edges = build_total(chapters, nodes, edges, key_ids, problems)
    if problems:
        print("ERROR: 生成总 Canvas 失败:")
        for p in problems[:30]:
            print("  -", p)
        return 1
    total_name = sanitize_filename(Path(args.total_name).name)
    if not total_name.endswith(".canvas"):
        total_name += ".canvas"
    files[total_name] = dump_canvas(total_nodes, total_edges)

    used_names = {total_name}
    for idx, ch in enumerate(chapters):
        color = ch.get("color") or GROUP_COLORS[idx % len(GROUP_COLORS)]
        c_nodes, c_edges = build_chapter(ch, edges, color, problems)
        if problems:
            print(f"ERROR: 生成第 {ch['no']} 章 Canvas 失败:")
            for p in problems[:30]:
                print("  -", p)
            return 1
        if ch.get("canvas"):
            cname = sanitize_filename(Path(str(ch["canvas"]).replace("\\", "/")).name)
        else:
            cname = sanitize_filename(ch["title"]) + ".canvas"
        if not cname.endswith(".canvas"):
            cname += ".canvas"
        if cname in used_names:
            cname = f"{cname[:-7]}_{ch['no']}.canvas"
        used_names.add(cname)
        files[cname] = dump_canvas(c_nodes, c_edges)

    for name, content in files.items():
        d = json.loads(content)
        bad = [n for n in d["nodes"] if n.get("type") not in ("text", "group")]
        if bad:
            print(f"ERROR: {name} 含非文本卡/分组节点（file 节点必须为 0）: {len(bad)} 个")
            return 1

    out_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = out_dir / MANIFEST_NAME
    manifest: dict | None = None
    manifest_ok = False
    if manifest_path.is_file():
        try:
            m = json.loads(manifest_path.read_text(encoding="utf-8"))
            if isinstance(m, dict) and m.get("generator") == GENERATOR and isinstance(m.get("files"), dict):
                manifest = m
                manifest_ok = True
        except Exception:
            manifest = None

    conflicts: list[str] = []
    if not args.force:
        if manifest_path.is_file() and not manifest_ok:
            conflicts.append(f"{MANIFEST_NAME}: 不是合法/本生成器的清单")
        for name, content in files.items():
            p = out_dir / name
            if not p.exists():
                if manifest_ok and name in manifest["files"]:
                    conflicts.append(f"{name}: 曾由本生成器生成但现已被删除")
                continue
            if not manifest_ok or name not in manifest["files"]:
                conflicts.append(f"{name}: 目录中已存在且非本生成器文件")
                continue
            actual = sha256_text(p.read_text(encoding="utf-8", errors="replace"))
            if actual != manifest["files"][name]:
                conflicts.append(f"{name}: 文件在上次生成后被修改")
            elif actual != sha256_text(content):
                conflicts.append(f"{name}: 新的生成内容与现有文件不同")
    if conflicts:
        if not args.force:
            print("REFUSE: 检测到冲突，未写入任何文件（确认后可加 --force 覆盖）:")
            for c in conflicts:
                print("  -", c)
            return 2
        print("WARN: --force 忽略以下冲突:")
        for c in conflicts:
            print("  -", c)

    for name, content in files.items():
        (out_dir / name).write_text(content, encoding="utf-8", newline="\n")
    new_manifest_files = dict(manifest["files"]) if manifest_ok and manifest else {}
    for name, content in files.items():
        new_manifest_files[name] = sha256_text(content)
    new_manifest = {
        "generator": GENERATOR,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "files": new_manifest_files,
    }
    manifest_path.write_text(json.dumps(new_manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")

    print(f"OK: 写入 {len(files)} 个 Canvas 到 {out_dir}")
    for name, content in files.items():
        d = json.loads(content)
        n_text = len([n for n in d["nodes"] if n.get("type") == "text"])
        n_group = len([n for n in d["nodes"] if n.get("type") == "group"])
        n_file = len([n for n in d["nodes"] if n.get("type") == "file"])
        print(f"  - {name}: {n_text} 文本卡, {n_group} 分组, {n_file} file 节点, {len(d['edges'])} 条边")
    return 0


if __name__ == "__main__":
    sys.exit(main())
