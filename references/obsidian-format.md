# Obsidian 学习笔记格式规范

本文件是 `bilibili-obsidian-notes` 生成内容的格式契约。`scripts/verify_learning_vault.py` 按本规范校验 vault；生成课程笔记、课程视频入口、章节总结、知识点、知识图谱、Canvas 与说明文档时以本文件为准。文中 `{{...}}` 是占位符，实际使用时替换为课程对应的值。

## 1. Vault 目录结构

```
{{VAULT}}/
├── .obsidian/
│   ├── community-plugins.json          # ["video-notes","study-notes-enhanced"]
│   ├── graph.json                      # 全局 Graph 默认过滤：search="tag:#知识点"，隐藏附件/标签/未解析
│   └── plugins/
│       ├── video-notes/                # rekby/obsidian-video-notes（运行时获取）
│       └── study-notes-enhanced/       # 自研本地插件 v0.4.2（从 skill assets 原样复制；严格阅读模式截图手写（仅阅读模式挂载，编辑区跳过；默认闭合、需要时下拉扩白）、笔尖滑杆/顺滑笔锋、Pxx 联动并集高亮）
├── 00 课程总览.md                       # 总目录：课程信息 + 全部课程笔记链接 + 知识地图入口（KG-MAP 块，含章节总结/入口/知识点数）
├── 使用说明.md                          # 0.4.2：阅读/播放/截图/手写（严格阅读模式：仅阅读模式挂载，编辑模式用 Video Notes 的 Timestamp / Screenshot 按钮插入；默认闭合、需要时下拉扩白、笔尖滑杆、笔锋、旧高度保留）/章节总结（核心结论下含课件思维导图截图）/知识地图（Pxx 并集高亮、Canvas 文本卡）/导入 iPad 的说明
├── 截图手写与图谱使用说明.md             # 0.4.2：严格阅读模式手写（仅阅读模式挂载，编辑区不挂载不重复工具栏；默认闭合、下拉扩白、旧高度与旧笔迹兼容）、手写主动扫描与「重新扫描截图手写」命令、笔尖滑杆/笔锋、Pxx 联动并集高亮、Canvas 文本卡与紫色 Wiki 链接、graph.json、JSON 备份
├── 课程笔记/
│   └── P{{p2}} {{课标题}}.md            # 每 P 一篇，文件名以 P01、P02… 开头；无内嵌图谱块，00:00 首节显示真实视频标题；KG-LINKS 列入口 + 知识点 + 章节总结（如有）
├── 课程视频/
│   └── P{{p2}} {{课标题}}.md            # 每 P 一篇课程视频入口（首节 startSec=0），数量 = 课数
├── 章节总结/
│   └── 第{{c}}章 本章思维导图.md        # 每章 1 篇，取自章末「本章思维导图」小节；「## 核心结论」下含本章课件思维导图截图（1920×1080）；不算知识点、无 kp_id、不占 KP 编号、不进原生 Graph
├── 知识点/
│   └── KP{{n3}} {{知识点标题}}.md        # 第 2 节起每小节一个知识点（章末「本章思维导图」小节除外）；入口与章节总结占用序号但编号留空；frontmatter 带 type/chapter/lesson
├── 知识地图/
│   ├── 00 知识图谱总地图.canvas          # 总 Canvas（仅关键知识点 + 分章分组 + typed edges；不含课程视频入口与章节总结）
│   ├── {{章标题}}.canvas               # 每章一张分章 Canvas（含课程视频入口 + 知识点 + 章末章节总结分组）
│   ├── knowledge_graph.json            # Canvas 与插件（Pxx 联动高亮）读取的 vault 图谱（源图谱 + 坐标 + key/overview）
│   ├── 知识点总目录.md                   # 按章/课列出全部课程视频入口、知识点与章节总结
│   └── 知识图谱使用说明.md
├── 附录/
│   └── 附{{一}} {{附录标题}}.md          # 逐P索引表、课程大纲、术语表等
├── videos/
│   └── p{{p2}}.mp4                     # 每 P 一份原生 1920×1080 本地视频
├── {{SCREENSHOTS_DIR}}/
│   └── p{{p2}}_{{MMSS}}_{{描述}}.jpg     # 真实画面截图，原始尺寸 1920×1080
├── 手写批注/                            # 可选：首次书写后由插件自动生成，每张截图一个 JSON
│   └── {{SCREENSHOTS_DIR}}__p{{p2}}_{{MMSS}}_{{描述}}.json
└── 插件说明/
    └── Video Notes 插件说明.md
```

命名规则：

- 课程笔记统一 `P%02d 标题.md`（超过 99 可自然扩展位数，校验按 `P{p}` 前缀匹配）。标题中的 Windows 非法字符 `< > : " / \ | ? *` 替换为全角或删除。
- 课程视频入口统一 `课程视频/P%02d 标题.md`，标题取该 P 的真实视频标题（index `lessons[].title`），数量必须等于课数；入口不计知识点。
- 章节总结统一 `章节总结/第N章 本章思维导图.md`（如 `第1章 本章思维导图.md`），取自该章章末标题为「本章思维导图」的小节；每章恰好 1 篇，数量 = 章数；不算知识点、不写 `kp_id`、不占 KP 编号；正文「## 核心结论」下嵌入本章课件思维导图高清截图（`![[{{SCREENSHOTS_DIR}}/p{{p2}}_{{MMSS}}_{{描述}}.jpg]]`，来自该小节真实画面、原生 1920×1080）。
- 知识点统一 `知识点/KP%03d 标题.md`。KP 编号按全课程小节顺序（P 升序、课内顺序）从 1 递增编号；每课首节（课程视频入口）与章末「本章思维导图」小节占用序号但编号留空，因此 KP 编号不连续。知识点数 = 总小节数 − 课数 − 章节总结数。`知识点/` 目录下不得出现文件名含「本章思维导图」的笔记。
- 截图 `pXX_MMSS_描述.jpg`：`MMSS` 是该截图在 P 内的分钟秒（例如 `sec=64` → `0104`），必须与 index 的 `sec` 一致；文件放在 `screenshotsDir` 指定目录（默认 `notes_assets`）。
- Canvas / JSON 文件名可含中文；YAML frontmatter 中 `chapter`、`lesson` 等含冒号/特殊字符的值必须加双引号。
- `手写批注/` 目录由插件在首次保存笔迹时创建；生成阶段不预建、不伪造 JSON。0.4.1 起书写区默认闭合（`DEFAULT_EXTRA_HEIGHT = 0`，`extraHeight` 缺省为 0），旧 JSON 里的 `extraHeight` 原样保留；0.4.2 起严格阅读模式：仅阅读模式挂载手写，编辑模式 / 源码模式（`.cm-editor` / `.markdown-source-view`）不挂载、不重复工具栏，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图。

## 2. 课程笔记格式

每篇课程笔记顶部为服务块，随后按小节组织：首节标题行（`00:00`）显示该 P 的真实视频标题（= index `lessons[].title`，也等于课程视频入口的 H1），其后各小节用小节标题。笔记内**不放任何内嵌图谱块**；末尾是知识地图回链（`KG-LINKS`）。截图手写不需要在笔记里加任何标记——插件在阅读模式下自动把 `课程笔记/` 里独立成行的 `![[...]]` 图片挂载为手写画布（编辑模式 / 源码模式不挂载，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入）（书写区默认闭合，需要时下拉扩白），原始 Markdown 图片嵌入保持不变。

````markdown
# P{{p2}}｜{{该 P 标题}}

> [[00 课程总览|← 课程总览]] ｜ 本地视频：[[videos/p{{p2}}.mp4#t=0|00:00]] ｜ B 站备用：[在线视频]({{URL}}?p={{p}}&t=0) ｜ 时长 {{mm:ss}}（{{DURATION}} s） ｜ 截图 {{n}} 张 · 小节 {{n}} 个

- 在线视频：[P{{p2}} {{该 P 标题}}]({{URL}}?p={{p}}&t=0)　｜　本地视频：`videos/p{{p2}}.mp4`　｜　时长 {{mm:ss}}（{{DURATION}} s）　｜　截图 {{n}} 张
- 跳转方法：点小节标题前的本地 `mm:ss` 时间戳；标题后的 `B 站` 链接是在线备用。

### [[videos/p{{p2}}.mp4#t=0|00:00]] {{该 P 标题}} · [B 站 00:00]({{URL}}?p={{p}}&t=0)

{{首节正文；首节对应课程视频入口 [[课程视频/P{{p2}} {{该 P 标题}}]]，不单独提取知识点}}

### [[videos/p{{p2}}.mp4#t={{start}}|{{mm:ss}}]] {{小节标题}} · [B 站 {{mm:ss}}]({{URL}}?p={{p}}&t={{start}})

{{按转写整理的小节正文，保留关键定义、公式、例子；公式用 $...$ / $$...$$}}

[[videos/p{{p2}}.mp4#t={{sec}}|{{mm:ss}}]] · [B 站备用 {{mm:ss}}]({{URL}}?p={{p}}&t={{sec}})

![[{{SCREENSHOTS_DIR}}/p{{p2}}_{{MMSS}}_{{描述}}.jpg]]

> 图：{{画面里真实能看到的内容，含公式/板书/图表标题}}

---

<!-- KG-LINKS-START -->
## 关联知识点

本课 {{n}} 个小节 = 1 个课程视频入口 + {{k}} 个知识点 + {{s}} 个章节总结（KP{{a}}–KP{{b}}）：

- [[课程视频/P{{p2}} {{该 P 标题}}|P{{p2}} {{该 P 标题}}]]（课程视频入口）
- [[知识点/KP{{n3}} {{标题}}|KP{{n3}} {{标题}}]]
- [[章节总结/第{{c}}章 本章思维导图|第{{c}}章 本章思维导图]]（章节总结）

- 知识地图：[[知识地图/知识点总目录|知识点总目录]] ｜ [[知识地图/第{{c}}章 {{章标题}}.canvas|本章 Canvas]]
<!-- KG-LINKS-END -->
````

说明：`{{k}}` 为本课知识点数，`{{s}}` 为本课所含章节总结数（仅该课含章末「本章思维导图」小节时 `{{s}} = 1`，否则为 0）。`{{s}} = 0` 时统计行省略“+ {{s}} 个章节总结”，链接行也省略章节总结条；`{{k}}`/`{{s}}`/`{{c}}` 都取实际值。

硬规则：

1. 每个 index 小节的 `startSec` 都必须出现 `[[videos/p{{p2}}.mp4#t={{startSec}}|` 与 `?p={{p}}&t={{startSec}}`（`?p=` 是 obsidian 中 B 站备用链接；校验只认精确的 `?p=N&t=start`）。
2. 每张 index 截图都必须以 `![[{{SCREENSHOTS_DIR}}/文件名` 嵌入，且正文含 `[[videos/p{{p2}}.mp4#t={{sec}}|` 与 `?p={{p}}&t={{sec}}`。
3. `#t=秒` 必须是整数真实秒数，且不超过该 P 实际时长；显示文本为 `mm:ss`（可带“本地视频 ”前缀），必须与秒数一致。
4. 行内代码、代码块内的 `[[...]]` 示例会被链接扫描忽略；真实链接不要放在代码里。
5. 本地视频链接一律 `[[videos/pXX.mp4#t=秒|mm:ss]]`，B 站只作备用链接（`?p=N&t=秒`）。
6. 截图必须是对应视频原始时间戳抽取的原生分辨率画面；不允许放大低清截图冒充 1080p。
7. **不生成内嵌图谱**：全 vault 0 个 `STUDY-GRAPH` 标记、0 个内嵌图谱代码块；课程笔记、00 总览与说明文档都不放图谱块。看图统一走 `知识地图/` 下的 Canvas 入口与原生全局 Graph。
8. 首节 `00:00` 的标题行显示真实视频标题（= index `lessons[].title` = 课程视频入口的 H1），其后各小节标题行用小节标题（section title；章末「本章思维导图」小节照写 section.title）。首节不提取知识点。
9. 每课恰好 1 篇 `课程视频/` 入口笔记（见 5A）；入口属于小节、不计入知识点。
10. 章末标题为「本章思维导图」的小节归章节总结（见 5B）：每章恰好 1 篇，不算知识点、不占 KP 编号；「## 核心结论」窗口内须嵌入本章课件思维导图高清截图（原生 1920×1080，来自该小节的真实画面）。
11. 笔记正文以 `<!-- KG-LINKS-END -->` 结尾；KG-LINKS 区块内先列课程视频入口链接，再列该课全部知识点链接，该课含章节总结时在知识点链接后追加本章章节总结链接。

## 3. Video Notes 插件

- 来源：`https://github.com/rekby/obsidian-video-notes`（release 产物 `main.js`、`manifest.json`、`styles.css`、`LICENSE`；许可证 AGPL-3.0-or-later）。
- Skill 不捆绑 Video Notes 代码；运行时从官方仓库获取，放入 `{{VAULT}}/.obsidian/plugins/video-notes/`。
- 核验 `manifest.json`：`"id": "video-notes"`、`"isDesktopOnly": false`（必须为 false，否则 iPad/移动端不可用）。
- 笔记里的 `[[videos/p01.mp4#t=64|01:04]]` 由 Video Notes 识别为可点击时间戳；`插件说明/Video Notes 插件说明.md` 记录来源、版本与用法。

## 4. study-notes-enhanced 插件（手写批注 + Pxx 联动高亮）

### 4.1 来源与安装

- 自研本地插件，源码随本 skill 内置在 `assets/study-notes-enhanced/`，版本 **`0.4.2`**，仅 3 个文件：
  - `manifest.json`（sha256 `6cc3fb65dbbe124230a2572f95acf2ebf6dc9c46a2cafdfe1207d3fa1ddf7341`）
  - `main.js`（sha256 `7bbb146d4bed39d64d9e49f86dec49b8b52387105abfeed3a57dc7069fb5a6d9`）
  - `styles.css`（sha256 `94b31867fa7eca92715c8b21a594f962b1ab82a345e79aeb2a8aa9b5dcc15325`）
- 每个 vault 原样复制到 `{{VAULT}}/.obsidian/plugins/study-notes-enhanced/`，不修改源码、不从网络下载；`.obsidian/community-plugins.json` 设为 `["video-notes","study-notes-enhanced"]`。
- `manifest.json` 字段：`id: "study-notes-enhanced"`、`name: "Study Notes Enhanced"`、`version: "0.4.2"`、`minAppVersion: "1.8.7"`、`isDesktopOnly: false`、`author: "local"`、`description: "本地学习笔记增强：阅读模式截图手写批注（按图存 JSON、可加高书写区；书写区默认闭合、需要时下拉扩白），以及原生全局 Graph 高亮当前已打开的笔记节点。完全离线，不联网。"`。
- 插件完全离线：不联网，不读写 vault 外的路径；只依赖 Obsidian API。

### 4.2 截图手写批注

- 作用范围：**仅阅读模式（Reading view）**下 `课程笔记/` 里独立成行的 `![[...]]` 截图，由 `isHandwritingRenderContext(img)` 判定，且 `isInEditorContext(el)` 拒绝任何位于 `.cm-editor` / `.markdown-source-view` 祖先内的元素；嵌入块 `.markdown-embed`、链接内图片、编辑视图（Live Preview）与源码模式一律跳过。
- 主动扫描：`onLayoutReady` 后与 `active-leaf-change`/`layout-change`/`file-open` 事件后延迟执行 `scanReadingViews`，只遍历阅读视图（`_isReadingView` 为真）中的独立截图，视图 root 落在编辑区上下文时跳过；`MutationObserver` 发现阅读视图新增图片/嵌入节点时再扫，变更目标或新增节点位于 `.cm-editor` / `.markdown-source-view` 内时直接跳过；另有启动后一次延迟补扫。每张截图被挂载后不再重复处理；`_pruneDetachedComponents` 对处于编辑区上下文或已断连超时的手写组件执行 `destroy()` 并移出 `components`。
- 点击捕获兜底：文档级捕获 `pointerdown`/`click`（`_handleHandwritingInteraction`）定位命中的截图 `<img>`（跳过已挂载的手写组件；命中元素位于编辑区上下文时不拦截、不挂载），命中后先挂载手写组件再拦截该次点击（仅阅读模式）；同一张图 800 ms 内只处理一次；解析不到图片路径时只记诊断，不影响阅读。
- 命令面板「重新扫描截图手写」（id `rescan-handwriting`）：手动触发一次全量扫描，完成后通知 `手写扫描：视图 N，图片 N，新挂载 N，已挂载 N，解析失败 N`。
- 每张截图下方渲染工具栏、书写层、调节杆与提示行；**原截图文件不被修改**。
- 交互：Apple Pencil / 鼠标指针在截图上书写，笔迹不会带动页面滚动；单指在书写区拖动由插件模拟滚动页面（`scrollTop` 跟随手指位移，向父级查找可滚动容器；找到的滚动容器若处于编辑区上下文则不写入 `scrollTop`），图片不放大。绘图区 `touch-action: none`，画布 pointer/touch 监听全部 `passive: false`；外层容器捕获阶段的 `pointerdown` 放行画布事件与按钮，点击/双击/右键仍被拦截。
- 工具栏：`✎ 画笔` / `⌫ 擦除`（整笔擦除）；黑 / 红 / 蓝三色；**笔尖粗细滑杆「粗细」**（`sn-hw-width`，范围 2–24，默认 8，只对新笔迹生效，逻辑坐标宽 2000）；`↶ 撤销`（书写/擦除/清空）；`清空`（带确认框）；右侧显示保存状态与笔数。
- 顺滑笔锋：落笔采样 `getCoalescedEvents` 合并事件并做指数平滑；按指针压力（`pressureWidthFactor`）与移动速度（`velocityWidthFactor`）计算每个点的宽度系数 `widthFactor`（0.2–2.5），首尾按 `STROKE_TAPER`（0.45 / 0.78）收锋（`taperStrokePoints`）；渲染用可变宽的二次贝塞尔笔画。鼠标/无压感设备按速度笔锋。
- 调节杆（截图下方斜纹横杆）：**默认闭合**——`DEFAULT_EXTRA_HEIGHT = 0`，截图下方默认不显示额外书写区；需要书写时上下拖动调节杆**下拉扩白**，改变 `extraHeight`（下方空白书写区高度，0–6000 逻辑像素）；键盘聚焦时 `↑`/`↓` 微调；只改变空白区，不移动已有笔迹；**旧高度保留**（旧 JSON 的 `extraHeight` 原样加载，不重置）。
- 落盘：停止书写约 0.4 秒后自动保存（串行排队），路径为 `手写批注/<图片 vault 相对路径去掉扩展名，/ 换成 __>.json`，例如 `notes_assets/p01_x.jpg` → `手写批注/notes_assets__p01_x.json`；`pagehide` / 切到后台时立即 flush。图片路径接受任意 vault 内图片相对路径（`_resolveImageLink` 先查 `metadataCache.getFirstLinkpathDest`，再查 vault 索引并按路径后缀/基名匹配；只接受 jpg/jpeg/png/webp/gif）。
- 批注 JSON 字段（`version` 固定 1）：

```json
{
  "version": 1,
  "image": "notes_assets/p01_0104_三个版本.jpg",
  "imageHeight": 1125,
  "extraHeight": 600,
  "strokes": [
    {"color": "red", "width": 8, "penWidth": 8, "points": [[120.5, 340.25, 0.45], [121.0, 342.0, 1.0], [122.5, 343.1, 0.6]]}
  ]
}
```

  `imageHeight` 是截图在 2000 宽逻辑坐标下的高度；`extraHeight` 为 0–6000，缺省按 0（0.4.1 起书写区默认闭合，旧 JSON 的值原样保留，示例中的 600 即旧笔记或拉高后的值）；`color` 为 `black`/`red`/`blue`（或 `#hex`）；`width` 为 1–40；`penWidth` 可选，整数 2–24（缺省按 8）；`points` 是 `[x, y, widthFactor?]` 数组（x ∈ [0, 2000]，y ∈ [0, 40000]，第三项可选 0.2–2.5，缺省按 1）。**旧笔迹兼容**：0.4.0 之前保存的 JSON（无 `penWidth`、点为 2 元素）直接按 `penWidth=8`、等宽、无笔锋渲染，无需转换；校验同时接受 2 元素与 3 元素点。
- 备份：整个 `手写批注/` 目录随 vault 备份；恢复时放回原位即可还原笔迹与高度（旧高度随 JSON 一起恢复）。
- iPad 注意：在 设置 → Apple Pencil 关闭「随手写 / Scribble」，避免笔迹被识别成文字；手写/滚动/调节杆的 iPad 真机表现需实测，说明文档如实标注。

### 4.3 兼容性说明

插件源码保留了早期内嵌图谱代码块处理器（`study-graph`）的兼容实现，只用于打开历史 vault；本流程不再生成、文档不再引导使用该代码块，课程笔记与 00 总览中都不出现它。看图与跳转使用 `知识地图/` 下的 Canvas 和原生全局 Graph。

### 4.4 原生 Graph 的 Pxx 联动高亮

- 打开课程笔记 `课程笔记/Pxx …` 或课程视频入口 `课程视频/Pxx …` 时，插件读取 `知识地图/knowledge_graph.json`（按 mtime 缓存；vault 内文件 modify/create/delete 时重读），在全局 Graph（`graph` / `localgraph` 视图）中把**本课全部 `kind=知识点` 节点**标为橙色 `#f59e0b`，即该课的 Pxx 联动高亮。入口（`kind=课程视频`）与章节总结（`kind=章节总结`）不作为高亮目标。
- 展开规则 `expandOpenHighlightKeys(openPaths, graphNodes)`：收集当前打开的 markdown 笔记路径；直接打开的路径本身加入高亮键；若路径属于某课 Pxx（`课程笔记/` 或 `课程视频/`），再并入该课全部知识点节点的 `file`；多篇并集去重。只打开某篇知识点笔记时只高亮它自身。
- 关闭笔记或切换后重新计算并恢复原色；图谱文件读取失败时只按直接打开的笔记路径高亮，不报错。
- 刷新时机：workspace 的 `active-leaf-change`/`layout-change`/`file-open` 后约 60 ms 合并刷新，另有 1.5 s 定时与 window `focus` 兜底；只改写渲染中的节点颜色，不改 `.obsidian/graph.json`。
- 通过内部渲染器能力检测实现；若 Obsidian 内部 API 变化导致检测不到渲染器，插件自动跳过高亮且不报错，不影响笔记阅读。
- iPad 真机上的高亮表现待实测。

### 4.5 Canvas 文本卡（跳转方式）

- 0.4.0 起插件**不再**向 Canvas 注入任何按钮或跳转逻辑：已移除 `CanvasFileNavigator`、`sn-canvas-open-btn` 按钮注入与 `openFile` 跳转代码，`styles.css` 也不含 `.sn-canvas-open-btn`。
- 知识地图的 Canvas 全部使用原生**文本卡**（`type: "text"`）+ 分组（`type: "group"`），**不使用 `file` 节点**。每张文本卡固定为：

```markdown
**短标题**

[[知识点/KP001 标题|KP001 标题]]

### 核心结论

- 第一条结论
- 第二条结论
```

- 读法：卡片第一行是加粗短标题；第二行是**紫色 Wiki 链接**（Obsidian 原生渲染），点击即打开对应知识点/课程视频入口/章节总结笔记；其下是 `### 核心结论` 列表项；卡片下方的彩色连线是章节图谱里的 typed edges（五类中文标签）。
- 因此不需要任何跳转按钮脚本，也不依赖 Obsidian 内部 Canvas DOM 结构；缩放/平移使用 Canvas 原生手势。iPad 真机上的文本卡点击与缩放表现待实测。

### 4.6 全局 Graph 过滤（`.obsidian/graph.json`）

按以下字段写入 `.obsidian/graph.json`（已有其他字段保留）：

```json
{
  "search": "tag:#知识点",
  "showAttachments": false,
  "showTags": false,
  "hideUnresolved": true,
  "showOrphans": true,
  "showArrow": true
}
```

含义：只显示 frontmatter `tags` 含 `知识点` 的笔记，排除课程视频入口（tags 含 `课程视频`）、章节总结（tags 含 `章节总结`）以及说明/导航/附录/附件节点；隐藏未解析链接与标签显示。全局 Graph 是辅助视图，按课/总览看图用 `知识地图/` 下的分章与总 Canvas；Pxx 联动高亮只作用于进入 Graph 的知识点节点。

## 5. 小节级笔记格式（课程视频入口、章节总结）

### 5A 课程视频入口

每课第 1 节（`startSec=0`）固定生成一篇课程视频入口，放在 `{{VAULT}}/课程视频/`；数量必须等于课数。

```markdown
---
type: 课程视频
chapter: "第{{c}}章 {{章标题}}"
lesson: "P{{p2}} {{课标题}}"
tags:
  - 课程视频
---

# {{课标题（真实视频标题）}}

> 课程视频入口 ｜ 原首节：{{首节小节标题}} ｜ 所属章：第{{c}}章 {{章标题}} ｜ 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
> 本地视频：[[videos/p{{p2}}.mp4#t=0|本地视频 00:00]] ｜ B 站：[00:00]({{URL}}?p={{p}}&t=0)

## 核心结论

- {{本课概览/定位，来自首节转写与画面}}

## 关系

- **后续**：[[知识点/KP{{n3}} {{标题}}|KP{{n3}} {{标题}}]] —— {{原因}}
- **关联**：[[课程视频/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]] —— {{原因}}

## 来源

- 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
- 本地视频时间戳：[[videos/p{{p2}}.mp4#t=0|本地视频 00:00]]（00:00–{{mm:ss}}，第 1 个小节）
- B 站：<{{URL}}?p={{p}}&t=0>
```

规则：

- `type` 固定 `课程视频`，`tags` 含 `课程视频`；`chapter` 等于 node 的 `chapter_title`；`lesson` 为 `P{{p2}} {{课标题}}`。
- H1 为该 P 的真实视频标题（index `lessons[].title`）；正文含所属课回链、本地视频 `#t=0`、B 站链接、关系与来源。
- 入口属于小节但不属于知识点：图中 `kind` 为 `课程视频`、`kp_id` 为 `null`，不占 KP 编号；`课程视频/` 下的 md 集合必须与图中 `kind=课程视频` 的 `nodes[].file` 集合完全一致。
- 入口只出现在分章 Canvas 与总目录，不进总 Canvas、不进原生 Graph（`tags` 不含 `知识点`），也不是 Pxx 联动高亮的目标。

### 5B 章节总结（本章思维导图）

每章章末标题为「本章思维导图」的小节固定生成一篇章节总结，放在 `{{VAULT}}/章节总结/`；每章恰好 1 篇，数量 = 章数。

```markdown
---
type: 章节总结
chapter: "第{{c}}章 {{章标题}}"
lesson: "P{{p2}} {{课标题}}"
tags:
  - 章节总结
---

# 第{{c}}章 本章思维导图

> 章节总结 ｜ 所属章：第{{c}}章 {{章标题}} ｜ 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
> 本地视频：[[videos/p{{p2}}.mp4#t={{start}}|本地视频 {{mm:ss}}]] ｜ B 站：[{{mm:ss}}]({{URL}}?p={{p}}&t={{start}})

## 核心结论

- {{本章思维导图的主要分支/结论，来自该小节转写与画面}}

### 本章思维导图（课件原图）

[[videos/p{{p2}}.mp4#t={{SHOT_SEC}}|{{SHOT_MMSS}}]] · [B 站备用 {{SHOT_MMSS}}]({{URL}}?p={{p}}&t={{SHOT_SEC}})

![[{{SCREENSHOTS_DIR}}/p{{p2}}_{{MMSS}}_{{描述}}.jpg]]
> 图：P{{p2}} {{SHOT_MMSS}} —— 第{{c}}章 {{章标题}} 本章思维导图（本地 videos/p{{p2}}.mp4）

## 关系

- **关联**：[[知识点/KP{{n3}} {{标题}}|KP{{n3}} {{标题}}]] —— {{原因}}

## 来源

- 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
- 本地视频时间戳：[[videos/p{{p2}}.mp4#t={{start}}|本地视频 {{mm:ss}}]]（{{mm:ss}}–{{mm:ss}}，第 {{k}} 个小节）
- B 站：<{{URL}}?p={{p}}&t={{start}}>
```

规则：

- `type` 固定 `章节总结`，`tags` 含 `章节总结` 且**不含** `知识点`（因而不进原生 Graph）；frontmatter 不写 `kp_id`；`chapter` 等于 node 的 `chapter_title`；`lesson` 为 `P{{p2}} {{课标题}}`（与 node 的 `lesson_title` 一致）。
- **课件思维导图截图**：每篇章节总结在「## 核心结论」下嵌入 1 张本章课件思维导图高清截图，写在 `### 本章思维导图（课件原图）` 小节内，格式 `![[{{SCREENSHOTS_DIR}}/p{{p2}}_{{MMSS}}_{{描述}}.jpg]]`（`{{MMSS}}` 为截图秒数 `{{SHOT_SEC}}` 的分钟秒），前面一行写该时间点的本地视频 / B 站链接；图片取自该小节真实画面，必须是本章课件思维导图原图、原生 1920×1080，不得拉伸或二次压缩。verify 的 `summary-images` 检查每篇「## 核心结论」到下一个 `## ` 之间的窗口内至少有 1 个 `![[…jpg]]` 图片嵌入，图片可解析且尺寸为 1920×1080，图片总数 ≥ 章节总结数。
- 上述模板中的 `{{SHOT_SEC}}`/`{{SHOT_MMSS}}`/`{{MMSS}}` 为思维导图截图的时间戳（整数秒 / `mm:ss` / 分钟秒）。
- H1 为 `第{{c}}章 本章思维导图`，正文含「本章思维导图」；`## 关系` 用 `[[知识点/...]]` 连接到本章知识点，`## 来源` 含所属课回链与本地视频时间戳链接 `[[videos/p{{p2}}.mp4#t={{start}}|…]]`。
- 图中 `kind` 为 `章节总结`、`kp_id` 为 `null`、`title` 为 `本章思维导图`、`file` 在 `章节总结/`，`start_sec` 为该小节真实秒数（> 0）。每章恰好 1 篇（按章号）；`章节总结/` 下的 md 集合必须与图中 `kind=章节总结` 的 `nodes[].file` 集合完全一致。
- 章节总结只出现在分章 Canvas 末尾的 `章节总结（N 篇）` 分组、`知识地图/知识点总目录.md` 与所属课的 KG-LINKS 中；不进总 Canvas、不进原生 Graph、不作为 Pxx 联动高亮目标。
- `知识点/` 目录下不得出现文件名含「本章思维导图」的笔记；`kind=知识点` 节点的 `title`/`file` 不得含「本章思维导图」。

## 6. 知识点笔记格式

从第 2 节起每小节对应 1 个知识点（章末标题为「本章思维导图」的小节归章节总结，见 5B），放入 `{{VAULT}}/知识点/`；知识点数 = 总小节数 − 课数 − 章节总结数。

```markdown
---
type: 知识点
kp_id: KP{{n3}}
chapter: "第{{c}}章 {{章标题}}"
lesson: "P{{p2}} {{课标题}}"
tags:
  - 知识点
  - {{课程名}}
---

# KP{{n3}} {{知识点标题}}

> 知识ID：**KP{{n3}}** ｜ 所属章：第{{c}}章 {{章标题}} ｜ 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
> 本地视频：[[videos/p{{p2}}.mp4#t={{start}}|本地视频 {{mm:ss}}]] ｜ B 站：[{{mm:ss}}]({{URL}}?p={{p}}&t={{start}})

## 核心结论

- {{一段定义/结论，必须来自课程转写或画面}}

## 关系

- **前置**：[[知识点/KP{{n3}} {{标题}}|{{标题}}]] —— {{原因}}
- **后续**：[[知识点/KP{{n3}} {{标题}}|{{标题}}]] —— {{原因}}
- **关联**：[[知识点/KP{{n3}} {{标题}}|{{标题}}]] —— {{原因}}

## 来源

- 所属课：[[课程笔记/P{{p2}} {{课标题}}|P{{p2}} {{课标题}}]]
- 本地视频时间戳：[[videos/p{{p2}}.mp4#t={{start}}|本地视频 {{mm:ss}}]]（{{mm:ss}}–{{mm:ss}}，第 {{k}} 个小节）
- B 站：<{{URL}}?p={{p}}&t={{start}}>
```

规则：`type` 固定 `知识点`，`tags` 含 `知识点`（全局 Graph 过滤与 Pxx 联动高亮依赖）；`chapter` 必须等于 node 的 `chapter_title`（即 `第N章 章标题`）；`lesson` 为 `P{{p2}} {{课标题}}`（与 node 的 `lesson_title` 一致）；`kp_id` 按全局小节序号编号（首节入口与章节总结小节留空，编号不连续），`file` 基名以 `kp_id` 开头；`知识点/` 目录下的 md 集合必须与图中 `kind=知识点` 的 `nodes[].file` 集合完全一致，且不得出现文件名含「本章思维导图」的笔记（`kind=知识点` 节点 `title`/`file` 也不得含「本章思维导图」）；从第 2 节起排除章末「本章思维导图」小节；每课至少 1 个知识点（打开课程笔记/课程视频 Pxx 的联动高亮目标非空）。

## 7. knowledge_graph.json 与 Canvas

### 7.1 源图谱 `{{WORK_DIR}}/knowledge_graph.json`

通用格式（脚本不关心具体学科）：

```json
{
  "meta": {
    "title": "{{COURSE_NAME}}",
    "bvid": "{{BV}}",
    "url": "{{URL}}",
    "section_count": 0,
    "node_count": 0,
    "entry_count": 0,
    "summary_count": 0,
    "kp_count": 0,
    "key_count": 0,
    "edge_count": 0,
    "edge_types": {"prerequisite": 0, "follows": 0, "related": 0, "confusable": 0, "application": 0},
    "chapter_rule": "…",
    "entry_rule": "每课第 1 节（startSec=0）为 kind=课程视频 的课程视频入口，kp_id 为 null，不占 KP 编号；文件位于 课程视频/ 目录",
    "summary_rule": "每章章末标题为「本章思维导图」的小节为 kind=章节总结 的章节总结，kp_id 为 null，不占 KP 编号；文件位于 章节总结/ 目录，不进入总地图，也不计入原生 Graph 的知识点过滤",
    "kp_range": "…",
    "total_canvas": "知识地图/00 知识图谱总地图.canvas"
  },
  "chapters": [
    {"id": "ch1", "no": 1, "title": "第1章 {{章标题}}", "theme": "…", "lessons": ["P01", "P02"],
     "entry_count": 0, "summary_count": 0, "kp_count": 0, "node_count": 0, "kp_start": "KP002", "kp_end": "KP015",
     "canvas": "知识地图/第1章 {{章标题}}.canvas"}
  ],
  "nodes": [
    {"id": "p01-s1", "kind": "课程视频", "kp_id": null, "title": "{{课标题}}", "section_title": "{{首节小节标题}}",
     "file": "课程视频/P01 {{课标题}}.md", "lesson": "P01", "lesson_title": "{{课标题}}",
     "section_index": 1, "chapter": 1, "chapter_title": "第1章 {{章标题}}",
     "start_sec": 0, "end_sec": 45, "url": "{{URL}}?p=1&t=0",
     "video": "videos/p01.mp4", "local_link": "videos/p01.mp4#t=0"},
    {"id": "p01-s2", "kind": "知识点", "kp_id": "KP002", "title": "…", "section_title": "…",
     "file": "知识点/KP002 标题.md", "lesson": "P01", "lesson_title": "…", "section_index": 2,
     "chapter": 1, "chapter_title": "第1章 {{章标题}}",
     "start_sec": 45, "end_sec": 100, "url": "{{URL}}?p=1&t=45",
     "video": "videos/p01.mp4", "local_link": "videos/p01.mp4#t=45"},
    {"id": "p02-s10", "kind": "章节总结", "kp_id": null, "title": "本章思维导图", "section_title": "本章思维导图",
     "file": "章节总结/第1章 本章思维导图.md", "lesson": "P02", "lesson_title": "…",
     "section_index": 10, "chapter": 1, "chapter_title": "第1章 {{章标题}}",
     "start_sec": 1070, "end_sec": 1097, "url": "{{URL}}?p=2&t=1070",
     "video": "videos/p02.mp4", "local_link": "videos/p02.mp4#t=1070"}
  ],
  "edges": [
    {"source": "p01-s1", "target": "p01-s2", "type": "follows", "reason": "…"}
  ]
}
```

- 每个 index 小节恰好一个 node：`id` 与 `lesson_index.json` 的 section `id` 相同（`pXX-sN`）；`start_sec`/`end_sec` 必须与 section 一致。
- `kind` 三种取值，由 `build_knowledge_graph.py` 判定：`startSec == 0` → `课程视频`（首节入口，`kp_id: null`，`file` 在 `课程视频/`）；`section.title == "本章思维导图"`（章末小节，`start_sec > 0`）→ `章节总结`（`kp_id: null`、`title: "本章思维导图"`，`file` 在 `章节总结/` 且文件名含 `本章思维导图`）；其余 → `知识点`（`kp_id` 匹配 `^KP\d+$`，`file` 在 `知识点/` 且文件名以 `kp_id` 开头）。旧图谱若无 `kind`，按“全部知识点/小节”兼容处理。
- edge `type` 五选一，`reason` 必填：
  - `prerequisite` 前置 → Canvas 标签「前置」、颜色 `"5"`
  - `follows` 顺承 → 标签「顺承」、无颜色
  - `related` 关联 → 标签「关联」、颜色 `"4"`
  - `confusable` 易混淆 → 标签「易混淆」、颜色 `"1"`
  - `application` 应用 → 标签「应用」、颜色 `"6"`
- 有效性：无自环、无重复 `(source,target,type)`、端点必须存在；每个 node 至少有 1 条边（无孤立点）；至少一条跨课边、一条跨章边；同一对节点可有不同类型边。
- `meta` 计数必须与实际一致：`section_count` = 总小节数，`node_count` = node 数，`entry_count` = `kind=课程视频` 节点数 = 课数，`summary_count` = `kind=章节总结` 节点数 = 章数（`summary_count + entry_count + kp_count == node_count`），`kp_count` = `kind=知识点` 节点数 = 总小节数 − 课数 − 章节总结数，`key_count` = 关键节点数，`edge_count` = edge 数，`edge_types` 与实际各类型计数一致。`meta.summary_rule` 说明章节总结的判定与去向（须含 `章节总结`、`kp_id`、`本章思维导图` 三个子串）。`chapters[]` 的 `entry_count`/`summary_count`/`kp_count`/`node_count`/`kp_start`/`kp_end`（给出时）同样要与本章节点一致（`summary_count` = 本章 `kind=章节总结` 节点数）。每课至少 1 个 `kind=知识点` 节点，且每个知识点/章节总结所属课都有对应入口。
- 关键节点：`meta.key_nodes`（node id 列表）、`chapters[].key` 或节点自身 `key: true`（均可选，取并集）指定总 Canvas 采用的关键节点。**key 只能包含 `kind=知识点` 的真实知识点，绝不能包含课程视频入口或章节总结**（`build_canvases.py` 检测到 key 中有入口/章节总结时打印 WARN 并自动排除，vault 图谱自检也会失败）。三者都缺省时总 Canvas 包含全部 `kind=知识点` 节点（兼容旧图谱时即全部节点）。`chapters[].canvas` 是分章 Canvas 的 vault 相对路径。

### 7.2 Canvas

Obsidian JSON Canvas 1.0：

```json
{
  "nodes": [
    {"id": "group-P01", "type": "group", "x": 0, "y": 0, "width": 520, "height": 420, "label": "P01 导论（1 个课程视频 + 2 个知识点）", "color": "5"},
    {"id": "p01-s1", "type": "text", "x": 40, "y": 70, "width": 440, "height": 180,
     "text": "**P01 导论**\n\n[[课程视频/P01 导论|P01 导论]]\n\n### 核心结论\n\n- …"},
    {"id": "p01-s2", "type": "text", "x": 40, "y": 280, "width": 440, "height": 180,
     "text": "**KP002 标题**\n\n[[知识点/KP002 标题|KP002 标题]]\n\n### 核心结论\n\n- …\n- …"}
  ],
  "edges": [
    {"id": "e-001", "fromNode": "p01-s1", "fromSide": "right", "toNode": "p01-s2", "toSide": "left",
     "fromEnd": "none", "toEnd": "arrow", "label": "顺承"}
  ]
}
```

- 0.4.0 起 Canvas 只用 `text`（原生文本卡）和 `group` 节点，**不使用 `file` 节点，也没有跳转按钮或跳转脚本**：点击文本卡里的紫色 Wiki 链接即可在 Obsidian 内打开对应笔记。
- 文本卡格式（`build_canvases.py` 生成）：
  - 标题行 `**{卡片标题}**`（课程视频入口/知识点用节点 `title`，章节总结用 `第{章号}章 章节总结`），空行后一行 `[[{nodes[].file 去 .md}|{笔记基名}]]`，空行后 `### 核心结论`，再逐条 `- {结论}`（结论优先取节点自带 `bullets`/`summary`，否则从 vault 里该笔记的 `## 核心结论` 节读取，最后回退到节点标题/所属课/章信息，保证至少 1 条）。
  - 卡宽固定 440；卡高按文本字符数估算（中文全角按字号、半角按 0.56 倍字号，行高 26、块间距 10、安全系数 1.15）后取整到 10 的倍数，并夹在 180–900 之间，保证卡内文字不被裁切。
  - 卡节点：`{"id": node id, "type": "text", "text": "…", "x": …, "y": …, "width": 440, "height": …}`，id 即 node id（如 `p01-s1`）；卡片之间上下间距 30，卡片全部落在所属分组框内。
- `build_canvases.py` 布局：
  - 分章 Canvas：放本章全部节点（课程视频入口 + 知识点，入口排在知识点前）。按课分组，组宽 520（= 440 + 2×40），列步长 640（组间留 120），组 `y = 0`，卡 `x = 组x + 40`、`y` 从 70 起逐卡 `+= 卡高 + 30`，组高 = 最后一张卡底边 + 30；group label `Pxx 课标题（m 个课程视频 + n 个知识点）`（本章无入口时为 `Pxx 课标题（n 个知识点）`）。章末章节总结在全部课分组之后单独成组：列位置按 640 顺延，组 id `group-summary-{{章id}}`、label `章节总结（N 篇）`、组宽 520、组高按卡计算。组色按章取 `GROUP_COLORS` 同色。
  - 总 Canvas：只放关键节点（`meta.key_nodes` / `chapters[].key` / 节点 `key: true`，课程视频入口与章节总结自动排除）；没有 key 信息时放全部 `kind=知识点` 节点。按章分组，组宽 520、列步长 660（组间留 140），组 `y = 0`，组高按卡计算（`y` 从 70 起逐卡 `+= 卡高 + 30`）；group label 两行：有关键节点时 `章标题\nP01–P02 · n 个关键知识点`（只有一章或单课模式为 `n 个知识点`）；组色按章序取 `GROUP_COLORS`。
  - 边只画两端都在本画布内的；同一列按目标 y 在上/下选 `top`/`bottom`，跨列按 x 选 `right`/`left`；`fromEnd: "none"`、`toEnd: "arrow"`；边标签为五类中文关系（前提/关联/易混/应用/顺承），颜色见 `EDGE_STYLE`。
  - 调色板 `GROUP_COLORS = ["5","3","4","2","6","1"]` 按章循环。
  - 写盘前自检：`file` 节点数必须为 0，否则报错中止；`--vault` 时额外校验每个 `nodes[].file` 在 vault 中存在。
- 覆盖保护：输出目录写入 `.canvas_manifest.json`；只覆盖由本生成器写入且内容未被人为改动的文件，否则拒绝并打印 `REFUSE`（`--force` 可强制）。不会删除非本生成器文件。

### 7.3 vault 图谱 `{{VAULT}}/知识地图/knowledge_graph.json`

`prepare_vault_graph.py --graph <源图谱> --vault <vault>` 在 Canvas 生成之后运行，产出供工具读取的 vault 图谱：

- `meta` = 源 `meta` 全部字段 + `vault_layout: {"generated_by": "prepare_vault_graph.py", "note": "…"}`。
- `chapters` = 源 `chapters` 原样。
- `nodes` = 源 node 全部字段 +：
  - 分章坐标 `x`、`y`、`width`、`height`（取自该章 Canvas 中 id 等于节点 id 的**文本卡**；默认 width 440 / height 180）；
  - `key`（bool）：该节点 id 出现在总 Canvas 的**文本卡 id 集合**中则为 `true`，否则 `false`；
  - `overview: {x, y, width, height}`：仅 `key: true` 的节点有，取自总 Canvas 中 id 等于节点 id 的文本卡（默认 width 440 / height 180）。
- `edges` = 源 `edges` 原样（`source/target/type/reason`）。
- Canvas 读取规则：`prepare_vault_graph.py` 只读 `type == "text"` 的卡片节点；遇到 `type == "file"` 节点直接报错（`Canvas 仍含 file 节点`），0.4.0 的 Canvas 不得再有文件节点。
- 自检：全部节点有分章坐标（含 `kind=章节总结` 节点，其 `key: false`）；`key` 节点集合 == 总 Canvas 文本卡 id 集合；`key` 节点全为 `kind=知识点`（含课程视频入口或章节总结即失败）；`overview` 与总 Canvas 文本卡坐标一致；所有 `nodes[].file` 在 vault 内存在（含 `课程视频/`、`章节总结/`）；不写死节点/边/关键节点数量。
- 覆盖保护：目标文件已存在且 `meta.vault_layout.generated_by` 不是 `prepare_vault_graph.py` 时拒绝写入并退出 2；`--force` 才覆盖。
- 源图谱（`{{WORK_DIR}}/knowledge_graph.json`）保留在 vault 外，不随 vault 分发。

## 8. 总览、附录与说明文档

- `00 课程总览.md`：课程标题、BV、时长、课数、小节数、截图数、课程视频入口数、章节总结数、知识点数；`<!-- KG-MAP-START -->` 块写“知识地图”入口：课程视频入口数 + 章节总结数 + 知识点数、总目录、知识图谱使用说明、总 Canvas（关键节点数）与每章分章 Canvas 链接（含章节总结数/入口数与知识点数）；课程列表每课首条 `00:00` 显示真实视频标题。**总览不放内嵌图谱块**。
- `知识地图/知识点总目录.md`：按实际章数、按课列出每章的课程视频入口、全部 `[[知识点/...]]` 与 `[[章节总结/...]]`（章末单列），带出处时间与一句话摘要；三类笔记都必须被它链接。
- `附录/` 至少一篇 md（如逐 P 索引表：课号、标题、时长、起止时间、知识点数、链接；建议 2 篇以上）。
- `截图手写与图谱使用说明.md`：必须写明 `study-notes-enhanced` 0.4.2 启用方式；严格阅读模式截图手写（仅阅读模式挂载，编辑模式 / 源码模式不挂载、不重复工具栏，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图；Apple Pencil 书写、手指滚动、图片不放大、工具栏/擦除/撤销/清空、粗细滑杆 2–24 默认 8 只对新笔迹生效、顺滑笔锋、**书写区默认闭合（默认扩展高度 0）、需要时拖调节杆下拉扩白 0–6000、旧高度保留**、旧笔迹兼容）、手写主动扫描与点击捕获兜底、命令面板「重新扫描截图手写」、`手写批注/` JSON 命名与字段（`penWidth` 与点第三项 `widthFactor`）及备份恢复；章节总结三种小节级笔记的读法与计数，**章节总结「核心结论」下含本章课件思维导图截图（1920×1080，Video Notes 新增截图）**；知识地图跳转（左侧文件列表 → 知识地图 → 总 Canvas / 分章 Canvas，Canvas 为原生文本卡，点击卡内紫色 Wiki 链接直接打开笔记，每卡有「核心结论」，iPad 待实测）；原生全局 Graph 的 Pxx 联动高亮（打开课程笔记 Pxx 或课程视频 Pxx 高亮本课全部知识点，多篇并集、关闭恢复、内部 renderer 检测、iPad 待实测）；`.obsidian/graph.json` 过滤 `tag:#知识点`；完全离线、无内嵌图谱、iPad 待实测项（可点名 Scribble 关闭）；不得残留 `0.2.0`、`0.3.1`、`0.4.0`、`0.4.1`、`打开 ↗`、`文件节点`、`新标签`、`Live Preview 都可用`、`Live Preview 截图手写` 等旧文案。
- `知识地图/知识图谱使用说明.md`：五类边含义与颜色；分章 Canvas（课程视频入口 + 知识点 + 章末章节总结分组）与总 Canvas（仅关键知识点）的区别与读法；Canvas 文本卡读法（加粗短标题、紫色 Wiki 链接、`核心结论`、带类型关系边）；`knowledge_graph.json` 字段（`kind` 三种取值/`kp_id`/`key`/坐标/`overview`/`vault_layout`/`summary_count`/`summary_rule`）与 `prepare_vault_graph.py`；写入边界与构建统计；如何跳到知识点和视频（点击文本卡内紫色 Wiki 链接）；原生 Graph 的 Pxx 联动并集高亮（课程视频入口与章节总结不进原生 Graph）；插件 0.4.2 的严格阅读模式截图手写摘要（仅阅读模式挂载，编辑模式用 Video Notes 的 Timestamp / Screenshot 按钮插入；书写区默认闭合、需要时下拉扩白、旧高度保留、章节总结「核心结论」下的课件思维导图截图 1920×1080）；0.4.2。
- `插件说明/Video Notes 插件说明.md`：来源、版本、AGPL-3.0-or-later、`isDesktopOnly=false`、本地视频时间戳用法。
- `使用说明.md`：打开 vault、启用 Video Notes 与 study-notes-enhanced 0.4.2、点按时间戳、截图来源与时间戳规则、课程视频入口/章节总结/知识点计数、章节总结「核心结论」下含本章课件思维导图截图（1920×1080）、知识地图入口与 Canvas 文本卡（点击紫色 Wiki 链接跳转）、仅阅读模式手写（编辑模式用 Video Notes 的 Timestamp / Screenshot 按钮插入；笔尖粗细与笔锋、书写区默认闭合、需要时下拉扩白、旧高度保留）、Pxx 联动并集高亮、iPad 导入与实测状态。

## 9. 校验口径（verify_learning_vault.py）

校验以 index 的**实际课数/小节数/章数**为准，不写死课程数量、文件名、BV 或节点数：

1. index 自洽（p 连续、时长合计、sections 覆盖 0..durationSec 且连续、screenshot 落在 section 内且文件名时间与 sec 一致）。
2. 每课：`videos/pNN.mp4` 存在、MP4 可解析、分辨率 ≥ 1920×1080（低于默认值需显式 `--allow-lower-resolution`，高于预期只报告）、时长误差 ≤ `--duration-tolerance`（默认 2s）。
3. 每课笔记：存在、含所有 section 本地链接 + B 站备用链接、所有截图嵌入 + 时间戳；首节 `00:00` 标题行含该 P 真实视频标题（index `lessons[].title`）。全 vault 内**内嵌图谱标记数与内嵌图谱代码块数均为 0**（课程笔记、00 总览、说明文档都不得出现）。
4. 每张截图存在且图片原始尺寸 1920×1080。
5. 课程视频入口：`课程视频/*.md` 数量 == 课数；每篇 frontmatter `type == "课程视频"`、`tags` 含 `课程视频`、H1 含对应课的真实视频标题；`课程视频/` 集合 == 图中 `kind=课程视频` 节点 `file` 集合。
6. 章节总结：`章节总结/*.md` 数量 == 章数且每章恰好 1 篇；集合 == 图中 `kind=章节总结` 节点 `file` 集合；每篇 frontmatter `type == "章节总结"`、`tags` 含 `章节总结` 且不含 `知识点`、无 `kp_id`、`chapter`/`lesson` 与节点一致，正文含「本章思维导图」与本地视频时间戳链接，并被知识点总目录链接；对应节点 `kp_id` 为 `null`、`title` 为 `本章思维导图`、`start_sec > 0`、`file` 在 `章节总结/`；每章 `chapters[].summary_count`（若给出）== 本章章节总结数；`meta.summary_count`（若给出）== 章节总结节点数且 `summary_count + entry_count + kp_count == node_count`；`meta.summary_rule`（若给出）含 `章节总结`/`kp_id`/`本章思维导图`；每篇章节总结在「## 核心结论」到下一个 `## ` 之间的窗口内至少有 1 张 `![[…jpg]]` 图片嵌入（`summary-images` 类），图片可解析且尺寸为 1920×1080，每篇至少 1 张、总数 ≥ 章节总结数。
7. 知识点：`知识点/*.md` 数量 == 总小节数 − 课数 − 章节总结数；集合 == 图中 `kind=知识点` 节点 `file` 集合；每篇 frontmatter 的 `type`/`kp_id`/`chapter`/`lesson` 与对应节点一致；`知识点/` 不得出现文件名含「本章思维导图」的笔记，知识点节点 `title`/`file` 不得含「本章思维导图」；每课至少 1 个知识点，且知识点/章节总结所属课都有入口。
8. 说明文档：`截图手写与图谱使用说明.md` 存在且含关键说明（手写批注、阅读模式、编辑模式、调节杆、`graph.json`、`study-notes-enhanced`、`0.4.2`、`iPad`、知识地图、Canvas、文本卡、Wiki、核心结论、高亮、`tag:#知识点`、章节总结、重新扫描截图手写、粗细、笔锋、旧笔迹、Pxx、并集、`默认`、`下拉`、`旧高度`、`思维导图`）；`知识地图/知识图谱使用说明.md` 存在且含关键说明（`knowledge_graph.json`、Canvas、文本卡、Wiki、核心结论、`0.4.2`、`tag:#知识点`、高亮、课程视频、知识点、章节总结、笔尖、Pxx、并集、阅读模式、编辑模式、`默认`、`思维导图`）；`使用说明.md` 存在且含关键说明（`study-notes-enhanced`、`0.4.2`、章节总结、文本卡、Wiki、核心结论、笔尖、笔锋、Pxx、并集、阅读模式、编辑模式、`默认`、`下拉`、`旧高度`、`思维导图`）；`00 课程总览.md` 含成对 `KG-MAP` 标记、知识地图块与总 Canvas / 分章 Canvas / 全部课程笔记 / 总目录链接，且不含 `study-graph` 代码块；四份文档（总览、使用说明、两份图谱/手写说明）均不得残留旧文案：`0.2.0`、`0.3.1`、`0.4.0`、`0.4.1`、`打开 ↗`、`文件节点`、`新标签`、`Live Preview 都可用`、`Live Preview 截图手写`。
9. 图谱：节点 id 集合 == index 全部 section id 且每个 section 恰好一个节点；`kind` ∈ {课程视频, 知识点, 章节总结}（旧图无 `kind` 按知识点兼容）；入口 `kp_id` 为 `null` 且 `file` 在 `课程视频/`；章节总结 `kp_id` 为 `null`、`title == "本章思维导图"`、`start_sec > 0`、`file` 在 `章节总结/`；知识点 `kp_id` 匹配 `^KP\d+$` 且 `file` 在 `知识点/`、基名以 `kp_id` 开头；frontmatter `type`/`chapter`/`lesson`/`kp_id` 与节点一致；`meta` 与 `chapters[]` 计数字段（`section_count`/`node_count`/`entry_count`/`summary_count`/`kp_count`/`key_count`/`edge_count`/`edge_types`、章内 `entry_count`/`summary_count`/`kp_count`/`node_count`/`kp_start`/`kp_end`）与实际一致；节点 `kind` 按 `start_sec == 0` → 课程视频、`section_title == "本章思维导图"` → 章节总结、其余 → 知识点判定；边类型与理由、无孤立、跨课跨章、无自环/重复。
10. vault 图谱：`知识地图/knowledge_graph.json` 存在且与源图谱一致（节点 id 集合、各节点源字段与 `kind`/`kp_id`/`file`、边多重集、chapters、`meta` 源字段；`meta.vault_layout.generated_by == "prepare_vault_graph.py"`）；每个节点（含 `kind=章节总结`）有有限数值 `x/y/width/height`；`key` 为 bool 且 `key: true` 节点全为 `kind=知识点`（不得为课程视频入口或章节总结）；`key: true` 节点有数值 `overview` 且 `(x,y,width,height)` 等于总 Canvas 中 id 相同文本卡的坐标；`key: true` 节点 id 集合等于总 Canvas 文本卡 id 集合；所有节点 `file` 在 vault 存在；`.obsidian/graph.json` 的 `search == "tag:#知识点"`、`showAttachments == false`、`showTags == false`、`hideUnresolved == true`、`showOrphans == true`、`showArrow == true`。
11. Canvas：所有 `.canvas` 可解析、结构合法、边端点存在；节点类型只允许 `text` 与 `group`，**`file` 节点数为 0**；文本卡须有 id、有限数值 `x/y/width/height`、非空 `text`，宽 440、高 180–900，文本内恰含 1 个可解析 wikilink（目标笔记存在，等于该 id 对应节点的 `file`），含 `### 核心结论` 且其后至少 1 条 `- ` 条目，不含 frontmatter/`## 关系`/`## 来源`；卡片两两不重叠、group 两两不重叠、每张卡落在其所属 group 内；每章分章 Canvas 存在且文本卡 id 集合恰等于本章全部节点（课程视频入口 + 知识点 + 章节总结），有章节总结的章须有 label 含「章节总结」的 group；总 Canvas 存在，文本卡 id 集合恰等于关键节点 id 集合（关键节点取 `meta.key_nodes` / `chapters[].key`，其次 vault 图谱 `key: true` 节点；key 全为知识点、不含入口/章节总结）；都有分组与边。
12. 手写批注：`手写批注/` 不存在时通过（首次书写后才生成）；存在时逐个 `*.json` 校验可解析、`version == 1`、`image` 非空字符串、`imageHeight` 正数、`extraHeight` 在 0–6000（0.4.1 起缺省为 0，旧 JSON 的值原样保留）、`strokes` 为数组且每笔 `color` ∈ {black, red, blue, #hex}、`width` 1–40、`penWidth`（若有）为 2–24 整数、`points` 非空且每点为有限数值 `[x, y]` 或 `[x, y, widthFactor]`（x ∈ [0, 2000]，y ∈ [0, 40000]；`widthFactor` ∈ [0.2, 2.5]，缺省按 1；兼容旧版仅 `[x, y]` 的笔迹）。
13. 总览、知识点总目录、附录存在并链接完整（总目录须链接全部课程视频入口、知识点与章节总结）。
14. 全量链接扫描：遍历 vault 真实 md（跳过隐藏目录与嵌套 vault），剔除代码块/行内代码后检查 wikilink、本地 md 链接、视频时间戳 `#t=` 与 `?p=&t=`，坏链数为 0。
15. 插件：`video-notes` 与 `study-notes-enhanced` 的 manifest 存在且 `isDesktopOnly == false`、`id` 正确；`video-notes` 需 `main.js`/`styles.css`/`LICENSE`；`study-notes-enhanced` 需 `main.js`/`styles.css`、`version == "0.4.2"`、`minAppVersion` 为非空字符串，且 `main.js` 含 `知识地图/knowledge_graph.json`、`重新扫描截图手写`、`penWidth`、`sanitizePenWidth`、`taperStrokePoints`、`sn-hw-width`、`DEFAULT_EXTRA_HEIGHT = 0`、`isInEditorContext`、`contenteditable`（Pxx 联动高亮、手写重扫、笔尖粗细与顺滑笔锋、默认闭合、编辑区祖先统一拒绝、手写层隔离的结构保证），且不含 `expectLivePreview`，且不含 `CanvasFileNavigator`、`sn-canvas-open-btn`、`openFile`，`styles.css` 不含 `.sn-canvas-open-btn`；`community-plugins.json` 启用两者。

任一类失败都会打印 `[FAIL] 类别: 细节`，最终输出 `RESULT: FAIL` 并以非零码退出。
