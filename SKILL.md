---
name: bilibili-obsidian-video-notes
description: |
  把 B 站（bilibili）课程视频做成可直接在 Obsidian / iPad 阅读的完整学习笔记 vault：原生 1080p 本地视频、逐 P 笔记、每课首节 00:00 课程视频入口（真实视频标题）、真实画面截图（时间戳对应视频秒数）、Video Notes 本地视频时间戳链接 + B 站备用链接、阅读模式截图手写批注（编辑模式只用 Video Notes 的 Timestamp / Screenshot 按钮插入，仅阅读模式挂载手写、编辑区不挂载不重复工具栏；Apple Pencil 书写、手指滚动、默认闭合、需要时下拉扩白、旧高度与旧笔迹 JSON 兼容、笔尖粗细滑杆 2–24 默认 8、压感/速度顺滑笔锋与首尾收锋、合并事件采样、按图存 JSON 备份；主动扫描 + 点击兜底捕获 + 命令「重新扫描截图手写」）、章节总结「核心结论」下嵌入本章课件思维导图高清截图、逐小节知识点（章末「本章思维导图」归章节总结，不算知识点）与带类型关系图谱、Canvas 知识地图（总 Canvas 只放真实知识点中的关键节点；分章 Canvas 含入口、知识点与章末章节总结；节点为原生文本卡：加粗短标题 + 紫色 Wiki 链接 + 核心结论，点链接打开原笔记，不用 file 节点与跳转按钮脚本）、原生全局 Graph 打开课程笔记/课程视频 Pxx 时联动高亮本课全部知识点（多篇同时打开取并集）、总览/附录/说明文档、全量校验与 zip 打包。触发词：B站学习笔记、bilibili agent记笔记、VideoNotes模式、导出Obsidian、知识点关系图谱。用户给 BV 号或视频 URL、输出目录（可选课程名），默认按本流程全自动生成；缺高清源需登录时先向用户要授权，不静默降成低清、不把低清拉伸冒充 1080p。
metadata:
  version: "1.0.0"
  category: study/notes
  language: zh-CN
---

# B 站课程 → Obsidian 学习笔记

输入一个 B 站课程（BV 号或 URL）、目标 Obsidian vault 目录和可选课程名，产出一套离线可读、可点时间戳、截图可手写批注、有 Canvas 知识地图和原生 Graph 高亮的完整学习笔记，并打包为 zip。

本 skill 的格式契约在 `references/obsidian-format.md`，子代理提示词在 `references/agent-prompts.md`，校验/图谱加工/Canvas 生成脚本在 `scripts/`，自研插件源码在 `assets/study-notes-enhanced/`。生成任何笔记前先读 `references/obsidian-format.md`。

## 什么时候用

- 用户说：**B站学习笔记、bilibili agent记笔记、VideoNotes模式、导出Obsidian、知识点关系图谱**；或“把 BVxxxx 做成 Obsidian 笔记”“给这个 B 站课程记笔记/整理成笔记库”。
- 典型输入：“用 bilibili-obsidian-video-notes 把 BV1sdEc6bE6j 做成 Obsidian 学习笔记（输出目录 /path/to/课程_视频笔记，课程名 过程控制）”。
- 只写一篇总结、只要字幕文本、不想下载视频或不需要 Obsidian vault 时，不走本流程。

## 参数

| 参数 | 必填 | 默认 / 说明 |
| --- | --- | --- |
| BV 号或 URL | 是 | `BVxxxxxxxxxx` 或 `https://www.bilibili.com/video/BV...`；从 URL 提取 BV 号 |
| 输出目录 `{{VAULT}}` | 是 | Obsidian vault 目录（可为空目录或已有目录）；素材/中间产物放同级 `_bili_{{BV}}/`（`{{WORK_DIR}}`） |
| 课程名 `{{COURSE_NAME}}` | 否 | 缺省用视频标题；用于 zip 名、总览标题、`tags` |

固定默认：**原生 1080p（1920×1080）**、每 P 一份本地视频、逐 P 一篇笔记、截图直接来自对应时间戳的原生画面、Video Notes 本地视频 `#t=秒` 链接 + B 站备用链接、**每课首节 `00:00` 固定生成课程视频入口（真实视频标题、`tag: 课程视频`、不进知识点计数）**、**每章章末标题「本章思维导图」的小节归为章节总结（`章节总结/`，`type: 章节总结`、`tag: 章节总结`、无 `kp_id`、不占 KP 编号、不算知识点）**、阅读模式截图手写批注（study-notes-enhanced 0.4.2 插件，严格阅读模式：仅阅读视图挂载，编辑模式 / 源码模式不挂载、不重复工具栏，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图；截图下方默认闭合、默认扩展高度为 0，需要书写时拖底部调节杆下拉扩白；阅读视图主动扫描挂载 + 点击/触碰截图兜底捕获 + 命令面板「重新扫描截图手写」；笔尖粗细滑杆 2–24 默认 8、压感/速度顺滑笔锋、旧高度与旧笔迹 JSON 兼容）、章节总结「核心结论」下嵌入本章课件思维导图高清截图（Video Notes 新增截图）、逐小节知识点 + typed edges 知识图谱、总 Canvas（只选真实知识点中的关键节点，不含入口与章节总结）+ 分章 Canvas（含课程视频入口、全部知识点与章末章节总结）、Canvas 使用原生文本卡（加粗短标题 + 紫色 Wiki 链接 + 核心结论，点链接打开原笔记；不使用 file 节点、不需要跳转按钮脚本）、原生全局 Graph 打开课程笔记 Pxx 或课程视频 Pxx 时联动高亮本课全部知识点（同时打开多篇取并集）与打开知识点自身高亮、全量校验、zip 交付。笔记正文不嵌入任何交互图谱代码块。

## 编排与额度规则（主模型必须遵守）

1. **主模型只做分解、抽查与汇报**。目录探测、视频下载、转写、抽帧、截图、写笔记、写入口、写知识点、写 Canvas、写总览/附录、校验和打包等重活全部派给子代理：素材准备与下载用 `bilibili-video`，笔记/图谱/收尾/打包用 `coder`；**每次派生都显式传 `model="deepseek/deepseek-flash"`**（未经用户明确同意不得改用 `kimi-code/k3-256k`）。
2. 子代理链最多 3 层（deepseek → deepseek-2 → deepseek-3），每层派生同样显式 `model="deepseek/deepseek-flash"`，最底层不再派生。
3. **禁止 `WaitFor → 检查 → WaitFor` 轮询**：派生后台任务后直接结束回合等自动完成通知，或前台一次跑完。
4. **上下文节食**：大批量结果写盘（转写、候选帧、中间 JSON），提示词只要求回报路径、计数和异常，不把全文回传；主模型只抽查最终 `verify` 输出和关键文件。
5. **高清源需要登录 / 大会员 / cookie 时，先停下来向用户说明并取得授权**。不得静默改用低清流；不得把 360p/480p 截图拉伸或 AI 放大冒充 1080p；源视频本身不足 1080p 时如实说明实际规格，并在获得认可后才用 `--allow-lower-resolution` 校验。
6. 子代理自验自报：`references/agent-prompts.md` 每段提示词的“交付前自检”是硬要求；主模型只复核最终 `verify` 的 `RESULT: PASS` 与统计。
7. **插件分两类**：Video Notes 运行时从官方仓库获取并核验 `"isDesktopOnly": false`；自研 `study-notes-enhanced`（版本 `0.4.2`）源码随本 skill 内置在 `assets/study-notes-enhanced/`，每个 vault 原样复制到 `.obsidian/plugins/study-notes-enhanced/` 并启用。不得把当前机器的专有路径当作通用依赖写进说明文档或脚本。

## 端到端流程

占位符定义见 `references/agent-prompts.md` 的变量表；下面 A–E 对应其中的子代理提示词模板，派生时把 `{{...}}` 替换为实际值。

### A. 素材准备（子代理 `bilibili-video`，`model="deepseek/deepseek-flash"`）

1. **素材复用**：先检查 `{{WORK_DIR}}` 是否已有视频、转写、候选帧、`lesson_index.json` 等产物，能复用就复用，只补缺失项。
2. 探测分 P 列表、标题、时长、清晰度；**显式请求 1080p 及以上**，下载到 `{{VAULT}}/videos/pNN.mp4`；用 ffprobe/ffmpeg 或等价方式核验真实宽高、时长、编码并记录。缺高清且需登录 → 停下向用户要授权。
3. 逐 P 转写（音频转文字，保留分段与时间戳）写入 `{{WORK_DIR}}`；按内容切分小节（每节有标题、起止秒、摘要），抽帧候选并记录真实画面帧。**每课第 1 个小节的 `startSec` 固定为 0**（`00:00`），它是该课的课程视频入口；实际知识点从第 2 个小节起提取。
4. 生成 `{{LESSON_INDEX}}`（`{{WORK_DIR}}/lesson_index.json`），结构符合 `references/lesson_index.schema.json`：顶层 `bvid/title/url/totalLessons/totalDurationSec/screenshotsDir/lessons`，每课含 `p/title/durationSec/video/videoUrl/sections[]/screenshots[]`；小节含 `id/title/startSec/endSec/url`，截图含 `file/sec/url/caption`。`file` 名形如 `pXX_MMSS_描述.jpg` 且 `MMSS` 与 `sec` 一致；转写文件路径可作为额外字段保存。
5. 截图必须**从下载的高清视频对应时间戳直接抽帧**，保持原始 1920×1080，不缩放、不二次压缩，放入 `{{VAULT}}/{{SCREENSHOTS_DIR}}/`（默认 `notes_assets`）；逐张核验像素尺寸与时间点。

### B. 逐 P 学习笔记（子代理 `coder`，`model="deepseek/deepseek-flash"`）

1. 每 P 一篇 `{{VAULT}}/课程笔记/P{{p2}} {{标题}}.md`，格式严格按 `references/obsidian-format.md` 第 2 节：顶部服务块，随后**首节**标题为
   `### [[videos/p{{p2}}.mp4#t=0|00:00]] {{lesson_title}} · [B 站 00:00]({{URL}}?p={{p}}&t=0)`
   （`{{lesson_title}}` 为该课真实视频标题，与课程笔记文件名、`lesson_index.json` 的 `lessons[].title` 一致）；其余小节标题为
   `### [[videos/p{{p2}}.mp4#t={{start}}|{{mm:ss}}]] {{小节标题}} · [B 站 {{mm:ss}}]({{URL}}?p={{p}}&t={{start}})`
   （`{{start}}` 是真实秒数，不是估计值），嵌入该节所有截图并带时间戳与说明，末尾有知识图谱回链（`KG-LINKS`）。
2. 所有小节覆盖 index 中的全部 section；核心内容必须来自课程转写或真实画面，不编造课程外的结论。首节正文是该课开场内容，不再单独做知识点。
3. **不生成内嵌图谱块**：笔记首个 `### ` 前不加任何图谱代码块或 `STUDY-GRAPH` 标记；看图统一走 `知识地图/` 下的 Canvas 入口与原生全局 Graph。截图保持普通 `![[...]]` 嵌入，由插件在阅读模式自动挂载手写层（编辑模式 / 源码模式不挂载）。

### C. 课程视频入口、知识点与知识图谱（子代理 `coder`，`model="deepseek/deepseek-flash"`）

1. **课程视频入口**：每课第 1 节（`startSec=0`）生成一篇 `{{VAULT}}/课程视频/P{{p2}} {{标题}}.md`，frontmatter 含 `type: 课程视频`、`chapter`（`第N章 章标题`）、`lesson`（`Pxx 课标题`）、`tags: [课程视频]`；H1 为真实视频标题；正文含顶部服务块（所属课 `[[课程笔记/…]]`、本地视频 `#t=0`、B 站链接）、“课程视频入口 ｜ 原首节：… ｜ 所属章 … ｜ 所属课 …”说明、“核心结论”“关系”“来源”；并回链所属课程笔记与本章 Canvas。入口属于“小节”但不属于“知识点”：**不计入 KP 编号，不写 `kp_id`（图谱中 `kp_id` 为 `null`）**。
2. **章节总结**：每章章末标题为「本章思维导图」的小节归为章节总结（**不算知识点**），生成 `{{VAULT}}/章节总结/第N章 本章思维导图.md`，frontmatter 含 `type: 章节总结`、`chapter`（`第N章 章标题`）、`lesson`（`Pxx 课标题`，允许为 `Pxx 标题`）、`tags: [章节总结]`；**不写 `kp_id`（图谱中 `kp_id` 为 `null`）**，不占 KP 编号；H1 为 `第N章 本章思维导图`；正文含「本章思维导图」、回链所属课程笔记与本章 Canvas；**「## 核心结论」下嵌入本章课件思维导图高清截图**（`![[notes_assets/…jpg]]`，取自该小节真实画面、本地视频原生 1920×1080，并附本地视频 / B 站时间链接；Video Notes 新增截图）。每章恰好 1 篇；`章节总结/` 下的 md 集合必须与图谱中 `kind=章节总结` 的 `nodes[].file` 完全一致；`知识点/` 下不得出现文件名含「本章思维导图」的笔记。
3. **知识点**：从第 2 节起、**排除章末「本章思维导图」**的每个小节提取知识点（每小节 1 个），生成 `{{VAULT}}/知识点/KP{{n3}} {{标题}}.md`，frontmatter 含 `type: 知识点`、`kp_id`、`chapter`（`第N章 章标题`）、`lesson`（`Pxx 课标题`）、`tags: [知识点, …]`；正文含定义/结论、出处（课程笔记、本地视频 `#t=`、B 站备用链接）与关系回链。KP 编号按小节顺序从 1 递增，**被移作课程视频入口或章节总结的小节编号留空**（编号因此不连续）。**知识点数 = 总小节数 − 课数 − 章节总结数**；`知识点/` 下的 md 集合必须与图谱中 `kind=知识点` 的 `nodes[].file` 完全一致，`课程视频/` 下的 md 集合必须与 `kind=课程视频` 的 `nodes[].file` 完全一致。
4. 生成 `{{KNOWLEDGE_GRAPH}}`（`{{WORK_DIR}}/knowledge_graph.json`），通用格式见 `references/obsidian-format.md` 第 7 节：`meta`（含 `section_count`、`node_count`、`entry_count`、`summary_count`、`kp_count`、`key_count`、`edge_count`、`edge_types`、`summary_rule`）、`chapters[]`（含 `title/canvas/lessons/entry_count/summary_count/kp_count/node_count/kp_start/kp_end`）、`nodes[]`（`id/kind/kp_id/title/section_title/file/lesson/lesson_title/section_index/chapter/chapter_title/start_sec/end_sec/url/video/local_link`；入口 `kind: 课程视频`、`kp_id: null`；章节总结 `kind: 章节总结`、`kp_id: null`、`title: 本章思维导图`；知识点 `kind: 知识点`、`kp_id: KP\d+`）、`edges[]`（`source/target/type/reason`）。边类型固定五类：`prerequisite`（前置）、`follows`（顺承）、`related`（关联）、`confusable`（易混淆）、`application`（应用）。
5. 图谱质量要求：每个 section 对应一个节点（入口、知识点或章节总结），不缺不多；章节总结节点只按 `title == "本章思维导图"` 识别、不写 `kp_id`；`meta.summary_count` 与 `entry_count + summary_count + kp_count == node_count` 一致；关系必须有 `reason`（来自课程内容）；要有**跨课、跨章边**；**无孤立节点**（每个节点至少一条边，入口节点也通过 `follows` 连向本课后续知识点）；节点 `chapter`、`lesson` 与笔记 frontmatter 一致；计数（入口数 = 课数、章节总结数 = 章数、知识点数 = 总小节 − 课数 − 章节总结数、节点数、边数、分章数）与 index 一致；**每课至少有 1 个 `kind=知识点` 节点**（打开课程笔记/课程视频 Pxx 时 Graph 联动高亮目标非空）。可先用 `references/agent-prompts.md` C 段的自检脚本核对。
6. 生成 Canvas：`python "{{SCRIPT_DIR}}/build_canvases.py" --graph "{{KNOWLEDGE_GRAPH}}" --out "{{VAULT}}/知识地图" --vault "{{VAULT}}"`，得到总 Canvas 和每章一张分章 Canvas（节点全部是 `text` 原生文本卡 + `group` 分组框，无 `file` 节点）；如 vault 已有人工 Canvas，脚本会通过 `.canvas_manifest.json` 判断并拒绝覆盖（`--force` 才强制）。
   - **总 Canvas 只选真实知识点（`kind=知识点`）**：从源图谱 `meta.key_nodes`、`chapters[].key` 或节点自身 `key: true` 给出的关键节点取总 Canvas 文本卡时，脚本自动排除 `kind=课程视频` 的入口节点与 `kind=章节总结` 的章节总结节点；三者都未给出时默认选全部 `kind=知识点` 节点。入口与章节总结**不进总 Canvas、不进原生 Graph**。
   - **分章 Canvas 含本章课程视频入口 + 全部知识点 + 章末章节总结**，按课分组，章节总结单独成组（标签 `章节总结（N 篇）`）。
7. **生成 vault 图谱数据**：`python "{{SCRIPT_DIR}}/prepare_vault_graph.py" --graph "{{KNOWLEDGE_GRAPH}}" --vault "{{VAULT}}"`，读取总 Canvas 与分章 Canvas 中的文本卡（按节点 id 匹配，遇到 `file` 节点直接报错），写出 `{{VAULT}}/知识地图/knowledge_graph.json`：每个 node 原字段 + 分章坐标 `x/y/width/height`；出现在总 Canvas 文本卡中的节点加 `overview{x,y,width,height}` 与 `key: true`，其余 `key: false`（key 节点只应是知识点，脚本自检排除入口与章节总结）；`meta.vault_layout.generated_by = "prepare_vault_graph.py"`。必须在 `build_canvases.py` 之后运行——Canvas（总图/分章）与 vault 图谱数据共同作为知识地图交付。

### D. 总览、附录、说明与插件（子代理 `coder`，`model="deepseek/deepseek-flash"`）

1. `{{VAULT}}/00 课程总览.md`：课程信息、全部课程笔记 wikilink、知识地图/Canvas/附录入口、学习路径；知识地图段用 `<!-- KG-MAP-START -->` … `<!-- KG-MAP-END -->` 标记块，写明课程视频入口数、章节总结数、知识点数、总目录/总地图/全部分章 Canvas 链接；每课首条 `00:00` 入口显示真实视频标题。**不放任何内嵌图谱代码块**。
2. `{{VAULT}}/使用说明.md`：打开 vault、安装启用插件（study-notes-enhanced 0.4.2）、点按时间戳（00:00 显示真实视频标题）、截图来源、**iPad 导入说明**（见下）、zip 解压说明、章节总结/知识点目录说明、知识地图与原生 Graph 高亮（Pxx 联动、多篇并集）及 Canvas 文本卡（加粗短标题 + 紫色 Wiki 链接 + 核心结论，点链接打开原笔记）说明。
3. `{{VAULT}}/截图手写与图谱使用说明.md`：阅读模式截图手写（仅阅读模式挂载；编辑模式 / 源码模式不挂载、不重复工具栏，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图；Apple Pencil 书写、手指滚动、图片不放大、书写区默认闭合（默认扩展高度 0）、需要时拖底部调节杆下拉加高（0–6000，上推收回）、旧高度保留、**笔尖粗细滑杆（「粗细」，2–24，默认 8，只对新笔迹生效）、压感/速度顺滑笔锋（首尾收锋 + 指数平滑 + 合并事件采样）、旧笔迹 JSON 自动兼容**、清空确认、撤销、笔迹 JSON 存 `手写批注/notes_assets__<原文件名>.json` 可备份恢复；**主动扫描挂载 + 点击/触碰截图兜底捕获 + 命令面板「重新扫描截图手写」**）、章节总结「核心结论」下嵌入本章课件思维导图高清截图（1920×1080）与本地/B 站时间链接、知识地图文本卡（左侧文件列表 → 知识地图 → 总 Canvas / 分章 Canvas；每张是原生**文本卡**：加粗短标题 + 紫色 Wiki 链接 + 核心结论，**点紫色链接打开原笔记**；Canvas 只用 `text` 与 `group`，无按钮、无跳转脚本）、原生全局 Graph 打开课程笔记 Pxx 或课程视频 Pxx 时高亮本课全部知识点（同时打开多篇取**并集**，含打开的知识点自身；关闭后恢复），内部渲染器能力检测，iPad 待实测、`graph.json` 过滤（`tag:#知识点`，章节总结与课程视频入口不进原生 Graph）、插件 `study-notes-enhanced` 0.4.2 完全离线不联网、iPad 待实测项、无内嵌图谱的说明。
4. `{{VAULT}}/知识地图/知识点总目录.md`（每章含章节总结链接与 KP 范围）、`{{VAULT}}/知识地图/知识图谱使用说明.md`、`{{VAULT}}/附录/附一 逐P索引表.md` 等至少 2 篇附录、`{{VAULT}}/插件说明/Video Notes 插件说明.md`。
5. **插件**：
   - **study-notes-enhanced（本地自研，随 skill 内置）**：把 `assets/study-notes-enhanced/` 下的 `manifest.json`、`main.js`、`styles.css` 原样复制到 `{{VAULT}}/.obsidian/plugins/study-notes-enhanced/`，核验 `"id": "study-notes-enhanced"`、`"version": "0.4.2"`、`"isDesktopOnly": false`；完全离线，不联网、不读取 vault 外路径。不得修改源码或从别处下载。
   - **Video Notes（运行时获取）**：从官方仓库 release 下载到 `{{VAULT}}/.obsidian/plugins/video-notes/`，核验 `"id": "video-notes"`、`"isDesktopOnly": false`、`main.js`/`styles.css`/`LICENSE` 存在；来源 `https://github.com/rekby/obsidian-video-notes`，许可证 AGPL-3.0-or-later。Skill 不内置 Video Notes 代码或压缩包。
   - `.obsidian/community-plugins.json` 写 `["video-notes","study-notes-enhanced"]`。
   - `.obsidian/graph.json`：写入全局 Graph 默认过滤——`"search": "tag:#知识点"`、`"showAttachments": false`、`"showTags": false`、`"hideUnresolved": true`、`"showOrphans": true`、`"showArrow": true`（排除说明/导航/附件/课程视频入口/章节总结，只留带 `知识点` 标签的笔记）。
   - 手写批注目录 `手写批注/` 在用户首次书写时由插件自动创建，生成阶段**不要**预建或伪造 JSON。
6. **全量校验**（见下节），逐条修复 FAIL，直到 `RESULT: PASS`。

### E. zip 打包与交付

打包 `{{VAULT}}` 为 `{{WORK_DIR}}/{{COURSE_NAME}}_Obsidian学习笔记.zip`（含 `.obsidian/` 配置与插件、笔记、课程视频入口、知识点、章节总结、视频、截图、Canvas；排除隐藏嵌套 vault/备份目录）。打包前确认 verify 已 PASS；打包后列出条目数并抽查 `00 课程总览.md`、首篇课程笔记（00:00 显示真实视频标题、无内嵌图谱块）、`课程视频/P01*.md`、`知识点/` 首篇、`章节总结/` 首篇、`videos/p01.mp4`、`知识地图/knowledge_graph.json`、`知识地图/00 知识图谱总地图.canvas`、`.obsidian/plugins/study-notes-enhanced/manifest.json`、`.obsidian/graph.json`、`.obsidian/community-plugins.json`。主模型向用户回报：vault 路径、zip 路径与大小/条目数、verify 统计、iPad 导入步骤、任何未验证项。

### iPad 导入要点（写进 `使用说明.md`）

- iPad 上需使用 Obsidian 移动端（≥ 1.8.7，study-notes-enhanced 的 `minAppVersion`）；先把 zip 解压得到完整 vault 目录（含 `.obsidian/`），再通过 iCloud/文件 App/同步工具放到 Obsidian 的 vault 位置并用「打开文件夹作为 vault」打开。iOS Obsidian 无法直接解压 zip 时，先在桌面/文件 App 解压。
- 打开后到 设置 → 第三方插件（社区插件）确认启用 **Video Notes** 与 **study-notes-enhanced**（若移动端限制/未启用，按 Obsidian 版本提示操作）；本地视频 `[[videos/pXX.mp4#t=秒]]` 在 iPad 上由 Video Notes 识别为可点时间戳。
- 截图手写：在编辑模式用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图，切到阅读模式后用 Apple Pencil 直接在截图上书写（编辑模式 / 源码模式不挂载手写工具栏），手指用于滚动页面；先在 iPad 设置 → Apple Pencil 关闭「随手写 / Scribble」；工具栏由插件主动扫描挂载，某张截图未挂载时点击/触碰截图会被兜底捕获并补挂，仍不出现可在命令面板运行「重新扫描截图手写」；工具栏「粗细」滑杆调笔尖（2–24，默认 8，只对新笔迹生效），压感/速度自动产生顺滑笔锋；书写区默认闭合（默认扩展高度 0），需要时拖截图下方调节杆下拉加高；旧高度与旧版笔迹 JSON 保留、无需转换，直接兼容；手写笔迹存 `手写批注/`，随 vault 一起备份。
- 知识地图与图谱：左侧文件列表 → `知识地图/` → 打开总 Canvas 或分章 Canvas 看全图；每张卡片是原生**文本卡**（加粗短标题 + 紫色 Wiki 链接 + 核心结论），**点紫色链接打开对应笔记**（Canvas 无按钮、无跳转脚本）；原生全局 Graph 默认按 `tag:#知识点` 过滤（章节总结与课程视频入口不入 Graph），打开课程笔记 Pxx 或课程视频 Pxx 时该课全部知识点橙色高亮，同时打开多篇时取**并集**，只打开知识点笔记时高亮自身，关闭后恢复。以上 iPad 交互需真机实测，说明文档如实标注“待实测”。

## 脚本用法

三个脚本仅用 Python 标准库（Windows/Git Bash 可用，无需 ffprobe 在 PATH）。

### 全量校验 `scripts/verify_learning_vault.py`

```bash
PYTHONIOENCODING=utf-8 python "<skill_dir>/scripts/verify_learning_vault.py" \
  --vault "{{VAULT}}" --index "{{WORK_DIR}}/lesson_index.json" [--graph "{{WORK_DIR}}/knowledge_graph.json"]
```

- 按 index 的**实际课数/小节数与图谱的实际章数**校验（不写死课数、章数、知识点数、章节总结数、关键节点数、文件名、BV）：index 自洽、每课视频存在且 MP4 可解析、分辨率 ≥ 1920×1080（`--allow-lower-resolution` 放行低清，`--expected-width/--expected-height` 可改预期）、时长误差（`--duration-tolerance`）；每课笔记覆盖全部 section 链接与截图嵌入、每课首节 `00:00` 标题为真实视频标题、**每课恰好 1 篇 `课程视频/` 入口笔记**（数量 = 课数，frontmatter `type: 课程视频`、`tags` 含 `课程视频`、H1 真实标题）；**每章恰好 1 篇章节总结**（`章节总结/第N章 本章思维导图.md`，数量 = 章数，frontmatter `type: 章节总结`、`chapter`、`lesson`、`tags` 含 `章节总结`、无 `kp_id`、H1 与正文含「本章思维导图」；「## 核心结论」下至少嵌入 1 张可解析且尺寸校验通过的课件思维导图截图）；**知识点数 = 总小节数 − 课数 − 章节总结数**（`知识点/` 文件集合与图谱 `kind=知识点` 节点一致，且 `知识点/` 中不得出现「本章思维导图」）；全 vault **0 个内嵌图谱代码块 / 0 个 `STUDY-GRAPH` 标记**（含课程笔记、00 总览、说明文档）；截图真实像素；总览 `KG-MAP` 块与三份说明文档关键词（`使用说明.md`、`截图手写与图谱使用说明.md`、`知识地图/知识图谱使用说明.md`：含 `0.4.2`、阅读模式、编辑模式、默认、下拉、旧高度、思维导图、章节总结、Pxx 联动、并集、文本卡、Wiki、核心结论、笔尖/笔锋、`重新扫描截图手写`，且不得残留 `0.2.0`、`0.3.1`、`0.4.0`、`0.4.1`、`打开 ↗`、`文件节点`、`新标签`、`Live Preview 都可用`、`Live Preview 截图手写` 文案）；总览/知识点总目录/附录链接；图谱 `nodes/edges`（nodes 三种 `kind`：`课程视频` 入口 `kp_id=null`、`章节总结` `kp_id=null` 且 title 为「本章思维导图」、`知识点` `kp_id=KP\d+`；每个 section 都有节点且仅一个）、`meta` 的 `section_count/node_count/entry_count/summary_count/kp_count/key_count/edge_count/edge_types` 与实际一致、`meta.summary_rule` 说明章节总结规则（章节总结 / kp_id / 本章思维导图）、`chapters[].entry_count/summary_count/kp_count/node_count/key` 与实际一致、每课至少 1 个知识点（保证 Pxx 联动高亮非空）、坏链、frontmatter、孤立点、跨课跨章；Canvas 结构合法与原生文本卡（只允许 `text` 与 `group` 节点，**0 个 `file` 节点**；每卡恰好 1 个可解析的 Wiki 链接、`### 核心结论` 下含 `- ` 条目、宽 440、高 180..900、卡片互不重叠且都在所在 group 内、group 互不重叠；数量按 graph 实际推导、不写死；分章 Canvas 文本卡 id 集合 = 本章节点集合且含 `章节总结（N 篇）` 分组；总 Canvas 文本卡 id 集合 = key 节点且全为 `kind=知识点`，不含入口与章节总结；overview 坐标与总 Canvas 文本卡一致）；vault `知识地图/knowledge_graph.json` 与源图谱一致（节点/边/章节/meta 字段、`key` 全为知识点、`overview` 坐标与总 Canvas 文本卡一致、`vault_layout.generated_by`）；`.obsidian/graph.json` 过滤字段（`tag:#知识点`、隐藏附件与标签、隐藏未解析、显示孤立点与箭头）；`手写批注/` 若存在则校验 JSON 可解析与字段合法（`penWidth` 2–24、点坐标第三项 widthFactor 0.2–2.5，兼容旧版 2 元素点与缺省 `penWidth`；不存在不报错）、全量 Markdown wikilink/时间戳坏链（跳过隐藏目录与嵌套 vault）；插件 manifest `isDesktopOnly=false`、`study-notes-enhanced` 版本为 `0.4.2`、三文件存在且 `main.js` 含 `知识地图/knowledge_graph.json`、`重新扫描截图手写`、`penWidth`、`sanitizePenWidth`、`taperStrokePoints`、`DEFAULT_EXTRA_HEIGHT = 0`、`isInEditorContext`、`contenteditable` 等 0.4.2 结构关键词（不得含 `expectLivePreview`），且不得含 `CanvasFileNavigator`、`sn-canvas-open-btn`、`openFile`（`styles.css` 不得含 `.sn-canvas-open-btn`）、启用配置（video-notes 需 LICENSE）。
- 任一类失败打印 `[FAIL] 类别: 细节`，输出 `RESULT: FAIL` 并以非零退出；全部通过输出 `RESULT: PASS` 和统计行（分P/小节/截图/课程视频入口/章节总结/知识点/图节点/边/内嵌图谱块/关键节点/Canvas/Markdown/链接/坏链/手写批注）。

### Canvas 生成 `scripts/build_canvases.py`

```bash
PYTHONIOENCODING=utf-8 python "<skill_dir>/scripts/build_canvases.py" \
  --graph "{{WORK_DIR}}/knowledge_graph.json" --out "{{VAULT}}/知识地图" --vault "{{VAULT}}" \
  [--total-name "00 知识图谱总地图.canvas"] [--force]
```

- 输入通用 `knowledge_graph.json`，输出总 Canvas（`--total-name`）+ 每章 Canvas（文件名取 `chapters[].canvas` 或 sanitize 后的章标题），合法 Obsidian JSON：每个节点是原生**文本卡**（`type:"text"`，固定宽 440、高按内容估算 180..900，文本为 `**短标题**\n\n[[dir/stem|stem]]\n\n### 核心结论\n\n- …`：加粗短标题 + 紫色 Wiki 链接 + 核心结论条目；`bullets` 优先取 `nodes[].bullets`，其次 `summary/one_liner/desc` 拆分，再次回退节点 `title`/`section_title`/`lesson_title` 构造，`--vault` 时若对应笔记有 `## 核心结论` 列表则用笔记原文），**不生成任何 `file` 节点**；按章/按课分组（`type:"group"` + label + color），卡片坐标按组内依次堆叠、组高自动按卡片总高计算；typed edges 由 `edges[].type` 映射为中文标签与颜色（前置/顺承/关联/易混淆/应用）。
- **节点范围**：总 Canvas 只放真实知识点（`kind=知识点`）——有 `meta.key_nodes`、`chapters[].key` 或节点 `key: true` 时自动排除 `kind=课程视频` 入口与 `kind=章节总结`（命中时打印 WARN 并剔除）；没有 key 信息时默认选全部 `kind=知识点` 节点。分章 Canvas 放本章全部节点：课程视频入口 + 全部知识点（按课分组，分组标签分别统计入口数与知识点数）+ 章末章节总结（单独一个 `章节总结（N 篇）` 分组，坐标排在各课分组之后）。兼容没有 `kind` 字段的旧图谱（旧图谱全部节点都视为知识点/小节，没有章节总结分组）。
- 只画两端都在本画布的边；`--vault` 时校验文本卡链接目标（`nodes[].file` 对应笔记）存在；输出统计打印 text 节点数、group 数与 `file` 节点数（必须为 0）。
- **覆盖保护**：输出目录写 `.canvas_manifest.json`（生成器标识 + 各文件 sha256）。发现目标文件同名但非本生成器生成、被人改动、或 manifest 异常时，不写任何文件，打印 `REFUSE` 并退出 2；`--force` 才覆盖。不会删除目录内非本生成器文件。

### vault 图谱加工 `scripts/prepare_vault_graph.py`

```bash
PYTHONIOENCODING=utf-8 python "<skill_dir>/scripts/prepare_vault_graph.py" \
  --graph "{{WORK_DIR}}/knowledge_graph.json" --vault "{{VAULT}}" \
  [--canvas-dir "{{VAULT}}/知识地图"] [--total-name "00 知识图谱总地图.canvas"] [--out "{{VAULT}}/知识地图/knowledge_graph.json"] [--force]
```

- 读源 `knowledge_graph.json`、总 Canvas 与各章 Canvas（优先 `chapters[].canvas`，其次 `--canvas-dir/<章标题>.canvas`，再按 `第N章*.canvas` 匹配），输出 vault 内 `知识地图/knowledge_graph.json`：每个 node 复制源字段（含 `kind`、`kp_id`、`lesson`、`lesson_title` 等；课程视频入口与章节总结节点的 `kp_id` 保持 `null`）并补分章坐标 `x/y/width/height`；在总 Canvas 中的节点加 `overview{x,y,width,height}` 与 `key: true`，其余 `key: false`；`meta` 复制源并写 `vault_layout.generated_by = "prepare_vault_graph.py"`。
- 自检：Canvas 只含文本卡（遇 `file` 节点直接报错退出）、节点全部有分章坐标、key 节点集合与总 Canvas 文本卡 id 集合一致、`overview` 与总 Canvas 文本卡坐标一致、key 节点全为 `kind=知识点`（不能是 `kind=课程视频` 入口或 `kind=章节总结`，命中时打印 `key 节点全为知识点（不含课程视频入口与章节总结）: False` 并以非零退出）、所有节点指向的笔记文件存在；不写死节点/边/关键节点数量。**覆盖保护**：目标文件已存在且不是本脚本生成（`meta.vault_layout.generated_by` 不符）时拒绝写入并退出 2，`--force` 才覆盖。

## 配套文件

| 路径 | 用途 |
| --- | --- |
| `references/lesson_index.schema.json` | `lesson_index.json` 的 JSON Schema（draft-07） |
| `references/obsidian-format.md` | vault 目录、课程视频入口/章节总结/知识点模板、插件说明（手写笔尖滑杆/顺滑笔锋、Pxx 联动高亮、Canvas 文本卡）、knowledge_graph/Canvas 规范、校验口径 |
| `references/agent-prompts.md` | 调度约定、变量表、A–E 五段子代理提示词模板（含交付前自检） |
| `assets/study-notes-enhanced/` | 自研本地插件源码（v0.4.2）：`manifest.json`、`main.js`、`styles.css`；每 vault 原样复制到 `.obsidian/plugins/study-notes-enhanced/` |
| `scripts/verify_learning_vault.py` | 全量校验脚本 |
| `scripts/build_canvases.py` | 知识图谱 → 总/分章 Canvas 生成脚本（带覆盖保护） |
| `scripts/prepare_vault_graph.py` | 源图谱 + Canvas 坐标 → vault 内 `知识地图/knowledge_graph.json`（带覆盖保护） |

## 质量门（交付前必须满足）

- `verify_learning_vault.py` 退出码 0 且 `RESULT: PASS`；**0 坏链、0 孤立知识点、0 缺失文件、0 个内嵌图谱代码块**。
- 每课恰好 1 个课程视频入口（`课程视频/`，数量 = 课数），首节 `00:00` 在课程笔记中显示真实视频标题；**每章恰好 1 篇章节总结**（`章节总结/第N章 本章思维导图.md`，数量 = 章数，frontmatter `type: 章节总结`、无 `kp_id`、H1 与正文含「本章思维导图」，且「## 核心结论」下嵌入本章课件思维导图高清截图（1920×1080）），`知识点/` 中不得出现「本章思维导图」；**知识点数 = 总小节数 − 课数 − 章节总结数**，从第 2 节起每小节 1 个知识点（除章末「本章思维导图」归章节总结）；每课至少 1 个知识点（打开课程笔记/课程视频 Pxx 联动高亮非空）；所有关系有 `reason`；存在跨课、跨章边；每章一张分章 Canvas（含入口 + 全部知识点 + 章末章节总结，章节总结在 `章节总结（N 篇）` 分组），总 Canvas 存在且只放真实知识点（关键节点）；关键节点全为 `kind=知识点`（课程视频入口与章节总结不进总 Canvas、不进原生 Graph）。
- vault `知识地图/knowledge_graph.json` 与源图谱节点/边/章节一致（含 `kind=章节总结` 节点、`meta.summary_count` / `meta.summary_rule`、`chapters[].summary_count`），所有节点有坐标，`key` 节点全为 `kind=知识点` 且有 `overview` 与总 Canvas 坐标一致。
- 所有视频与截图是原生 1920×1080（源不足时如实说明并获授权）；每张截图文件名/时间戳/`lesson_index.json` 的 `sec` 三者一致。
- 两插件 `manifest.json` 均 `isDesktopOnly=false`，`.obsidian/community-plugins.json` 为 `["video-notes","study-notes-enhanced"]`；`study-notes-enhanced` 版本 0.4.2，三文件与 `assets/study-notes-enhanced/` 源码一致（`main.js` 含 `知识地图/knowledge_graph.json`、`重新扫描截图手写`、`penWidth`、`sanitizePenWidth`、`taperStrokePoints`、`DEFAULT_EXTRA_HEIGHT = 0`、`isInEditorContext`、`contenteditable`，不含 `expectLivePreview`，且不含 `CanvasFileNavigator`/`sn-canvas-open-btn`/`openFile`）；`.obsidian/graph.json` 过滤为 `tag:#知识点` 且隐藏附件与标签。
- 说明文档含：阅读模式截图手写（仅阅读模式挂载，编辑模式 / 源码模式不挂载不重复工具栏，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图；主动扫描 + 点击/触碰兜底捕获 + 命令面板「重新扫描截图手写」）、Apple Pencil/手指滚动、默认闭合（默认扩展高度 0）、需要时拖调节杆下拉加高、旧高度保留、笔尖粗细滑杆（2–24，默认 8）、顺滑笔锋与旧笔迹兼容、`手写批注/` JSON 备份、章节总结「核心结论」下 1920×1080 课件思维导图截图、知识地图文本卡（总 Canvas / 分章 Canvas，加粗短标题 + 紫色 Wiki 链接 + 核心结论，点紫色链接打开原笔记，无按钮）、章节总结说明、原生全局 Graph 打开课程笔记 Pxx 或课程视频 Pxx 联动高亮本课全部知识点（多篇并集，只打开知识点高亮自身）、`graph.json` 过滤（`tag:#知识点`，章节总结与入口不进 Graph）、iPad 待实测项；三份说明文档均含 `0.4.2` 且不残留 `0.2.0`、`0.3.1`、`0.4.0`、`0.4.1`、`打开 ↗`、`文件节点`、`新标签`、`Live Preview 都可用`、`Live Preview 截图手写` 文案。
- zip 已生成并抽查；最终向用户给出 zip/vault 路径、verify 统计与 iPad 导入步骤。

## 已知限制

- **Video Notes 需联网从官方仓库获取**：桌面端与 iPad 端本地视频时间戳点按依赖用户从 GitHub release 安装的 Video Notes（AGPL-3.0-or-later）；本 skill 不捆绑、不分发 Video Notes 代码。GitHub 不通时需按项目规则提示用户开代理。`study-notes-enhanced` 则随 skill 内置、完全离线，不联网。
- **iPad 与桌面真机未在本 skill 中自动验证**：截图手写层（Apple Pencil 书写 / 手指滚动 / 调节杆拖拽 / 默认闭合与下拉扩白，严格阅读模式：仅阅读模式挂载、编辑区不挂载与切换清理）、手写工具栏的主动扫描在阅读视图真实 DOM 中的挂载时机、点击/触碰兜底捕获时序与 `_hwImgFromEventTarget` 对嵌套元素的匹配、命令面板「重新扫描截图手写」的实际执行、原生 Graph 打开课程笔记/课程视频 Pxx 时本课全部知识点高亮与多篇并集（及重绘时序、内部渲染器 API 变化时自动跳过高亮）、Canvas 文本卡显示与点紫色 Wiki 链接跳转（文本卡内链接的真实点击、Canvas 缩放/平移下的可读性）、笔尖滑杆手感与压感/速度笔锋在 Apple Pencil 真机上的表现、以及 Video Notes 移动端点按时间戳，均以插件代码、测试与说明为准，交付说明按实际能力书写并标注“待实测”，不承诺未验证的交互。
- **手写批注目录首次书写后才生成**：`手写批注/` 由插件在第一次保存笔迹时创建，生成阶段不存在是正常的；verify 不要求它存在，只在目录存在时校验其中 JSON 可解析与字段合法。0.4.0 起每笔新增可选 `penWidth`（2–24）与点第三项 `widthFactor`（0.2–2.5），旧版 JSON（无 `penWidth`、2 元素点）自动按 `penWidth=8`、等宽渲染，无需转换。0.4.1 起书写区默认闭合（`DEFAULT_EXTRA_HEIGHT = 0`，`extraHeight` 缺省按 0；旧 JSON 的 `extraHeight` 原样保留）；0.4.2 起严格阅读模式：仅阅读视图挂载手写（`isHandwritingRenderContext(img)`、`isInEditorContext(el)` 拒绝 `.cm-editor` / `.markdown-source-view` 祖先；postprocessor、主动扫描、MutationObserver、点击兜底四路均跳过编辑区；切换/卸载时清理编辑区内组件；触摸拖动画布不向编辑区容器写 `scrollTop`），书写层容器保持 `contenteditable="false"`；截图 `image` 路径泛化为任意 vault 内图片相对路径（`metadataCache.getFirstLinkpathDest` 优先，其次 vault 索引与旧 `notes_assets` 规则），批注 JSON 路径仍为 `手写批注/<image 去扩展名、/ 换 __>.json`。
- **`study-notes-enhanced` 最低 Obsidian 1.8.7**（`minAppVersion`）：旧版 Obsidian 可能无法启用；手写用 HTML Canvas 2D，手写工具栏仅由阅读模式主动扫描挂载（监听 layout/file-open 变化 + MutationObserver，编辑区页面变化跳过），并以文档级 `pointerdown`/`click` 捕获兜底（编辑区命中不拦截），命令面板提供「重新扫描截图手写」强制重扫；原生 Graph 联动高亮通过内部渲染器能力检测实现，读取 `知识地图/knowledge_graph.json` 计算应高亮的知识点集合；插件完全离线，不依赖网络或第三方库。插件源码保留了早期内嵌图谱渲染的兼容实现，但本流程不再在笔记中生成任何内嵌图谱块。
- **原生 Graph 默认显示全部知识点，按课联动高亮**：全局 Graph 默认按 `tag:#知识点` 显示全部知识点（章节总结 `tag: 章节总结`、课程视频入口 `tag: 课程视频` 不进入原生 Graph）；打开课程笔记 Pxx 或课程视频 Pxx 时插件把该课全部 `kind=知识点` 节点高亮（同时打开多篇取并集，只打开知识点笔记则高亮自身，关闭后恢复）。按章/按课看图请打开 `知识地图/` 下的分章 Canvas 或总 Canvas。
- **通用 Canvas 生成器与实例的差异**：`build_canvases.py` 在 `knowledge_graph.json` 没有 `key_nodes`、`chapters[].key` 或节点 `key: true` 时把全部 `kind=知识点` 节点画进总 Canvas；需要“关键节点总图”时应在图谱 `meta.key_nodes` 中给出节点 id 列表（`kind=课程视频` 入口与 `kind=章节总结` 会被自动排除并 WARN），总 Canvas 的文本卡 id 集合即为 vault 图谱 `key: true` 集合。分章 Canvas 始终包含本章章末章节总结（`章节总结（N 篇）` 分组）。
- **低清源**：若源视频最高只有 720p/480p，流程会停下等你授权；`--allow-lower-resolution` 只放宽校验，不会提升画质。
- **verify 仅识别静态结构**：本地视频/截图/笔记/链接/图谱/Canvas/插件/手写 JSON 的结构与媒体元数据能自动校验；手写笔迹内容、图谱交互与笔记事实准确性依赖子代理自检与主模型抽查。
- Windows 下 `ffprobe`/`ffmpeg` 未在 PATH 时，脚本改用标准库解析 MP4 与 JPEG 头；极少数非标准容器/编码可能无法解析，需安装工具核验。

## 运行预检、登录与降级（1.4.3）

1. 开始前先运行 `python scripts/bilibili_access.py check {{BV}}`：验证公开视频元数据和评论可达性，再检查 `yt-dlp`、FFmpeg、faster-whisper、磁盘空间和 vault 写权限。不要等整课处理完才发现环境故障。
2. 子代理失败时按错误类型处理：模型/推理配置问题先报告；公开内容处理改用 B 站公开接口 + yt-dlp + FFmpeg + faster-whisper；不得把“子代理不可用”等同于“无法完成”。
3. 评论主接口 `x/v2/reply/main` 出现 `-352/-400` 时，回退到 `x/v2/reply` 的 `ps=20` 页面；必须报告实际取得的评论数量，不能把空结果说成“没有评论”。
4. 登录是可选能力，仅会员/受限内容需要：二维码用 `scripts/bilibili_access.py qr --image <二维码路径> --wait`；浏览器 Cookie 用 `formats --browser <edge/chrome/firefox>`。浏览器数据库锁定或 ABE 不支持时，说明原因并改用二维码，不反复重试。
5. 凭据只允许写入 `~/.kimi-code/credentials/`，不得写入 Skill、课程 vault、日志或 GitHub。公开内容优先匿名访问，不能为了高清或评论强制用户登录。
6. 每 P 独立记录下载、转写、截图与笔记状态，失败可从该 P 继续；已完成内容不得覆盖用户修改。

## 子代理配置修复（1.4.4）

1. 配置失败先修复主路径，不直接绕开子代理。先查看具体错误是模型别名缺失、provider 不可用、推理档位不支持，还是 `off_effort` 未声明。
2. **不能默认所有模型都有 `high`**。只有 `capabilities` 包含 `thinking` 且 `support_efforts` 包含 `high` 时，才允许在子代理 pool 中写 `{ description = "...", effort = "high" }`。
3. 对“模型默认推理，但子代理想关闭推理”的情况，在 `[models."deepseek/deepseek-flash"]` 增加：

   ```toml
   off_effort = "none"
   ```

   不要在子代理 pool 中强设 `effort = "high"`。当前本地配置的 `capabilities` 未声明 `thinking`，强设 high 会报“does not support thinking”；官方 DeepSeek-V4.1-Flash-1214 本身支持 thinking，问题在于本地元数据声明不一致。
4. 每次修改后用轻量只读任务验证：获取一个公开视频的标题、分 P 与评论数。成功后再处理整课。配置文件不得包含在发布包中。
5. 公开接口只作为验证过的备用访问层，配置修复与主流程恢复优先于绕行。

## 最终子代理优先级（1.4.5）

1. `[models."deepseek/deepseek-flash"]` 必须声明 `thinking`，并在子代理 pool 中固定 `effort = "high"`；`support_efforts` 已包含 low/high/max。
2. 子代理失败时先按错误原文重新配置，优先修复模型、provider、capabilities 与 effort，不直接改用其他访问方式。
3. 修复后仍无法使用思考模式时，才使用 `off_effort = "none"` 的关闭思考备用方案，**启用前必须明确提醒用户并征得同意**。
4. 公开接口只用于诊断和应急，不是推荐工作流。插件的差异化证据链必须优先保留真实视频画面、字幕/ASR、弹幕与评论区，不得为了绕过配置问题牺牲这些能力。

## 一体化安装（1.0.0）

本仓库已经把 `bilibili-video` 视频理解引擎与 `bilibili-obsidian-notes` 学习笔记 Skill 合并到同一个仓库，不需要 Git Submodule，也不需要分别下载。

```bash
git clone https://github.com/notfound404yet/bilibili-obsidian-video-notes.git "$HOME/.agents/skills/bilibili-obsidian-video-notes"
node "$HOME/.agents/skills/bilibili-obsidian-video-notes/scripts/install.mjs"
node "$HOME/.agents/skills/bilibili-obsidian-video-notes/vendor/bilibili-video/kimi/video-index.mjs" doctor
```

安装器会复制 Skill 并注册 `bilibili-video` 子代理。`bilibili-video` 及上游 Sense Now 使用 Apache-2.0，主 Skill 使用 MIT。
