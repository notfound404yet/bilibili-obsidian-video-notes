# 子代理提示词模板

## 调度约定（调用方主模型必须遵守）

- 本 Skill 的正式别名为 `bov` / `BOV`（等价于 `bilibili-obsidian-video-notes`）：用户说「用 bov 生成笔记」「拿 bov 做笔记」即调用本 Skill，按本流程和本文件的提示词模板执行；别名不改变 Skill 全名、子代理分工与变量约定。
- 本项目/全局 AGENTS 要求节省额度：数据提取、解析、抽帧、写笔记、画 Canvas 等重活交给子代理，并**显式传 `model="deepseek/deepseek-flash"`**；主模型只做任务分解、最终抽查与向用户汇报。未经用户明确同意不得改用 `kimi-code/k3-256k`。
- 子代理链最多 3 层（deepseek → deepseek-2 → deepseek-3）；要在子代理里再派子代理，同样显式传 `model="deepseek/deepseek-flash"`，最底层不再派生。
- 禁止 `WaitFor → 检查 → WaitFor` 轮询；派生后台任务后等自动完成通知，或前台一次性跑完。
- 大批量结果写磁盘文件，提示词里只回报路径、计数和异常，不把全文回传。
- 高清源需要登录、大会员或 cookie 时，**先停下来向用户说明并取得授权**，不得静默使用低清流，不得把低清截图拉伸/放大冒充 1080p。
- 子代理自验自报：每个提示词的“交付前自检”是硬要求，主模型只抽查最终 verify 结果。

## 变量约定

每一段提示词中的 `{{...}}` 在派生时替换为实际值：

| 占位 | 含义 |
| --- | --- |
| `{{BV}}` | B 站 BV 号，如 `BVxxxxxxxxxx` |
| `{{URL}}` | 课程主链接，如 `https://www.bilibili.com/video/{{BV}}/` |
| `{{COURSE_NAME}}` | 课程名（用户给的课程名；缺省用视频标题） |
| `{{P}}` | 分 P 序号（1 起） |
| `{{P2}}` | 分 P 序号，两位零填充（如 `01`） |
| `{{VAULT}}` | 目标 Obsidian vault 目录 |
| `{{WORK_DIR}}` | 素材/中间产物目录（默认与 vault 同级的 `_bili_{{BV}}/`） |
| `{{LESSON_INDEX}}` | `{{WORK_DIR}}/lesson_index.json` |
| `{{KNOWLEDGE_GRAPH}}` | `{{WORK_DIR}}/knowledge_graph.json` |
| `{{TITLE}}` | 该 P 的真实视频标题（= index `lessons[].title`，不含 P 前缀） |
| `{{DURATION}}` | 该 P 时长（秒） |
| `{{TRANSCRIPT_FILE}}` | 该 P 的转写文本文件 |
| `{{FRAMES_DIR}}` | 该 P 的抽帧候选目录 |
| `{{SCREENSHOTS_DIR}}` | vault 内截图目录（默认 `notes_assets`） |
| `{{OUTPUT_JSON}}` | 结构化输出文件路径 |
| `{{SKILL_DIR}}` | 本 skill 根目录（其下有 `scripts/`、`assets/study-notes-enhanced/`、`assets/study-ai-assistant/`、`references/`） |
| `{{SCRIPT_DIR}}` | 本 skill 的 `scripts/` 绝对路径（= `{{SKILL_DIR}}/scripts`） |

---

## A. 素材准备：下载原生高清视频、转写、抽帧索引

适用子代理：`bilibili-video`（下载/抽帧/转写）；失败信息回报主模型。

```text
你是 B 站课程素材准备子代理。目标：为 {{URL}}（BV={{BV}}，课程名 {{COURSE_NAME}}）准备 Obsidian 学习笔记所需素材。

工作目录：{{WORK_DIR}}（不存在就创建）
vault 目录：{{VAULT}}（只允许向 videos/ 和 {{SCREENSHOTS_DIR}}/ 写入）

任务：
1. 先复用已有素材：若 {{WORK_DIR}} 已有视频、音频、转写、抽帧或 lesson_index.json，先检查完整性并复用，不重复下载。
2. 枚举分 P：得到 P 总数 N 以及每 P 标题、真实时长（至少下载后用 ffprobe 或等效方式核验；ffprobe 不在 PATH 时用 Python 标准库解析 MP4 的 mvhd/tkhd）。输出到 {{OUTPUT_JSON}} 的 lessons_meta。
3. 视频：逐 P 下载**最高可用清晰度**，默认要求原生 1920×1080 或更高。先匿名尝试 1080p；若最高档需要登录/大会员，不得降级静默下载低清，立即停止并回报：需要的权限、当前可匿名拿到的最高档，等待主模型向用户申请授权。视频保存为 {{VAULT}}/videos/p{{P2}}.mp4（P2 为两位零填充），记录每 P 实际 width×height、duration、编码。
4. 转写：用 bilibili-video 子代理的转写能力（若可用）或已有字幕/ASR 生成逐 P 纯文本，写入 {{WORK_DIR}}/transcripts/p{{P2}}.txt；保留时间信息（如可）便于切分小节。合并文本写入 {{WORK_DIR}}/notes_raw.md。
5. 小节切分：依据转写与画面变化，为每 P 定义连续小节：首节 startSec=0，末节 endSec=durationSec，相邻 endSec==next.startSec，每节 30~600 秒，标题用中文概括，ID 为 p{{P2}}-sN（N 从 1 开始）。给每个小节生成 B 站链接 {{URL}}?p={{P}}&t=<startSec>。
   - 每 P 的首节（startSec=0）固定作为“课程视频入口”：小节标题仍写该节内容概括，但课程笔记里 00:00 标题行显示该 P 真实视频标题（lessons[].title），该首节不单独提取知识点。
   - 后续第 2 节起每小节对应 1 个知识点，但**章末标题为「本章思维导图」的小节归为章节总结（不算知识点、不占 KP 编号）**；知识点数 = 总小节数 − 课数 − 章节总结数（章节总结数 = 章数）。章节总结小节仍按普通小节写入 index，标题保留原样（含「本章思维导图」）。
6. 截图：每节至少 1 张（内容多的可多张）。从原生视频用 ffmpeg 在真实时间戳精确抽帧，**不缩放、不放大、不二次压缩**，输出 JPG（质量为原尺寸下合理高质）到 {{VAULT}}/{{SCREENSHOTS_DIR}}/，文件名 p{{P2}}_{{MMSS}}_{{简短描述}}.jpg，MMSS 为 sec 的分钟秒（如 64 → 0104）。每张记录 file、sec、url、caption（caption 描述画面真实内容，不得编造）。截图 sec 必须落在其归属小节的 [startSec, endSec] 内。
7. 用 Python 读取每张截图原始像素尺寸，确认 1920×1080（若源视频本身更低，如实记录，等待主模型处理，不得 upscale）。
8. 输出 {{LESSON_INDEX}}（符合 {{SKILL_DIR}}/references/lesson_index.schema.json）：
   {bvid,title,url,totalLessons,totalDurationSec,screenshotsDir,notesFile,lessons:[{p,title,durationSec,video,videoUrl,sections:[...],screenshots:[...]}]}
   其中 video 为 "videos/p{{P2}}.mp4"，videoUrl 为 "{{URL}}?p={{P}}&t=0"。

交付前自检（把结果写进回报）：
- N 个视频全部存在且分辨率/时长与 lessons_meta 一致；低分辨率或需授权的 P 明确列出。
- sum(durationSec)==totalDurationSec；P 连续 1..N；小节连续覆盖 0..durationSec。
- 每个截图文件存在、尺寸为 1920×1080（或明确列出例外）、sec 落在所属小节。
- 回报只给：{{LESSON_INDEX}} 路径、N、总时长、截图数、分辨率异常列表、是否需要授权、任何失败项。
```

---

## B. 逐 P 学习笔记整理

适用子代理：`bilibili-video` 或 `coder`（按 P 分批，每个子代理处理若干 P，避免单次上下文过大；每批显式 `model="deepseek/deepseek-flash"`）。

```text
你是学习笔记整理子代理。目标：为 {{COURSE_NAME}} 的第 P={{P}} 集（真实视频标题 {{TITLE}}，时长 {{DURATION}} 秒）撰写 Obsidian 课程笔记。

输入：
- 索引：{{LESSON_INDEX}}（读取 p=={{P}} 的 title/sections/screenshots/video/videoUrl）
- 转写：{{TRANSCRIPT_FILE}}（必须读完；可分段读取）
- 抽帧候选：{{FRAMES_DIR}}（只看索引中列出的最终截图文件；如不存在可打开实际截图核对）
- 格式规范：{{SKILL_DIR}}/references/obsidian-format.md 第 2 节
- vault：{{VAULT}}

输出：
- 笔记文件：{{VAULT}}/课程笔记/P{{P2}} {{TITLE}}.md（文件名去除 Windows 非法字符 <>:"/\|?*；P 前缀两位零填充）
- 严格按 obsidian-format.md 第 2 节模板，必须包含：
  1. 顶部标题 `# P{{P2}}｜{{TITLE}}` 与服务块（课程总览回链、本地视频 [[videos/p{{P2}}.mp4#t=0|00:00]]、B 站备用链接、时长 mm:ss）。
  2. **不写任何内嵌图谱块**：整篇笔记 0 个内嵌图谱标记、0 个内嵌图谱代码块；服务块之后直接进入首节 `### ` 标题行。截图保持普通 `![[...]]` 嵌入，不创建任何手写占位文件。
  3. 按索引 sections 顺序逐节输出。每节标题行格式：
     ### [[videos/p{{P2}}.mp4#t=<startSec>|<mm:ss>]] <标题> · [B 站 <mm:ss>]({{URL}}?p={{P}}&t=<startSec>)
     其中第 1 节（startSec=0）的 <标题> 固定写该 P 的真实视频标题 `{{TITLE}}`（= index lessons[].title）；第 2 节起 <标题> 写该小节 section.title（章末「本章思维导图」小节照写 section.title，不要改成别的标题）。
     正文根据转写整理（保留定义、公式、推导关键步骤、例子、老师强调的考点；数学公式用 LaTeX $...$/$$...$$；不要逐字流水账）。可按内容写“本节目标”等小节，但不得插入任何图谱代码块。
  4. 每张截图：在该截图 sec 附近插入一行
     [[videos/p{{P2}}.mp4#t=<sec>|<mm:ss>]] · [B 站备用 <mm:ss>]({{URL}}?p={{P}}&t=<sec>)
     ![[{{SCREENSHOTS_DIR}}/<file>]]
     > 图：<caption 或你看图后的准确描述>
     截图保持普通嵌入，**不要**生成手写批注 JSON；批注由用户把笔记切到阅读模式后手写产生（编辑模式只用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图）。
  5. 末尾插入 `<!-- KG-LINKS-START -->` 与 `<!-- KG-LINKS-END -->` 区块（若 {{KNOWLEDGE_GRAPH}} 已存在：先写一行统计 `本课 N 个小节 = 1 个课程视频入口 + K 个知识点 + S 个章节总结（KP起始–KP结束）`（S=0 时省略“+ S 个章节总结”），再列入门行 `[[课程视频/P{{P2}} {{TITLE}}|P{{P2}} {{TITLE}}]]（课程视频入口）`，再列该课全部 KP 链接；若本课含章末章节总结，再追加一行 `[[章节总结/第<章号>章 本章思维导图|第<章号>章 本章思维导图]]（章节总结）`；最后加一行知识地图回链；否则先留空占位）。

硬规则：
- 秒数必须是整数；`|mm:ss` 显示文本必须等于秒数；B 站链接必须精确 `?p={{P}}&t=<秒>`。
- 每个 section 的 startSec 链接、每张截图的嵌入与秒链接都不能少。
- 首节 00:00 标题 = index lessons[].title（真实视频标题），不要写成 section.title。
- 全篇不得出现内嵌图谱标记或内嵌图谱代码块，也不要写第二类图谱块。
- 不得把示例 wikilink 放进反引号/代码块（会被视为示例而忽略），正文不要写不存在的链接。
- 截图说明只能写画面上看得到的内容；看不清就写宏观描述。
- 笔记正文用中文，术语保留英文原文。
- 不创建 `手写批注/` 目录或任何手写占位文件。

交付前自检（用命令/脚本核对后回报）：
- 文件存在；sections 数、每个 section 的 `#t=<start>` 匹配数、`?p={{P}}&t=` 匹配数、截图嵌入数均等于索引值。
- 全篇内嵌图谱标记出现次数 = 0，内嵌图谱代码块数 = 0。
- 首节 `### ` 标题行含真实视频标题 `{{TITLE}}`（且本地链接为 `#t=0`）。
- KG-LINKS 区块含 1 条 `课程视频/P{{P2}}` 入口链接与若干 `知识点/KP` 链接（若图谱已存在则数量 = 本课知识点数），本课含章末「本章思维导图」时另有 1 条 `章节总结/` 链接。
- 回报只给：文件路径、字数、section 数/截图数/匹配结果、内嵌图谱计数（应为 0）、首节标题自检结果、KG-LINKS 入口/KP/章节总结数、失败或存疑项。
```

---

## C. 课程视频入口、知识点与知识图谱构建

适用子代理：`coder`（整门课一次，或分章分批后合并；显式 `model="deepseek/deepseek-flash"`）。

```text
你是知识图谱构建子代理。目标：为 {{COURSE_NAME}}（{{URL}}）从课程笔记/转写中生成课程视频入口、章节总结笔记、知识点笔记、有向知识图谱、Canvas 和 vault 图谱。

输入：
- 索引：{{LESSON_INDEX}}
- 笔记目录：{{VAULT}}/课程笔记/（逐 P 读取；或 {{WORK_DIR}}/notes_raw.md）
- 格式规范：{{SKILL_DIR}}/references/obsidian-format.md 第 5、6、7 节
- 输出：{{VAULT}}/课程视频/*.md、{{VAULT}}/章节总结/*.md、{{VAULT}}/知识点/KP*.md、{{KNOWLEDGE_GRAPH}}

任务：
1. 课程视频入口：每 P 第 1 节（startSec=0）生成恰好 1 篇 {{VAULT}}/课程视频/P{{P2}} {{TITLE}}.md（入口数量 = 课数）。frontmatter：
   type: 课程视频
   chapter: "第<章号>章 <章标题>"
   lesson: "P{{P2}} <课标题>"
   tags: [课程视频]
   H1 为真实视频标题 `# {{TITLE}}`；正文顶部写“课程视频入口 ｜ 原首节：<section.title> ｜ 所属章：… ｜ 所属课：[[课程笔记/P{{P2}} …]]”，含本地视频 [[videos/p{{P2}}.mp4#t=0|本地视频 00:00]] 与 B 站链接、核心结论、关系（后续/关联）、来源（所属课、本地视频时间戳、B 站）。入口不计知识点，不写 kp_id（图谱中 kp_id 为 null）。
2. **章节总结**（每章章末标题为「本章思维导图」的小节，**不算知识点**）：每章恰好 1 篇 {{VAULT}}/章节总结/第<章号>章 本章思维导图.md。frontmatter 含 type: 章节总结、chapter（"第<章号>章 <章标题>"）、lesson（"P{{P2}} <课标题>"，允许为 "P{{P2}} <标题>"）、tags: [章节总结]；**不写 kp_id**（图谱中 kp_id 为 null）、不占 KP 编号；H1 `# 第<章号>章 本章思维导图`；正文含「本章思维导图」、所属章/所属课引用行、核心结论、关系（关联本章知识点 wikilink）、来源（所属课、本地视频时间戳、B 站），并回链所属课程笔记与本章 Canvas。在「## 核心结论」下嵌入本章课件思维导图高清截图：写在 `### 本章思维导图（课件原图）` 小节，`![[{{SCREENSHOTS_DIR}}/p{{P2}}_{{MMSS}}_{{描述}}.jpg]]`（1920×1080，取自该小节真实画面，必须是本章课件思维导图原图），前面一行写该截图时间点的本地视频 / B 站时间链接（格式见 obsidian-format.md 5B）；`章节总结/` 下的 md 集合必须与图中 kind=章节总结 的 nodes[].file 完全一致；`知识点/` 下不得出现文件名含「本章思维导图」的笔记。
3. 知识点：从第 2 节起、**排除章末「本章思维导图」小节**后每小节恰好 1 个知识点，写 {{VAULT}}/知识点/KP{{NNN}} {{标题}}.md。编号规则：按全课程小节顺序（P 升序、课内顺序）从 1 起编号，被移作课程视频入口或章节总结的小节占号但编号留空，因此 KP 编号不连续；**知识点数 = 总小节数 − 课数 − 章节总结数**。frontmatter：
   type: 知识点
   kp_id: KP{{NNN}}
   chapter: "第<章号>章 <章标题>"   # 含特殊字符时加双引号
   lesson: "P{{P2}} <课标题>"
   tags: [知识点, {{COURSE_NAME}}]
   正文：H1 `# KP{{NNN}} {{标题}}`、知识ID/所属章/所属课引用行、核心结论（来自课程原话或板书）、关系（前置/后续/关联 wikilink）、来源（所属课、本地视频时间戳、B 站）。`知识点/` 下的 md 集合必须与图中 kind=知识点 的 nodes[].file 完全一致。
4. 划分章节：按课程内容自然分成若干章（一般每章 2~6 课）。为每章确定 lessons（P 编号列表）、theme、entry_count、**summary_count（本章章节总结数，= 1）**、kp_count、node_count、kp_start、kp_end、canvas 路径 `知识地图/<章标题>.canvas`；可选 key 字段只列本章真实知识点（kind=知识点）的 node id，**不得列课程视频入口或章节总结**。
5. 生成 {{KNOWLEDGE_GRAPH}}，格式见 obsidian-format.md 第 7.1 节：
   - nodes：每个 section 恰好一个 node（node.id 用 section.id），分三种 kind：首节入口 `kind="课程视频"`、`kp_id=null`、title=真实视频标题、section_title=首节标题、file=`课程视频/P{{P2}} {{TITLE}}.md`；章末「本章思维导图」小节 `kind="章节总结"`、`kp_id=null`、title="本章思维导图"、section_title="本章思维导图"、file=`章节总结/第<章号>章 本章思维导图.md`；其余 `kind="知识点"`、`kp_id`、title=知识点标题、file=`知识点/KP… .md`。字段至少 id,kind,kp_id,title,section_title,file,lesson,lesson_title,section_index,chapter,chapter_title,start_sec,end_sec,url,video,local_link。
   - edges：只能使用 prerequisite / follows / related / confusable / application 五类，每条必须有非空、具体的 reason（例如“学习 PID 参数整定前需要先理解比例度与积分时间”）。要求：
     * 每章内形成有意义的链路（前置/顺承），不要只堆 related；
     * 至少 1 条跨课边、至少 1 条跨章边（前置或关联均可）；
     * **所有节点入度+出度 ≥ 1（无孤立点）**；
     * 无自环、无完全重复边；同一对 source→target 可以不同 type，但同 type 不得重复。
   - meta：title,bvid,url,section_count,node_count,entry_count,summary_count,kp_count,key_count,edge_count,edge_types 计数,chapter_rule,entry_rule,summary_rule,kp_range,total_canvas（`知识地图/00 知识图谱总地图.canvas`）；`summary_rule` 写明「章末标题『本章思维导图』的小节归章节总结（kind=章节总结、kp_id=null、不占 KP 编号、不算知识点）」；计数必须与实际一致（entry_count = 课数，summary_count = 章数，entry_count + summary_count + kp_count == node_count，kp_count = 总小节数 − 课数 − 章节总结数，key_count = 关键节点数）。key 节点可用 meta.key_nodes（node id 列表）或 chapters[].key，**只能选真实知识点**（不得含入口或章节总结）；不写 key 信息时总 Canvas 默认放全部知识点。每课至少 1 个 kind=知识点 节点（Pxx 联动高亮目标非空）。
6. 回写课程笔记的 KG-LINKS 区块：每篇课程笔记在 `<!-- KG-LINKS-START -->` 与 `<!-- KG-LINKS-END -->` 之间先写统计行（`本课 N 个小节 = 1 个课程视频入口 + K 个知识点 + S 个章节总结（KP起始–KP结束）`，S=0 时省略章节总结部分），再列 `[[课程视频/P{{P2}} {{TITLE}}|P{{P2}} {{TITLE}}]]（课程视频入口）`、该课全部知识点 wikilink；本课含章末章节总结时追加 `[[章节总结/第<章号>章 本章思维导图|第<章号>章 本章思维导图]]（章节总结）`；最后保留知识地图回链行。
7. 创建 {{VAULT}}/知识地图/知识点总目录.md：按章、按课列出每章课程视频入口与全部 `[[知识点/...|...]]` 及出处时间，每章列 1 条章节总结链接 `[[章节总结/第<章号>章 本章思维导图|...]]` 与该章 KP 范围。
8. 用 {{SCRIPT_DIR}}/build_canvases.py 生成 Canvas（每个节点是原生**文本卡** `type:"text"`：加粗短标题 + 紫色 Wiki 链接 `[[知识点/KP…|…]]` + `### 核心结论` 列表；**不生成任何 `file` 节点**，Canvas 只含 `text` 与 `group`；总 Canvas 只放关键知识点 / 默认全部知识点，自动排除课程视频入口与章节总结；分章 Canvas 含本章课程视频入口 + 全部知识点 + 章末章节总结，章节总结单独成 `章节总结（N 篇）` 分组）：
   python "{{SCRIPT_DIR}}/build_canvases.py" --graph "{{KNOWLEDGE_GRAPH}}" --out "{{VAULT}}/知识地图" --vault "{{VAULT}}"
   如因手工已有 Canvas 被拒绝，检查后加 --force 或先调整 chapters[].canvas 文件名，禁止删除非本生成器的 canvas。不要为 Canvas 写任何按钮/跳转脚本——点文本卡里的紫色 Wiki 链接即可打开原笔记。
9. **在 Canvas 生成之后**，用 {{SCRIPT_DIR}}/prepare_vault_graph.py 生成 vault 图谱（含分章/总览坐标、key 标记）：
   python "{{SCRIPT_DIR}}/prepare_vault_graph.py" --graph "{{KNOWLEDGE_GRAPH}}" --vault "{{VAULT}}"
   产出 {{VAULT}}/知识地图/knowledge_graph.json。脚本读取 Canvas 文本卡（按节点 id 匹配，遇 `file` 节点直接报错）。若目标文件已存在且不是本脚本生成（meta.vault_layout 不符），脚本会拒绝覆盖；确认后加 --force。脚本会自检节点/边/章节/关键节点（全为知识点，不含课程视频入口与章节总结）与 Canvas 文本卡坐标一致性，退出码非 0 即修复后重跑。

交付前自检（必须执行并回报数字）：
- 用 Python 校验：section 数 == meta.section_count == node 数；入口节点数 == 课数 == meta.entry_count == 课程视频/ md 数；**章节总结节点数 == 章数 == meta.summary_count == 章节总结/ md 数 == chapters[].summary_count 之和**；知识点节点数 == 总小节数 − 课数 − 章节总结数 == meta.kp_count == 知识点/ md 数；entry_count + summary_count + kp_count == node_count；知识点文件集合 == kind=知识点 节点 file 集合；课程视频文件集合 == kind=课程视频 节点 file 集合；章节总结文件集合 == kind=章节总结 节点 file 集合；`知识点/` 无「本章思维导图」文件；每个 section 恰好 1 个 node；章节总结节点 kp_id 为 null 且 title 为「本章思维导图」；每课至少 1 个知识点；无孤立点；跨课/跨章边数；各 type 计数与 meta.edge_types 一致；所有 reason 非空；frontmatter type/chapter/lesson/kp_id 与 node 一致；key 节点全为 kind=知识点（不含入口与章节总结）；分章 Canvas 含本章入口 + 全部知识点 + 章节总结分组（文本卡 id 集合 = 本章节点集合）；全部 Canvas 只含 text/group、file 节点数 = 0、每卡恰好 1 个可解析 wikilink 且含 `### 核心结论` 列表项；每篇章节总结在「## 核心结论」窗口内至少 1 张可解析的 1920×1080 课件思维导图图片嵌入（`![[…jpg]]`），图片总数 ≥ 章节总结数。
- prepare_vault_graph.py 退出码 0；vault 图谱节点数 == 源节点数、边数 == 源边数、章节数 == 源章节数；key 节点集合 == 总 Canvas 的文本卡 id 集合；所有 node 都有有限数值的 x/y/width/height，key 节点有 overview；key 节点无 kind=课程视频/章节总结。
- 回报只给：nodes/edges/章节数、入口数/章节总结数/知识点数、各 edge type 数、跨课/跨章边数、孤立点数（应为 0）、key 数、Canvas 生成结果、vault 图谱自检数字、失败项。
```

---

## D. 总览、附录、说明文档与全量校验

适用子代理：`coder`（显式 `model="deepseek/deepseek-flash"`）。

```text
你是笔记收尾与校验子代理。目标：补齐 {{VAULT}} 的总览/附录/说明文档、安装插件配置并跑全量校验。

输入：{{LESSON_INDEX}}、{{KNOWLEDGE_GRAPH}}、{{VAULT}}、规范 {{SKILL_DIR}}/references/obsidian-format.md 第 8、9 节。

任务：
1. 写 {{VAULT}}/00 课程总览.md：课程标题、BV、链接、总时长、课数、小节数、截图数、课程视频入口数、章节总结数、知识点数、章节列表；用 wikilink 链接**全部**课程笔记（[[课程笔记/P01 ...]]）、总 Canvas、知识点总目录、知识图谱使用说明、截图手写与图谱使用说明、附录；给学习路径建议。**不写任何内嵌图谱块**；在合适位置插入知识地图入口块（KG-MAP）：
   <!-- KG-MAP-START -->
   ## 知识地图

   > <小节数> 个小节已整理为 <课数> 个课程视频入口（每课第 1 节）+ <章节总结数> 个章节总结（每章章末「本章思维导图」）+ <知识点数> 个知识点；并生成 <章数> 章 Canvas 知识地图。

   - **总目录**：[[知识地图/知识点总目录|知识点总目录]] —— <课数> 个课程视频入口、<章节总结数> 个章节总结与 <知识点数> 个知识点，按 <章数> 章 <课数> 课列出
   - **总地图（Canvas）**：[[知识地图/00 知识图谱总地图.canvas|知识图谱总地图（Canvas）]] —— <章数> 章 <关键节点数> 个关键知识点及其跨章关系
   分章 Canvas（每章一张，含本章课程视频入口、全部知识点、章末章节总结与连线）：（逐章列出 `[[知识地图/<章>.canvas|...]]` 与“m 个课程视频入口 + n 个知识点 + 1 篇章节总结”）
   <!-- KG-MAP-END -->
   关键节点数以 vault 图谱里 key 为 true 的节点实际计数填写，不要写死；课程列表每课首条 00:00 显示真实视频标题（index lessons[].title）。
2. 写 {{VAULT}}/使用说明.md：如何打开 vault；安装/启用 Video Notes（从官方仓库获取，说明 isDesktopOnly=false）与 study-notes-enhanced（版本 0.6.0；把 {{SKILL_DIR}}/assets/study-notes-enhanced/ 的 main.js、manifest.json、styles.css 复制到 {{VAULT}}/.obsidian/plugins/study-notes-enhanced/，在设置中启用；手写设置入口为 Obsidian 设置 → 第三方插件 → Study Notes Enhanced 或命令「打开手写设置」，工具栏无齿轮、不依赖 study-ai-assistant；手指轻点画笔/擦除按钮反复切换默认开启、单击立即切换，可关闭或改为双击约 0.3 秒窗口，清空按钮默认隐藏、可在设置开启）以及可选联网 study-ai-assistant 0.7.1（把 {{SKILL_DIR}}/assets/study-ai-assistant/ 的 manifest.json、main.js、styles.css 原样复制到 {{VAULT}}/.obsidian/plugins/study-ai-assistant/ 并启用，需 Obsidian ≥1.11.4；设置弹框快速设置：服务商（OpenAI / Kimi / DeepSeek）→ 模型 → API Key，Base URL / 模型 ID / 允许不安全 HTTP 在独立「高级设置」弹框（自定义接口可选），Key 只存 secretStorage / 系统 Keychain 且设置弹框掩码显示；模型标注「支持截图 / 仅文字」，DeepSeek Flash 支持截图、DeepSeek V4 Pro 仅文字且带截图发送会在发请求前被阻止并提示（纯文字仍可发送），自定义模型不做截图兼容性校验；全屏/框选截图按钮可分别隐藏；设置中新增「截图清晰度」可选「快速」（默认，按当前 2560/4500000 上限缩小，响应快）或「原分辨率」（使用设备真实像素倍率，不套上限也不人为放大，可能更占内存；示例 2732×2048、聊天展示可能压缩，DeepSeek 官方 vision 服务端自动调整到约 1300×1300、每张约 1024 tokens，原分辨率不保证提高 DeepSeek 识别效果，仍按设置生成原图）；截图只在点击发送后上传，全屏为可见视口的页面渲染而非系统原生截图，框选可取消/确定，支持视频当前帧与手写 Canvas；会话默认仅内存不写笔记；输入区位于消息列表上方，按 Enter（桌面端/iPad 屏幕键盘/外接键盘）发送当前草稿，输入法组合输入期间按 Enter 只确认候选不发送，Shift+Enter 或 Alt+Enter 换行，Ctrl/Cmd+Enter 同样发送；请求失败时错误框高对比且可选中换行并弹出 8 秒脱敏 Notice（API Key 替换为 [已隐藏]），HTTP 402 提示余额不足；左右面板可从内侧边缘朝外滑动收起（全程跟手无位移上限，最近约 120ms 速度中位数，0.45px/ms 快速朝外轻扫或滑够距离即收起，剩余距离动画结束再隐藏）；截图用 SnapDOM 单一路径页面渲染（@zumer/snapdom 3.11.1，0.6.0 起捕获目标为 .app-container → .workspace → body，clip 为目标 rect 加 scrollX/scrollY 换算后与可见视口的实际可见交集（无有效目标或无交集回退视口），fast: true、排除助手 UI、无 html2canvas / foreignObject 双重渲染与兼容回退、默认「快速」保持分辨率上限（captureQuality 可选 fast 默认 / original 用设备真实像素倍率、不套上限也不人为放大、可能更占内存）、框选前不再隐藏助手界面也不等待绘制帧、背景 decode() 成功后才显示遮罩并复用同一张图片、预载失败不显示遮罩、有可见内容时检测单色/透明白图并在首次空白等两帧后于同一结果重试一次 toCanvas、两次空白报错且不作为附件，失败只返回脱敏错误（0.7.1 起真实错误仍提示：捕获失败、两次空白仍报「截图失败：截图引擎返回空白图像，请重试」、导入失败、裁剪失败、请求失败与配置/发送拦截），0.7.1 起不再显示 SnapDOM 渲染 warnings（含未知 warning code 如 reconcile-risk）的任何提示，只编码最终画布、不主动切换笔记模式；工具行新增「导入图片」按钮（PNG/JPEG/WebP，单张 ≤32MB，FileReader 读取 + Image 解码，默认「快速」下超 maxSide 2560 / maxPixels 4500000 等比缩小重编码，原分辨率下保留原图不缩小，作为待发送附件，不自动上传、不写 vault，可先用 iPad 系统截屏并在相册裁剪））；发送失败根因尚未确认，只让错误可见，不得写成已修复 API；Apple Pencil 笔杆双击未实现（官方需 UIPencilInteraction，Excalidraw 实测网页无事件，Obsidian 无桥接），不得写成已支持，也不修改 study-notes-enhanced 手写插件；iPad 交互、全程跟手滑动与快速轻扫收起手感、SnapDOM 截图真实保真与空白重试、.app-container 捕获与可见交集裁剪、导入图片与大图缩小、截图清晰度（原分辨率内存/耗时）、框选前无黑屏与失败不显示遮罩、主线程耗时及真实 API 待实测（含 DeepSeek vision 自动调整下原分辨率的实际识别效果）；与完全离线的 study-notes-enhanced 相互独立）；如何点按时间戳；截图来源与时间戳规则；内容说明（<课数> 课 / <小节数> 小节 = <课数> 个课程视频入口 + <章节总结数> 个章节总结 + <知识点数> 个知识点，首节 00:00 显示真实视频标题，知识点编号不连续）；章节总结（<章节总结数> 篇，打开后是普通笔记，「核心结论」下含本章课件思维导图截图，1920×1080，Video Notes 新增截图）；知识地图入口（左侧文件列表 → 知识地图 → 总 Canvas / 分章 Canvas，每张是原生**文本卡**：加粗短标题 + 紫色 Wiki 链接 + 核心结论，**点紫色链接打开原笔记**）；阅读模式手写批注用法（仅阅读模式挂载，编辑模式 / 源码模式不挂载、不重复工具栏，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图；Apple Pencil 书写、手指滚动、笔尖粗细滑杆 2–24 默认 8、压感/速度顺滑笔锋、书写区默认闭合（默认扩展高度 0）、需要时拖底部调节杆下拉扩白（extraHeight 0~6000）、旧高度与旧笔迹 JSON 兼容、主动扫描挂载与点击/触碰兜底捕获、命令面板「重新扫描截图手写」、Apple Pencil 画笔/擦除按钮任意方向滑动快速切换工具（仅 Apple Pencil pointerType=pen，从画笔/擦除按钮起笔，任意方向的有效横滑（横向 24px 且 ≥ 纵向 1.4 倍）都在当前画笔/擦除间反复切换、300ms 冷却，移出按钮仍跟踪、不产生笔迹，手指滑动不触发；手指轻点画笔/擦除按钮可反复切换（仅 touch，默认开启、单击立即切换，可关闭或改为双击约 0.3 秒窗口、超时按原按钮选择不切换当前工具；Apple Pencil 与鼠标点击、关闭开关时按原按钮点击保留）；清空按钮默认隐藏（可在 Obsidian 设置 → 第三方插件 → Study Notes Enhanced 或命令「打开手写设置」开启，工具栏无齿轮、不依赖 AI））、批注 JSON 位于 手写批注/；Apple Pencil 笔杆双击未实现（官方需 UIPencilInteraction，Excalidraw 实测网页无事件，Obsidian 无桥接，不得写成支持））；原生全局 Graph 打开课程笔记 Pxx 或课程视频 Pxx 时联动高亮本课全部知识点（多篇同时打开取**并集**）；如何把 vault 导入 iPad Obsidian（iCloud/同步/zip 解压后打开，打开前先装社区插件）与 iPad 实测状态。
3. 写 {{VAULT}}/截图手写与图谱使用说明.md：启用 study-notes-enhanced（版本 0.6.0，完全离线，不联网）；截图仅在阅读模式显示手写工具栏与书写层（编辑模式 / 源码模式不挂载、不重复工具栏，编辑时用 Video Notes 的 Timestamp / Screenshot 按钮插入时间戳与截图）——插件只主动扫描阅读视图挂载，某张截图未挂载时点击/触碰截图会被兜底捕获并补挂，仍不出现可在命令面板运行「重新扫描截图手写」；Apple Pencil 书写、手指滚动、图片不放大；书写区默认闭合（默认扩展高度为 0，截图下方不显示额外书写区），需要时拖底部调节杆下拉扩白（extraHeight，可调 0~6000），旧高度保留；黑/红/蓝三色、**笔尖粗细滑杆（工具栏「粗细」，2–24，默认 8，只对新笔迹生效）、压感/速度顺滑笔锋（首尾收锋 + 指数平滑 + 合并事件采样）、旧笔迹 JSON（无 `penWidth`、2 元素点）与旧高度自动兼容**；Apple Pencil 画笔/擦除按钮任意方向滑动快速切换工具（仅 Apple Pencil pointerType=pen，从画笔/擦除按钮起笔，任意方向的有效横滑（横向 24px 且 ≥ 纵向 1.4 倍）都在当前画笔/擦除间反复切换、300ms 冷却，移出按钮仍跟踪、不产生笔迹，手指滑动不触发；手指轻点画笔/擦除按钮可反复切换（仅 touch，默认开启、单击立即切换，可关闭或改为双击约 0.3 秒窗口、超时按原按钮选择不切换当前工具；Apple Pencil 与鼠标点击、关闭开关时按原按钮点击保留）；清空按钮默认隐藏（可在 Obsidian 设置 → 第三方插件 → Study Notes Enhanced 或命令「打开手写设置」开启，工具栏无齿轮、不依赖 AI））；Apple Pencil 笔杆双击未实现（官方需 UIPencilInteraction，Excalidraw 实测网页无事件，Obsidian 无桥接，不得写成支持）；撤销/擦除/清空；手写批注 JSON 存于 `手写批注/`，路径由截图路径转换（去掉扩展名、`/` 换成 `__`），笔迹字段含 `penWidth` 与点 `[x, y, widthFactor]`（第三项 0.2–2.5），可单独备份与恢复；知识地图文本卡（左侧文件列表 → 知识地图 → 总 Canvas / 分章 Canvas，每张是原生文本卡：加粗短标题 + 紫色 Wiki 链接 + 核心结论，**点紫色链接打开原笔记**；Canvas 只用 `text` 与 `group`，无按钮、无跳转脚本）以及原生全局 Graph 按 `tag:#知识点` 显示知识点（章节总结与课程视频入口不进原生 Graph），打开课程笔记 Pxx 或课程视频 Pxx 时本课全部知识点节点橙色 `#f59e0b` 高亮、多篇同时打开取**并集**、只打开知识点笔记时高亮自身、关闭后恢复原色（通过内部 renderer 能力检测实现，若 Obsidian 内部 API 变化则自动跳过高亮），iPad 真机待实测；章节总结（`章节总结/第N章 本章思维导图.md`，每章 1 篇，打开后只是普通笔记、不参与 Pxx 联动高亮，正文「核心结论」下嵌入本章课件思维导图高清截图 1920×1080，Video Notes 新增截图）；`.obsidian/graph.json` 过滤 `tag:#知识点`；study-notes-enhanced 完全离线不联网（联网 AI 由独立插件 study-ai-assistant 0.7.1 提供，见 使用说明.md；该插件设置弹框按服务商（OpenAI / Kimi / DeepSeek）→ 模型 → API Key 快速设置，Base URL / 模型 ID / 允许不安全 HTTP 在独立「高级设置」弹框，DeepSeek V4 Pro 仅文字且带截图发送前阻止；截图清晰度可选「快速」（默认，保持上限）或「原分辨率」（设备真实像素倍率、不套上限也不人为放大、导入保留原图、可能更占内存；示例 2732×2048、聊天展示可能压缩，DeepSeek 官方 vision 服务端自动调整到约 1300×1300、每张约 1024 tokens，原分辨率不保证提高 DeepSeek 识别效果，仍按设置生成原图）；输入区在消息列表上方，按 Enter 发送（Shift/Alt+Enter 换行，输入法组合输入期间不发送），发送失败时高对比错误框与 8 秒脱敏 Notice 显示失败原因、HTTP 402 提示余额不足，面板可从内侧边缘朝外滑动收起（全程跟手无位移上限，最近约 120ms 速度中位数，0.45px/ms 快速朝外轻扫或滑够距离即收起，剩余距离动画结束再隐藏），截图用 SnapDOM 单一路径（0.6.0 起捕获目标为 .app-container → .workspace → body，clip 为目标 rect 加 scrollX/scrollY 换算后与可见视口的实际可见交集（无有效目标或无交集回退视口），fast: true、排除助手 UI、无双重渲染与兼容回退、框选前不再隐藏助手界面也不等待绘制帧、背景 decode() 成功后才显示遮罩并复用同一张图片、预载失败不显示遮罩、有可见内容时检测单色/透明白图并在首次空白等两帧后同一结果重试一次 toCanvas、两次空白报错且不作为附件、0.7.1 起不再显示 SnapDOM 渲染 warnings（含未知 warning code）的任何提示（真实错误如捕获失败、两次空白、导入失败、裁剪失败、请求失败与配置/发送拦截仍提示）、只编码最终画布、不切换笔记模式；工具行新增「导入图片」按钮：PNG/JPEG/WebP，单张 ≤32MB，默认「快速」下解码后超 maxSide 2560 / maxPixels 4500000 等比缩小，原分辨率下保留原图不缩小，作为待发送附件，不自动上传、不写 vault，可先用 iPad 系统截屏并在相册裁剪），截图清晰度（原分辨率内存/耗时）、原分辨率在 DeepSeek vision 自动调整下的实际识别效果、框选前无黑屏与失败不显示遮罩待实测，Apple Pencil 笔杆双击未实现，发送失败根因尚未确认，只让错误可见）；无内嵌图谱块。不得写成插件没有的功能，也不得残留旧版本号文案。
4. 写 {{VAULT}}/知识地图/知识图谱使用说明.md：五类边含义与颜色、方向约定；分章 Canvas（含课程视频入口 + 全部知识点 + 章末章节总结，章节总结在 `章节总结（N 篇）` 分组）与总 Canvas（只选真实知识点作关键节点，不含入口与章节总结）的区别与读法；Canvas 文本卡读法（每卡加粗短标题 + 紫色 Wiki 链接 + 核心结论，点紫色 Wiki 链接打开对应知识点/课程视频/章节总结笔记）；`知识地图/knowledge_graph.json`（vault 图谱字段：kind/kp_id/x/y/width/height/key/overview/meta.vault_layout，节点三种 kind：课程视频/章节总结/知识点，meta.summary_count 与 summary_rule、chapters[].summary_count）与 `prepare_vault_graph.py`、写入边界（`知识点/`、`章节总结/`、`课程视频/` 等）与构建统计；原生 Graph 默认显示全部知识点，打开课程笔记/课程视频 Pxx 时 Pxx 联动高亮本课全部知识点（多篇并集），`tag:#知识点` 过滤（章节总结与入口不进原生 Graph）；插件版本 0.6.0 的严格阅读模式截图手写（仅阅读模式挂载，编辑模式用 Video Notes 的 Timestamp / Screenshot 按钮插入；书写区默认闭合、需要时下拉扩白、旧高度保留；Apple Pencil 画笔/擦除按钮任意方向滑动切工具、手指轻点按钮反复切换（默认开启、单击立即切换、可关闭或改为双击约 0.3 秒窗口）、清空按钮默认隐藏可开启（设置入口：设置 → 第三方插件 → Study Notes Enhanced 或命令「打开手写设置」））与笔尖滑杆/笔锋说明，以及章节总结「核心结论」下含本章课件思维导图截图（1920×1080）（详见 截图手写与图谱使用说明）。写 {{VAULT}}/插件说明/Video Notes 插件说明.md：来源 rekby/obsidian-video-notes、版本、AGPL-3.0-or-later、本地视频时间戳用法。
5. 在 {{VAULT}}/附录/ 写至少 2 篇：附一 逐P索引表（每 P 的标题、时长、起始时间、链接、知识点数与链接）、附二 术语与公式速查（来自课程内容）；可按课程需要再加附录。
6. 检查每篇课程笔记：0 个内嵌图谱标记/代码块；首节 00:00 标题含真实视频标题；KG-LINKS 含课程视频入口链接与全部知识点链接；缺 KG-LINKS 的按图谱回填。
7. 运行校验：
   PYTHONIOENCODING=utf-8 python "{{SCRIPT_DIR}}/verify_learning_vault.py" --vault "{{VAULT}}" --index "{{LESSON_INDEX}}" --graph "{{KNOWLEDGE_GRAPH}}"
   逐条修复 FAIL（不要通过删除检查项或造假文件绕过；若源视频/截图本身低清，先停下报告），直到输出 RESULT: PASS。可加 --allow-lower-resolution 仅在源视频确实低于 1080p 且已获主模型确认时。若课程已有手写批注，`手写批注/` 下的 JSON 需可解析且字段合法；没有该目录时校验记为通过。
8. 插件与配置（若 vault 尚无）：
   - 创建 {{VAULT}}/.obsidian/plugins/study-notes-enhanced/ 并复制 {{SKILL_DIR}}/assets/study-notes-enhanced/ 下的 main.js、manifest.json、styles.css（manifest 版本 0.6.0，`"isDesktopOnly": false`；原样复制，不改源码）。
   - 创建 {{VAULT}}/.obsidian/plugins/study-ai-assistant/ 并复制 {{SKILL_DIR}}/assets/study-ai-assistant/ 下的 manifest.json、main.js、styles.css（manifest 版本 0.7.1，`"isDesktopOnly": false`，`"minAppVersion": "1.11.4"`；原样复制，不改源码、不执行构建、不写入任何 API Key）。
   - 从官方仓库 release 获取 video-notes (rekby/obsidian-video-notes)，放入 .obsidian/plugins/video-notes/，核验其 manifest.json 的 `"isDesktopOnly": false`。
   - 写 .obsidian/community-plugins.json 为 ["video-notes","study-notes-enhanced","study-ai-assistant"]。
   - 写 .obsidian/graph.json：在保留其他字段的前提下设置 `"search": "tag:#知识点"`、`"showTags": false`、`"showAttachments": false`、`"hideUnresolved": true`、`"showOrphans": true`、`"showArrow": true`。
   - 不预建 `手写批注/` 目录，不创建任何占位批注 JSON；不把本机专有插件路径写进说明文档当作通用路径；插件代码不纳入 Skill（study-notes-enhanced 与 study-ai-assistant 两个自研插件除外，随 Skill assets 分发）。

交付前自检：verify 退出码 0 且输出 RESULT: PASS；回报 verify 的摘要计数（分P、小节、截图、课程视频入口、章节总结、知识点、图节点/边、内嵌图谱块数（应为 0）、关键节点数、Canvas 数、Canvas 文本卡数/分组数/file 节点数（应为 0）、手写批注数、链接数、坏链数）以及任何需主模型知道的风险/未验证项。
```

---

## E. 打包 zip 与交付（主模型或其派生的 `coder` 均可）

```text
把 {{VAULT}} 打包为 {{WORK_DIR}}/{{COURSE_NAME}}_Obsidian学习笔记.zip（包含 .obsidian/ 配置与插件、全部笔记、视频、截图、Canvas；不包含隐藏嵌套备份目录；不包含 __pycache__）。
打包前确认 verify 已 PASS；打包后用 Python zipfile 列出条目数并抽查关键文件存在（00 课程总览.md、课程笔记首篇（含 00:00 真实标题、无内嵌图谱块）、课程视频/ 首篇入口、章节总结/ 首篇、videos/p01.mp4、知识地图/knowledge_graph.json、知识地图/00 知识图谱总地图.canvas、.obsidian/plugins/study-notes-enhanced/manifest.json（版本 0.6.0）、.obsidian/plugins/study-ai-assistant/manifest.json（版本 0.7.1）、.obsidian/graph.json、.obsidian/community-plugins.json）。
回报：zip 路径、大小、条目数、抽查结果。
```

## A0. 运行预检与失败降级（必须执行）

- 先运行 `python "{{SCRIPT_DIR}}/bilibili_access.py" check {{BV}}`，报告标题和实际评论数；主评论接口失败时用脚本内建的 `ps=20` 备用接口，不得虚构评论。
- `bilibili-video` 子代理遇到模型配置错误时，记录具体错误，不得直接终止整个课程；公开内容改用公开接口 + yt-dlp + FFmpeg + faster-whisper。
- 高清视频或权限内容确需登录时，二维码优先，浏览器 Cookie 仅经用户明确授权后使用。Edge/Chrome 数据库锁定或 ABE 不支持时改走二维码，避免重复失败。
- 登录状态、API Key、Cookie、SESSDATA、bili_jct 等只放用户私有凭据目录，禁止进入笔记、压缩包、子代理报告或 GitHub。

## A0.1 子代理配置错误的修复顺序

1. 先读取错误原文，区分模型不存在、provider 失效、`effort` 不支持和缺少 `off_effort`。
2. 不要统一设 `high`：先检查模型的 `capabilities` 与 `support_efforts`。当前本地配置未声明 `thinking`，因此不能直接设置 high；官方模型支持 thinking 时，可补齐元数据后再启用。
3. 遇到“reasons by default but declares no off effort”时，在该模型的 `[models]` 条目添加 `off_effort = "none"`，然后运行只读公开视频探测，不得一开始绕开子代理。
4. 配置修复后仍失败才启用公开接口备用路径；报告修复过程与最终验证结果。

## A0.2 high 优先与备用顺序

- 子代理默认使用 `deepseek/deepseek-flash` 的 `effort = "high"`；模型 `capabilities` 必须含 `thinking`。
- 出错先重新配置并复测。只有修复后仍不能思考，才选择 `off_effort = "none"`，启用前明确提醒用户。
- 不推荐用公开接口替代子代理的真实视频、弹幕与评论分析；该脚本仅用于公开信息诊断和应急。

0.6.1 补充：生成手写使用说明时，当前 SNE 版本写 0.6.1。手指单击/双击反复切换在触摸 `pointerup` 直接判定并吞掉随后合成 click；默认开启单击、可改双击、清空默认隐藏、原生设置页和笔任意方向滑动均保持。不得写成依赖 AI 设置，也不得宣称支持笔杆双击。真实 iPad 手感仍需验收。

0.7.0 补充：手写说明需包含设置页“默认笔尖粗细”（2–24，默认 8）和 `defaultPenWidth` 持久化。已有批注的 `penWidth` 优先，新图/无记录图片使用默认值，当前组件不被设置变化打断。入口仍是 Obsidian 第三方插件设置或“打开手写设置”，不需要工具栏齿轮，也不依赖 AI。iPad 滑杆手感与重启读取待实测。

0.7.1 补充：说明默认粗细时写清“无笔迹一律使用默认，有笔迹才保留原值”，覆盖旧笔记、空批注和空缓存；当前空板即时更新，撤销/清空/擦掉最后一笔恢复默认。不要写成只对新笔记生效。真机待验收。

## 1.10.0 登录与别名补充

- 用户说“用 bov 生成笔记”或“拿 bov 做笔记”时，始终等价于调用 `bilibili-obsidian-video-notes`；该别名已写入 Skill frontmatter，不依赖本机 AGENTS。
- 高清或受限 B 站内容使用浏览器 Cookie 前，先向用户说明并取得授权。默认浏览器 Cookie 优先；浏览器数据库锁定、ABE 不支持或无有效登录时，使用 `python scripts/bilibili_access.py login {{BV}} --wait`，或兼容命令 `qr --wait`。成功后使用 `~/.kimi-code/credentials/bilibili-cookies.txt` 重试，凭据不得写入仓库、日志或课程 vault。
- 下载目标为原生 1080p 或更高，不把低清冒充高清；源不足 1080p 时如实报告 `below1080p` 和实际 `maxAvailableHeight`。
