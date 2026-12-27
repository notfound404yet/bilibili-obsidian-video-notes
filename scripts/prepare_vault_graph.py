#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 sources knowledge_graph.json 加工成 vault 内 study-notes-enhanced / 原生图谱可读的数据。

输入：
  --graph     源 knowledge_graph.json（不改不删）
  --vault     目标 Obsidian vault（只读其 Canvas，写 --out）
  --canvas-dir  Canvas 目录（默认 <vault>/知识地图）
  --total-name  总地图 Canvas 文件名（默认 "00 知识图谱总地图.canvas"）
  --out        输出路径（默认 <canvas-dir>/knowledge_graph.json）

输出 JSON：{meta, chapters, nodes, edges}
  node = 源字段 + key(bool) + x/y/width/height（分章 Canvas 坐标）
         + overview{x,y,width,height}（仅 key 节点，取总地图 Canvas 坐标）
  Canvas 只读原生文本卡（type == "text"，id 即 node id）；遇到 type == "file" 的
  文件节点直接报错（0.4.0 起 Canvas 不得再有 file 节点）。
  key 节点 = 其 id 出现在总地图 Canvas 的文本卡集合中；key 节点必须全是
  kind=知识点 的真实知识点（kind=课程视频 的入口节点或 kind=章节总结 的章节总结节点
  若出现在总地图 Canvas 中则自检失败）。

覆盖保护：--out 已存在且不是本脚本生成（meta.vault_layout.generated_by 不符）时拒绝覆盖，
需加 --force。本脚本不含任何写死的课数/知识点数。
"""
import argparse
import glob
import json
import os
import sys
from collections import Counter

GENERATED_BY = 'prepare_vault_graph.py'
CHAPTER_BOX_DEFAULT = {'width': 440, 'height': 180}
OVERVIEW_BOX_DEFAULT = {'width': 440, 'height': 180}


def load_json(path):
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)


def _is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) != float('inf')


def canvas_card_nodes(path):
    data = load_json(path)
    out = {}
    for n in data.get('nodes', []):
        t = n.get('type')
        if t == 'file':
            raise SystemExit('Canvas 仍含 file 节点（0.4.0 起 Canvas 只能用 text 文本卡与 group）: %s -> %r'
                             % (path, n.get('id')))
        if t != 'text':
            continue
        if 'id' not in n or not n.get('id'):
            raise SystemExit('Canvas 文本卡缺少 id: %s' % path)
        if not (_is_num(n.get('x')) and _is_num(n.get('y'))):
            raise SystemExit('Canvas 文本卡缺少数值 x/y: %s -> %r' % (path, n.get('id')))
        if not isinstance(n.get('text'), str) or not n.get('text').strip():
            raise SystemExit('Canvas 文本卡 text 为空: %s -> %r' % (path, n.get('id')))
        out[n['id']] = n
    return out


def box(n, defaults):
    return {
        'x': n['x'],
        'y': n['y'],
        'width': n.get('width', defaults['width']),
        'height': n.get('height', defaults['height']),
    }


def resolve_chapter_canvas(ch, canvas_dir, vault):
    cid = ch.get('no')
    title = ch.get('title')
    if cid is None or not title:
        raise SystemExit('chapters 条目缺少 no/title: %r' % (ch,))
    cands = []
    declared = ch.get('canvas')
    if declared:
        cands.append(declared if os.path.isabs(declared) else os.path.join(vault, declared))
        cands.append(os.path.join(canvas_dir, os.path.basename(declared)))
    cands.append(os.path.join(canvas_dir, str(title) + '.canvas'))
    for p in cands:
        if os.path.isfile(p):
            return os.path.normpath(p)
    matches = sorted(p for p in glob.glob(os.path.join(canvas_dir, '第%s章*.canvas' % cid)))
    if len(matches) == 1:
        return os.path.normpath(matches[0])
    raise SystemExit(
        '找不到章节 Canvas: no=%s title=%s（候选: %s；glob 命中 %d 个）'
        % (cid, title, ' | '.join(cands), len(matches))
    )


def resolve_total_canvas(args, meta):
    if os.path.isabs(args.total_name):
        cands = [args.total_name]
    else:
        cands = [os.path.join(args.canvas_dir, args.total_name)]
        declared = meta.get('total_canvas')
        if declared:
            cands.append(declared if os.path.isabs(declared) else os.path.join(args.vault, declared))
    for p in cands:
        if os.path.isfile(p):
            return os.path.normpath(p)
    raise SystemExit('缺少总地图 Canvas: %s' % ' | '.join(cands))


def check_overwrite(out_path, force):
    if not os.path.exists(out_path):
        return True
    if force:
        return True
    try:
        old = load_json(out_path)
        ok = isinstance(old, dict) and isinstance(old.get('meta'), dict) \
            and isinstance(old['meta'].get('vault_layout'), dict) \
            and old['meta']['vault_layout'].get('generated_by') == GENERATED_BY
    except Exception:
        ok = False
    if ok:
        return True
    sys.stdout.write(
        'REFUSE: 目标文件已存在且不是 %s 生成: %s\n'
        '        确认要覆盖请加 --force。\n' % (GENERATED_BY, out_path)
    )
    return False


def main(argv=None):
    ap = argparse.ArgumentParser(description='生成 vault 内 knowledge_graph.json（带 Canvas 坐标与 key 标记）')
    ap.add_argument('--graph', required=True, help='源 knowledge_graph.json')
    ap.add_argument('--vault', required=True, help='Obsidian vault 目录')
    ap.add_argument('--canvas-dir', default=None, help='Canvas 目录（默认 <vault>/知识地图）')
    ap.add_argument('--total-name', default='00 知识图谱总地图.canvas', help='总地图 Canvas 文件名')
    ap.add_argument('--out', default=None, help='输出路径（默认 <canvas-dir>/knowledge_graph.json）')
    ap.add_argument('--force', action='store_true', help='允许覆盖非本脚本生成的输出文件')
    args = ap.parse_args(argv)

    args.vault = os.path.abspath(args.vault)
    args.canvas_dir = os.path.abspath(args.canvas_dir or os.path.join(args.vault, '知识地图'))
    out_path = os.path.abspath(args.out or os.path.join(args.canvas_dir, 'knowledge_graph.json'))

    src_path = os.path.abspath(args.graph)
    if not os.path.isfile(src_path):
        raise SystemExit('源图谱不存在: ' + src_path)
    if not os.path.isdir(args.canvas_dir):
        raise SystemExit('Canvas 目录不存在: ' + args.canvas_dir)

    src = load_json(src_path)
    nodes = src.get('nodes')
    edges = src.get('edges')
    chapters = src.get('chapters')
    if not isinstance(nodes, list) or not isinstance(edges, list) or not isinstance(chapters, list):
        raise SystemExit('源图谱缺少 nodes/edges/chapters 列表')
    if not check_overwrite(out_path, args.force):
        return 2

    meta_src = src.get('meta') if isinstance(src.get('meta'), dict) else {}
    total_canvas = resolve_total_canvas(args, meta_src)
    total_cards = canvas_card_nodes(total_canvas)

    node_ids = [n['id'] for n in nodes]
    if len(set(node_ids)) != len(node_ids):
        raise SystemExit('源图谱存在重复 node.id')
    node_id_set = set(node_ids)
    unknown = sorted(set(total_cards) - node_id_set)
    if unknown:
        raise SystemExit('总地图 Canvas 含源图谱中不存在的文本卡: %s' % ', '.join(map(str, unknown)))

    chapter_canvas = {}
    chapter_cards = {}
    for ch in chapters:
        cid = ch.get('no')
        if cid in chapter_canvas:
            raise SystemExit('chapters 中 no 重复: %r' % (cid,))
        path = resolve_chapter_canvas(ch, args.canvas_dir, args.vault)
        chapter_canvas[cid] = path
        chapter_cards[cid] = canvas_card_nodes(path)

    out_nodes = []
    missing_chapter = []
    missing_file = []
    for n in nodes:
        nn = dict(n)
        cid = n.get('chapter')
        cn = chapter_cards.get(cid, {}).get(n['id'])
        if cn:
            nn.update(box(cn, CHAPTER_BOX_DEFAULT))
        else:
            missing_chapter.append(n['id'])
        if n['id'] in total_cards:
            nn['overview'] = box(total_cards[n['id']], OVERVIEW_BOX_DEFAULT)
            nn['key'] = True
        else:
            nn['key'] = False
        fpath = os.path.join(args.vault, n.get('file', ''))
        if not n.get('file') or not os.path.isfile(fpath):
            missing_file.append((n['id'], n.get('file')))
        out_nodes.append(nn)

    if missing_chapter:
        raise SystemExit('以下节点在所属章 Canvas 中找不到文本卡（检查章节号与 Canvas）: %s'
                         % ', '.join(map(str, missing_chapter)))
    if missing_file:
        print('以下节点的笔记文件不存在（将在自检中失败）:')
        for nid, f in missing_file:
            print('  ', nid, '->', f)

    meta = dict(meta_src)
    meta['vault_layout'] = {
        'generated_by': GENERATED_BY,
        'note': 'key 节点取 overview 坐标（总地图文本卡），全部节点带分章坐标 x/y/width/height（分章 Canvas 文本卡）；源 knowledge_graph.json 保持独立存放',
    }
    out = {'meta': meta, 'chapters': chapters, 'nodes': out_nodes, 'edges': edges}

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write('\n')

    # ---------- 自检 ----------
    keys = [n for n in out_nodes if n.get('key') is True]
    key_ids = {n['id'] for n in keys}
    types = Counter(e.get('type') for e in edges)
    ov_ok = True
    for n in keys:
        t = total_cards[n['id']]
        if (n['overview']['x'], n['overview']['y'], n['overview']['width'], n['overview']['height']) != (
                t['x'], t['y'], t.get('width', OVERVIEW_BOX_DEFAULT['width']),
                t.get('height', OVERVIEW_BOX_DEFAULT['height'])):
            ov_ok = False
            break
    ch_ok = True
    for n in out_nodes:
        cn = chapter_cards.get(n.get('chapter'), {}).get(n['id'])
        if not cn or (n['x'], n['y'], n['width'], n['height']) != (
                cn['x'], cn['y'], cn.get('width', CHAPTER_BOX_DEFAULT['width']),
                cn.get('height', CHAPTER_BOX_DEFAULT['height'])):
            ch_ok = False
            break
    files_ok = all(os.path.isfile(os.path.join(args.vault, n.get('file', ''))) for n in out_nodes)
    entry_keys = [n['id'] for n in keys if n.get('kind') in ('课程视频', '章节总结')]
    keys_kp_ok = not entry_keys

    print('== prepare_vault_graph 自检 ==')
    print('源图谱:', src_path)
    print('总地图 Canvas:', total_canvas)
    print('分章 Canvas 数:', len(chapter_canvas))
    print('节点:', len(out_nodes), '  边:', len(edges), '  章节:', len(chapters))
    print('边类型:', dict(types))
    print('key 节点:', len(keys), '  与总 Canvas 文本卡 id 一致:', key_ids == set(total_cards.keys()))
    print('key 节点全为知识点（不含课程视频入口与章节总结）:', keys_kp_ok,
          ('' if keys_kp_ok else '  非知识点: ' + ', '.join(entry_keys)))
    print('全节点有分章坐标:', all(all(k in n for k in ('x', 'y', 'width', 'height')) for n in out_nodes))
    print('有 overview 的节点数:', len([n for n in out_nodes if isinstance(n.get('overview'), dict)]),
          '/ key 节点', len(keys))
    print('overview 坐标与总 Canvas 文本卡一致:', ov_ok)
    print('分章坐标与章节 Canvas 文本卡一致:', ch_ok)
    print('所有节点笔记文件存在:', files_ok)
    print('输出:', out_path, os.path.getsize(out_path), 'bytes')

    ok = (key_ids == set(total_cards.keys()) and keys_kp_ok and ov_ok and ch_ok and files_ok
          and len(keys) == len({n['id'] for n in keys}))
    if not ok:
        print('自检失败')
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
